const test=require('node:test'),A=require('node:assert'),C=require('../site/cirkelator/core.js');
const S=[10.2,56.15];
const ring=(r,n=360)=>{const c=C.circle(S,r,90,n);return [...c,c[0]]};
const m=(x,y)=>[10+x/(111320*Math.cos(56*Math.PI/180)),56+y/111320];
test('perfect circle',()=>{const q=C.measure(ring(5000));A.ok(q.score>.98,q.score);A.ok(Math.abs(q.radius-5000)<30);A.ok(Math.abs(q.pi-Math.PI)<.03)});
test('square half, line 0, out and back 0',()=>{
 A.ok(Math.abs(C.score([m(0,0),m(1000,0),m(1000,1000),m(0,1000),m(0,0)]).score-.5)<.02);
 A.equal(C.score([m(0,0),m(1000,0),m(2000,0),m(0,0)]).score,0);
 A.equal(C.score([m(0,0),m(1000,700),m(2000,1500),m(1000,700),m(0,0)]).score,0)});
test('laps are free, a tail is not, direction irrelevant',()=>{const r=ring(300);
 A.ok(C.score([...r,...r,...r]).score>.98);A.ok(C.score([...r].reverse()).score>.98);
 const far=C.move(S,270,300);A.ok(C.score([far,...r,far]).score<.6);
 A.ok(C.score(r.slice(0,180)).score<.3)});
test('prune removes spur and block lap, keeps loop',()=>{const r=ring(1000,40);const sp=C.move(r[10],0,200);
 const t=[...r.slice(0,11),sp,C.move(sp,0,50),sp,...r.slice(10)];const q=C.prune(t,700);A.equal(q.length,r.length);
 A.deepEqual(q[0],q[q.length-1])});
test('router errors',()=>{A.equal(C.badPoint('via3-position not mapped in existing datafile',8),3);A.equal(C.badPoint('target island detected for section 7',8),0);A.equal(C.badPoint('from-position not mapped',8),0);A.equal(C.badPoint('x',8),null)});
test('plan hits the length and copes with sea',async()=>{for(const km of[3,10,60,300]){let calls=0;
 const route=async p=>{calls++;const i=p.findIndex((q,k)=>k&&k<p.length-1&&q[1]>56.155);if(i>0){throw Object.assign(new Error(`via${i}-position not mapped`),{router:true})}
  const o=[];for(let k=1;k<p.length;k++)for(let j=0;j<10;j++){const f=j/10;o.push([p[k-1][0]+(p[k][0]-p[k-1][0])*f+(j%2?.0005:0),p[k-1][1]+(p[k][1]-p[k-1][1])*f,3])}o.push([...p[p.length-1],3]);return o};
 const r=await C.plan({start:S,metres:km*1000,bearing:180,auto:true,route});console.log(km,(r.length/1000).toFixed(1),r.score.toFixed(3),calls);A.ok(Math.abs(r.length/km/1000-1)<.06)}});
test('gpx',()=>{const g=C.gpx({pts:ring(100,8).map(p=>[...p,4]),name:'A & <b>',desc:'"',type:'cycling',creator:'x'});A.match(g,/A &amp; &lt;b&gt;/);const c=[...g.matchAll(/lat="(.*?)" lon/g)].map(x=>x[1]);A.notEqual(c[0],c.at(-1))});
