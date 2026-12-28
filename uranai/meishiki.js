// 四柱推命の計算（命式・十神・五行・日運・相性）
const M=(()=>{
const BASE=Date.UTC(1920,0,1)/6e4,mod=(a,n)=>((a%n)+n)%n;
const STEM='甲乙丙丁戊己庚辛壬癸',BRANCH='子丑寅卯辰巳午未申酉戌亥',EL='木火土金水';
const BEL=[4,2,0,0,2,1,1,2,3,3,2,4];                     // 十二支の五行
const GOD=['比肩','劫財','食神','傷官','偏財','正財','偏官','正官','偏印','印綬'];
const jdn=(y,m,d)=>Math.floor(Date.UTC(y,m-1,d)/864e5)+2440588;
const gz=i=>STEM[i%10]+BRANCH[i%12];
const dayGz=(y,m,d)=>mod(jdn(y,m,d)+49,60);
const parse=s=>s.split('-').map(Number);
const today=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,10); // 日本時間の日付
// date:'YYYY-MM-DD' time:分 または null（不明）
function chart(date,time){
  const [y,m,d]=parse(date),noon=time==null;
  const at=Date.UTC(y,m-1,d)/6e4-BASE+(noon?720:time);
  let k=SETSU.findIndex(v=>v>at)-1;                       // 直前の節
  const sy=1920+Math.floor(k/12),sm=k%12;                 // sm 0=小寒(丑) 1=立春(寅)…
  const yy=sm===0?sy-1:sy,year=mod(yy-4,60);
  const n=mod(sm-1,12);                                   // 寅月=0
  const ms=mod((year%5)*2+2+n,10),mb=mod(n+2,12);
  const month=[...Array(60).keys()].find(i=>i%10===ms&&i%12===mb);
  const day=dayGz(y,m,d);                                 // 日の境は0時
  let hour=null;
  if(!noon){const h=Math.floor(time/60),hb=Math.floor((h+1)/2)%12,ds=h===23?day+1:day;
    const hs=mod((ds%5)*2+hb,10);hour=[...Array(60).keys()].find(i=>i%10===hs&&i%12===hb)}
  const d0=Date.UTC(y,m-1,d)/6e4-BASE,edge=noon&&SETSU.some(v=>v>=d0&&v<d0+1440); // 節入り日で時刻不明
  const pillars=[year,month,day].concat(hour==null?[]:[hour]);
  const count=[0,0,0,0,0];pillars.forEach(p=>{count[(p%10)>>1]++;count[BEL[p%12]]++});
  const me=(day%10)>>1,low=Math.min(...count);
  const need=[4,1,2,3,0].map(r=>(me+r)%5).find(e=>count[e]===low); // 同数なら自分を生む気を優先
  return{year,month,day,hour,pillars,count,stem:day%10,branch:day%12,me,need,edge};
}
const god=(me,other)=>{const r=mod((other>>1)-(me>>1),5);return r*2+((me&1)===(other&1)?0:1)};
// 十二支の関係 0同じ 1六合 2三合 3冲 4おだやか
const branch=(a,b)=>a===b?0:mod(a+b,12)===1?1:mod(a-b,4)===0?2:mod(a-b,6)===0?3:4;
function daily(ch,date){const [y,m,d]=parse(date),g=dayGz(y,m,d),gd=god(ch.stem,g%10),rel=gd>>1;
  const lucky=(ch.me+[1,4,0,4,1][rel])%5;                 // 整える気：比劫→食傷 食傷→印 財→比劫 官→印 印→食傷
  return{gz:g,stem:g%10,el:(g%10)>>1,god:gd,rel,branch:branch(ch.branch,g%12),lucky}}
// 相性 5=干合 0同じ 1自分が生む 2自分が剋す 3相手が剋す 4相手が生む
const pair=(a,b)=>({rel:mod(a%10-b%10,10)===5?5:mod(((b%10)>>1)-((a%10)>>1),5),branch:branch(a%12,b%12)});
// 天中殺（空亡）の十二支
const voids=g=>{const b=mod((g-g%10)%12+10,12);return[b,b+1]};
const ymd=m=>new Date((m+BASE)*6e4).toISOString().slice(0,10);
// その日が属する年と月の運。年は立春、月は節入りで切りかわる
function period(ch,date){const c=chart(date,720),[y,m,d]=parse(date),at=Date.UTC(y,m-1,d)/6e4-BASE+720,k=SETSU.findIndex(v=>v>at),v=voids(ch.day),
  k2=k-1+((13-(k-1)%12)%12||12),nx=(c.year+1)%60,f=g=>({gz:g,god:god(ch.stem,g%10),off:v.includes(g%12)});
  return{year:{...f(c.year),until:ymd(SETSU[k2])},next:f(nx),month:{...f(c.month),until:ymd(SETSU[k])}}}
const clamp=(v,a,b)=>Math.round(Math.max(a,Math.min(b,v)));
// その日の運気（恋愛・人間関係・仕事、0〜100）
function luck(ch,date,base){const d=daily(ch,date),most=Math.max(...ch.count),e=d.el===ch.need?6:ch.count[d.el]===most?-6:0,r=[2,14,10,-18,0][d.branch];return base[d.god].map(v=>clamp(v+r+e,8,98))}
// 相性の点数（恋愛・友達・家族・仕事）。日柱どうしの関係と、足りない五行をおぎない合えるかで決める
function match(A,B){const p=pair(A.day,B.day),i={0:0,1:1,4:1,2:2,3:2,5:3}[p.rel],        // 同じ・生む・剋す・干合
  S=[[-6,12,2,27],[17,11,-15,3],[3,17,-13,8],[-9,8,12,-5]],T=[[2,17,10,-17,-1],[8,8,15,-14,-1],[6,14,9,-19,0],[-5,5,17,-9,1]];
  const g=(x,y)=>[-7,1,6,8][Math.min(3,y.count[x.need])],n=g(A,B)+g(B,A),yin=(A.stem&1)===(B.stem&1),mb=branch(A.month%12,B.month%12),m=[2,6,4,-6,0][mb];
  return S.map((s,k)=>clamp(52+s[i]+T[k][p.branch]+n*[1,.6,1,.8][k]+m+[yin?-4:4,yin?4:-3,0,yin?-2:2][k],9,98))}
// 同じ入力なら必ず同じ数になる「くじ」
const seed=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1540483477);return(h^h>>>15)>>>0};
const pick=(a,s)=>a[seed(s)%a.length];
return{period,luck,match,voids,STEM,BRANCH,EL,GOD,gz,chart,daily,pair,god,seed,pick,today,parse,jdn};
})();
