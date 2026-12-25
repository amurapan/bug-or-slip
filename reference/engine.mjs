const SM=['borrow','flip','zero','copyTop','copyBottom'],ZR=['asSmall','copyBottom','zero'],AF=[1,0,2],OZ=['correct','nineStop','ignore'],BL=['correct','zero','ignoreOwed'];
export const rules=[];for(const small of SM)for(const zero of ZR)for(const after of AF)for(const owedZero of OZ)for(const blank of BL)rules.push({small,zero,after,owedZero,blank});
const DEF={small:'borrow',zero:'asSmall',after:1,owedZero:'correct',blank:'correct'};
export const dev=r=>Object.keys(DEF).filter(k=>r[k]!==DEF[k]).length;
export const step=(r,t,b,o)=>{
 if(b===null){if(r.blank==='zero')return[0,0];if(r.blank==='ignoreOwed')return[t,0]}
 const y=b??0;
 if(t===0&&o>0){if(r.owedZero==='nineStop')return[Math.max(0,9-y),0];if(r.owedZero==='ignore')o=0}
 if(t===0&&y>0&&o===0&&r.zero!=='asSmall')return[r.zero==='zero'?0:y,0];
 const x=t-o;if(x>=y)return[x-y,0];
 if(b===null&&x<0&&r.small!=='borrow')return[0,0];
 switch(r.small){case'borrow':return[Math.max(0,x+10-y),r.after];case'flip':return[y-x>9?9:y-x,0];case'zero':return[0,0];case'copyTop':return[Math.max(0,x),0];default:return[y,0]}};
export const solve=(r,a,b)=>{let o=0,m=1,s=0,A=a,B=b;while(A>0){const t=A%10,y=B>0?B%10:null;const[d,n]=step(r,t,y,o);s+=d*m;o=n;m*=10;A=(A-t)/10;B=Math.floor(B/10)}return s};
// note: bottom internal zeros handled since B>0 until its top digit
const pr=[];for(let a=10;a<1000;a++)for(let b=1;b<=a;b++)if((a*31+b*17)%11===0)pr.push([a,b]);
const t0=Date.now();
const beh=new Map();for(const r of rules){const k=pr.map(([a,b])=>solve(r,a,b)).join();if(!beh.has(k)||dev(r)<dev(beh.get(k)))beh.set(k,r)}
export const B=[...beh.values()];
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;const pick=x=>x[Math.floor(rnd()*x.length)];
const probs=pr.filter(([a,b])=>a>20&&b>10);const pool=Array.from({length:400},()=>pick(probs));
const cons=(it)=>B.filter(r=>it.every(([a,b,v])=>solve(r,a,b)===v));
export const next=(C,used)=>{let best=null,bs=-1;for(const[a,b]of pool){if(used.has(a+'-'+b))continue;const m={};for(const r of C){const v=solve(r,a,b);m[v]=(m[v]||0)+1}let h=0;for(const n of Object.values(m)){const p=n/C.length;h-=p*Math.log2(p)}if(h>bs){bs=h;best=[a,b]}}return[best,bs]};
if(process.argv[1].endsWith('engine.mjs')){
console.log('rules',rules.length,'distinct behaviours',B.length,'by dev',[0,1,2,3,4,5].map(d=>B.filter(r=>dev(r)===d).length).join('/'),'build ms',Date.now()-t0);
const start=[[52,38],[463,127],[85,32],[704,256],[340,18]];
const diag=(ans)=>{let it=start.map(([a,b])=>[a,b,ans(a,b)]);const used=new Set(start.map(x=>x.join('-')));let q=0,first=null;for(;q<8;q++){const C=cons(it);if(first===null)first=C.length;if(!C.length)return{st:'unexplained',q,first};if(C.length===1){const[a,b]=pool.find(([a,b])=>!used.has(a+'-'+b)&&solve(C[0],a,b)!==a-b)||pool[0];const ok=ans(a,b)===solve(C[0],a,b);return{st:ok?'confirmed':'refuted',r:C[0],q:q+1,first}}const[p,h]=next(C,used);if(h<=0)return{st:'tie',q,first};used.add(p.join('-'));it.push([...p,ans(...p)])}return{st:'max',q,first}};
for(const d of [1,2,3]){const T=B.filter(r=>dev(r)===d);const o=T.map(t=>({t,...diag((a,b)=>solve(t,a,b))}));console.log('dev',d,'n',T.length,'right',o.filter(x=>x.st==='confirmed'&&x.r===x.t).length,'wrong',o.filter(x=>x.st==='confirmed'&&x.r!==x.t).length,'mean q',(o.reduce((s,x)=>s+x.q,0)/o.length).toFixed(2),'max q',Math.max(...o.map(x=>x.q)),'mean initial fits',(o.reduce((s,x)=>s+x.first,0)/o.length).toFixed(1))}
for(const p of [.3,.6]){const o=Array.from({length:300},()=>diag((a,b)=>{let v=a-b;if(rnd()<p)v=Math.abs(v+pick([-10,-1,1,10,2,-2,100]));return v}));const c={};o.forEach(x=>{const k=x.st==='confirmed'?(dev(x.r)===0?'no systematic error':'FALSE DIAGNOSIS'):x.st;c[k]=(c[k]||0)+1});console.log('random slips p',p,c)}
const D=[[50,38,28]];console.log('demo 50-38=28 fits',cons(D).length,'dev1:',cons(D).filter(r=>dev(r)===1).map(r=>Object.entries(r).filter(([k,v])=>v!==DEF[k])+' => 52-38='+solve(r,52,38)).join(' | '))}
