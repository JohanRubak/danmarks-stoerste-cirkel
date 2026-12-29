# Danmarks største cirkel

Hjemmesiden for cykelløbet, ruteværktøjet Cirkelator og den automatiske Strava-tekst.
Siden ligger på https://danmarksstoerstecirkel.dk.

## Sådan ændrer du noget

1. Lav en ny gren (branch) ud fra `main`, og ret i filerne. Det kan gøres direkte på github.com med blyanten øverst på en fil. Vælg "Create a new branch", når du gemmer.
2. Opret en pull request. Netlify laver en prøveudgave af siden og skriver linket i pull requesten.
3. Se prøveudgaven igennem, også på telefonen. Bed gerne en af de andre om at kigge med.
4. Tryk "Merge". Få minutter senere er ændringen på den rigtige side.

**Saml ændringerne, før du merger.** Netlifys gratis plan giver 300 point om måneden, og hver opdatering af den rigtige side koster 15. Er pointene brugt, lukker siden ned resten af måneden. Prøveudgaver er gratis.

## Hvor er hvad?

| Mappe eller fil | Indhold |
|---|---|
| `site/index.html` | Forsiden på dansk |
| `site/english.js` | Den engelske tekst. Husk at rette begge sprog |
| `site/config.js` | Kontaktadresse, starttid, tilmelding åben eller lukket |
| `site/styles.css` | Farver og udseende |
| `site/gpx/` | De ruter, folk kan hente |
| `site/cirkelator/` | Cirkelator. Tekster i `text.js`, indstillinger i `config.js`, ruteberegning i `core.js`, `scout.js` og `tour.js` |
| `strava/` | Den automatiske Strava-tekst og "Mine cirkler" |
| `netlify/src/` | Kobler `strava/` til Netlify |
| `local/` | Kører det hele på din egen computer |
| `tools/` | Tegner kort og højdeprofil igen, når en rute ændres |
| `test/` | Automatiske test |

`site/route-data.js`, `site/taste-data.js`, `site/examples-data.js` og `site/map/route-line.js` er lavet af programmerne i `tools/`. Ret dem ikke i hånden.

## Prøv siden på din egen computer

- **Windows:** Hent koden med "Code" og "Download ZIP", pak den ud, og dobbeltklik på `Start Cirkelator.cmd`.
- **Mac og Linux:** Installér [Node.js](https://nodejs.org) 22, og kør `node local/local.js`.

Åbn derefter http://localhost:8359/start.

Når du har ændret i Cirkelator eller Strava-delen: kør `npm ci` første gang og derefter `npm test`.

## Hemmeligheder

Strava-nøglerne står kun i Netlifys indstillinger. Læg aldrig nøgler, adgangskoder eller tilmeldinger her. Alle kan læse et offentligt repository, også det, der senere er slettet.

## Når en rute ændres

- Løbsruten: `python3 tools/build-route.py` og derefter `tools/build-gpx.py`. Ret selv antal kilometer grus i begge sprog og `routeScore` i `site/config.js`.
- Sjællands største cirkel: `node tools/build-taste.js`.

Øverst i hver fil står, hvilke filer den skal bruge.

## Tak til

Kortdata: OpenStreetMap-bidragydere, Overture Maps Foundation og Natural Earth. Baggrundskort: OpenFreeMap. Skrifttyper: Barlow Condensed og Public Sans (SIL Open Font License). Ikoner: Material Design Icons (Apache License 2.0).
