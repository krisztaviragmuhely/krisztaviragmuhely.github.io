(async () => {
  const catalog = PlantCatalog;
  const report = document.querySelector("#talalat");
  const grid = document.querySelector("#novenyek");
  const search = document.querySelector("#kereses");
  const filters = document.querySelector("#catalog-filters");
  const params = new URLSearchParams(location.search);
  const selects = new Map();
  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (className) node.className = className;
    return node;
  }
  function addCard(row) {
    const card = element("article", undefined, "card");
    card.id = row.id;
    const picture = element("div", undefined, "plant-picture");
    const path = catalog.imagePath(row["Kép"]);
    if (path) {
      const image = new Image();
      image.alt = row["Magyar név"];
      image.loading = "lazy";
      image.addEventListener("error", () => { picture.replaceChildren(element("span","Fotó hamarosan")); }, {once:true});
      image.src = path;
      picture.append(image);
    } else picture.append(element("span","Fotó hamarosan"));
    const pictureLink = element("a");
    pictureLink.href = KrShop.detailsUrl(row);
    pictureLink.setAttribute("aria-label", row["Magyar név"] + " adatlapja");
    pictureLink.append(picture);
    card.append(pictureLink);
    const body = element("div", undefined, "card-body");
    body.append(element("p",row["Kategória"],"eyebrow"),
      element("h2",row["Magyar név"] || row["Tudományos név"]),
      element("p",row["Tudományos név"],"latin"));
    const heading = body.querySelector("h2");
    const titleLink = element("a",heading.textContent,"plant-link");
    titleLink.href = KrShop.detailsUrl(row);
    heading.replaceChildren(titleLink);
    const table = element("table",undefined,"plant-facts");
    const tableBody = element("tbody");
    for (const label of ["Magasság","Virágszín","Cserép méret"]) {
      const tr = element("tr");
      const th = element("th",label);
      th.scope = "row";
      tr.append(th,element("td",row[label] || "Nincs megadva"));
      tableBody.append(tr);
    }
    table.append(tableBody);
    const rawPrice = row["Ára HUF"];
    const numericPrice = Number(rawPrice.replace(/\s/g,"").replace(",","."));
    const price = rawPrice ? (Number.isFinite(numericPrice) ? new Intl.NumberFormat("hu-HU",{style:"currency",currency:"HUF",maximumFractionDigits:0}).format(numericPrice) : rawPrice + " Ft") : "Nincs megadva";
    body.append(table,element("p","Ár: " + price,"plant-price"),
      element("p",row["Raktáron"] === "" ? "Raktáron: nincs megadva" : "Raktáron (" + row["Raktáron"] + " db)","plant-stock"));
    body.append(KrShop.controls(row));
    card.append(body);
    grid.append(card);
  }
  try {
    const rows = await catalog.load();
    search.value = params.get("q") || "";
    const paramNames = ["kategoria","feny","magassag","szelesseg","szaraz","viz","viragzas","szin","cserep"];
    for (const [index,field] of catalog.fields.entries()) {
      const label = element("label",field);
      const select = element("select");
      select.name = paramNames[index];
      select.append(new Option("Összes",""));
      const values = field === "Virágzási időszak" ? catalog.months.filter(month => rows.some(row => row.months.includes(month))) :
        [...new Set(rows.map(row => row[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"hu",{numeric:true}));
      for (const value of values) select.add(new Option(value,value));
      const preset = params.get(select.name);
      if (preset === "igen" && field === "Szárazságtűrés") {
        select.add(new Option("Jó vagy kiváló","__tolerant"));
        select.value = "__tolerant";
      } else if (preset) {
        const matching = values.find(value => catalog.normalize(value) === catalog.normalize(preset));
        if (matching) select.value = matching;
        else {
          select.add(new Option(preset,preset));
          select.value = preset;
        }
      }
      selects.set(field,select);
      select.addEventListener("change", render);
      label.append(select);
      filters.append(label);
    }
    function render() {
      const query = search.value.trim();
      const matches = rows.filter(row => catalog.rank(row,query) >= 0 && [...selects].every(([field, select]) => {
        const value = select.value;
        if (!value) return true;
        if (value === "__tolerant") return /^(jo|kivalo|magas)/.test(catalog.normalize(row[field]));
        if (field === "Virágzási időszak") return row.months.includes(value);
        if (field === "Fényigény" && catalog.normalize(value) === "napos") return /napos/.test(catalog.normalize(row[field]));
        if (field === "Kategória" && catalog.normalize(value) === "evelo") return /^evelo/.test(catalog.normalize(row[field]));
        if (field === "Fényigény" && catalog.normalize(value) === "arnyek") return /arnyek/.test(catalog.normalize(row[field]));
        if (field === "Kategória" && catalog.normalize(value) === "diszcserje") return /cserje/.test(catalog.normalize(row[field]));
        return row[field] === value;
      })).sort((a,b) => catalog.rank(b,query) - catalog.rank(a,query));
      grid.replaceChildren();
      matches.forEach(addCard);
      report.textContent = matches.length ? matches.length + " növény" : "Nincs találat. Próbálj más keresést vagy töröld a szűrőket.";
    }
    search.addEventListener("input",render);
    document.querySelector("#reset-filters").addEventListener("click", () => {
      search.value = "";
      selects.forEach(select => select.value = "");
      history.replaceState(null,"",location.pathname);
      render();
    });
    render();
  } catch (error) {
    report.textContent = "A növényadatok most nem tölthetők be. Kérjük, frissítsd az oldalt.";
    console.error(error);
  }
})();
