# Google-oldali rendelésrögzítés

A külön Rendelési tételek munkalap az alábbi táblázatban kap helyet.
https://docs.google.com/spreadsheets/d/1WjywJ7HH74pF7l_0gvdtPZB97mKfiBQLvZI1W7Gio1g/edit

## Beállítás a tulajdonos Google-fiókjában

1. Nyisd meg a rendelési táblázatot, majd Bővítmények → Apps Script.
2. A Code.gs tartalmát másold a kódszerkesztőbe.
3. Állítsd a projekt időzónáját Europe/Budapest értékre. Az appsscript.json tartalmazza a használt hatóköröket.
4. Futtasd az initializeOrders függvényt. Ez létrehozza és ellenőrzi a Rendelési tételek munkalapot. A Google-fiók engedélyező képernyőjét a tulajdonosnak kell jóváhagynia.
5. Telepítés → Új telepítés → Webalkalmazás. Végrehajtó a tulajdonos, hozzáférés Bárki. A táblázatot magát ne tedd nyilvánossá. Másold ki az /exec végű címet.
6. Az assets/js/checkout-config.js endpoint mezőjébe kerüljön ez a cím. A GLS 3,1 kg alatti díjának beállítása a kliens és a szerver konfigurációjában egyezzen.
7. Kitöltött növényárakkal végezz teljes próbarendelést, ellenőrizd a sorokat, az összegeket és ugyanannak a kérésnek az ismétlését. Az utánvétdíj a szállítási tétel árában szerepel.
8. Új szerverkód mentése után a Webalkalmazás telepítésénél új verziót is ki kell választani.

A növényadatbázisban a Cikkszám legyen egyedi. Üres cikkszám esetén a tudományos névből, teljes megnevezésből, magyar névből, cserépméretből és kategóriából áll össze az azonosító. Ezek változása esetén a korábban kosárba tett növényt újra ki kell választani.

A Csomagsúly kg oszlop egy becsomagolt növény szállítási tömegét tartalmazza, kg-ban. A GLS-súlysávot a teljes darabszám alapján, felfelé egy tized kg-ra kerekítve választja ki. A 15 kg feletti rendelésekhez külön egyeztetés kell. Az árakat, tömeget és a megadott készletet a szerver az aktuális katalógusból ellenőrzi. Ez a folyamat a készlet értékét nem csökkenti, és készletfoglalást nem hoz létre.

A kosár csak növényazonosítókat és darabszámokat tárol a böngészőben. A kapcsolattartási és címadatokat a rendelés gomb megnyomásakor küldi a Google-oldali rögzítőnek.

A kért 14 oszlop után egy Megrendelés azonosító technikai oszlop szerepel. Ez fogja össze egy rendelés tételeit, és segít megelőzni az ismételt küldésből származó duplikációt. A személyes adatok és a fizetési mód minden tételsorban megismétlődnek.
