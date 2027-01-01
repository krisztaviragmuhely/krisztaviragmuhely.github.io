/*
 * A kód a rendelési válaszokat tároló Google-táblázathoz kötött Apps Scriptbe kerül.
 * A webalkalmazás tulajdonosként fut, a táblázat szerkesztési hozzáférése privát marad.
 */
const ORDER_SETTINGS = Object.freeze({
  spreadsheetId: "1WjywJ7HH74pF7l_0gvdtPZB97mKfiBQLvZI1W7Gio1g",
  sheetName: "Rendelési tételek",
  origin: "https://krisztaviragmuhely.github.io",
  catalogCsv: "https://docs.google.com/spreadsheets/d/1a70SaRj__mf-04p90CWJfDozJgLjAGuG/export?format=csv",
  glsBelow31Allowed: true,
  headers: ["Vezetéknév","Keresztnév","Tétel","Cikkszám","Darabszám","Fizetési mód","Postázási cím","Számlázási cím","Ár","Teljes Ár","Megrendelési dátum","Email","Telefonszám","Postázó cég","Megrendelés azonosító"]
});

function cleanText_(value, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) throw new Error("Hiányzó vagy hibás adat.");
  return value.trim();
}
function optionalText_(value, maxLength) {
  if (value === undefined || value === null || value === "") return "";
  return cleanText_(value,maxLength);
}
function catalogNumber_(value) {
  const raw = String(value === undefined || value === null ? "" : value).trim().replace(/\s|Ft|HUF/gi,"").replace(",",".");
  if (!raw || !/^\d+(\.\d+)?$/.test(raw)) return null;
  const number = Number(raw);
  return Number.isFinite(number) && number >= 0 ? number : null;
}
function productKey_(row) {
  const sku = String(row["Cikkszám"] || "").trim();
  return sku ? "sku:" + sku : "plant:" + JSON.stringify([
    row["Tudományos név"] || "",row["Teljes megnevezés"] || "",
    row["Magyar név"] || "",row["Cserép méret"] || "",row["Kategória"] || ""
  ]);
}
function address_(input) {
  if (!input || typeof input !== "object") throw new Error("Hiányzó cím.");
  const zip = cleanText_(input.zip,4);
  if (!/^\d{4}$/.test(zip)) throw new Error("Négyjegyű irányítószám szükséges.");
  const city = cleanText_(input.city,100);
  const street = cleanText_(input.street,150);
  const number = cleanText_(input.number,40);
  const extra = optionalText_(input.extra,150);
  return zip + " " + city + ", " + street + " " + number + (extra ? ", " + extra : "");
}
function safeCell_(value) {
  if (typeof value !== "string") return value;
  return /^[\s]*[=+\-@]/.test(value) ? "'" + value : value;
}
function loadCatalog_() {
  const response = UrlFetchApp.fetch(ORDER_SETTINGS.catalogCsv,{muteHttpExceptions:true});
  if (response.getResponseCode() !== 200) throw new Error("A növényadatbázis most nem érhető el.");
  const cells = Utilities.parseCsv(response.getContentText("UTF-8").replace(/^\uFEFF/,""));
  const headers = cells.shift().map(value=>value.trim());
  if (!headers.includes("Magyar név") || !headers.includes("Ára HUF")) throw new Error("A növényadatbázis oszlopai hiányosak.");
  const result = new Map();
  cells.forEach(values=>{
    const row = Object.fromEntries(headers.map((header,index)=>[header,String(values[index] || "").trim()]));
    if (!row["Magyar név"] && !row["Tudományos név"]) return;
    const key = productKey_(row);
    if (result.has(key)) throw new Error("Ismétlődő növényazonosító az adatbázisban.");
    result.set(key,row);
  });
  return result;
}
function shippingQuote_(shippingId,payment,lines) {
  const pickup = shippingId === "pickup";
  let fee;
  let label;
  let carrier;
  if (pickup) {
    fee = 0; label = "Személyes átvétel a Kriszta Virágműhelyben"; carrier = "Személyes átvétel";
  } else if (shippingId === "mpl-post") {
    fee = 1490; label = "Magyar Posta – postán maradó"; carrier = "Magyar Posta";
  } else if (shippingId === "mpl-home") {
    fee = 2100; label = "Magyar Posta – házhoz szállítás"; carrier = "Magyar Posta";
  } else if (shippingId === "gls") {
    let kilograms = 0;
    lines.forEach(line=>{
      const weight = catalogNumber_(line.row["Súly (g)"]) / 1000;
      if (!(weight > 0)) throw new Error("A GLS-szállításhoz hiányzik egy növény csomagsúlya.");
      kilograms += weight * line.quantity;
    });
    kilograms = Math.ceil((kilograms-1e-8)*10)/10;
    if (kilograms < 3.1 && !ORDER_SETTINGS.glsBelow31Allowed) throw new Error("A 3,1 kg alatti GLS-díj egyeztetést igényel.");
    if (kilograms > 15) throw new Error("15 kg felett külön szállítási egyeztetés szükséges.");
    fee = kilograms <= 5 ? 2800 : kilograms <= 10 ? 3000 : 3600;
    label = "GLS – házhoz szállítás"; carrier = "GLS";
  } else throw new Error("Ismeretlen átvételi mód.");
  if (!["transfer","cod"].includes(payment)) throw new Error("Ismeretlen fizetési mód.");
  const codFees = {"gls":650,"mpl-post":610,"mpl-home":700,"pickup":0};
  const codFee = payment === "cod" ? codFees[shippingId] : 0;
  return {fee:fee+codFee,label:label+(codFee ? " (utánvéttel)" : ""),carrier,pickup};
}
function prepareOrder_(payload,catalog,now) {
  if (!payload || payload.version !== 1) throw new Error("Ismeretlen rendelési formátum.");
  if (!/^[a-f0-9-]{36}$/i.test(payload.requestId || "")) throw new Error("Hibás rendelésazonosító.");
  if (!Array.isArray(payload.items) || !payload.items.length || payload.items.length > 200) throw new Error("A kosár üres vagy túl sok tételt tartalmaz.");
  const customer = payload.customer || {};
  const lastName = cleanText_(customer.lastName,100);
  const firstName = cleanText_(customer.firstName,100);
  const email = cleanText_(customer.email,254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Hibás e-mail-cím.");
  const phone = cleanText_(customer.phone,24);
  if (!/^[+0-9 ()-]{9,24}$/.test(phone) || phone.replace(/\D/g,"").length < 9) throw new Error("Hibás telefonszám.");
  const billing = address_(customer.billing);
  const seen = new Set();
  const lines = payload.items.map(item=>{
    if (typeof item.key !== "string" || seen.has(item.key) || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 9999) throw new Error("Hibás tétel vagy darabszám.");
    seen.add(item.key);
    const row = catalog.get(item.key);
    if (!row) throw new Error("Egy kiválasztott növény már nem elérhető. Frissítsd a katalógust.");
    const price = catalogNumber_(row["Ára HUF"]);
    if (price === null) throw new Error("Egy növény ára még nincs megadva.");
    const stock = catalogNumber_(row["Raktáron"]);
    if (stock !== null && (!Number.isSafeInteger(stock) || item.quantity > stock)) throw new Error("A kiválasztott darabszám meghaladja a készletet.");
    if (price !== item.expectedPrice) throw new Error("Egy növény ára megváltozott. Frissítsd a kosarat.");
    return {row,quantity:item.quantity,price};
  });
  const shipping = shippingQuote_(payload.shippingId,payload.payment,lines);
  const delivery = shipping.pickup ? "Személyes átvétel – Algyő, Tiszavirág utca 27." : address_(customer.delivery);
  const total = lines.reduce((sum,line)=>sum+line.price*line.quantity,0)+shipping.fee;
  if (!Number.isFinite(payload.expectedTotal) || Math.abs(total-payload.expectedTotal) > 0.001) throw new Error("A rendelés összege megváltozott. Frissítsd a kosarat.");
  const payment = payload.payment === "transfer" ? "Előre utalás" : shipping.pickup ? "Fizetés átvételkor" : "Utánvét";
  const values = lines.map(line=>[lastName,firstName,line.row["Magyar név"] || line.row["Tudományos név"],line.row["Cikkszám"] || "",line.quantity,payment,delivery,billing,line.price,line.price*line.quantity,now,email,phone,shipping.carrier,payload.requestId]);
  values.push([lastName,firstName,shipping.label,"",1,payment,delivery,billing,shipping.fee,shipping.fee,now,email,phone,shipping.carrier,payload.requestId]);
  return {values:values.map(row=>row.map(safeCell_)),orderId:payload.requestId,total};
}
function orderSheet_() {
  const book = SpreadsheetApp.openById(ORDER_SETTINGS.spreadsheetId);
  let sheet = book.getSheetByName(ORDER_SETTINGS.sheetName);
  if (!sheet) sheet = book.insertSheet(ORDER_SETTINGS.sheetName);
  if (!sheet.getLastRow()) {
    sheet.getRange(1,1,1,ORDER_SETTINGS.headers.length).setValues([ORDER_SETTINGS.headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1,1,1,ORDER_SETTINGS.headers.length).setFontWeight("bold").setBackground("#f2f2f2");
  } else {
    const actual = sheet.getRange(1,1,1,ORDER_SETTINGS.headers.length).getValues()[0];
    if (actual.some((value,index)=>value !== ORDER_SETTINGS.headers[index])) throw new Error("A rendelési munkalap fejlécét ellenőrizni kell.");
  }
  return sheet;
}
function initializeOrders() {
  orderSheet_();
}
function resultPage_(result) {
  const json = JSON.stringify(result).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><script>window.top.postMessage(' + json + ',' + JSON.stringify(ORDER_SETTINGS.origin) + ');</script>')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function doPost(event) {
  let payload;
  let lock;
  let writeStarted = false;
  try {
    const raw = event && event.parameter && event.parameter.payload;
    if (!raw || raw.length > 200000) throw new Error("Hibás rendelési kérés.");
    payload = JSON.parse(raw);
    if (!/^[a-f0-9-]{36}$/i.test(payload.requestId || "")) throw new Error("Hibás rendelésazonosító.");
    lock = LockService.getScriptLock();
    lock.waitLock(25000);
    const sheet = orderSheet_();
    const lastRow = sheet.getLastRow();
    const existing = lastRow > 1 ? sheet.getRange(2,15,lastRow-1,1).createTextFinder(payload.requestId).matchEntireCell(true).findNext() : null;
    if (existing) return resultPage_({type:"kriszta-order-result",ok:true,requestId:payload.requestId,orderId:payload.requestId});
    const order = prepareOrder_(payload,loadCatalog_(),new Date());
    const startRow = sheet.getLastRow()+1;
    sheet.getRange(startRow,11,order.values.length,1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
    writeStarted = true;
    sheet.getRange(startRow,1,order.values.length,ORDER_SETTINGS.headers.length).setValues(order.values);
    SpreadsheetApp.flush();
    return resultPage_({type:"kriszta-order-result",ok:true,requestId:payload.requestId,orderId:order.orderId});
  } catch (error) {
    console.error(error);
    const known = error instanceof Error ? error.message : "A rendelés nem rögzíthető.";
    return resultPage_({type:"kriszta-order-result",ok:false,requestId:payload && payload.requestId || "",message:known,definitive:!writeStarted});
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({service:"kriszta-orders",ready:true})).setMimeType(ContentService.MimeType.JSON);
}
