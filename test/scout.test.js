// The scout on a made-up map with a sea to the east of the start, or with land everywhere.
const test=require('node:test'),A=require('node:assert'),S=require('../site/cirkelator/scout.js');
const v=n=>{const o=[];while(n>127){o.push(n%128+128);n=Math.floor(n/128)}return[...o,n]},f=(n,t,b)=>t?[...v(n*8+2),...v(b.length),...b]:[...v(n*8),...v(b)],str=s=>[...Buffer.from(s)],zz=n=>n<0?-n*2-1:n*2;
const layer=(name,type,kind,rings)=>{const c=[];let x=0,y=0;for(const r of rings){r.forEach(([a,b],i)=>{if(i<2)c.push(i?(r.length-1)*8+2:9);c.push(zz(a-x),zz(b-y));x=a;y=b});if(type===3)c.push(15)}
 return f(3,1,[...f(1,1,str(name)),...f(2,1,[...f(2,1,[0,0]),...f(3,0,type),...f(4,1,c.flatMap(v))]),...f(3,1,str('class')),...f(4,1,f(1,1,str(kind))),...f(5,0,4096)])};
const lonOf=(x,z)=>x/2**z*360-180;
const world=(west,east)=>async u=>{const[z,x]=u.split('/').map(Number),a=lonOf(x,z),b=lonOf(x+1,z),at=l=>Math.round(Math.max(0,Math.min(1,(l-a)/(b-a)))*4096),l=at(west),r=at(east);return new Uint8Array(l<r?layer('water',3,'ocean',[[[l,0],[r,0],[r,4096],[l,4096]]]):[])};
test('looks away from the sea',async()=>{const r=await S.scout({start:[10,56],metres:60000,tiles:'{z}/{x}/{y}',load:world(10.01,20)});A.ok(r[0].bearing>=230&&r[0].bearing<=310,'best '+r[0].bearing);A.ok(r[0].score>.75);A.ok(!r.some(d=>d.bearing===90&&d.score>.05));A.ok(r.wet([10.3,56])&&!r.wet([9.7,56]));
 const c=S.choose(r);A.ok(c.length>1&&c.every(d=>d.bearing>180&&d.bearing<360),c.map(d=>d.bearing).join())});
test('all land: tries go all the way round',async()=>{const c=S.choose(await S.scout({start:[10,56],metres:60000,tiles:'{z}/{x}/{y}',load:world(0,0)}));A.equal(c.length,6);A.ok(new Set(c.map(d=>Math.floor(d.bearing/120))).size===3)});
