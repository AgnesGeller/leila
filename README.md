# LEILA

Személyes, magyar nyelvű tanulóalkalmazás Leilának és Áginak. HTML, CSS, vanilla JavaScript és helyben tárolt Bootstrap 5.3.3; nincs keretrendszer, buildlépés vagy böngészőoldali csomagtelepítés.

## Megnyitás és közzététel

Éles cím: **https://agnesgeller.github.io/leila/**. A GitHub Pages a `main` ág gyökeréből szolgálja ki az oldalt. A közvetlen link Chrome-ban, Edge-ben és mobilböngészőben is megnyitható. Ha a csevegőalkalmazás megnyitógombja nem működik, a címet a böngésző címsorába lehet másolni.

Statikus tárhelyen a publikált könyvtár a gyökér (`.`), buildparancs nem kell. Helyben például `python -m http.server 8080`, majd `http://localhost:8080`. Az offline induláshoz HTTPS vagy localhost és egy első sikeres teljes betöltés szükséges. A közvetlen fájlmegnyitás nem támogatja a háttérben futó gyorsítótár-kezelőt.

A megosztási metaadatok a fenti publikus címre mutatnak. Költözéskor az `index.html` canonical, `og:url`, `og:image` és `twitter:image` címeit, illetve a szerveroldali engedélyezett eredetet módosítani kell.

## Belépés és nézetek

Az első belépéskor névválasztás és hatjegyű PIN szükséges. Az e-mail-cím csak szerveroldali fiókadat, a felületen nem jelenik meg. Ági hozzáférése tanári és tanulói nézetet is ad; Leiláé tanulói nézetet. A PIN-ek nincsenek a kódban vagy a Gitben: a szerver bcrypt-hasheket tárol. Öt hibás próbálkozás után a fiók belépése 15 percre zárolódik, és további szerveroldali kéréskorlátozás is működik.

A böngésző a sikeres belépés után véletlenszerű, visszavonható eszközhozzáférést jegyez meg, nem a PIN-t. Ugyanebben a böngészőben később nem szükséges újra belépni. Kijelentkezés vagy a böngészőadatok törlése után új belépés szükséges. A telepített alkalmazás tárhelykezelése böngészőfüggő; az operációs rendszer által külön kezelt tárhely új belépést igényelhet.

## Tananyag és gyakorlás

A Tételek nézet mindig a tananyaggal indul. Az 1. tétel a–d részei teljes szöveggel, kulcsszavakkal és példákkal olvashatók. A „Jöhet a gyakorlás” gomb indítja a 14 lépéses tanulási kört. Minden feladat előtt külön „Mit csinálj?” útmutató magyarázza el a válaszadás módját és a következő gomb használatát. A rövid ráhangoló magyarázat után egyetlen gomb indítja a párosítást; nincs külön sikerüzeneten átvezető lépés. Később a mentett lépésnél lehet folytatni.

Párosítás, többválaszos feladat, szövegbevitel, hibajavítás, sorrendezés, képes párosítás, vegyes ismétlés, saját példa és két szakaszos szóbeli felelet váltja egymást. A nyitott és szóbeli válaszok önellenőrzéssel zárulnak; nincs automatikus szövegértékelés vagy hangrögzítés. Egy lezárt kör önmagában nem jelent bizonyított tartós tudást.

A Szakdolgozat rész a megadott, 40 oldalra tervezett tartalomjegyzéket, saját jegyzeteket és készültségjelöléseket tartalmazza. A még meg nem írt dolgozathoz nincsenek kitalált eredmények.

Források: a rendelkezésre bocsátott `reviewed_book.json` első tétele az `assets/material.js` fájlban, valamint a `Tartalomjegyzék.docx` szerkezete az `assets/thesis.js` fájlban.

## Tanári oldal és használati idő

Áginál a felső menüben külön Tanári nézet nyílik. Itt a mai, az aktuális hét és hónap aktív tanulási ideje, feladatlezárásai és újrapróbálásai, napi bontás és a 14 lépés állapota látható. A nap- és időszakhatárok budapesti idő szerint számítódnak. A tanulói nézet ugyanazt a tananyagot és az utolsó szinkronizált állapotot mutatja; ez nem képernyőközvetítés.

Csak a látható, fókuszban lévő tanulói lap aktív idejét számoljuk. Egy perc művelet nélküli idő után a mérés szünetel. Az ugyanabban a böngészőben nyitott lapok időmérését rövid helyi foglalás hangolja össze. Ági nézete nem növeli Leila használati idejét, és nem írhatja át a szerveren Leila előrehaladását. Ági saját gyakorlása külön, a saját fiókjában mentődik; a háttérszinkron nem állítja vissza Leila állapotára. A tanári összesítő mindig Leila külön haladását mutatja. A közös szakdolgozati jegyzetek mindkét hozzáféréssel szerkeszthetők. Leila felületén nincs tanári vagy tanulói nézetváltó felirat.

Leila számára jól látható a haladás, a jegyzetek és az aktív idő megosztásáról szóló tájékoztatás. Arról nincs megtekintési értesítés vagy jelenlétjelzés, hogy Ági mikor ellenőrzi a tanári oldalt. A mérés előtti használatot nem becsüljük meg. Az események legfeljebb 180 napig maradnak meg, a statisztika az utolsó 90 napból kérhető le.

## Szinkron és biztonság

A KAP Supabase-projektben kizárólag új `leila_` táblák, saját `leila_sync_operation` művelet és saját `leila-sync` Edge Function szolgálja az alkalmazást. A meglévő KAP-táblák, hitelesítési beállítások és más alkalmazások működése nem módosul.

A táblákon RLS működik, a nyilvános és bejelentkezett általános API-szerepeknek nincs közvetlen hozzáférésük. A művelet csak szolgáltatásoldalról hívható; minden adatlekérés és módosítás ellenőrzi a külön eszközazonosítót és a titkos hozzáférési kulcsot. A szolgáltatási kulcs kizárólag a szerver környezeti változójából érhető el. Nem kerül frontendbe vagy Gitbe. A PIN-ek inicializálása külön, védett adminisztrátori művelet; a sémafájl nem tartalmaz fiókjelszavakat vagy hashértékeket.

A haladás és jegyzetek automatikusan szinkronizálódnak; a hang, rezgés és megjelenés eszközönként külön marad. A változtatások rövid késleltetés után feltöltődnek, a látható lapok 10 másodpercenként ellenőrzik a közös állapotot. Kapcsolat nélkül a helyi mentés használható; az időmérési események később, egyedi azonosítóval töltődnek fel, ismételt kérésnél sem számítanak kétszer.

Párhuzamos módosításnál verzióellenőrzés akadályozza meg a csendes felülírást. Eltérő mentéseknél a Beállításokban mindkét változat fájlba menthető, majd kiválasztható a folytatáshoz használt változat. A böngészőadatok törlése a még fel nem töltött helyi változtatásokat elveszítheti. Fontos jegyzetekről a Mentés fájlba gombbal külön biztonsági másolat készíthető.

Séma: `supabase/leila-schema.sql`. Végpont: `supabase/functions/leila-sync/index.ts`. A sémafájl az új LEILA-struktúra leírása; már létező éles táblákon nem futtatandó újra ellenőrzés nélkül.

## Hang, sötét mód és térbeli mozgások

A hang, a finom térbeli mozgások és a támogatott készülékeken a rezgés alapból bekapcsolt. A Beállításokban külön kikapcsolhatók, a választás megmarad. Az új alapértékek az első frissítéskor egyszer érvényesülnek; a későbbi saját beállításokat megőrizzük. A hang csak felhasználói művelet után szólalhat meg. A rezgést például nem minden iPhone-böngésző támogatja.

A világos megjelenés barackos és rózsaszín alapszíneket használ. A címek Allura kézírásos betűtípussal jelennek meg, a tananyagszöveg jól olvasható marad. A betűfájl helyben van az `assets/fonts` mappában, saját OFL-licencével; a magyar ékezetes karaktereket ellenőriztük.

Rövid perspektivikus lapváltások, térben forduló szívecskék, finoman mozduló arany rajz és gombvisszajelzések készülnek CSS-sel. Olvasás közben nyugodtan marad a tananyag. A rendszer csökkentett mozgás beállítása mindig elsőbbséget élvez. A sötét mód a tananyagra, jegyzetekre, űrlapokra, tanári táblázatokra és párbeszédablakokra is vonatkozik. A szakdolgozat fejezeteinél rendes lefelé mutató nyíl jelzi a kinyithatóságot, nyitott állapotban felfelé mutat.

## Frissítés és telepítés

A **Frissítés** mindig a görgetéskor is látható felső menüben van. Ugyanitt található a belépés után látható **Kilépés** gomb. Mentési kísérlet után a frissítés hálózaton ellenőrzi a változatot, visszajelzést ad és újratölti az oldalt. Hálózati hibánál visszaenged a megnyitott alkalmazásba. A frissítés nem törli a belépést vagy a helyi adatokat.

A **Telepítés** gomb szintén a felső menüben van. Támogatott böngészőben a telepítési ablakot nyitja meg; egyébként az eszközhöz illő útmutatót mutatja. iPhone-on és iPaden a Safari megosztási menüjében a Főképernyőhöz adás használható. A gomb igazolt telepítési esemény vagy önálló alkalmazásablakban történő megnyitás után eltűnik. Az útmutató megnyitását és az elutasítást nem tekintjük telepítésnek. A böngészők a későbbi eltávolítást nem mindenhol jelzik.

Az offline gyorsítótár verziója a `sw.js` `CACHE` értéke; kiadáskor növelendő. Új változat csak sikeres előkészítés után aktiválódik. Online a hálózati változatot kérjük, offline a gyorsítótárat használjuk. Ha az első kiadás régi gyorsítótára miatt még nem látható a műveletsáv, egyszer `Ctrl+F5`-tel érdemes újratölteni. A helyi tárhelyet ne töröld a jegyzetek miatt.

## Ellenőrzés és képfájlok

`node tests/smoke.cjs`: Playwright és helyi Chrome használatával a teljes 14 lépés, mentés, folytatás, offline újranyitás, témák, mozgás, telepítési események, frissítés, tanári nézet, valamint 320–1440 pixeles szélességek ellenőrzése. A felületi teszt szimulált végponttal dolgozik.

`node tests/api.cjs`: a valódi végpont ellenőrzése kizárólag elkülönített tesztfiókokkal. A hozzáférést a `LEILA_TEST_EMAIL`, `LEILA_TEST_MANAGER_PIN` és `LEILA_TEST_STUDENT_PIN` környezeti változó adja; valódi felhasználói adatokat nem szabad tesztcélra átírni. A teszt ellenőrzi a jogosultságokat, a hibás kulcsot, a szinkront, verzióütközést, időmérési események ismétlésbiztosságát és a kijelentkezés utáni hozzáférés-visszavonást.

A fejlesztői teszteszközök nem futásidejű alkalmazásfüggőségek. Képernyőképek: a Gitből kizárt `tests/artifacts` mappa. Az ikonok és a megosztási kép SVG-forrásai az `assets` mappában találhatók; a PNG-k újragenerálása `node tests/generate-assets.cjs` paranccsal lehetséges, fejlesztői Sharp eszközzel.
