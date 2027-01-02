window.KrShop = (() => {
  const STORAGE_KEY = "kriszta-cart-v1";
  const changed = "kriszta-cart-change";
  const MAX_QUANTITY = 9999;
  const money = value => new Intl.NumberFormat("hu-HU", {style:"currency", currency:"HUF", maximumFractionDigits:0}).format(value);
  function number(value) {
    const raw = String(value ?? "").trim().replace(/\s|Ft|HUF/gi,"").replace(",",".");
    if (!raw || !/^\d+(\.\d+)?$/.test(raw)) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  function stock(row) {
    const value = number(row["Raktáron"]);
    return Number.isSafeInteger(value) ? value : null;
  }
  function keyOf(row) {
    const sku = String(row["Cikkszám"] || "").trim();
    return sku ? "sku:" + sku : "plant:" + JSON.stringify([
      row["Tudományos név"] || "", row["Teljes megnevezés"] || "",
      row["Magyar név"] || "", row["Cserép méret"] || "", row["Kategória"] || ""
    ]);
  }
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"version":1,"items":[]}');
      if (data.version !== 1 || !Array.isArray(data.items)) return [];
      const merged = new Map();
      for (const item of data.items) {
        if (typeof item.key === "string" && Number.isSafeInteger(item.quantity) && item.quantity > 0) {
          merged.set(item.key, Math.min(MAX_QUANTITY, (merged.get(item.key) || 0) + item.quantity));
        }
      }
      return [...merged].map(([key,quantity])=>({key,quantity}));
    } catch { return []; }
  }
  function updateBadge() {
    const quantity = read().reduce((sum,item)=>sum+item.quantity,0);
    for (const node of document.querySelectorAll("[data-cart-count]")) node.textContent = quantity;
  }
  async function change(callback) {
    const write = () => {
      const items = callback(read());
      localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,items}));
      updateBadge();
      window.dispatchEvent(new Event(changed));
      return items;
    };
    return navigator.locks ? navigator.locks.request(STORAGE_KEY,write) : write();
  }
  function detailsUrl(row) {
    return "noveny.html?termek=" + encodeURIComponent(keyOf(row));
  }
  function element(tag,text,className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function controls(row, buttonText = "Kosárba") {
    const form = element("form",undefined,"add-to-cart");
    const label = element("label","Darabszám");
    const input = element("input");
    input.type = "number"; input.min = "1"; input.max = String(stock(row) ?? MAX_QUANTITY);
    input.step = "1"; input.value = "1"; input.required = true;
    input.setAttribute("aria-label", "Darabszám – " + (row["Magyar név"] || row["Tudományos név"]));
    const button = element("button",stock(row) === 0 ? "Elfogyott" : buttonText,"btn");
    button.type = "submit"; button.disabled = stock(row) === 0;
    const status = element("p",undefined,"cart-feedback");
    status.setAttribute("role","status");
    label.append(input); form.append(label,button,status);
    form.addEventListener("submit",async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const quantity = Number(input.value);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return;
      button.disabled = true;
      try {
        await change(items => {
          const key = keyOf(row);
          const existing = items.find(item => item.key === key);
          const total = (existing?.quantity || 0) + quantity;
          if (total > MAX_QUANTITY || (stock(row) !== null && total > stock(row))) throw new Error("Ennyi darab jelenleg nem érhető el.");
          return existing ? items.map(item=>item.key === key ? {...item,quantity:total} : item) : [...items,{key,quantity}];
        });
        status.replaceChildren(element("span", quantity + " db a kosárba került. "));
        const link = element("a","Kosár megtekintése");
        link.href = "kosar.html"; status.append(link);
      } catch (error) {
        status.textContent = error.message === "Ennyi darab jelenleg nem érhető el." ? error.message :
          "A kosár nem menthető. Engedélyezd a böngésző helyi tárolását.";
      } finally { button.disabled = stock(row) === 0; }
    });
    return form;
  }
  addEventListener("storage",event=> {
    if (event.key === STORAGE_KEY) {
      updateBadge();
      window.dispatchEvent(new Event(changed));
    }
  });
  function mountCartTab() {
    if (!/(?:^|\/)(?:katalogus|noveny)\.html$/.test(location.pathname) || document.querySelector(".floating-cart-tab")) return;
    const link = element("a",undefined,"floating-cart-tab");
    link.href = "kosar.html";
    const icon = element("span","🛒","floating-cart-icon");
    icon.setAttribute("aria-hidden","true");
    const text = element("span","Kosár tartalmának megtekintése");
    const count = element("span",undefined,"floating-cart-count");
    count.setAttribute("data-cart-count","");
    count.setAttribute("aria-label","Kosárban lévő darabszám");
    link.append(icon,text,count);
    document.body.append(link);
    document.body.classList.add("has-floating-cart");
    updateBadge();
  }
  document.addEventListener("DOMContentLoaded",()=>{mountCartTab();updateBadge();});
  if (document.readyState !== "loading") mountCartTab();
  updateBadge();
  return {read,change,keyOf,stock,number,money,controls,detailsUrl,element,changed,MAX_QUANTITY};
})();
