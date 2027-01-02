# Arkitektur for hjemmesiden

Denne tegning viser de komponenter, der leverer hjemmesiden for **Danmarks største cirkel**. Den lokale Cirkelator/Strava-integration er ikke vist som hovedkomponent i denne hjemmesideoversigt.

```mermaid
flowchart LR
    Browser["Browser<br/>Desktop eller mobil"]

    subgraph Dev["Udvikling"]
        Git["GitHub<br/>dev og main"]
        Local["Lokal Node-server<br/>node local/local.js<br/>localhost:8359"]
    end

    subgraph Host["Netlify"]
        CDN["Netlify hosting<br/>Statisk hjemmeside"]
        Build["npm run build<br/>netlify/build.mjs"]
        Forms["Netlify Forms<br/>team og zealand-team"]
    end

    subgraph Frontend["Statisk frontend i site/"]
        Home["index.html<br/>Forside"]
        Zealand["tilmelding-sjaelland.html<br/>Sjællands tilmelding"]
        App["app.js<br/>UI, sprog og formularlogik"]
        ZealandApp["tilmelding-sjaelland.js<br/>Særlig sjællandsformular"]
        Assets["CSS og billed/video-assets"]
        Data["route-data.js<br/>taste-data.js<br/>examples-data.js"]
    end

    External["Eksterne korttjenester<br/>Kortfliser og OpenStreetMap-data"]

    Git -->|"Push til dev eller main"| Build
    Build -->|"Build output"| CDN
    CDN -->|"main eller dev-preview"| Browser
    Local -->|"Lokalt statisk indhold"| Browser
    Git -->|"Pull og lokal udvikling"| Local

    Browser -->|"HTTP/HTML/CSS/JS"| CDN
    Browser -->|"HTTP/HTML/CSS/JS"| Local
    Browser -->|"POST formular"| Forms

    CDN --> Home
    CDN --> Zealand
    Home --> App
    Zealand --> ZealandApp
    App --> Assets
    ZealandApp --> Assets
    App --> Data
    ZealandApp --> Data
    Browser --> External
    App -->|"Data og animationer"| Browser
    ZealandApp -->|"Sjællandskort"| Browser
```

## Centrale flyde

1. GitHub `dev` bruges som udviklingsgren. Netlify kan publicere en prøveversion af siden.
2. GitHub `main` bruges som production-gren og publicerer den rigtige hjemmeside.
3. Browseren indlæser HTML, CSS, JavaScript, video, skrifttyper og rutedata fra Netlify eller den lokale server.
4. Forsiden tegner ruter og kort fra de genererede JavaScript-datafiler.
5. Tilmeldingsformularerne indsendes som Netlify Forms:
   - `team` på forsiden
   - `zealand-team` på Sjællands-siden
6. Brugeren kan skifte sprog. Valget gemmes i browserens `localStorage` og bruges af frontend-skripterne.
```
