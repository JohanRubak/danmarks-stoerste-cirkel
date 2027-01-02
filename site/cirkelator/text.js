// All words, in English and Danish.
const TEXT = {
  en: {
    other: 'Dansk', lead: 'Pick a place and a size. End up exactly where you started.',
    tabMake: 'Make a circle', tabScore: 'Score a ride', tabMine: 'My circles',
    mineInfo: 'Your rides from Strava, with their score and a picture you can add to the activity.',
    where: 'Start and finish', find: 'Find', here: 'Near me', tapMap: 'Or tap the map.', ph: 'Town or address',
    askHead: 'Make a new circle?', askText: km => `Your finished route of ${km} km disappears. Download it first if you want to keep it.`, askNo: 'Keep the route', askYes: 'Yes, make a new one',
    sport: 'Activity', sports: { bike: 'Bike', road: 'Road bike', gravel: 'Gravel', run: 'Run', hike: 'Hike', back: 'Backcountry ski', xc: 'XC ski' },
    length: 'Length', diameter: 'Diameter, about', slider: 'Size of the circle', go: 'Make my circle',
    drop: 'Choose your GPX or TCX file', dropSub: 'Exported from Strava, Garmin Connect or your watch', private: 'The file is read on your own device and is not uploaded.',
    gpx: 'Download GPX', share: 'Share', copy: 'Copy', again: 'Bigger goal', pic: 'Get picture', copied: 'Copied', linkCopied: 'Link copied',
    capPlan: 'Paste this on Strava when you finish', capRide: 'Your Strava description',
    facts: { len: 'Length', dia: 'Diameter', pi: 'Your π', up: 'Climb' },
    con: { openMine: 'Open My circles', soon: ['Automatic on Strava', 'Soon you can connect Cirkelator and Strava. Then your new activities get the text by themselves.'], open: ['Or let it happen by itself', 'Connect Strava once. Then all your new activities get the text by themselves, and you find your pictures in My circles.'], on: ['Connected to Strava', 'New activities get the text by themselves. Find your pictures in My circles.'], privacy: 'Privacy' },
    howTitle: 'Get it onto Strava or Garmin',
    how: ['Garmin on a phone: open the downloaded file and choose Garmin Connect, then send the course to your watch.', 'Garmin on a computer: in Garmin Connect, open Training, Courses, Import.', 'Strava on a computer: Dashboard, My Routes, Create New Route, then the upload button.', 'After the activity: paste the text above as the description and add the picture. To get the real score, export the activity as GPX and use “Score a ride”.'],
    scoreInfo: 'Circularity shows how close your route is to the circle that fits it best. Say it is 10 km from the centre of the circle to its edge. If your route is typically 1.2 km off the circle, you get 50%. If it is 2.4 km off, you get 25%. One big detour costs more than many small ones. The red marks on the map show where you are close. A perfect circle is 100%, a square is 50%, a triangle is 20% and there-and-back is 0%.',
    safety: 'The route is drawn by a computer that has never been there. Check it before you go, follow signs and respect private land.',
    privacy: 'No account and no tracking by us. Your start point is sent to the map, search and route services: OpenFreeMap, Nominatim, BRouter and Valhalla (FOSSGIS), with data from OpenStreetMap.',
    warnBack: 'This follows summer trails and knows nothing about snow, avalanches or closures. Check the avalanche bulletin and plan the terrain yourself.',
    warnXc: 'This follows paths and forest roads, not groomed tracks. Check that there is snow and that skiing is allowed.',
    warnSea: 'Part of the circle was in water or out of reach, so the route goes round it.', warnLen: 'This was as close to your distance as the roads allowed.',
    far: (race, most) => `The slider ends at ${race} km, the length of Danmarks største cirkel. For a longer circle, type the length yourself, up to ${most} km.`,
    long: s => `A circle this long takes about ${s < 90 ? s + ' seconds' : Math.round(s / 60 * 2) / 2 + ' minutes'}. Keep the page open.`, laying: p => `Laying the route around the circle: ${p}%`, warnWet: 'Water or missing roads got in the way of a rounder circle. Another start may give a better one.', warnLong: 'A route this long is made from the map alone. Check borders, tunnels and closed roads before you go.', errSea: 'There is too much water around here for a circle this long. Try a shorter one, or start further inland.',
    working: 'Trying several circles and keeping the roundest…', trying: k => `Looking for a good direction, attempt ${k}…`, better: p => `${p}% round. Trying to make it rounder…`, enough: 'Round enough', queue: 'The first route service is busy. Asking another one…', finding: 'Searching…', noHit: 'Found nothing by that name. Try another spelling or tap the map.', noGeo: 'Your location is not available. Search or tap the map instead.',
    errStart: 'There is no usable road or path at the start. Move the start a little.', errNone: 'No loop could be made here. Try another start, direction or distance.', errNet: 'The route service did not answer. Wait a moment and try again.', errFile: 'No track found in that file. It has to be a GPX or TCX file with GPS points.', errKm: m => `Choose between 1 and ${m} km.`,
    verdicts: [[90, 'Giotto would like a word.'], [78, 'Suspiciously round.'], [65, 'Round if you squint.'], [50, 'A circle with opinions.'], [28, 'A potato. A respectable potato.'], [5, 'Round in spirit.'], [0, 'That is a line.']],
    // {p} is the score, {p2} the score to expect at diameter {d2}. See targetScore() below.
    cap: 'You are looking at a {p}% circular activity\n{bar}\n📐 Increase your circularity to {p2}% by increasing your diameter from {d} to {d2} km.',
    capLine: 'You are looking at a {p}% circular activity\n{bar}\n📐 Increase your circularity by turning at some point.',
    capTop: 'You are looking at a {p}% circular activity\n{bar}\n🏆 Your circularity cannot be increased. Please go home.'
  },
  da: {
    other: 'English', lead: 'Vælg et sted og en størrelse. Kom hjem præcis, hvor du startede.',
    tabMake: 'Lav en cirkel', tabScore: 'Bedøm en tur', tabMine: 'Mine cirkler',
    mineInfo: 'Dine ture fra Strava med score og et billede, du kan lægge på aktiviteten.',
    where: 'Start og mål', find: 'Søg', here: 'Nær mig', tapMap: 'Eller tryk på kortet.', ph: 'By eller adresse',
    askHead: 'Vil du lave en ny cirkel?', askText: km => `Så forsvinder din færdige rute på ${km} km. Hent den først, hvis du vil gemme den.`, askNo: 'Behold ruten', askYes: 'Ja, lav en ny',
    sport: 'Aktivitet', sports: { bike: 'Cykel', road: 'Racercykel', gravel: 'Gravel', run: 'Løb', hike: 'Vandring', back: 'Backcountry ski', xc: 'Langrend' },
    length: 'Længde', diameter: 'Diameter, cirka', slider: 'Cirklens størrelse', go: 'Lav min cirkel',
    drop: 'Vælg din GPX- eller TCX-fil', dropSub: 'Eksporteret fra Strava, Garmin Connect eller dit ur', private: 'Filen læses på din egen enhed og bliver ikke uploadet.',
    gpx: 'Hent GPX', share: 'Del', copy: 'Kopiér', again: 'Større mål', pic: 'Hent billede', copied: 'Kopieret', linkCopied: 'Link kopieret',
    capPlan: 'Sæt det her ind på Strava, når du er færdig', capRide: 'Din Strava-beskrivelse',
    facts: { len: 'Længde', dia: 'Diameter', pi: 'Dit π', up: 'Stigning' },
    con: { openMine: 'Åbn Mine cirkler', soon: ['Automatisk på Strava', 'Snart kan du forbinde Cirkelator og Strava. Så får dine nye ture teksten af sig selv.'], open: ['Eller lad det ske af sig selv', 'Forbind med Strava én gang. Så får alle dine nye ture teksten af sig selv, og du finder dine billeder under Mine cirkler.'], on: ['Forbundet med Strava', 'Nye ture får teksten af sig selv. Find dine billeder under Mine cirkler.'], privacy: 'Privatliv' },
    howTitle: 'Få den over på Strava eller Garmin',
    how: ['Garmin på telefonen: åbn den hentede fil, vælg Garmin Connect, og send banen til dit ur.', 'Garmin på computeren: åbn Træning, Baner og Importér i Garmin Connect.', 'Strava på computeren: Dashboard, My Routes, Create New Route og så upload-knappen.', 'Efter turen: sæt teksten ovenfor ind som beskrivelse, og tilføj billedet. Vil du have den rigtige score, så eksportér aktiviteten som GPX, og brug “Bedøm en tur”.'],
    scoreInfo: 'Cirkularitet viser, hvor tæt din rute ligger på den cirkel, der passer bedst til den. Sig, at der er 10 km fra cirklens midte til kanten. Ligger din rute typisk 1,2 km ved siden af cirklen, får du 50 %. Ligger den 2,4 km ved siden af, får du 25 %. Én stor afstikker koster mere end mange små. De røde mærker på kortet viser, hvor du er tæt på. En perfekt cirkel er 100 %, et kvadrat er 50 %, en trekant er 20 %, og frem og tilbage er 0 %.',
    safety: 'Ruten er tegnet af en computer, der aldrig har været der. Tjek den, før du tager af sted, følg skiltningen, og respektér privat grund.',
    privacy: 'Ingen konto og ingen sporing fra os. Dit startpunkt sendes til kort-, søge- og rutetjenesterne OpenFreeMap, Nominatim, BRouter og Valhalla (FOSSGIS), med data fra OpenStreetMap.',
    warnBack: 'Ruten følger sommerstier og ved intet om sne, laviner eller lukninger. Tjek lavinevarslet, og vurder selv terrænet.',
    warnXc: 'Ruten følger stier og skovveje, ikke præparerede spor. Tjek, at der er sne, og at du må stå på ski der.',
    warnSea: 'En del af cirklen lå i vand eller uden for rækkevidde, så ruten går udenom.', warnLen: 'Tættere på din distance kunne vejene ikke komme.',
    far: (race, most) => `Skyderen slutter ved ${race} km, som er længden på Danmarks største cirkel. Vil du have en længere cirkel, så skriv selv længden, op til ${most} km.`,
    long: s => `Så lang en cirkel tager omkring ${s < 90 ? s + ' sekunder' : String(Math.round(s / 60 * 2) / 2).replace('.', ',') + ' minutter'}. Hold siden åben.`, laying: p => `Lægger ruten rundt i cirklen: ${p} %`, warnWet: 'Vand eller manglende veje stod i vejen for en rundere cirkel. En anden start kan give en bedre.', warnLong: 'Så lang en rute er kun lavet ud fra kortet. Tjek grænser, tunneler og lukkede veje, før du tager afsted.', errSea: 'Der er for meget vand omkring starten til så lang en cirkel. Prøv en kortere, eller start længere inde i landet.',
    working: 'Prøver flere cirkler og beholder den rundeste…', trying: k => `Leder efter en god retning, forsøg ${k}…`, better: p => `${p} % rund. Prøver at gøre den rundere…`, enough: 'Rund nok', queue: 'Den første rutetjeneste har travlt. Spørger en anden…', finding: 'Søger…', noHit: 'Fandt ikke noget med det navn. Prøv en anden stavemåde, eller tryk på kortet.', noGeo: 'Din placering er ikke tilgængelig. Søg, eller tryk på kortet i stedet.',
    errStart: 'Der er ingen brugbar vej eller sti ved starten. Flyt starten en smule.', errNone: 'Der kunne ikke laves en runde her. Prøv en anden start, retning eller distance.', errNet: 'Rutetjenesten svarede ikke. Vent lidt, og prøv igen.', errFile: 'Fandt intet spor i filen. Det skal være en GPX- eller TCX-fil med GPS-punkter.', errKm: m => `Vælg mellem 1 og ${m} km.`,
    verdicts: [[90, 'Giotto vil gerne tale med dig.'], [78, 'Mistænkeligt rund.'], [65, 'Rund, hvis du kniber øjnene sammen.'], [50, 'En cirkel med holdninger.'], [28, 'En kartoffel. En respektabel kartoffel.'], [5, 'Rund i ånden.'], [0, 'Det dér er en streg.']],
    cap: 'Du kigger på en {p} % cirkulær aktivitet\n{bar}\n📐 Øg din cirkularitet til {p2} % ved at øge din diameter fra {d} til {d2} km.',
    capLine: 'Du kigger på en {p} % cirkulær aktivitet\n{bar}\n📐 Øg din cirkularitet ved at dreje undervejs.',
    capTop: 'Du kigger på en {p} % cirkulær aktivitet\n{bar}\n🏆 Din cirkularitet kan ikke øges. Gå hjem.'
  }
};

const numText = (lang, v, d = 1) => v.toLocaleString(lang === 'da' ? 'da-DK' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const kmsText = (lang, metres) => numText(lang, metres / 1000, metres >= 99950 ? 0 : 1);

// The score to expect at `times` the diameter. On test routes from 12 Danish towns, 8 to 64 km, the distance from the
// circle, as a share of the radius, fell with the diameter to the power 0.15. The logarithm of the score follows it.
const targetScore = (p, times) => Math.min(99, Math.max(p + 1, Math.round(100 * (p / 100) ** (times ** -.15))));

// The short remark that fits a score in percent.
const verdictText = (lang, p) => TEXT[lang].verdicts.find(x => Math.round(p) >= x[0])[1];

// The text for Strava: the score, ten dots that show it, and how to do better. Used by the page and by the automatic Strava service,
// which also puts the remark under the dots (remark = true).
function circleText(lang, score, diameter, times = 2, remark = false) {
  const p = Math.round(score * 100), w = TEXT[lang];
  const v = { p, p2: targetScore(p, times), d: kmsText(lang, diameter), d2: kmsText(lang, diameter * times), bar: '🔴'.repeat(Math.round(p / 10)) + '⚪'.repeat(10 - Math.round(p / 10)) + (remark ? '\n' + verdictText(lang, p) : '') };
  return '⭕ ' + (p < 5 ? w.capLine : p > 98 ? w.capTop : w.cap).replace(/\{(\w+)\}/g, (_, k) => v[k]);
}

if (typeof module !== 'undefined') module.exports = { TEXT, circleText, verdictText, targetScore, numText, kmsText };
