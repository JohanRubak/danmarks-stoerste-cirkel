// web.js against a pretend Strava, the way it runs online: two people, Strava's calls, pages, pictures, disconnecting.
const test=require('node:test'),A=require('node:assert'),http=require('node:http'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const C=require('../site/cirkelator/core.js'),T=require('../site/cirkelator/text.js');
const wait=async(f,ms=6000)=>{const t=Date.now();for(;;){try{const v=await f();if(v)return v}catch(e){if(Date.now()-t>ms)throw e}if(Date.now()-t>ms)throw Error('timed out '+f);await new Promise(r=>setTimeout(r,40))}};
const ring=r=>{const c=C.circle([10.2,56.1],r,90,120);return[...c,c[0]].map(p=>[p[1],p[0]])};
const line=ring(1050).slice(0,40).concat(ring(1050).slice(0,39).reverse());
test('connect, new activities, my circles, only your own, disconnect',async t=>{
 const acts={1:{o:77,d:'Morgentur',t:ring(1050)},2:{o:77,d:'',t:line},3:{o:77,d:null,t:null,late:1},4:{o:77,d:'x',t:ring(500),busy:1},5:{o:88,d:'hemmelig tur',t:ring(900)},6:{o:88,d:'y',t:ring(900),refuse:1},8:{o:77,d:'z',t:ring(700)},9:{o:77,d:'old',t:ring(800)}},log=[];let sub=null,refresh=0,puts=0,gone=0;
 const S=http.createServer(async(q,r)=>{let b='';for await(const d of q)b+=d;const u=new URL(q.url,'http://x'),j=(o,c=200)=>{r.writeHead(c);r.end(JSON.stringify(o))};
  if(u.pathname=='/oauth/deauthorize'){gone++;return j({})}
  if(u.pathname=='/oauth/token'){const f=new URLSearchParams(b);A.equal(f.get('client_secret'),'geheim');const id=+(f.get('code')||f.get('refresh_token').slice(1));if(f.get('grant_type')=='refresh_token'){refresh++;return j({access_token:'a'+id,refresh_token:'r'+id,expires_at:Date.now()/1000+21600})}return j({access_token:'old',refresh_token:'r'+id,expires_at:Date.now()/1000+10,athlete:{id}})}
  if(u.pathname=='/push_subscriptions'){if(q.method=='GET')return j(sub?[sub]:[{id:1,callback_url:'https://old.example/x'}]);const f=new URLSearchParams(b),h=await fetch(f.get('callback_url')+'?'+new URLSearchParams({'hub.mode':'subscribe','hub.challenge':'abc','hub.verify_token':f.get('verify_token')}));A.equal((await h.json())['hub.challenge'],'abc');sub={id:5,callback_url:f.get('callback_url')};return j({id:5},201)}
  if(u.pathname=='/push_subscriptions/1'){log.push('deleted old');r.writeHead(204);return r.end()}
  const who=+(q.headers.authorization||'').slice(8),show=id=>({id:+id,athlete:{id:acts[id].o},name:'Tur '+id+' <b>',distance:6600,total_elevation_gain:40,start_date_local:'2027-05-0'+id+'T08:00:00Z',description:acts[id].d});A.ok(who==77||who==88);
  if(u.pathname=='/athlete/activities')return j(Object.keys(acts).filter(i=>acts[i].o==who).map(show));
  const m=/^\/activities\/(\d+)(\/streams)?$/.exec(u.pathname),a=acts[m[1]];if(a.busy){a.busy--;return j({},500)}
  if(m[2]){if(a.o!=who)return j({},404);return a.t?j({latlng:{data:a.t}}):j({},404)}if(q.method=='PUT'){A.equal(a.o,who);const d=JSON.parse(b).description;if(a.refuse&&/https:/.test(d))return j({},400);puts++;a.d=d;return j({})}j(show(m[1]))});
 await new Promise(r=>S.listen(0,r));const fake='http://localhost:'+S.address().port,port=20000+process.pid%20000,me='http://localhost:'+port,dir=fs.mkdtempSync(path.join(os.tmpdir(),'cirkel-'));
 fs.writeFileSync(path.join(dir,'sub.json'),'{"id":1}'); // from an earlier address: a new one must be asked for
 const p=spawn(process.execPath,[path.join(__dirname,'../strava/server.js')],{env:{PATH:process.env.PATH,STRAVA_CLIENT_ID:'9',STRAVA_CLIENT_SECRET:'geheim',PUBLIC_URL:me,STRAVA_WEB:fake,STRAVA_API:fake,PORT:port,DATA_DIR:dir,RETRY_MS:'100',TICK_MS:'150',STRAVA_OPEN:'yes',CONTACT_EMAIL:'hej@example.dk',RACE_LINE:'yes',LINK:'https://loeb.example'},stdio:['ignore','ignore','ignore']});
 t.after(()=>{p.kill();S.close();S.closeAllConnections();fs.rmSync(dir,{recursive:true})});
 await wait(()=>sub);A.deepEqual(log,['deleted old']);
 const get=(a,cookie='')=>fetch(me+a,{headers:{cookie},redirect:'manual'}),post=(a,o,cookie,origin=me)=>fetch(me+a,{method:'POST',headers:{cookie,origin},body:new URLSearchParams(o),redirect:'manual'});
 A.deepEqual(await(await get('/strava/status')).json(),{open:true,me:false,link:'https://loeb.example'});A.match(await(await get('/strava/privacy')).text(),/hej@example\.dk/);A.match(await(await get('/strava/mine')).text(),/Connect with Strava/);
 async function join(id,lang){const c=await get('/strava/connect?lang='+lang),to=new URL(c.headers.get('location')),state=to.searchParams.get('state'),jar=c.headers.get('set-cookie').split(';')[0];A.equal(to.searchParams.get('scope'),'read,activity:read,activity:write');
  const cb=(scope,k=jar)=>get('/strava/callback?'+new URLSearchParams({state,code:id,scope}),k);A.equal((await cb('read,activity:read,activity:write','x=1')).status,400);A.equal((await cb('read,activity:read')).status,400);
  const ok=await cb('read,activity:read,activity:write');A.equal(ok.status,303);const s=ok.headers.getSetCookie()[0];A.match(s,/HttpOnly; SameSite=Lax/);return s.split(';')[0]}
 const a=await join(77,'da'),b=await join(88,'en');A.doesNotMatch(fs.readdirSync(dir).map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join(),/r77|"access"/); // keys are encrypted
 const ev=o=>fetch(me+'/strava/webhook',{method:'POST',body:JSON.stringify({object_type:'activity',aspect_type:'create',owner_id:77,subscription_id:5,...o})});
 await ev({object_id:1,subscription_id:6});await ev({object_id:1,aspect_type:'update'});await ev({object_id:1,owner_id:99});await new Promise(r=>setTimeout(r,200));A.equal(puts,0);
 await Promise.all([ev({object_id:1}),ev({object_id:1}),ev({object_id:2}),ev({object_id:3}),ev({object_id:4}),ev({object_id:5,owner_id:88}),ev({object_id:6,owner_id:88})]);
 acts[3].t=ring(600);await wait(()=>[1,2,3,4,5,6].every(i=>/⭕/.test(acts[i].d||'')));await new Promise(r=>setTimeout(r,300));A.equal(puts,6);
 A.match(acts[1].d,/^Morgentur\n\n⭕ Du kigger på en (99|100) % cirkulær aktivitet[^]*\n\n🏁 Danmarks[^\n]*\nhttps:\/\/loeb\.example$/);A.match(acts[1].d,/\nGiotto vil gerne tale med dig\.\n🏆/);A.match(acts[2].d,/ved at dreje undervejs/);A.match(acts[2].d,/\nDet dér er en streg\.\n📐/);A.match(acts[5].d,/You are looking at/);A.doesNotMatch(acts[6].d,/https/);
 const pa=await(await get('/strava/mine',a)).text(),pb=await(await get('/strava/mine',b)).text();A.match(pa,/Tur 1 &#60;b&#62;/);A.doesNotMatch(pa,/Tur [56]/);A.match(pb,/Tur 5/);A.doesNotMatch(pb,/Tur [12349]/);A.match(pb,/without the link/);
 A.equal((await get('/strava/picture/1.png')).status,401);A.equal((await get('/strava/picture/5.png',a)).status,404);A.equal((await get('/strava/ride/5',a)).status,404);const png=await get('/strava/picture/1.png',a);A.equal(png.headers.get('content-type'),'image/png');A.equal(Buffer.from(await png.arrayBuffer()).toString('latin1',1,4),'PNG');
 const forged=a.replace('77.','88.');A.match(await(await get('/strava/mine',forged)).text(),/Connect with Strava/);
 A.equal((await post('/strava/add',{pick:9},a,'https://evil.example')).status,403);await post('/strava/add',{pick:5},a);await post('/strava/add',{pick:9},a);await wait(()=>/⭕/.test(acts[9].d));A.equal(acts[5].d.match(/⭕/g).length,1);
 await post('/strava/settings',{mode:'off',lang:'en'},a);await ev({object_id:8});await new Promise(r=>setTimeout(r,250));A.equal(acts[8].d,'z');await post('/strava/settings',{mode:'50',lang:'en'},a);acts[2].d='';await post('/strava/add',{pick:2},a);await wait(()=>/You are/.test(acts[2].d));
 await ev({object_id:1,aspect_type:'delete'});A.ok(!fs.readdirSync(dir).includes('ride~77~1.json'));
 await ev({object_type:'athlete',aspect_type:'update',updates:{authorized:'false'}});await wait(()=>!fs.readdirSync(dir).some(f=>f.includes('~77')));
 A.equal((await post('/strava/stop',{},b)).status,303);A.equal(gone,1);A.deepEqual(fs.readdirSync(dir),['sub.json']);A.match(await(await get('/strava/mine',b)).text(),/Connect with Strava/);
});
test('the sentence',()=>{A.equal(T.circleText('da',.36,2100).split('\n')[2],'En kartoffel. En respektabel kartoffel.');for(const l of['da','en'])for(let p=0;p<=100;p++)A.ok(T.verdictText(l,p));A.equal(T.circleText('da',.87,2100),'⭕ Du kigger på en 87 % cirkulær aktivitet\n🔴🔴🔴🔴🔴🔴🔴🔴🔴⚪\nMistænkeligt rund.\n📐 Øg din cirkularitet til 88 % ved at øge din diameter fra 2,1 til 4,2 km.');for(const[p,n]of[[0,0],[.3,3],[.75,8],[1,10]]){const x=T.circleText('en',p,9300);A.ok(x.startsWith('⭕ You'));A.equal((x.match(/🔴/g)||[]).length,n);A.equal((x.match(/⚪/g)||[]).length,10-n)}});
