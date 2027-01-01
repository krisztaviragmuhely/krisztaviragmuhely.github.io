(async () => {
  const target = document.querySelector("#plant-detail");
  const e = KrShop.element;
  try {
    const key = new URLSearchParams(location.search).get("termek");
    const rows = await PlantCatalog.load();
    const row = rows.find(row=>KrShop.keyOf(row) === key);
    if (!row) {
      target.replaceChildren(e("h1","A növény nem található"),e("p","A növény adatai időközben változhattak. Keresd meg újra a katalógusban."));
      return;
    }
    const title = row["Magyar név"] || row["Tudományos név"];
    document.title = title + " · Kriszta Virágműhely";
    target.replaceChildren(e("p",row["Kategória"],"eyebrow"),e("h1",title),e("p",row["Tudományos név"],"latin"));
    const imagePath = PlantCatalog.imagePath(row["Kép"]);
    if (imagePath) {
      const image = new Image();
      image.src = imagePath; image.alt = title; image.className = "detail-photo";
      image.addEventListener("error",()=>image.remove(),{once:true});
      target.append(image);
    }
    target.append(e("p","A részletes növényadatlap készítés alatt áll.","notice"));
    const price = KrShop.number(row["Ára HUF"]);
    target.append(e("p",price === null ? "Ár: feltöltés alatt" : "Ár: " + KrShop.money(price),"plant-price"));
    target.append(KrShop.controls(row,"Kosárba rakom"));
  } catch {
    target.textContent = "A növényadatok most nem tölthetők be. Kérjük, frissítsd az oldalt.";
  }
})();
