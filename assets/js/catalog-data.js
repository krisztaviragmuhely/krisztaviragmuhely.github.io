window.PlantCatalog = (() => {
  const text = value => String(value ?? "").trim();
  const normalize = value => text(value).toLocaleLowerCase("hu").normalize("NFD").replace(/\p{M}/gu, "");
  const months = ["január","február","március","április","május","június","július","augusztus","szeptember","október","november","december"];
  const fields = ["Kategória","Fényigény","Magasság","Szélesség","Szárazságtűrés","Vízigény","Virágzási időszak","Szín","Cserép méret"];
  let pending;
  function flowering(row) {
    const first = normalize(row["Virágzási idő kezdete"]);
    const last = normalize(row["Virágzási idő vége"]);
    const start = months.findIndex(month => normalize(month) === first);
    const end = months.findIndex(month => normalize(month) === last);
    if (start < 0 || end < 0) return [text(row["Virágzási időszak"] || row["Virágzási idő"])].filter(Boolean);
    const result = [];
    for (let index = start; result.length < 12; index = (index + 1) % 12) {
      result.push(months[index]);
      if (index === end) break;
    }
    return result;
  }
  async function load() {
    if (!pending) pending = (async () => {
      const response = await fetch("https://docs.google.com/spreadsheets/d/1a70SaRj__mf-04p90CWJfDozJgLjAGuG/export?format=xlsx", {cache:"no-store", credentials:"omit"});
      if (!response.ok) throw new Error("Az Excel nem érhető el.");
      const book = XLSX.read(await response.arrayBuffer(), {type:"array"});
      const sheet = book.SheetNames.map(name => book.Sheets[name]).find(sheet => {
        const header = XLSX.utils.sheet_to_json(sheet, {header:1, defval:""})[0] || [];
        return header.includes("Magyar név") && header.includes("Kategória") && header.includes("Kép");
      });
      if (!sheet) throw new Error("Hiányoznak az adatbázis oszlopai.");
      return XLSX.utils.sheet_to_json(sheet, {defval:""}).filter(row => text(row["Magyar név"]) || text(row["Tudományos név"])).map((row, index) => {
        const cleaned = Object.fromEntries(Object.entries(row).map(([key,value]) => [key.trim(),text(value)]));
        cleaned["Szín"] = cleaned["Virágszín"] || cleaned["Szín"] || "";
        cleaned.months = flowering(cleaned);
        cleaned.id = "noveny-" + (index + 1);
        return cleaned;
      });
    })();
    return pending;
  }
  function rank(row, query) {
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const name = normalize(row["Magyar név"]);
    const latin = normalize(row["Tudományos név"]);
    const haystack = normalize(name + " " + latin + " " + row["Teljes megnevezés"]);
    if (!terms.every(term => haystack.includes(term))) return -1;
    return terms.reduce((score, term) => score + (name === term ? 100 : name.startsWith(term) ? 30 : name.includes(term) ? 15 : latin.includes(term) ? 10 : 1), 0);
  }
  function imagePath(value) {
    if (!text(value) || /^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(text(value))) return "";
    const path = text(value).replace(/\\/g, "/");
    const url = new URL(path.includes("/") ? path : "assets/img/" + path, document.baseURI);
    return ["http:","https:"].includes(url.protocol) ? url.href : "";
  }
  return {load, text, normalize, months, fields, rank, imagePath};
})();
