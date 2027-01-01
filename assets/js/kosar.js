(async () => {
  const shop = KrShop;
  const e = shop.element;
  const form = document.querySelector("#checkout-form");
  const list = document.querySelector("#cart-items");
  const loading = document.querySelector("#cart-load");
  const empty = document.querySelector("#empty-cart");
  const submit = document.querySelector("#place-order");
  const status = document.querySelector("#checkout-status");
  const config = CheckoutConfig;
  const shippingSelect = form.elements.shipping;
  const paymentSelect = form.elements.payment;
  const deliveryFields = document.querySelector("#delivery-fields");
  const addressParts = ["Zip","City","Street","Number","Extra"];
  let catalog;
  let lines = [];
  let totals;
  let sending = false;
  const attemptKey = "kriszta-order-attempt-v1";
  let attempt = null;
  try { attempt = JSON.parse(sessionStorage.getItem(attemptKey) || "null"); } catch {}
  async function identifyAttempt(payload) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(byte=>byte.toString(16).padStart(2,"0")).join("");
    if (attempt && attempt.fingerprint !== hash) {
      throw new Error("Egy korábbi küldés eredménye még nem tisztázott. Ismételd meg az eredeti adatokkal, vagy egyeztessünk telefonon.");
    }
    if (!attempt) {
      attempt = {fingerprint:hash,requestId:crypto.randomUUID()};
      sessionStorage.setItem(attemptKey,JSON.stringify(attempt));
    }
    return attempt.requestId;
  }
  function clearAttempt() {
    attempt = null;
    try { sessionStorage.removeItem(attemptKey); } catch {}
  }
  let deliveryKind = "none";

  function glsQuote() {
    if (!lines.length || lines.some(line=>!line.row || !(shop.number(line.row["Csomagsúly kg"]) > 0))) {
      return {fee:null,reason:"A GLS-díjhoz minden növénynél szükséges a Csomagsúly kg adat."};
    }
    const kilograms = Math.ceil((lines.reduce((sum,line)=>sum+shop.number(line.row["Csomagsúly kg"])*line.quantity,0)-1e-8)*10)/10;
    if (kilograms < 3.1 && !config.glsBelow31Allowed) return {fee:null,reason:"A 3,1 kg alatti GLS-csomag díja egyeztetés alatt áll."};
    if (kilograms > 15) return {fee:null,reason:"15 kg felett külön szállítási egyeztetés szükséges."};
    return {fee:kilograms <= 5 ? 2800 : kilograms <= 10 ? 3000 : 3600,reason:"Becsült csomagsúly: " + kilograms.toLocaleString("hu-HU") + " kg."};
  }
  function shippingMethod() {
    const method = config.shipping.find(method=>method.id === shippingSelect.value);
    return method?.weightBased ? {...method,...glsQuote()} : method;
  }
  function address(prefix) {
    return Object.fromEntries(addressParts.map(part=>[part.toLowerCase(),form.elements[prefix+part].value.trim()]));
  }
  function syncAddress() {
    const method = shippingMethod();
    const kind = method?.address || "none";
    const same = kind === "home" && form.elements.sameAddress.checked;
    for (const part of addressParts) {
      const field = form.elements["delivery"+part];
      if (same) field.value = form.elements["billing"+part].value;
      field.readOnly = same;
      field.disabled = kind === "none";
      field.required = kind !== "none" && part !== "Extra";
    }
  }
  function refreshShipping() {
    const method = shippingMethod();
    const kind = method?.address || "none";
    const oldPayment = paymentSelect.value;
    paymentSelect.replaceChildren(new Option("Válassz fizetési módot",""));
    for (const payment of method?.payments || []) {
      paymentSelect.add(new Option(payment === "transfer" ? "Előre utalás" :
        method.address === "none" ? "Fizetés átvételkor" : "Utánvét",payment));
    }
    if ([...paymentSelect.options].some(option=>option.value === oldPayment)) paymentSelect.value = oldPayment;
    if (kind !== deliveryKind) {
      form.elements.sameAddress.checked = false;
      for (const part of addressParts) form.elements["delivery"+part].value = "";
      deliveryKind = kind;
    }
    deliveryFields.hidden = kind === "none";
    document.querySelector("#same-address-label").hidden = kind !== "home";
    document.querySelector("#delivery-title").textContent = kind === "post" ? "Az átvételi posta címe" : "Szállítási cím";
    document.querySelector("#delivery-hint").textContent = kind === "post" ?
      "A kiválasztott posta pontos címét add meg." : "";
    document.querySelector("#shipping-hint").textContent = method?.address === "none" ?
      "Személyes átvétel: Algyő, Tiszavirág utca 27. Az átvétel ingyenes." : "";
    syncAddress();
    refreshTotals();
  }
  function refreshTotals() {
    for (const input of form.querySelectorAll("input[required]")) {
      input.setCustomValidity(!input.disabled && !input.value.trim() ? "Kérjük, töltsd ki ezt a mezőt." : "");
    }
    const phone = form.elements.phone;
    if (phone.value.trim() && phone.value.replace(/\D/g,"").length < 9) phone.setCustomValidity("Kérjük, add meg a teljes telefonszámot.");
    const method = shippingMethod();
    const unknownPrice = lines.some(line=>line.price === null || !line.row);
    const subtotal = lines.reduce((sum,line)=>sum+(line.price ?? 0)*line.quantity,0);
    const shipping = method?.fee ?? null;
    if (method?.weightBased) document.querySelector("#shipping-hint").textContent = method.reason;
    const cod = paymentSelect.value === "cod" ? (method?.codFee ?? 0) : 0;
    const complete = !unknownPrice && shipping !== null && !!paymentSelect.value;
    totals = {subtotal,shipping,cod,total:complete ? subtotal + shipping + cod : null};
    document.querySelector("#subtotal").textContent = unknownPrice ? "Az árak feltöltésére vár" : shop.money(subtotal);
    document.querySelector("#shipping-total").textContent = shipping === null ? "Válassz átvételi módot" : shop.money(shipping);
    document.querySelector("#cod-total").textContent = shop.money(cod);
    document.querySelector("#grand-total").textContent = complete ? shop.money(totals.total) : "Még nem számítható";
    const blockers = [];
    if (lines.some(line=>!line.row)) blockers.push("Egy növény már nem található a katalógusban. Töröld a kosárból, és válaszd ki újra.");
    if (unknownPrice) blockers.push("Egy vagy több növény ára még feltöltés alatt áll.");
    if (lines.some(line=>line.row && shop.stock(line.row) !== null && line.quantity > shop.stock(line.row))) blockers.push("A kiválasztott darabszám meghaladja a jelenlegi készletet.");
    if (!config.endpoint) blockers.push("Az új online rendelés véglegesítése előkészítés alatt áll. Addig a korábbi rendelési űrlapon tudsz rendelni.");
    if (!method || !paymentSelect.value) blockers.push("Válassz átvételi és fizetési módot.");
    if (method?.weightBased && shipping === null) blockers.push(method.reason);
    document.querySelector("#checkout-blockers").textContent = blockers.join(" ");
    document.querySelector("#checkout-blockers").hidden = !blockers.length;
    submit.disabled = sending || !lines.length || blockers.length > 0 || !form.checkValidity();
  }
  function render() {
    const saved = shop.read();
    lines = saved.map(item => {
      const row = catalog.find(row=>shop.keyOf(row) === item.key);
      return {...item,row,price:row ? shop.number(row["Ára HUF"]) : null};
    });
    list.replaceChildren();
    empty.hidden = lines.length > 0;
    form.hidden = !lines.length;
    for (const line of lines) {
      const item = e("article",undefined,"cart-item");
      const info = e("div");
      const title = e("h2");
      const link = e("a",line.row?.["Magyar név"] || "Már nem elérhető növény","plant-link");
      if (line.row) link.href = shop.detailsUrl(line.row);
      title.append(link); info.append(title);
      if (line.row) info.append(e("p",line.row["Tudományos név"],"latin"));
      if (line.row?.["Cikkszám"]) info.append(e("p","Cikkszám: " + line.row["Cikkszám"],"small"));
      const label = e("label","Darabszám");
      const quantity = e("input");
      quantity.type = "number"; quantity.min = "1"; quantity.max = String(shop.MAX_QUANTITY);
      quantity.step = "1"; quantity.value = line.quantity;
      quantity.setAttribute("aria-label","Darabszám – " + link.textContent);
      quantity.disabled = sending;
      quantity.addEventListener("change",async()=>{
        if (!quantity.reportValidity()) return;
        try {
          await shop.change(items=>items.map(item=>item.key === line.key ? {...item,quantity:Number(quantity.value)} : item));
        } catch { status.textContent = "A darabszám nem menthető."; }
      });
      label.append(quantity);
      const price = e("p",line.price === null ? "Ár feltöltés alatt" : shop.money(line.price*line.quantity),"cart-line-price");
      const remove = e("button","Törlés","cart-remove");
      remove.type = "button"; remove.disabled = sending;
      remove.setAttribute("aria-label",link.textContent + " törlése a kosárból");
      remove.addEventListener("click",async()=>{
        try { await shop.change(items=>items.filter(item=>item.key !== line.key)); }
        catch { status.textContent = "A tétel nem törölhető."; }
      });
      item.append(info,label,price,remove); list.append(item);
    }
    refreshTotals();
  }
  function buildPayload() {
    const method = shippingMethod();
    return {
      version:1,
      customer:{
        lastName:form.elements.lastName.value.trim(),
        firstName:form.elements.firstName.value.trim(),
        email:form.elements.email.value.trim(),
        phone:form.elements.phone.value.trim(),
        billing:address("billing"),
        delivery:method.address === "none" ? null : address("delivery")
      },
      shippingId:method.id,
      payment:paymentSelect.value,
      expectedTotal:totals.total,
      items:lines.map(({key,quantity,price})=>({key,quantity,expectedPrice:price}))
    };
  }
  function sendOrder(payload) {
    return new Promise((resolve,reject)=>{
      const frame = e("iframe");
      frame.name = "order-" + payload.requestId;
      frame.hidden = true;
      const transport = e("form");
      transport.method = "POST"; transport.action = config.endpoint; transport.target = frame.name; transport.hidden = true;
      const field = e("input");
      field.type = "hidden"; field.name = "payload"; field.value = JSON.stringify(payload);
      transport.append(field);
      const cleanup = () => {
        clearTimeout(timeout);
        removeEventListener("message",receive);
        frame.remove(); transport.remove();
      };
      const receive = event => {
        let origin;
        try { origin = new URL(event.origin); } catch { return; }
        const trusted = origin.protocol === "https:" &&
          (origin.hostname === "script.google.com" || origin.hostname === "script.googleusercontent.com" ||
            origin.hostname.endsWith("-script.googleusercontent.com"));
        if (!trusted || event.data?.type !== "kriszta-order-result" || event.data.requestId !== payload.requestId) return;
        cleanup();
        if (event.data.ok) resolve(event.data);
        else {
          const error = new Error(event.data.message || "A rendelés nem rögzíthető.");
          error.definitive = event.data.definitive === true;
          reject(error);
        }
      };
      const timeout = setTimeout(()=> {
        cleanup();
        const error = new Error("A mentés eredménye még nem érkezett meg. Az ismételt küldés ugyanazzal az azonosítóval történik.");
        error.uncertain = true;
        reject(error);
      },45000);
      addEventListener("message",receive);
      document.body.append(frame,transport);
      transport.submit();
    });
  }
  form.addEventListener("input",()=>{
    if (sending) return;
    syncAddress();
    refreshTotals();
  });
  form.elements.sameAddress.addEventListener("change",()=>{syncAddress();refreshTotals();});
  shippingSelect.addEventListener("change",refreshShipping);
  paymentSelect.addEventListener("change",refreshTotals);
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    syncAddress();
    refreshTotals();
    if (submit.disabled || !form.reportValidity()) return;
    const payload = buildPayload();
    sending = true;
    submit.disabled = true;
    let requestId;
    try { requestId = await identifyAttempt(payload); }
    catch (error) {
      sending = false;
      status.textContent = error.message;
      refreshTotals();
      return;
    }
    const sent = {...payload,requestId};
    sending = true;
    form.inert = true;
    render();
    status.textContent = "A rendelés mentése folyamatban…";
    try {
      const response = await sendOrder(sent);
      status.textContent = "A rendelésedet rögzítettük. Azonosító: " + response.orderId;
      status.className = "checkout-success";
      await shop.change(items => items.flatMap(item=>{
        const ordered = sent.items.find(line=>line.key === item.key);
        const remaining = item.quantity - (ordered?.quantity || 0);
        return remaining > 0 ? [{...item,quantity:remaining}] : [];
      })).catch(()=>{status.textContent += " A kosár helyi törlése nem sikerült; a rendelést már rögzítettük.";});
      clearAttempt();
      form.hidden = true;
      empty.hidden = true;
      list.replaceChildren();
      const confirmation = e("p",status.textContent,"checkout-success");
      confirmation.setAttribute("role","status");
      list.append(confirmation);
    } catch (error) {
      status.textContent = error.message;
      if (error.definitive) clearAttempt();
    } finally {
      sending = false;
      form.inert = false;
      refreshTotals();
    }
  });
  addEventListener(shop.changed,()=>{if (catalog && !sending) render();});
  try {
    catalog = await PlantCatalog.load();
    for (const method of config.shipping) shippingSelect.add(new Option(method.label + " – " + (method.weightBased ? "súly alapján" : shop.money(method.fee)),method.id));
    loading.hidden = true;
    render();
    refreshShipping();
  } catch {
    loading.textContent = "A kosár adatai most nem tölthetők be. Kérjük, frissítsd az oldalt.";
  }
})();
