// Everything you are likely to change lives here.
const CONFIG = {
  name: 'Cirkelator',
  // Route engines, tried in order. Both are free services run by volunteers, fine for trying this out
  // but not for a crowd. Before a big push, run your own (see README) and put it first.
  routers: [
    { kind: 'valhalla', url: 'https://valhalla1.openstreetmap.de' }, // about 1 second an answer
    { kind: 'brouter', url: 'https://brouter.de/brouter' }           // about 10 seconds an answer
  ],
  ownRouter: false,         // true when the page runs on your own server from deploy/: uses /brouter there first
  // Place search, only used when someone presses Find (its rules forbid search-as-you-type).
  geocoder: 'https://nominatim.openstreetmap.org/search',
  mapStyle: 'https://tiles.openfreemap.org/styles/positron',
  mapTiles: 'https://tiles.openfreemap.org/planet', // the same map as data: used to find directions without water in the way
  race: { da: 'Danmarks største cirkel, 25.–26. september 2027', en: 'Danmarks største cirkel, 25–26 September 2027' },
  siteUrl: 'https://danmarksstoerstecirkel.dk', // the race website, last in the text for Strava. Empty leaves it out
  stravaButton: 'strava-connect.svg', // Strava's own button. Its rules: 48 px high, never changed
  raceUrl: '../index.html',              // link back to the race website at the top, for example '../index.html'
  start: [10.2039, 56.1629], // Aarhus, until the visitor picks a place
  km: 30,
  maxKm: 5000,              // the longest circle you can type
  raceKm: 529,              // where the slider ends: the length of the race route. With raceUrl set, the race site's own length is used
  longKm: 400,              // from here on the route is laid stretch by stretch (tour.js)
  maxSeconds: 45,           // how long to keep improving a route
  sports: {
    // BRouter: profile and params. Valhalla: costing and options. type is written in the GPX.
    bike:   { profile: 'trekking', type: 'cycling', params: { allow_ferries: 0, allow_steps: 0, correctMisplacedViaPoints: 1 }, costing: 'bicycle', options: { bicycle_type: 'Hybrid', use_roads: 0.3, use_ferry: 0 } },
    road:   { profile: 'fastbike', type: 'road_biking', params: { allow_ferries: 0, allow_steps: 0, correctMisplacedViaPoints: 1 }, costing: 'bicycle', options: { bicycle_type: 'Road', use_roads: 0.5, use_ferry: 0 } },
    gravel: { profile: 'gravel', type: 'gravel_cycling', params: { correctMisplacedViaPoints: 1 }, costing: 'bicycle', options: { bicycle_type: 'Cross', use_roads: 0.1, use_ferry: 0 } },
    run:    { profile: 'hiking-mountain', type: 'running', params: { allow_ferries: 0, SAC_scale_limit: 1 }, costing: 'pedestrian', options: { use_ferry: 0, max_hiking_difficulty: 1 } },
    hike:   { profile: 'hiking-mountain', type: 'hiking', params: { allow_ferries: 0, SAC_scale_limit: 3 }, costing: 'pedestrian', options: { use_ferry: 0, max_hiking_difficulty: 3 } },
    back:   { profile: 'hiking-mountain', type: 'backcountry_skiing', params: { allow_ferries: 0, allow_steps: 0, SAC_scale_limit: 3 }, costing: 'pedestrian', options: { use_ferry: 0, max_hiking_difficulty: 3 } },
    xc:     { profile: 'hiking-mountain', type: 'cross_country_skiing', params: { allow_ferries: 0, allow_steps: 0, SAC_scale_limit: 1 }, costing: 'pedestrian', options: { use_ferry: 0, max_hiking_difficulty: 1 } }
  }
};
if (typeof module !== 'undefined') module.exports = { CONFIG };
