// The version for your own computer, against a pretend Strava that cannot call it.
const test=require('node:test'),A=require('node:assert'),http=require('node:http'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const C=require('../site/cirkelator/core.js');const wait=async(f,ms=6000)=>{const t=Date.now();for(;;){try{const v=await f();if(v)return v}catch{}if(Date.now()-t>ms)throw Error('timed out '+f);await new Promise(r=>setTimeout(r,50))}};
const ring=()=>{const c=C.circle([10.2,56.1],2000,90,120);return[...c,c[0]].map(p=>[p[1],p[0]])};
async function start(t,acts,opt={}){
 const F=http.createServer(async(q,r)=>{let b='';for await(const d of q)b+=d;const u=new URL(q.url,'http://x'),j=(o,c=200)=>{r.writeHead(c);r.end(JSON.stringify(o))},show=a=>({id:a.id,athlete:{id:7},name:a.name||'R'+a.id,distance:12000,start_date_local:'2027-05-01T10:00:00Z',total_elevation_gain:45,description:a.d});
  if(u.pathname=='/oauth/token'){A.equal(new URLSearchParams(b).get('client_secret'),'hemmelig');return j({access_token:'a',refresh_token:'r',expires_at:Date.now()/1000+21600,athlete:{id:7}})}
  if(u.pathname=='/oauth/deauthorize')return j({});
  if(u.pathname=='/athlete/activities')return j([...acts].sort((a,b)=>(b.day??b.id)-(a.day??a.id)).slice(0,+u.searchParams.get('per_page')).map(show));
  const m=/^\/activities\/(\d+)(\/streams)?$/.exec(u.pathname),a=acts.find(x=>x.id==m[1]);
  if(m[2]){if(a.late&&a.late-->0)return j({},404);if(a.busy)return j({},500);return j({latlng:{data:ring()}})}
  if(q.method=='PUT'){const nd=JSON.parse(b).description;if(a.mode=='refuse'&&/https:/.test(nd))return j({},400);a.puts=(a.puts||0)+1;a.d=a.mode=='strip'?nd.replace(/https:\S+/,''):nd;return j({})}j(show(a))});
 await new Promise(r=>F.listen(0,r));const fake='http://localhost:'+F.address().port,port=20000+Math.floor(Math.random()*20000),me='http://localhost:'+port,dir=fs.mkdtempSync(path.join(os.tmpdir(),'cirkel-'));opt.before?.(dir);
 const go=(more={})=>spawn(process.execPath,[path.join(__dirname,'../local/local.js')],{env:{PATH:process.env.PATH,STRAVA_WEB:fake,STRAVA_API:fake,PORT:port,DATA_DIR:dir,POLL_MS:'300',NO_BROWSER:'1',...more},stdio:['ignore','ignore','inherit']});const o={p:go(),dir,me};
 o.restart=async()=>{o.p.kill();await new Promise(r=>o.p.on('exit',r));return()=>{o.p=go({RACE_LINE:'yes'})}};
 t.after(()=>{o.p.kill();F.close();F.closeAllConnections();fs.rmSync(dir,{recursive:true})});
 o.get=async a=>(await fetch(me+a)).text();o.post=(a,x={},h={origin:me})=>fetch(me+a,{method:'POST',headers:h,body:new URLSearchParams(x),redirect:'manual'});
 o.join=async()=>{const c=await fetch(me+'/strava/connect?lang=da',{redirect:'manual'}),st=new URL(c.headers.get('location')).searchParams.get('state');return(await fetch(me+'/strava/callback?'+new URLSearchParams({state:st,code:'k',scope:'read,activity:read,activity:write'}),{headers:{cookie:c.headers.get('set-cookie').split(';')[0]}})).text()};
 await wait(()=>o.get('/start'));return o}
const has=a=>/⭕ Du kigger/.test(a.d||'');
test('keys, connect, new rides, late sync, stopped halfway, the link',async t=>{
 const acts=Array.from({length:110},(_,i)=>({id:100+i,d:''})),by=id=>acts.find(a=>a.id==id);acts[109].name='Old <b>';const o=await start(t,acts),{get,post,me,dir}=o;
 A.match(await get('/start'),/Client Secret/);A.match(await get('/cirkelator/'),/Cirkelator/);A.match(await get('/cirkelator/config.js'),/ownRouter: false/);A.equal(await get('/strava/status'),'{"open":false,"me":false,"link":"https://danmarksstoerstecirkel.dk"}');A.match(await get('/start'),/name="link"/);
 A.equal((await fetch(me+'/brouter?x')).status,503);A.equal((await fetch(me+'/cirkelator/..%2f..%2fmy-data/x')).status,404);A.equal((await post('/start/keys',{id:'1',secret:'x'},{origin:'https://evil.example'})).status,403);
 await post('/start/keys',{id:'12',secret:'hemmelig'});A.equal(await get('/strava/status'),'{"open":true,"me":false,"link":"https://danmarksstoerstecirkel.dk"}');A.match(await get('/start'),/Klar til at forbinde/);
 A.match(await o.join(),/Du er forbundet[^]*Old &#60;b&#62;/);await wait(async()=>/slået til[^]*Næste gang/.test(await get('/start')));
 // Strava lists by the day ridden. 300 to 302 are older rides that were synced late: one without its track yet, one while Strava is failing.
 acts.push({id:300,day:150.1,d:'Hej'},{id:301,day:150.2,d:'',late:2},{id:302,day:150.3,d:'',busy:1});await wait(()=>has(by(300))&&has(by(301)));A.ok(!has(by(302)));A.match(by(300).d,/^Hej\n\n⭕/);A.match(by(300).d,/\n\nhttps:\/\/danmarksstoerstecirkel\.dk$/);A.doesNotMatch(by(300).d,/2027/);
 const again=await o.restart();by(302).busy=0;again();await wait(()=>has(by(302)));A.equal(acts.filter(has).length,3);
 acts.splice(60,1);await new Promise(r=>setTimeout(r,700));A.equal(acts.filter(has).length,3); // a deleted ride moves an old one into view: not new
 A.match(await get('/strava/mine'),/R300[^]*View on Strava/);await post('/strava/add',new URLSearchParams([['pick','208'],['pick','207']]));await wait(()=>has(by(208))&&has(by(207)));A.ok(acts.every(a=>(a.puts||0)<2));
 await post('/start/link',{link:'cirkel.example/løb'});A.match(await get('/strava/status'),/"link":"https:\/\/cirkel\.example\/løb"/);A.match(await get('/cirkelator/config.js'),/siteUrl: "https:\/\/cirkel\.example\/løb"/);by(206).mode='refuse';by(205).mode='strip';by(204).d='Du kigger på en 75 % cirkulær aktivitet.\n\nFra Cirkelator';
 await post('/strava/add',new URLSearchParams([['pick','206'],['pick','205'],['pick','204']]));await wait(()=>has(by(206))&&has(by(205)));const says=await wait(async()=>{const s=await get('/strava/mine');return/allerede/.test(s)&&s});A.match(says,/uden linket, fordi Strava afviste/);A.match(says,/Strava fjernede linket/);A.ok(!by(204).puts);A.equal(by(206).d.match(/Du kigger/g).length,1);
 await post('/start/link',{link:'ikke en adresse'});A.match(await get('/start'),/ligner ikke en adresse/);await post('/start/language');A.match(await get('/start'),/lang="en"[^]*Automatic text is on/);
 await post('/start/forget');A.ok(!fs.existsSync(path.join(dir,'strava-keys.json')));A.equal(fs.readdirSync(path.join(dir,'strava')).length,0);
});
test('data from the version before is kept',async t=>{
 const acts=[{id:1,d:''},{id:2,d:''},{id:3,d:''}];const o=await start(t,acts,{before:d=>{fs.writeFileSync(path.join(d,'strava-keys.json'),'{"id":"12","secret":"hemmelig"}');fs.writeFileSync(path.join(d,'athletes.json'),JSON.stringify({athletes:{7:{access:'a',refresh:'r',expires:Date.now()/1000+9999,lang:'da',min:0,on:true,seen:[1,2]}},waiting:[]}))}});
 await wait(()=>has(acts[2]));A.ok(!has(acts[0])&&!has(acts[1]));A.ok(!fs.existsSync(path.join(o.dir,'athletes.json')));A.match(await o.get('/strava/mine'),/teksten er tilføjet/);
});
