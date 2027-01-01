# Kriszta Virágműhely

Magyar nyelvű statikus honlapterv az algyői virágműhelynek. A megjelenést a Facebook-borító púderrózsaszín, pink és olívazöld színei, a kör alakú K monogram és a virágfotók ihlették. A katalógust a közzétett honlapon vagy helyi HTTP-kiszolgálón (például `python3 -m http.server`) lehet tesztelni.

| Fájl vagy mappa | Szerepe |
| --- | --- |
| index.html | Bemutatkozás, saját nevelésű növények, átjárás a katalógusba és a kapcsolati oldalra. |
| katalogus.html | Kereshető, növénycsoport szerint szűrhető kínálat. Kép, magyar név, latin név és rövid jellemzés minden kártyán. |
| rendeles.html | A meglévő Google Forms rendelési lap beágyazva, közvetlen megnyitási lehetőséggel. |
| kapcsolat.html | Algyői átvételi cím, térkép és Facebook-link a friss nyitvatartáshoz. |
| data/adatbazis.xlsx | A katalógus tartalma és készletállapota. |
| assets/js/katalogus.js | Keresés, szűrés és a kártyák megjelenítése. |
| assets/css/style.css | Közös tipográfia, színpaletta és reszponzív elrendezés. |
| assets/img/ | A növényfotók feltöltési mappája. |
| .nojekyll | A statikus fájlok közvetlen kiszolgálása GitHub Pages-en. |

## Készletfrissítés

A növények adatait a Google Drive-táblázatban szerkeszd, a képeket az `assets/img/` mappába töltsd fel. Az Excel használatának részleteit alább találod.

## GitHub és közzététel

A forrásfájlok közvetlenül egy GitHub-repozitórium gyökerébe másolhatók. A kicsomagolt mappa **tartalmát** töltsd fel. Ha a választott webhely megfelel a GitHub Pages feltételeinek, a **Settings → Pages → Deploy from a branch → main → / (root)** beállítással publikálható. A címet ezután a Pages beállításainál mutatja a GitHub.

A GitHub Pages feltételei korlátozzák az online üzleti és az elsősorban kereskedelmi tranzakciókat kiszolgáló használatot. A rendelésfelvételt is tartalmazó üzleti oldal teljes verziójához használhatsz a GitHub-repozitóriumból telepítő, üzleti célú weboldalt engedő tárhelyet.

- GitHub Pages beállítás: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- GitHub Pages használati korlátai: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits


## Excel-alapú katalógus

A honlap a megosztott Google Drive-táblázatból olvas. Az a munkalap az adatforrás, amelynek fejlécében szerepel a `Magyar név`, `Kategória` és `Kép` oszlop. Egy sor egy növény. A további segédmunkalapokat figyelmen kívül hagyja.

A képeket az `assets/img/` mappába töltsd fel. A `Kép` oszlop lehet teljes útvonal, például `assets/img/kasvirag.jpg`, vagy fájlnév, például `kasvirag.jpg`. A fájlnév kis- és nagybetűi egyezzenek. Üres vagy hibás kép esetén Fotó hamarosan jelenik meg.

A szűrők az Excelből töltik fel az értékeket. A Szín a Virágszín oszlopra épül, a Virágzási időszak pedig a Virágzási idő kezdete és Virágzási idő vége közötti hónapokat tartalmazza. A menü szárazságtűrő csoportjai a Jó és Kiváló besorolásokat foglalják össze. Az ár, készlet és cserépméret hiányzó értékei Nincs megadva jelzést kapnak.

Az ÁSZF oldalon egyelőre a feltöltésre váró dokumentum jelzése található. A fejléc az assets/img/logo.jpg logót használja, amely a Virágműhely nyilvános Facebook-profilképének másolata.


Aktív adatforrás: https://docs.google.com/spreadsheets/d/1a70SaRj__mf-04p90CWJfDozJgLjAGuG/edit

Az oldal megnyitáskor tölti le az aktuális táblázatot. A megosztásnak bejelentkezés nélkül olvashatónak kell maradnia. A képek jelenleg a GitHubon vannak. Külső képekhez közvetlen, nyilvános HTTPS-kép-URL-t adj a Kép oszlopban. Egy Google Drive mappa neve és fájlnév önmagában nem közvetlen webes kép-URL. A Drive-os képfájlok megosztási linkjeit a képek átköltöztetésekor külön kell ellenőrizni.
