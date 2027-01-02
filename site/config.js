// The settings you are most likely to change. Edit, save, and upload the folder again.
const CONFIG = {
  contactEmail: 'danmarksstoerstecirkel@gmail.com', // shown next to the sign-up form
  routeScore: 91,        // how circular the race route is, in percent, measured with Cirkelator's score
  startTime: '',         // e.g. '06:00'. Empty shows "To be announced".
  gpx: 'gpx/danmarks-stoerste-cirkel.gpx', // the route file people can download. null hides the button
  tasteGpx: 'gpx/sjaellands-stoerste-cirkel.gpx', // the same for the ride on Zealand in the spring
  map: 'https://tiles.openfreemap.org/styles/positron', // background for the zoomable map. null uses the small map in map/base.json
  cirkelatorUrl: 'cirkelator/index.html', // the route generator. Empty shows that it isn't open yet.
  // 'soon'    shows "Sign-up opens soon" and the form, locked so nobody can fill it in
  // 'netlify' shows the form on the page (works only when the site is hosted on Netlify)
  // 'closed'  shows "Sign-up is closed"
  // 'https://...' shows a button to a form somewhere else, such as Google Forms
  signup: 'netlify',
  // Sjællands største cirkel: 'netlify' shows the form, 'closed' hides the button and shows "Sign-up is closed"
  tasteSignup: 'netlify',
};
