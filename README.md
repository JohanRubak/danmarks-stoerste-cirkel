# Danmarks største cirkel

Hjemmesiden for cykelløbet, ruteværktøjet Cirkelator og den automatiske Strava-tekst.
Siden ligger på https://danmarksstoerstecirkel.dk.

Se [ARKITEKTUR.md](ARKITEKTUR.md) for en oversigt over hjemmesidens komponenter og dataflow.

## De to grene

- **`main`** er den rigtige side. Netlify lægger den på danmarksstoerstecirkel.dk, hver gang den ændres.
- **`dev`** er der, hvor vi arbejder. Den har sin egen prøveadresse: https://dev--danmarksstoerstecirkel.netlify.app

## Sådan ændrer du noget

1. Vælg grenen `dev`, og ret i filerne. Det kan gøres direkte på github.com med blyanten øverst på en fil.
2. Gem ("Commit changes"). Lidt efter kan du se ændringen på prøveadressen. Tjek den også på telefonen.
3. Når det skal på den rigtige side: lav en pull request fra `dev` til `main`, lad gerne en af de andre kigge, og tryk "Merge". Vælg "Create a merge commit", ikke "Squash", og slet ikke `dev` bagefter.

Træk aldrig filer ind i Netlify med hånden. Siden bygges kun herfra, og den næste opdatering ville overskrive dem.

Strava-forbindelsen er slået fra på prøveadressen, så den ikke kan røre folks rigtige forbindelser.

**Saml ændringerne, før I merger til `main`.** Netlifys gratis plan giver 300 point om måneden, og hver opdatering af den rigtige side koster 15. Er pointene brugt, lukker siden ned resten af måneden. Opdateringer af `dev` er gratis, men besøg på siden bruger også point.

## Hvor er hvad?

| Mappe eller fil | Indhold |
|---|---|
| `site/index.html` | Forsiden på dansk |
| `site/english.js` | Den engelske tekst. Husk at rette begge sprog |
| `site/config.js` | Kontaktadresse, starttid, tilmelding åben eller lukket |
| `site/tilmelding-sjaelland.html` | Tilmelding til Sjællands største cirkel. Teksterne står i `tilmelding-sjaelland.js` |
| `site/privatliv.html` | Privatlivsteksten på begge sprog |
| `site/signup.js` | Selve tilmeldingen, fælles for løbet og Sjælland |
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

## Tilmeldinger

Tilmeldingerne gemmes i Netlify under **Forms**, med en række for hver rytter: `team` er løbet, og `zealand-team` er Sjællands største cirkel. De kan hentes som CSV. "Form detection" skal være slået til samme sted, og det virker først fra den næste opdatering af siden. Kig også under spam en gang imellem. Luk en tilmelding med `signup` eller `tasteSignup` i `site/config.js`.

Når en tilmelding er gemt, sender `netlify/src/signup-mail.js` en bekræftelse til rytteren og en kort besked til jer selv, uden oplysninger om hvem. Begge sendes fra jeres Gmail og kun på den rigtige side. Det kræver en app-adgangskode fra Google i `GMAIL_APP_PASSWORD` i Netlify. Uden den sendes der ingen mails, men tilmeldingerne gemmes stadig. Skifter I adgangskode til Gmail, skal I lave en ny. Ligger en tilmelding i Netlifys spam, sendes der ingen mails. Slå ikke Netlifys egne mailbeskeder til, for de indeholder alt, også nødkontakter.

Det har vi lovet i `site/privatliv.html`, og det skal gøres i hånden i Netlify, i alle CSV-filer og i Gmail, også under sendte mails:

- Nødkontakter slettes senest 30 dage efter løbet eller turen. For Sjælland er det den 24. maj 2027, og for løbet den 26. oktober 2027.
- Resten slettes senest et år efter. For Sjælland er det den 24. april 2028, og for løbet den 26. september 2028.
- På startlisten står der "Anonym" ved alle, hvor `start_list_consent` ikke er `Yes`.

## Når en rute ændres

- Løbsruten: `python3 tools/build-route.py` og derefter `tools/build-gpx.py`. Ret selv antal kilometer grus i begge sprog og `routeScore` i `site/config.js`.
- Sjællands største cirkel: `node tools/build-taste.js`.

Øverst i hver fil står, hvilke filer den skal bruge.

## Tak til

Kortdata: OpenStreetMap-bidragydere, Overture Maps Foundation og Natural Earth. Baggrundskort: OpenFreeMap. Skrifttyper: Barlow Condensed og Public Sans (SIL Open Font License). Ikoner: Material Design Icons (Apache License 2.0).
