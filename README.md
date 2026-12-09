# LEILA

Magyar nyelvű, mobilon is teljes értékű tanulóalkalmazás. HTML, CSS, vanilla JavaScript és helyben tárolt Bootstrap 5.3.3; nincs buildlépés vagy futásidejű csomagtelepítés.

## Indítás és deployment

A repository gyökérkönyvtárát kell statikus webhelyként kiszolgálni. Build parancs nem szükséges, a publikált könyvtár a gyökér (`.`). HTTPS-en az alkalmazás az első teljes betöltés után offline is újranyitható. Lokális teszthez például `python -m http.server 8080`, majd `http://localhost:8080`. A közvetlen fájlmegnyitásnál nincs service worker.

A deployment végleges URL-je még nem ismert. Élesítéskor az `index.html` fejléce egészítendő ki az adott oldal teljes HTTPS-címét tartalmazó `og:url` és canonical elemmel, az `og:image` és `twitter:image` relatív címét pedig az `assets/share.png` teljes publikus URL-jére kell állítani. Kitalált domain nincs a projektben. A megosztási PNG 1200 × 630 pixel, az alkalmazásikon 512 × 512 pixel.

Service worker: a `sw.js` `CACHE` verzióját kiadáskor növelni kell, ha a gyorsítótárazott fájlok változnak. Egy új változat a korábban nyitott lapok bezárását követő indításnál aktiválódik.

## Tartalom és működés

- **Tételek:** az 1. tétel a–d részei, teljes tananyag és 14 lépéses gyakorlás: párosítás, többválaszos feladat, szövegbevitel, hibajavítás, sorrendezés, vegyes ismétlés, saját példa és két szakaszos szóbeli felelet.
- **Szakdolgozat:** a megadott tartalomjegyzék, fejezetenkénti jegyzetek és saját készültségjelölések.
- A nyitott és szóbeli válaszok önellenőrzéssel zárulnak; nincs automatikus szövegértékelés vagy hangrögzítés.
- A haladás helyben, `localStorage`-ban tárolódik. Fájlba exportálható és másik eszközön betölthető. Betöltés előtt megerősítés szükséges. Automatikus szinkron, belépés, analitika és szerveroldali adattárolás nincs; Supabase-projektet nem módosít az alkalmazás.
- Hang és támogatott eszközön rezgés külön kapcsolható. A csökkentett mozgást kérő rendszerbeállítást tiszteletben tartja a felület.

Tartalomforrások: a rendelkezésre bocsátott `reviewed_book.json` első tétele (az `assets/material.js` őrzi), valamint a `Tartalomjegyzék.docx` tervezett szerkezete (az `assets/thesis.js` őrzi). A szakdolgozat vázlatához nincs kitalált kidolgozás.

## Ellenőrzés

`node tests/smoke.cjs` futtatja a böngészős ellenőrzést Playwrighttal és helyben telepített Chrome-mal. A Playwright csak fejlesztői ellenőrzéshez kell; az alkalmazásnak nincs Node.js-függősége. A teszt saját ideiglenes HTTP-szervert indít, végigjárja a 14 lépést, a hibás válaszokat, a mentést, a jegyzetelést, az offline újranyitást és a 320, 375, 390, 768, 1024, 1440 pixeles szélességeket. A képernyőképek a Gitből kizárt `tests/artifacts` mappába kerülnek.

Az ikon és a megosztási kép szerkeszthető SVG-forrása az `assets` mappában van. A PNG-k újragenerálása: `node tests/generate-assets.cjs` (ehhez fejlesztői eszközként Sharp szükséges).
