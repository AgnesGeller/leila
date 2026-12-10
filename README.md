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

A teljes gyűjtemény 60 tételt és 210 önálló részkérdést tartalmaz. Az eredeti számozás és a tényleges a–c vagy a–d jelölés megmarad; a felület teljes azonosítókat használ, például 1a, 1b, 12c. A számozott tételválasztóval és az előző/következő nyilakkal bármelyik rész szabadon olvasható, feladatteljesítés nélkül. A Tanulás menü olvasásra szolgál; a feladatok a külön Gyakorlás menüből indíthatók. Az a–d részek négy következetes pasztellszínt, a gyakorlás külön aranysárga felületet kapott.

Minden részkérdéshez nyolc lépés tartozik: magyarázat felismerése, szókiegészítés, példaválasztás, mondatépítés, saját válasz, kulcsszópárosítás, késleltetett visszahívás és hiányzó szó kiválasztása. A párosítás az adott részkérdés saját szavait használja. Minden feladat előtt külön „Mit csinálj?” útmutató jelenik meg. A saját szöveges válasz önellenőrzéssel zárul; nincs automatikus szövegértékelés vagy hangrögzítés. A bizonytalan feladattípusok külön rövid körben ismételhetők. A későbbi körök más szókiegészítéseket és válaszsorrendet adnak; az ismétlés javasolt ideje segítségigénynél 15 perc, önálló köröknél fokozatosan 1, 3, 7, majd 14 nap. Egy napon belüli ismétlések nem számítanak több önálló tanulási napnak. Egy lezárt kör önmagában nem jelent bizonyított tartós tudást. Az eredeti 14 lépéses vegyes kör kompatibilitási útvonala `#elso-kor`; az ottani régi haladást megőrizzük.

A Szakdolgozat rész a megadott, 40 oldalra tervezett tartalomjegyzéket, saját jegyzeteket és készültségjelöléseket tartalmazza. A még meg nem írt dolgozathoz nincsenek kitalált eredmények.

Források: a rendelkezésre bocsátott teljes `reviewed_book.json` az `assets/material.js` fájlban, valamint a `Tartalomjegyzék.docx` szerkezete az `assets/thesis.js` fájlban. A tananyag gépi összehasonlítással változatlanul egyezik az eredetivel. Újraimportálás: `node scripts/import-material.cjs` után argumentumként a forrásfájl elérési útja.

## Tanári oldal és használati idő

Áginál a felső menüben külön Tanári nézet nyílik. Itt a mai, az aktuális hét és hónap aktív tanulási ideje, feladatlezárásai és újrapróbálásai, napi bontás és a 14 lépés állapota látható. A nap- és időszakhatárok budapesti idő szerint számítódnak. A tanulói nézet ugyanazt a tananyagot és az utolsó szinkronizált állapotot mutatja; ez nem képernyőközvetítés.

Csak a látható, fókuszban lévő tanulói lap aktív idejét számoljuk. Egy perc művelet nélküli idő után a mérés szünetel. Az ugyanabban a böngészőben nyitott lapok időmérését rövid helyi foglalás hangolja össze. Ági nézete nem növeli Leila használati idejét, és nem írhatja át a szerveren Leila előrehaladását. Ági saját gyakorlása külön, a saját fiókjában mentődik; a háttérszinkron nem állítja vissza Leila állapotára. A tanári összesítő mindig Leila külön haladását mutatja. A közös szakdolgozati jegyzetek mindkét hozzáféréssel szerkeszthetők. Leila felületén nincs tanári vagy tanulói nézetváltó felirat.

A résztvevők a közös használatról külön egyeztetnek; Leila felületén nincs Ágira, megtekintésre vagy megfigyelésre emlékeztető sáv és jelenlétjelzés. A mérés előtti használatot nem becsüljük meg. Az események legfeljebb 180 napig maradnak meg, a statisztika az utolsó 90 napból kérhető le. A tanári összesítő az összes tétel gyakorolt részeit és utolsó saját válaszait is megmutatja.

## Szinkron és biztonság

A KAP Supabase-projektben kizárólag új `leila_` táblák, saját `leila_sync_operation` művelet és saját `leila-sync` Edge Function szolgálja az alkalmazást. A meglévő KAP-táblák, hitelesítési beállítások és más alkalmazások működése nem módosul.

A táblákon RLS működik, a nyilvános és bejelentkezett általános API-szerepeknek nincs közvetlen hozzáférésük. A művelet csak szolgáltatásoldalról hívható; minden adatlekérés és módosítás ellenőrzi a külön eszközazonosítót és a titkos hozzáférési kulcsot. A szolgáltatási kulcs kizárólag a szerver környezeti változójából érhető el. Nem kerül frontendbe vagy Gitbe. A PIN-ek inicializálása külön, védett adminisztrátori művelet; a sémafájl nem tartalmaz fiókjelszavakat vagy hashértékeket.

A haladás és jegyzetek automatikusan szinkronizálódnak; a hang, rezgés, megjelenés és kiválasztott olvasási hely eszközönként külön marad. A részkérdésenkénti haladást a `courses` mező őrzi. Régebbi kliensből érkező mentés sem törli az általa nem ismert új mezőket. A változtatások rövid késleltetés után feltöltődnek, a látható lapok 10 másodpercenként ellenőrzik a közös állapotot. Kapcsolat nélkül a helyi mentés használható; az időmérési események később, egyedi azonosítóval töltődnek fel, ismételt kérésnél sem számítanak kétszer.

Párhuzamos módosításnál verzióellenőrzés akadályozza meg a csendes felülírást. Eltérő mentéseknél a Beállításokban mindkét változat fájlba menthető, majd kiválasztható a folytatáshoz használt változat. A böngészőadatok törlése a még fel nem töltött helyi változtatásokat elveszítheti. Fontos jegyzetekről a Mentés fájlba gombbal külön biztonsági másolat készíthető.

Séma: `supabase/leila-schema.sql`. Végpont: `supabase/functions/leila-sync/index.ts`. A sémafájl az új LEILA-struktúra leírása; már létező éles táblákon nem futtatandó újra ellenőrzés nélkül.

## Hang, sötét mód és térbeli mozgások

A hang, a finom térbeli mozgások és a támogatott készülékeken a rezgés alapból bekapcsolt. A Beállításokban külön kikapcsolhatók, a választás megmarad. Az új alapértékek az első frissítéskor egyszer érvényesülnek; a későbbi saját beállításokat megőrizzük. A hang csak felhasználói művelet után szólalhat meg. A rezgést például nem minden iPhone-böngésző támogatja.

A világos megjelenés barackos és rózsaszín alapszíneket használ. A címek Allura kézírásos betűtípussal jelennek meg, a tananyagszöveg jól olvasható marad. A betűfájl helyben van az `assets/fonts` mappában, saját OFL-licencével; a magyar ékezetes karaktereket ellenőriztük.

Rövid perspektivikus lapváltások, térben forduló szívecskék, finoman mozduló arany rajz és gombvisszajelzések készülnek CSS-sel. Olvasás közben nyugodtan marad a tananyag. A rendszer csökkentett mozgás beállítása mindig elsőbbséget élvez. A sötét mód a tananyagra, jegyzetekre, űrlapokra, tanári táblázatokra és párbeszédablakokra is vonatkozik. A szakdolgozat fejezeteinél rendes lefelé mutató nyíl jelzi a kinyithatóságot, nyitott állapotban felfelé mutat.

## Frissítés és telepítés

A **Frissítés** mindig a görgetéskor is látható felső menüben van. Ugyanitt található a belépés után látható **Kilépés** gomb. Mentési kísérlet után a frissítés hálózaton ellenőrzi a változatot, visszajelzést ad és újratölti az oldalt. Hálózati hibánál visszaenged a megnyitott alkalmazásba. A frissítés nem törli a belépést vagy a helyi adatokat.

A **Telepítés** gomb a böngésző valódi alkalmazástelepítőjét indítja: elsőként a támogatott közvetlen telepítési API-val, egyébként a böngésző telepítési ajánlatával. Nem tölt le HTML indítófájlt. A böngésző jóváhagyása szükséges. Nem támogatott környezetben rövid útmutató jelenik meg; iPhone-on a Safari Megosztás → Főképernyőhöz adás használható. Sikeres telepítés után a gomb eltűnik. Elutasítás vagy hiba esetén megmarad. A böngésző a későbbi eltávolítást nem mindig jelzi.

A **Beállítások** felirat mellett fogaskerék ikon van. A panel más menüpontra váltáskor, kívülre kattintva, Escape-pel vagy a Bezárás gombbal bezáródik.

Az offline gyorsítótár verziója a `sw.js` `CACHE` értéke; kiadáskor növelendő. Új változat csak sikeres előkészítés után aktiválódik. Online a hálózati változatot kérjük, offline a gyorsítótárat használjuk. Ha az első kiadás régi gyorsítótára miatt még nem látható a műveletsáv, egyszer `Ctrl+F5`-tel érdemes újratölteni. A helyi tárhelyet ne töröld a jegyzetek miatt.

## Ellenőrzés és képfájlok

`node tests/smoke.cjs`: Playwright és helyi Chrome használatával a teljes 14 lépés, mentés, folytatás, offline újranyitás, témák, mozgás, telepítési események, frissítés, tanári nézet, valamint 320–1440 pixeles szélességek ellenőrzése. A felületi teszt szimulált végponttal dolgozik.

`node tests/material.cjs` és opcionálisan utána a forrásfájl elérési útja: mind a 210 részkérdés, az 1680 feladatlépés és több körváltozat ellenőrzése, pontos forrásegyezés, egyértelmű válaszok és ismétlési ütemezés. `node tests/courses-ui.cjs`: teljes önálló körök, hibajavítás, célzott ismétlés, ellenőrzött szóválasztás, szabad oda-vissza olvasás, színek, számozott választó, beállításpanel bezáródása, offline újranyitás és mind az 1680 feladatnézet megjelenítése 320 pixeles mobilméreten, további reszponzív ellenőrzéssel 1440 pixelig.

`node tests/api.cjs`: a valódi végpont ellenőrzése kizárólag elkülönített tesztfiókokkal. A hozzáférést a `LEILA_TEST_EMAIL`, `LEILA_TEST_MANAGER_PIN` és `LEILA_TEST_STUDENT_PIN` környezeti változó adja; valódi felhasználói adatokat nem szabad tesztcélra átírni. A teszt ellenőrzi a jogosultságokat, a hibás kulcsot, a szinkront, verzióütközést, időmérési események ismétlésbiztosságát és a kijelentkezés utáni hozzáférés-visszavonást.

A fejlesztői teszteszközök nem futásidejű alkalmazásfüggőségek. Képernyőképek: a Gitből kizárt `tests/artifacts` mappa. Az ikonok és a megosztási kép SVG-forrásai az `assets` mappában találhatók; a PNG-k újragenerálása `node tests/generate-assets.cjs` paranccsal lehetséges, fejlesztői Sharp eszközzel.

Mindkét tételválasztóban mind a 60 szám látható, kereső nélkül. Kiválasztás után csak egy tétel és annak részkérdései jelennek meg. Az Összes tétel gomb visszavisz a választóhoz. A Gyakorlás menüben teljes kör vagy egyetlen feladatforma indítható. A megkezdett kör külön folytatható.

A felső menüben külön **Tanulás** és **Gyakorlás** található, saját számozott választóval. A tanulás kizárólag olvasásra szolgál. A gyakorlásnál a tétel és részkérdés kiválasztása után indítható egy feladatforma vagy teljes kör; a korábbi kör folytatható. Tételnyitáskor a lap azonnal az elején jelenik meg, beúszás és késleltetett automatikus görgetés nélkül.

A Gyakorlásban a tételszám és a részkérdés kiválasztása után kipipálhatók a feladatformák. Az Indítás csak a kijelölt formákat nyitja meg; a Mind a nyolc jelölés teljes kört választ. Az Előző/Következő nyíllal megoldás nélkül is lehet lapozni, a beírt válaszok megmaradnak. A kör csak az összes kijelölt feladat teljesítése után zárható le; teljes körnek mind a nyolc forma számít. A Feladatformák gomb a választóhoz, az Összes tétel a tételszámokhoz visz vissza.

Gyakorlás közben az Ugrás másik feladatra választó közvetlenül is megnyit bármelyik feladatformát. A Puska – tétel olvasása lenyitható doboz az aktuális részkérdés forrás szerinti magyarázatát, kulcsszavait, példáját és válaszát mutatja. A doboz külön görgethető, a feladat közben is megoldható.

A telepítés explicit LEILA-manifest URL-t és azonosítót ad át a böngészőnek. Az API sikeres visszatérése önmagában nem rejti el a gombot: telepítési esemény vagy azonosító szerint ellenőrzött saját app szükséges. A régi, téves telepítési jelölést a program törli; a tanulási adatokat nem módosítja. A böngésző saját Open in app gombját más, korábban telepített, tág hatókörű alkalmazás is befolyásolhatja; a LEILA saját Telepítés gombja a konkrét manifestet célozza.

`node tests/install.cjs`: a Chrome által feldolgozott manifest, explicit telepítési cél, korábbi téves jelölés helyreállítása, más app jelenléte, puszta appmegnyitás, megszakítás, saját telepítés igazolása és eltávolítás ellenőrzése. A telepítési API-válaszokat a teszt szimulálja; az operációs rendszerbe nem telepít tesztalkalmazást.

A korábbi szóbeli önellenőrzés helyén hiányzó szó kiválasztása szerepel: a program ellenőrzi a választ. A feladatváltó mind a nyolc formát felkínálja akkor is, ha induláskor csak egyet jelöltél ki. Az újonnan választott forma az aktuális körhöz kerül, a megkezdett válaszok megmaradnak. A manifest azonosítója `/leila/`; a relatív `./` értéket a Chrome az origin gyökerére oldotta fel. A teszt a Chrome ténylegesen feldolgozott `manifest.id` értékét is ellenőrzi.

A háttérszinkron a bejövő mentést az aktuális adatmodellel normalizálja az összehasonlítás előtt. A gyakorlásválasztó megnyitása nem hoz létre üres haladási bejegyzést. Így egy változatlan vagy régebbi formátumú mentés beolvasása nem rajzolja újra a pipálós választót és nem törli a még el nem indított kijelölést.

A tananyag ellenőrző kérdésének nyitott állapota részkérdésenként megmarad egy háttérfrissítés során is. Az ismétlődő folytatási feliratot eltávolítottuk. Feladatindításkor és feladatváltáskor a választó és az útmutató eleje a rögzített menü alá kerül, asztali kijelzőn is.

Az Összes tétel gomb a menü alatt rögzítve marad olvasás és gyakorlás közben is. A rögzítés a menü tényleges magasságát követi mobilon és nagyított asztali nézetben.
