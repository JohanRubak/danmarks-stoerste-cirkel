import { app, ready, PUBLIC, LIVE } from './app.js';
// The site can have an older address as well. People are sent on to the main one, where Strava lets them connect and their sign-in is kept.
// "moved" makes sure that nobody is sent round in circles here. Strava's own calls and the page's question about the connection are answered at both.
function elsewhere(q) {
  const u = new URL(q.url), main = PUBLIC && new URL(PUBLIC);
  return LIVE && main && q.method === 'GET' && u.host !== main.host && !u.searchParams.has('moved') && !/^\/strava\/(webhook|status)\/?$/.test(u.pathname) ? Response.redirect(`${main.origin}${u.pathname}${u.search}${u.search ? '&' : '?'}moved=1`, 302) : null;
}
export default async q => elsewhere(q) || (ready() ? app().handle(q) : new Response(new URL(q.url).pathname === '/strava/status' ? '{"open":false,"me":false}' : 'Not set up yet', { headers: { 'Content-Type': new URL(q.url).pathname === '/strava/status' ? 'application/json' : 'text/plain' } }));
export const config = { path: ['/strava', '/strava/*'], excludedPath: ['/strava/work'] };
