{
const $=s=>document.querySelector(s),app=$('#app'),over=$('#over');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const ME='liko-me',SHOP='liko-shop';
let view='today',tab='today',S={},me=store.get(ME),shop=Object.assign({loc:{},off:[],url:''},store.get(SHOP)),memory=false,shownDay='',filter=-1;
const baseUrl=()=>(shop.url||CFG.url||location.href).split('#')[0];

/* ---------- 引き継ぎコード（QRの中身） ---------- */
// 有効期限・生年月日・選んだテーマなどを1つの文字列にまとめる。サーバーには送らない。
const EPOCH=Date.UTC(2026,0,1)/6e4,F=[['v',2],['kind',2],['exp',24],['day',17],['time',11],['theme',2],['status',2],['s1',10],['s2',10],['rel',2],['other',6],['g1',10],['g2',10]],F2=[...F,['m0',7],['m1',7],['m2',7],['m3',7]];
const check=s=>(M.seed('liko'+s)%1296).toString(36).padStart(2,'0');
function pack(o){let n=1n;for(const[k,b]of o.v===2?F2:F)n=(n<<BigInt(b))|BigInt(o[k]||0);const s=n.toString(36);return s+check(s)}
function unpack(c){try{if(!/^[0-9a-z]{10,60}$/.test(c)||check(c.slice(0,-2))!==c.slice(-2))return null;
  let N=0n;for(const x of c.slice(0,-2))N=N*36n+BigInt(parseInt(x,36));
  for(const[fs,v]of[[F,1],[F2,2]]){let n=N;const o={};for(const[k,b]of[...fs].reverse()){o[k]=Number(n&((1n<<BigInt(b))-1n));n>>=BigInt(b)}if(n===1n&&o.v===v)return o}
  return null}catch{return null}}
const nowMin=()=>Math.floor(Date.now()/6e4)-EPOCH;
const dayNo=d=>Math.round((Date.parse(d+'T00:00Z')-Date.UTC(1900,0,1))/864e5),noDay=n=>new Date(Date.UTC(1900,0,1)+n*864e5).toISOString().slice(0,10);

/* ---------- 診断 ---------- */
const stoneOf=id=>C.stones.find(s=>s.id===id);
const live=()=>{const a=C.stones.filter(s=>s.on&&!shop.off.includes(s.id));return a.length?a:C.stones};
const place=s=>shop.loc[s.id]||s.place||'';
function chooseStones(ch,b,theme,status){
  const L='lhw'[theme],all=live(),key=b.d+'|'+b.t+'|'+theme+'|'+status;
  let a=all.filter(s=>s.el===ch.need&&s.t.includes(L));if(!a.length)a=all.filter(s=>s.el===ch.need);if(!a.length)a=all;
  const s1=M.pick(a,key+'a');
  let z=all.filter(s=>s!==s1&&s.t[0]===L&&s.el!==s1.el);if(!z.length)z=all.filter(s=>s!==s1&&s.t.includes(L));if(!z.length)z=all.filter(s=>s!==s1);
  return[s1.id,(z.length?M.pick(z,key+'b'):s1).id];
}
function gift(ch,b,not){const all=live().filter(s=>s.id!==not);let a=all.filter(s=>s.el===ch.need);if(!a.length)a=all.length?all:live();return M.pick(a,b.d+'|'+b.t+'|gift').id}
const chartOf=b=>M.chart(b.d,b.t);
const wareki=y=>y>=2019?'令和'+(y-2018||1):y>=1989?'平成'+(y-1988):y>=1926?'昭和'+(y-1925):'';
const fmtTime=t=>t==null?'時刻なし':`${Math.floor(t/60)}時${String(t%60).padStart(2,'0')}分`;
const fmtDate=d=>{const[y,m,x]=M.parse(d);return`${y}年${m}月${x}日`};
const simple=ch=>(ch.hour==null?'<span class="note">生年月日で見る簡易診断</span>':'')+(ch.edge?'<br><span class="small">季節の変わり目の生まれです。時刻がわかると、より正確になります。</span>':'');

/* ---------- 部品 ---------- */
const SCENES=i=>`<img class="sc" src="scenes/${i}.webp" alt="">`;
const kindTag=s=>s.kind?`<span class="kind">${esc(s.kind==='人工'?'人工ガラス':s.kind+'加工')}</span>`:'';
const pic=s=>/^https:/.test(s.photo)?`<div class="pic real"><img src="${esc(s.photo)}" alt="${esc(s.name)}"></div>`:`<div class="pic"><img src="${esc(s.photo)}" alt="${esc(s.name)}の石のイラスト"></div>`;
const card=(id,why,where=true,who=null)=>{const s=stoneOf(id);if(!s)return'';return`<article class="stone e${s.el}">${who?`<p class="who"><span class="k">${esc(who.name)}がつける石</span>${who.sub?esc(who.sub):''}</p>`:''}${pic(s)}<div><span class="k">${esc(s.name)}</span><p><span class="tag">${C.elements[s.el].name}の気</span> ${kindTag(s)}</p><p>${esc(why)}</p><p>${esc(s.mean)}。</p>${s.care?`<p class="small">お手入れ：${esc(s.care)}</p>`:''}${where&&place(s)?`<p class="place"><b>場所</b>　${esc(place(s))}</p>`:''}</div></article>`};
const typeHero=(ch,sub='')=>{const t=C.types[ch.stem];return`<section class="hero e${ch.me}">${SCENES(ch.stem)}<div class="wrap">${simple(ch).replace('class="small"','')}<p>あなたの基本タイプ</p><h1>${esc(t.name)}タイプ</h1><p>${esc(t.yomi)}（${M.STEM[ch.stem]}・${M.EL[ch.me]}の気）${sub}</p></div></section>`};
// 五行のバランスと、足りない気の案内
// ひとつもない気は全部「不足」。どれもあるときは、一番少ない気だけ
const lacks=ch=>[ch.need,...ch.count.map((n,i)=>i).filter(i=>!ch.count[i]&&i!==ch.need)];
const balance=ch=>`<div class="bal">${ch.count.map((n,i)=>`<div class="e${i} ${lacks(ch).includes(i)?'lack':''}"><i>${M.EL[i]}</i><span>${lacks(ch).includes(i)?'不足':n+'つ'}</span></div>`).join('')}</div>`;
function lackHtml(ch,stone){const E=C.elements[ch.need];return`<section class="sec e${ch.need}"><h2>あなたに足りない気</h2>${balance(ch)}<p class="k lacktxt">あなたには${lacks(ch).map(i=>`「${M.EL[i]}」`).join('と')}の気が不足しています。</p>${stone&&stone.el===ch.need?`<p class="k lacktxt">${lacks(ch).length>1?`まず「${M.EL[ch.need]}」`:'それ'}を補う<b>${esc(stone.name)}</b>の石がおすすめです。</p>`:''}<p style="margin-top:.6em">「${M.EL[ch.need]}」は、${esc(E.word)}。${esc(E.lack)}</p></section>`}
function soloBody(b,r,where){const ch=chartOf(b),t=C.types[ch.stem],th=C.themes[r.theme],st=th.status[r.status];
  const n=ch.count[ch.need];
  return`<div class="wrap"><section class="sec"><p>${esc(t.desc)}</p><p style="margin-top:.6em"><b class="good">持ち味</b>　${esc(t.good)}</p><p style="margin-top:.6em"><b class="bad">苦手なこと</b>　${esc(t.weak)}</p></section>
  ${lackHtml(ch,stoneOf(r.stones[0]))}<section class="sec"><h2>あなたにおすすめの石</h2><div class="stones">${card(r.stones[0],stoneOf(r.stones[0])?.el===ch.need?`不足している「${M.EL[ch.need]}」の気を補う石です。`:'今のあなたを支える石です。',where)}${card(r.stones[1],`「${st.name}」というあなたの${th.name}に合わせた石です。`,where)}</div></section>
  <section class="sec e${ch.me}"><h2>${esc(th.name)}の読み</h2><p><span class="tag">${esc(st.name)}</span></p><p style="margin-top:.7em">${esc(t[th.key])}</p><p style="margin-top:.7em"><b class="bad">注意</b>　${esc(t[['warnLove','warnHuman','warnWork'][r.theme]])}</p><p style="margin-top:.7em">${esc(st.text)}</p>
  <div class="today"><b>今日できること</b><span class="k">${esc(M.pick(st.acts,b.d+b.t))}</span></div></section>${where?periodHtml(b):''}
</div>`}
const bars=(L,big)=>`<div class="bars">${L.map(([n,v],i)=>`<div class="${big&&!i?'first':''} ${v<40?'low':''}"><span>${esc(n)}</span><i><u style="width:${v}%"></u></i><b>${v}<small>%</small></b></div>`).join('')}</div>`;
// 相性の点数。恋愛は、家族・仕事仲間のときと、年の差が大きい未成年がいるときは出さない
const SHOW=[[0,1,2,3],[1,0,3],[2,1,3],[3,1]];
function scores(a,b,rel){const m=M.match(chartOf(a),chartOf(b)),now=M.parse(M.today()),age=x=>{const[y,mo,d]=M.parse(x.d);return now[0]-y-(now[1]*100+now[2]<mo*100+d?1:0)},p=age(a),r=age(b),ok=(p>=18&&r>=18)||(p>=13&&r>=13&&p<18&&r<18&&Math.abs(p-r)<=2);
  return m.map((v,i)=>SHOW[rel].includes(i)&&(i||ok)?v:0)}
function matchHtml(m,rel){const L=SHOW[rel].filter(i=>m[i]).map(i=>[i,m[i]]);if(!L.length)return'';const w=v=>v>=78?0:v>=60?1:v>=40?2:3,s=[...L].sort((a,b)=>b[1]-a[1]),hi=s[0],lo=s.at(-1),N=i=>C.match[i].name;
  const head=hi[1]-lo[1]>=15?`${N(hi[0])}なら${hi[1]}％、${N(lo[0])}だと${lo[1]}％。`:hi[1]>=70?'どんな関係でも、なじみやすいふたり。':lo[1]<45?'ゆっくり育てていくふたり。':'良くも悪くも、大きなくせがないふたり。';
  return`<section class="sec e${m[L[0][0]]<40?1:4}"><h2>ふたりの相性</h2>${bars(L.map(([i,v])=>[N(i),v]),true)}<p class="k" style="font-size:1.15em;margin-top:18px">${esc(head)}</p>${L.map(([i,v])=>`<p style="margin-top:.7em"><b>${N(i)}</b>　${esc(C.match[i].text[w(v)])}</p>`).join('')}</section>`}
const slash=d=>{const[y,m,x]=M.parse(d);return`${y}年${m}月${x}日`};
const prev=d=>{const x=new Date(Date.parse(d+'T00:00Z')-864e5);return`${x.getUTCMonth()+1}月${x.getUTCDate()}日`};
function periodHtml(b){const ch=chartOf(b),p=M.period(ch,M.today()),Y=C.years[p.year.god],X=C.years[p.next.god],m=C.months[p.month.god];
  return`<section class="sec"><h2>今はこんな時期</h2><p class="small">今年の運（${slash(p.year.until)}の立春まで）</p><p class="k" style="font-size:1.35em">${esc(Y.title)}</p>${p.year.off?`<p class="alert">${esc(C.voids.year)}</p>`:''}
  <p style="margin-top:.6em"><b class="good">よいこと</b>　${esc(Y.good)}</p><p style="margin-top:.6em"><b class="bad">注意</b>　${esc(Y.bad)}</p>
  <div class="today e2"><b>今月（${prev(p.month.until)}まで）</b><span class="k">${esc(m.title)}</span><p>${esc(m.good)}${esc(m.bad)}</p>${p.month.off?`<p style="margin-top:.5em">${esc(C.voids.month)}</p>`:''}</div>
  <p style="margin-top:1em"><b>次の年は</b>　「${esc(X.title)}」に入ります。${p.next.off?esc(C.voids.next):''}</p></section>`}
const luckHtml=(b,day)=>bars(M.luck(chartOf(b),day,C.luckBase).map((v,i)=>[C.themes[i].name,v]));
const charmHtml=b=>{if(!CFG.charm)return'';const day=M.today();let t='';if(b){const ch=chartOf(b),d=M.daily(ch,day),k=day+'|'+b.d+'|'+b.t;t=`<div class="peek"><span class="small">今日の運勢</span><span class="k">${esc(C.gods[d.god].title)}</span>${luckHtml(b,day)}<p><span class="small">今日のラッキーアイテム</span><br><b>${esc(M.pick(C.lucky[d.lucky],k)[0])}</b></p></div>`}
  return`<section class="sec charm e4"><h2>運勢は、毎日変わります</h2>${t}<p>明日の運勢とラッキーアイテムも知りたい方は、<b>NFCキーチャーム</b>をどうぞ。スマホをかざすだけで、その日の運勢が毎日届きます。</p></section>`};
const PN=['1人目さん','2人目さん'],born=b=>{const[,m,d]=M.parse(b.d);return`${m}月${d}日生まれ`};
function pairBody(ga,gb,rel,g1,g2,where,names=PN,subs=['',''],m=null,ch=[null,null]){const p=M.pair(ga,gb),c=C.compat[p.rel],ta=C.types[ga%10],tb=C.types[gb%10],[na,nb]=names,R=C.relations[rel];
  const f=s=>esc(s.replaceAll('{a}',()=>na).replaceAll('{b}',()=>nb)),el=i=>{const x=stoneOf(i);return x?M.EL[x.el]:''},why=(n,g,c)=>c&&stoneOf(g)?.el===c.need?`${n}には「${M.EL[c.need]}」の気が不足しています。それを補う石です。`:`${n}を支える「${el(g)}」の気の石です。`,sub=(s,t)=>[s,t.name+'タイプ'].filter(Boolean).join('・');
  return`<div class="pairhero">${[[ga,ta,na,subs[0]],[gb,tb,nb,subs[1]]].map(([g,t,n,s])=>`<div class="e${(g%10)>>1}">${SCENES(g%10)}<b>${esc(n)}</b>${s?`<br><span class="small">${esc(s)}</span>`:''}<br><span class="k">${esc(t.name)}タイプ</span><br><span>${esc(t.good)}</span></div>`).join('')}</div>
  <div class="wrap"><section class="sec"><p><span class="tag">${esc(R.name)}</span></p><h2 style="font-size:1.7em;margin-top:.3em">${f(c.title)}</h2><p style="margin-top:.7em">${f(c.lead[rel])}</p></section>${m?matchHtml(m,rel):''}
  <section class="sec"><h2>合いやすいところ</h2><p>${f(c.good)}</p><p style="margin-top:.5em">${esc(C.pairBranch[p.branch])}</p></section>
  <section class="sec"><h2>注意するところ</h2><p>${f(c.bad)}</p><p style="margin-top:.5em">${esc(C.pairBranchBad[p.branch])}</p></section>
  <section class="sec"><h2>すれ違いやすい場面とヒント</h2><p>${f(c.gap)}</p>${(ta===tb?[['ふたりとも',ta]]:[[na+'は',ta],[nb+'は',tb]]).map(([n,t])=>`<h3>${esc(n)}</h3><p>疲れると、${esc(t.stress)}ことがあります。${esc(t.tip)}。</p>`).join('')}</section>
  <section class="sec e4"><div class="today" style="margin-top:0"><b>ふたりで話してみて</b><span class="k">${esc(M.pick(R.talk,Math.min(ga,gb)+'-'+Math.max(ga,gb)))}</span></div></section>
  <section class="sec"><h2>ふたりの石</h2><p>それぞれが身につける石です。相手の石を選んで、贈り合うのもおすすめです。</p><div class="stones">${card(g1,why(na,g1,ch[0]),where,{name:na,sub:sub(subs[0],ta)})}${card(g2,why(nb,g2,ch[1]),where,{name:nb,sub:sub(subs[1],tb)})}</div></section></div>`}
const foot='<p class="wrap foot">占いは毎日を楽しむためのヒントです。％は暦の組み合わせから出した目安です。大事なことは、占いだけで決めないでください。石の意味は言い伝えによるもので、効果を保証するものではありません。</p>';

/* ---------- 数字キーの入力（生年月日・時刻） ---------- */
function slots(v,lens,units){let p=0,done=false;return'<div class="slots" aria-live="polite">'+lens.map((n,i)=>{const s=v.slice(p,p+n);p+=n;const now=!done&&s.length<n;if(now)done=true;return`<span class="${now?'now':''}">${s}<em>${'0'.repeat(n-s.length)}</em></span><small>${units[i]}</small>`}).join('')+'</div>'}
function checkDate(v){if(v.length<8)return null;const y=+v.slice(0,4),m=+v.slice(4,6),d=+v.slice(6),x=new Date(Date.UTC(y,m-1,d)),iso=`${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6)}`;
  if(m<1||m>12||x.getUTCMonth()!==m-1||x.getUTCDate()!==d)return{err:'この日付はありません。もう一度ご確認ください'};
  if(y<1921||iso>M.today())return{err:'1921年から今日までの日付を入れてください'};return{iso}}
function checkTime(v){if(v.length<4)return null;const h=+v.slice(0,2),m=+v.slice(2);return h>23||m>59?{err:'0時00分から23時59分で入れてください'}:{min:h*60+m}}
const keypad='<div class="keys">'+[1,2,3,4,5,6,7,8,9].map(n=>`<button data-key="${n}">${n}</button>`).join('')+'<button class="t" data-key="C">全部消す</button><button data-key="0">0</button><button class="t" data-key="B">1つ消す</button></div>';
function askBirth(who=''){const r=checkDate(S.buf),msg=r?.err||(r?.iso?`${wareki(+S.buf.slice(0,4))}年生まれ`:'西暦から順に、8けたの数字で入れてください');
  return`<div class="wrap ask"><h2>${who}生年月日は？</h2>${slots(S.buf,[4,2,2],['年','月','日'])}<p class="msg ${r?.err?'err':''}">${msg}</p>${keypad}<div class="acts"><button class="btn" data-act="birthOk" ${r?.iso?'':'disabled'}>次へ</button></div></div>`}
function askTime(who=''){const r=checkTime(S.buf);return`<div class="wrap ask"><h2>${who}生まれた時刻は？</h2><p>わかると、より細かく占えます。夜7時5分なら「1905」です。</p>${slots(S.buf,[2,2],['時','分'])}<p class="msg ${r?.err?'err':''}">${r?.err||''}</p>${keypad}<div class="acts"><button class="btn sub" data-act="timeSkip">わからない</button><button class="btn" data-act="timeOk" ${r&&!r.err?'':'disabled'}>次へ</button></div></div>`}
const askList=(q,items,act,sub='')=>`<div class="wrap ask"><h2>${q}</h2>${sub?`<p>${sub}</p>`:''}<div class="list">${items.map((n,i)=>`<button data-act="${act}" data-i="${i}">${esc(n)}</button>`).join('')}</div></div>`;

/* ---------- 結果の演出：ふわっと光って、しゃらららんと鳴る ---------- */
let AC=null;
function chime(){if(shop.mute)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume();
  const t=AC.currentTime+.05,out=AC.createGain(),dry=AC.createGain(),wet=AC.createGain(),rv=AC.createConvolver(),n=AC.sampleRate*2.8,ir=AC.createBuffer(2,n,AC.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3.2}
  rv.buffer=ir;out.gain.value=2.4;dry.gain.value=.75;wet.gain.value=.5;dry.connect(out);rv.connect(wet);wet.connect(out);out.connect(AC.destination);
  const tone=(f,at,len,vol,pan,rise)=>{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(vol,at+rise);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g);let e=g;if(AC.createStereoPanner){e=AC.createStereoPanner();e.pan.value=pan;g.connect(e)}e.connect(dry);e.connect(rv);o.start(at);o.stop(at+len+.05)};
  [261.6,392,523.3,659.3].forEach((f,i)=>tone(f,t,2.9,.07,(i-1.5)*.3,.9));                       // ふわぁん
  const S=[1046.5,1174.7,1318.5,1568,1760,2093,2349.3,2637,3136,3520,4186];                        // しゃらららん
  for(let i=0;i<20;i++){const f=S[Math.min(10,Math.floor(i*.55)+(i%2))],at=t+.62+i*.052+Math.random()*.012,v=.085*(1-i*.022);tone(f,at,1.5,v,Math.sin(i*.8)*.7,.004);tone(f*2.76,at,.4,v*.22,Math.sin(i*.8)*.7,.003)}
  tone(2093,t+1.75,2.6,.07,0,.005);tone(3136,t+1.8,2.4,.045,.2,.005)}catch{}}
function effect(ids){chime();$('#fx')?.remove();const fx=document.createElement('div');fx.id='fx';fx.setAttribute('aria-hidden','true');
  const col=['#d9b152','#dc958a','#9fb9d0','#fffaf0','#94ab92','#ecc3ba'],R=Math.random;
  fx.innerHTML=ids.map(stoneOf).filter(Boolean).flatMap((s,i,a)=>[0,1,2].map(k=>`<img src="${esc(s.photo)}" alt="" style="--a:${(k*a.length+i)*360/(a.length*3)}deg;--w:${.12+k*.05}s">`)).join('')
    +[...Array(46).keys()].map(i=>{const z=4+R()*13;return`<i style="left:${R()*100}%;top:${42+R()*62}%;width:${z}px;height:${z}px;background:${col[i%6]};--x:${(R()-.5)*120}px;--t:${1.3+R()*1.1}s;--w:${.3+R()*.8}s"></i>`}).join('');
  document.body.append(fx);app.classList.add('reveal');setTimeout(()=>fx.remove(),2600);setTimeout(()=>app.classList.remove('reveal'),3300)}

/* ---------- ふたりの名前（店頭の画面だけで使い、保存もQRへの記録もしない） ---------- */
const NAMELEN=10;
function setName(i,v){v=[...v.replace(/[{}\s　]+/g,' ').trim()].slice(0,NAMELEN).join('');S.nm=S.nm||['',''];S.nm[i]=v}
function names(){const n=S.nm||[],x=[0,1].map(i=>!n[i]?PN[i]:/(さん|ちゃん|くん|君|様|さま)$/.test(n[i])?n[i]:n[i]+'さん');return x[0]===x[1]?x.map((v,i)=>v+(i?'②':'①')):x}
function askNames(){const n=S.nm||['',''];return`<div class="wrap ask"><h2>ふたりの名前は？</h2><p>ニックネームでも大丈夫です。どちらの石かが、わかりやすくなります。</p><div class="names">${['1人目','2人目'].map((l,i)=>`<label>${l}<input class="copy" id="name${i}" data-name="${i}" maxlength="${NAMELEN}" value="${esc(n[i])}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="${i?'done':'next'}"></label>`).join('')}</div><div class="acts"><button class="btn" data-act="namesOk">次へ</button><button class="btn sub" data-act="namesSkip">名前を入れずに進む</button></div><p class="small" style="text-align:center;margin-top:14px">名前は、終わると消えます</p></div>`}

/* ---------- 店頭画面 ---------- */
function goStep(step){S.step=step;S.buf='';render(true)}
const back={birth:'home',time:'birth',theme:'time',status:'theme',rel:'home',names:'rel',birthA:'names',timeA:'birthA',birthB:'timeA',timeB:'birthB',browse:'result'};
function shopHtml(){const s=S.step||'home',head=`<header class="wrap top"><b id="logo">Liko</b>${s==='home'?'':`<span>${back[s]?'<button data-act="back">もどる</button> ':''}<button data-act="end">終わる</button></span>`}</header>`;
  if(s==='home'){const a=live(),f=[33,48,29,58,24,10,14,31,35,9,3,6,55,53,49,2,1,52,27,12].map(i=>a.find(x=>x.id===i)).filter(Boolean),pics=[...f,...a.filter(x=>!f.includes(x))].slice(0,20),n=pics.length;
    return head+`<div class="wrap home"><div class="ring">${pics.map((x,i)=>{const r=i/n*Math.PI*2-Math.PI/2;return`<img src="${esc(x.photo)}" alt="" style="width:${i%2?10.6:15}%;aspect-ratio:1;border-radius:50%;object-fit:cover;left:${50+Math.cos(r)*42.5}%;top:${50+Math.sin(r)*42.5}%">`}).join('')}<div><h1>四柱推命で<br>石をえらぶ</h1></div></div><p style="text-align:center">生年月日から、あなたに合う石を占います</p>
    <div class="two"><button data-act="solo"><span class="k">ひとりで占う</span><span>恋愛・人間関係・仕事</span></button><button data-act="pair"><span class="k">ふたりの相性</span><span>読んで話して楽しむ</span></button></div><p class="small" style="text-align:center">入力した内容は、終わると消えます</p></div>`}
  let b='';
  if(s==='birth')b=askBirth('あなたの');if(s==='time')b=askTime('');
  if(s==='theme')b=askList('何を占いますか？',C.themes.map(t=>t.name),'theme');
  if(s==='status')b=askList('今の気持ちに近いのは？',C.themes[S.theme].status.map(t=>t.name),'status');
  if(s==='rel')b=askList('ふたりの関係は？',C.relations.map(t=>t.name),'rel');
  if(s==='names')b=askNames();const nm=names().map(esc);if(s==='birthA')b=askBirth(nm[0]+'の<br>');if(s==='timeA')b=askTime(nm[0]+'の<br>');if(s==='birthB')b=askBirth(nm[1]+'の<br>');if(s==='timeB')b=askTime(nm[1]+'の<br>');
  const bar=`<div class="bar"><div class="wrap">${omiOn()?`<button class="btn om" data-act="omi">おみくじを印刷する</button>`:''}<button class="btn" data-act="take">スマホに持ち帰る</button><button class="btn sub" data-act="end">終わる</button></div></div>`;
  if(s==='result'){
    if(S.mode==='solo'){b=typeHero(chartOf(S.a))+soloBody(S.a,S,true)}
    else{const A=chartOf(S.a),B=chartOf(S.b),q=A.hour==null||B.hour==null;b=(q?'<div class="wrap" style="padding-bottom:8px"><span class="note" style="background:var(--wash)">生年月日で見る簡易診断</span></div>':'')+pairBody(A.day,B.day,S.rel,S.g[0],S.g[1],true,names(),[born(S.a),born(S.b)],S.m,[A,B])}
    b+=`<div class="wrap">${charmHtml(S.mode==='solo'?S.a:null)}<button class="link" data-act="browse">ほかの石も見る</button></div>`+foot+bar}
  if(s==='browse'){const L=live().filter(x=>filter<0||x.t.includes('lhw'[filter]));b=`<div class="wrap ask"><h2>石を見る</h2><div class="chips">${['すべて',...C.themes.map(t=>t.name)].map((n,i)=>`<button data-act="filter" data-i="${i-1}" aria-pressed="${filter===i-1}">${n}</button>`).join('')}</div><div class="gridst">${L.map(x=>`<figure><img src="${esc(x.photo)}" alt="" loading="lazy">${esc(x.name)}${x.kind?`<br><span class="kind">${x.kind==='人工'?'人工ガラス':'染色加工'}</span>`:''}${shop.loc[x.id]||x.place?`<br><b>${esc(place(x))}</b>`:''}</figure>`).join('')}</div></div>`}
  return head+b}
function qrSvg(t){const q=qrcode(0,'M');q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:16,scalable:true})}
function handoff(who){const o={v:1,exp:nowMin()+CFG.qrMinutes};
  if(S.mode==='solo')Object.assign(o,{kind:0,day:dayNo(S.a.d),time:S.a.t??1440,theme:S.theme,status:S.status,s1:S.stones[0],s2:S.stones[1]});
  else{const x=who?S.b:S.a,y=who?S.a:S.b;Object.assign(o,{v:2,...Object.fromEntries(S.m.map((x,i)=>['m'+i,x])),kind:1,day:dayNo(x.d),time:x.t??1440,rel:S.rel,other:chartOf(y).day,g1:S.g[who],g2:S.g[1-who]})}
  return pack(o)}
function showTake(who=0){const code=handoff(who);S.qr=true;const two=S.mode==='pair'?names().map((n,i)=>`${n}（${born(i?S.b:S.a)}）`):null;
  over.innerHTML=`<div class="over" role="dialog" aria-modal="true" aria-label="スマホに持ち帰る"><div><h2>カメラで読み取ってください</h2>${two?`<div class="chips" style="justify-content:center">${two.map((n,i)=>`<button data-act="who" data-i="${i}" aria-pressed="${i===who}">${esc(n)}</button>`).join('')}</div><p class="small">おひとりずつ読み取ってください。お相手の生年月日は入りません。</p>`:''}<div class="qr">${qrSvg(baseUrl()+'#r-'+code)}</div><p>スマホの標準カメラで読み取れます。<br>${CFG.qrMinutes}分間使えます。</p>${CFG.sample?`<button class="link" data-act="demoOpen" data-code="${code}">見本：スマホ側の画面を見る</button>`:''}<button class="btn sub" data-act="close">結果にもどる</button></div></div>`}
/* ---------- おみくじの印刷 ---------- */
// プリンターにつながっている間だけボタンを出す（見本用の設定では、紙の見た目だけ見られる）
const omiOn=()=>view==='shop'&&(OMI.ready()||CFG.sample);
let omiCv=null,omiNo=0;
const omiUrl=()=>CFG.shop||baseUrl();
function omiData(who=0){const url=omiUrl();
  if(S.mode==='solo')return{stem:chartOf(S.a).stem,theme:S.theme,step:M.pick(C.themes[S.theme].status[S.status].acts,S.a.d+S.a.t),stones:[...new Set(S.stones)].map(stoneOf).filter(Boolean),url};
  return{stem:chartOf(who?S.b:S.a).stem,theme:S.rel===0&&S.m[0]?0:S.rel===3?2:1,step:OMI.PAIR[S.rel],stones:[stoneOf(S.g[who])].filter(Boolean),url}}
async function showOmi(who=0){const no=++omiNo;S.qr=true;S.who=who;omiCv=null;S.done=S.done||{};const two=S.mode==='pair'?names():null,wait=OMI.busy;
  const html=(src,msg)=>`<div class="over" role="dialog" aria-modal="true" aria-label="おみくじ"><div><h2>あなたのおみくじ</h2>${two?`<div class="chips" style="justify-content:center">${two.map((n,i)=>`<button data-act="omiWho" data-i="${i}" aria-pressed="${i===who}">${esc(n)}</button>`).join('')}</div>`:''}${src?`<img class="omi" src="${src}" alt="おみくじの見本">`:'<p>つくっています</p>'}<p id="omsg" aria-live="polite">${msg}</p>${OMI.ready()||CFG.sample?`<button class="btn" data-act="omiPrint" ${!src||S.done[who]||wait?'disabled':''}>${S.done[who]?'印刷しました':'印刷する'}</button>`:''}<button class="btn sub" data-act="close">結果にもどる</button></div></div>`;
  over.innerHTML=html('','');const cv=await OMI.draw(omiData(who));if(no!==omiNo||!over.innerHTML)return;omiCv=cv;over.innerHTML=html(cv.toDataURL(),S.done[who]?'':'ひとり1枚まで印刷できます。')}
async function printOmi(){if(!omiCv||OMI.busy)return;if(CFG.sample&&!OMI.ready()){$('#omsg').textContent='これは見本なので、紙は出ません。お店では、ここで印刷が始まります。';return}const s=S,who=S.who,b=$('[data-act=omiPrint]'),say=t=>{const m=$('#omsg');if(m&&s===S)m.textContent=t};if(b)b.disabled=true;say('印刷しています。少しお待ちください。');touch();
  try{await OMI.print(omiCv);s.done[who]=true;touch();if(s===S&&S.who===who){say('印刷できました。おみくじをお取りください。');if(b)b.textContent='印刷しました'}}
  catch(e){console.warn(e);if(s===S){say('印刷できませんでした。結果は「スマホに持ち帰る」で残せます。');if(b)b.disabled=false}}}
OMI.onchange=()=>{const e=$('#prst');if(e)e.textContent=prText();if(view==='shop'&&S.step==='result'&&!over.innerHTML){const y=scrollY;render();scrollTo(0,y)}};
const prText=()=>OMI.ready()?'つながっています':OMI.can()?'つながっていません':'このブラウザでは使えません。AndroidのChromeで開いてください。';

function reset(){omiNo++;S={step:'home',buf:''};filter=-1;over.innerHTML='';render(true)}
let last=Date.now(),warn=false;
const touch=()=>{last=Date.now()},calm=()=>{warn=false;$('#idle')?.remove()};
for(const e of['pointerdown','keydown','input','touchmove','wheel'])addEventListener(e,touch,{passive:true,capture:true});
setInterval(()=>{if(view==='shop'&&S.step&&S.step!=='home'){const s=(Date.now()-last)/1e3,lim=S.qr?CFG.idleQr:CFG.idle;
    if(s>=lim+CFG.idleLast){calm();reset()}
    else if(s>=lim){if(!warn){warn=true;document.body.insertAdjacentHTML('beforeend','<div class="over" id="idle" style="z-index:40"><div><h2>続けますか？</h2><p>あと<b id="left"></b>秒で、入力と結果を消します。</p><button class="btn">続ける</button></div></div>')}$('#left').textContent=Math.ceil(lim+CFG.idleLast-s)}else if(warn)calm()}else if(warn)calm();
  if(view==='today'&&shownDay&&shownDay!==M.today()&&!over.innerHTML)render(true)},500);

/* ---------- スマホ画面 ---------- */
function todayHtml(){const day=M.today(),b=me.b,ch=chartOf(b),d=M.daily(ch,day),g=C.gods[d.god],k=day+'|'+b.d+'|'+b.t,[y,m,x]=M.parse(day),w='日月火水木金土'[new Date(day+'T00:00Z').getUTCDay()];
  const L=M.pick(C.lucky[d.lucky],k),pool=C.stones.filter(s=>s.on&&s.el===d.lucky),st=pool.length?M.pick(pool,k+'s'):null,rel=['同じ気どうし','あなたが生み出す気','あなたが動かす気','あなたを引きしめる気','あなたを助ける気'][d.rel];shownDay=day;
  return`<section class="hero e${d.el}">${SCENES(d.stem)}<div class="wrap"><p>${m}月${x}日（${w}）の運勢</p><h1>${esc(g.title)}</h1></div></section>
  <div class="wrap"><section class="sec e${d.el}"><h2>今日の運気</h2>${luckHtml(b,day)}<p style="margin-top:14px">${esc(g.text)}</p><p style="margin-top:.6em"><b class="bad">注意</b>　${esc(g.bad)}</p><p style="margin-top:.6em">${esc(C.branch[d.branch])}</p></section>
  <section class="sec e${d.el}"><h2>今日できること</h2><p class="k" style="background:var(--tint);border-radius:16px;padding:16px 18px;font-size:1.15em">${esc(M.pick(g.acts,k+'a'))}</p></section>
  <section class="sec"><h2>今日のラッキーアイテム</h2><div class="lucky e${d.lucky}"><span class="k big">${esc(L[0])}</span>${esc(L[1])}</div>${st?`<p style="margin-top:12px;display:flex;gap:12px;align-items:center"><img src="${esc(st.photo)}" alt="" width="56" height="56" style="border-radius:50%;object-fit:cover"><span>石なら<b>${esc(st.name)}</b></span></p>`:''}
  <details id="why"><summary>なぜこの結果？</summary><p>あなたは「${M.STEM[ch.stem]}」の日に生まれた${esc(C.types[ch.stem].name)}タイプ（${M.EL[ch.me]}の気）。今日は暦で「${M.gz(d.gz)}」、${M.EL[d.el]}の気の日です。</p><p style="margin-top:.6em">今日の気は、${rel}にあたります。四柱推命では「${M.GOD[d.god]}」の日と読みます。</p><p style="margin-top:.6em">${esc(C.luckyWhy[d.rel])}それが「${M.EL[d.lucky]}」（${esc(C.elements[d.lucky].word)}）です。身近なもので取り入れられるよう、Likoが${esc(L[0])}を提案しています。</p></details></section>${periodHtml(b)}</div>${foot}`}
function meHtml(){const ch=chartOf(me.b),t=C.types[ch.stem];let h=typeHero(ch);
  if(me.solo)h+=`<div class="wrap small" style="padding-top:14px">${esc(me.solo.at)}の店頭診断</div>`+soloBody(me.b,me.solo,false);
  else h+=`<div class="wrap"><section class="sec"><p>${esc(t.desc)}</p><p style="margin-top:.6em"><b class="good">持ち味</b>　${esc(t.good)}</p><p style="margin-top:.6em"><b class="bad">苦手なこと</b>　${esc(t.weak)}</p></section>${lackHtml(ch)}${C.themes.map((x,i)=>`<section class="sec"><h2>${x.name}</h2><p>${esc(t[x.key])}</p><p style="margin-top:.6em"><b class="bad">注意</b>　${esc(t[['warnLove','warnHuman','warnWork'][i]])}</p></section>`).join('')}</div>`;
  if(me.pair)h+=`<div class="wrap sec"><h2>ふたりの相性</h2><p class="small">${esc(me.pair.at)}の店頭診断。左があなたです。</p></div>`+pairBody(ch.day,me.pair.other,me.pair.rel,me.pair.g[0],me.pair.g[1],false,['あなた','お相手'],['',''],me.pair.m,[ch,null]);
  return h+foot}
const restoreCode=()=>pack({v:1,kind:2,day:dayNo(me.b.d),time:me.b.t??1440,theme:me.solo?.theme,status:me.solo?.status,s1:me.solo?.stones[0],s2:me.solo?.stones[1]});
function setHtml(){const u=baseUrl()+'#r-'+restoreCode();
  return`<div class="wrap pad"><h1 style="font-size:32px">設定</h1><div><b>登録している内容</b><p>${fmtDate(me.b.d)}・${fmtTime(me.b.t)}</p></div><button class="btn sub" data-act="edit">生年月日を登録しなおす</button>
  <h2 style="margin-top:14px">バックアップ</h2><p>機種変更のときや、登録が消えたときに元へ戻せるリンクです。自分だけが見られる場所に保存してください。生年月日が含まれるので、人には送らないでください。</p><input class="copy" id="restore" readonly value="${esc(u)}" aria-label="復元リンク"><button class="btn teal" data-act="copy">リンクをコピー</button><details><summary>QRで表示する</summary><div class="qr">${qrSvg(u)}</div></details>
  <h2 style="margin-top:14px">登録の削除</h2><p>生年月日と診断結果は、このスマホの中だけに保存されています。削除すると元に戻せません。</p><button class="btn sub" data-act="askDel" style="color:#a8210e">このスマホから削除する</button>${CFG.sample?'<button class="link" data-go="shop">見本：店頭画面にもどる</button>':''}</div>`}
function phoneHtml(){
  if(S.reg==='birth')return askBirth('あなたの');if(S.reg==='time')return askTime('');
  const inApp=/\bLine\/|Instagram|FBAN|FBAV/i.test(navigator.userAgent)?'<p style="background:#fff3c9;padding:12px 18px;text-align:center">右上や右下のメニューから「ブラウザで開く」を選んでください。このままだと登録が残らないことがあります。</p>':'';
  if(!me)return inApp+`<section class="hero e1">${SCENES(2)}<div class="wrap"><h1>今日の運勢を<br>受け取る</h1><p>生年月日を一度登録すると、次からはチャームをかざすだけで見られます。</p></div></section><div class="wrap pad"><button class="btn" data-act="reg">生年月日を登録する</button><p class="small">お店で占った方は、店頭画面のQRを標準カメラで読み取ると、結果も一緒に持ち帰れます。</p><p class="small">登録内容はこのスマホの中だけに保存され、Likoには送信されません。</p></div>${foot}`;
  const tabs=`<nav class="tabs">${[['today','今日'],['me','わたし'],['set','設定']].map(([k,n])=>`<button data-tab="${k}" aria-current="${tab===k}">${n}</button>`).join('')}</nav>`;
  return inApp+(memory?'<p style="background:#fff3c9;padding:12px 18px;text-align:center">このブラウザでは登録を残せません。プライベートモードを切って開いてください。</p>':'')+(tab==='me'?meHtml():tab==='set'?setHtml():todayHtml())+tabs}
function saveMe(v){me=v;memory=!store.set(ME,v);try{navigator.storage?.persist?.()}catch{}}
const dialog=(h,p,btns)=>{over.innerHTML=`<div class="over" role="dialog" aria-modal="true" aria-label="${h}"><div><h2>${h}</h2><p>${p}</p>${btns}</div></div>`;over.querySelector('button')?.focus()};
let incoming=null;
function receive(code){const o=unpack(code);S={buf:''};
  if(o&&!(o.day<=dayNo(M.today())&&o.day>=dayNo('1921-01-01')&&o.time<=1440&&o.theme<3&&o.other<60))return receive('');
  if(!o)return dialog('読み取れませんでした','QRをもう一度読み取るか、生年月日を登録してください。','<button class="btn" data-act="close">閉じる</button>');
  if(o.kind!==2&&nowMin()>o.exp)return dialog('QRの期限が切れています','お手数ですが、店頭でもう一度占うか、生年月日を登録してください。','<button class="btn" data-act="close">閉じる</button>');
  const b={d:noDay(o.day),t:o.time===1440?null:o.time},same=me&&me.b.d===b.d,at=fmtDate(M.today());
  incoming={b,solo:same?me.solo:null,pair:same?me.pair:null};
  if(o.kind===0||(o.kind===2&&o.s1))incoming.solo={theme:o.theme,status:o.status,stones:[o.s1,o.s2],at:o.kind===2&&same&&me.solo?me.solo.at:at};
  if(o.kind===1)incoming.pair={rel:o.rel,other:o.other,g:[o.g1,o.g2],m:o.v===2?[o.m0,o.m1,o.m2,o.m3]:null,at};
  dialog('この内容を登録しますか？',`${fmtDate(b.d)}生まれ・${esc(C.types[chartOf(b).stem].name)}タイプ${me&&!same?'<br><b>今の登録は上書きされます。</b>':''}`,'<button class="btn" data-act="accept">このスマホに登録する</button><button class="btn sub" data-act="close">やめる</button>')}

/* ---------- スタッフ設定 ---------- */
function staffHtml(){const u=baseUrl(),usable=/^https:\/\//.test(u);
  return`<div class="wrap pad staff"><h1 style="font-size:36px">スタッフ設定</h1><p>この端末だけの設定です。入力するとすぐ保存されます。</p><button class="btn teal" data-go="shop">店頭画面を始める</button>
  <label class="sw" style="display:flex;align-items:center;gap:10px;min-height:44px"><input type="checkbox" id="sound" style="width:24px;height:24px" ${shop.mute?'':'checked'}>結果が出るときに音を鳴らす</label><button class="btn sub" data-act="testSound">音を試す</button>
  <h2>おみくじプリンター</h2><p>NIIMBOT B1 Proに、50×80mmの白い紙を入れて使います。つながると、結果の画面に「おみくじを印刷する」が出ます。</p><p><b id="prst" aria-live="polite">${prText()}</b></p>${OMI.can()?'<button class="btn sub" data-act="prOn">プリンターをつなぐ</button><button class="btn sub" data-act="prTest">1枚試し刷りする</button><p class="small">ページを読み込み直したときや、端末の電源を入れ直したときは、もう一度つないでください。</p>':''}
  <h2>NFCとQRのURL</h2><label>書き込むURL<input class="copy" id="shopurl" type="url" placeholder="https://" value="${esc(shop.url||CFG.url||(usable&&!CFG.sample?u:''))}"></label><p class="small">全部のチャームに同じURLを書き込みます。生年月日は入れません。</p>
  <div class="qr" id="entry"></div><p class="small" style="text-align:center">NFCが使えない方向けの入口QR</p>
  <h2>NFCの書き込み手順</h2><ol><li>タグはNTAG213を用意します。金属の台座に付ける場合は「金属対応」のタグを選びます。</li><li>スマホにアプリ「NFC Tools」を入れます。</li><li>「書く」から「レコードを追加」、「URL」の順に選び、上のURLを入れます。</li><li>「書く」を押して、タグをスマホに近づけます。</li><li>石や金具を付けて完成させてから、下の確認をします。</li><li>問題がなければタグをロックします。ロックすると二度と書きかえられないので、URLが確定してから行います。</li></ol>
  <h2>完成したチャームの確認</h2><ol><li>iPhone（XS・XR以降）：画面をつけ、スマホの上の端をチャームに近づけます。出てきた通知を押すと開きます。</li><li>Android：設定でNFCをオンにし、ロックを解除して、背面の中央あたりを近づけます。</li><li>初めてのスマホで登録画面が出ること、登録後にもう一度かざすと今日の運勢が出ることを確かめます。</li><li>別のスマホでかざして、前の人の内容が出ないことを確かめます。</li></ol>
  <h2>石の場所と取り扱い</h2><p>この店舗にない石は「扱う」を外すと、おすすめに出なくなります。場所は、入れた石だけ結果に表示されます。</p><div>${C.stones.filter(s=>s.on).map(s=>`<div class="row"><img src="${esc(s.photo)}" alt="" loading="lazy"><b>${esc(s.name)}</b><label class="sw"><input type="checkbox" id="on${s.id}" data-on="${s.id}" ${shop.off.includes(s.id)?'':'checked'}>扱う</label><input class="copy" id="loc${s.id}" data-loc="${s.id}" placeholder="${esc(s.place||'例：入口右の棚 上から2段目')}" value="${esc(shop.loc[s.id]||'')}" aria-label="${esc(s.name)}の場所"></div>`).join('')}</div></div>`}
function entryQr(){const e=$('#entry');if(e){const v=$('#shopurl').value.trim();e.innerHTML=/^https?:\/\/.+\..+/.test(v)?qrSvg(v.split('#')[0]):'<p class="small" style="text-align:center;padding:30px 0">URLを入れるとQRが出ます</p>'}}

/* ---------- 画面の切り替え ---------- */
// 大きなタッチ画面（32インチなど）では、幅720の画面と同じ見え方になるまで拡大する
function fit(){const r=document.documentElement,w=innerHeight>innerWidth?innerWidth:innerHeight*.6,z=view==='shop'&&w>760?Math.min(4,w/720):1;r.classList.toggle('big',z>1);r.style.setProperty('--z',z);r.style.setProperty('--vh',innerHeight/z/100+'px')}
addEventListener('resize',fit);
function render(top){fit();app.className=view==='shop'?'shop':view==='staff'?'':'phone';
  app.innerHTML=view==='shop'?shopHtml():view==='staff'?staffHtml():phoneHtml();
  if(view==='staff'){entryQr();if(OMI.can())OMI.load().catch(()=>{})}
  if(top)scrollTo(0,0)}
function go(v){view=v;S={step:'home',buf:''};over.innerHTML='';tab='today';touch();render(true);try{history.replaceState(null,'','#'+v)}catch{}}
const inDate=()=>/^birth/.test(S.step||'')&&view==='shop'||S.reg==='birth',inTime=()=>/^time/.test(S.step||'')&&view==='shop'||S.reg==='time';
function key(k){if(!inDate()&&!inTime())return;const max=inDate()?8:4;S.buf=k==='C'?'':k==='B'?S.buf.slice(0,-1):(S.buf+k).slice(0,max);render()}
addEventListener('keydown',e=>{if(e.target.dataset?.name&&e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(e.target.dataset.name==='0')$('#name1').focus();else{e.target.blur();ACT.namesOk()}return}if(e.target.matches?.('input'))return;if(/^\d$/.test(e.key))key(e.key);if(e.key==='Backspace')key('B')});
function afterTime(t){
  if(view!=='shop'){const b={d:S.d,t},same=me&&me.b.d===b.d;saveMe({b,solo:same?me.solo:null,pair:same?me.pair:null});S={buf:''};tab='today';render(true);return effect([])}
  if(S.step==='time'){S.a.t=t;return goStep('theme')}
  if(S.step==='timeA'){S.a.t=t;return goStep('birthB')}
  S.b.t=t;const g1=gift(chartOf(S.a),S.a);S.g=[g1,gift(chartOf(S.b),S.b,g1)];S.m=scores(S.a,S.b,S.rel);goStep('result');effect(S.g)}
const ACT={
  solo(){S.mode='solo';goStep('birth')},pair(){S.mode='pair';goStep('rel')},
  back(){goStep(back[S.step])},end(){reset()},
  birthOk(){const r=checkDate(S.buf);if(!r?.iso)return;if(view!=='shop'){S.d=r.iso;S.reg='time';S.buf='';return render(true)}
    if(S.step==='birthB'){S.b={d:r.iso};goStep('timeB')}else{S.a={d:r.iso};goStep(S.step==='birth'?'time':'timeA')}},
  timeOk(){const r=checkTime(S.buf);if(r&&!r.err)afterTime(r.min)},timeSkip(){afterTime(null)},
  theme(i){S.theme=i;goStep('status')},status(i){S.status=i;S.stones=chooseStones(chartOf(S.a),S.a,S.theme,i);goStep('result');effect(S.stones)},
  rel(i){S.rel=i;goStep('names')},namesOk(){goStep('birthA')},namesSkip(){S.nm=null;goStep('birthA')},browse(){filter=-1;goStep('browse')},filter(i){filter=i;render()},
  omi(){showOmi()},omiWho(i){if(!OMI.busy)showOmi(i)},omiPrint(){printOmi()},
  async prOn(i,e){const m=$('#prst');e.disabled=true;m.textContent='つないでいます';try{await OMI.connect();m.textContent=prText()}catch(x){console.warn(x);m.textContent=x?.name==='NotFoundError'?'プリンターが選ばれませんでした。電源を入れて、もう一度押してください。':'つながりませんでした。NIIMBOTのアプリを閉じて、もう一度押してください。'}e.disabled=false},
  async prTest(i,e){const m=$('#prst');if(!OMI.ready()||OMI.busy){m.textContent=prText();return}e.disabled=true;m.textContent='印刷しています';try{await OMI.print(await OMI.draw({stem:2,theme:0,step:'相手の好きなものをひとつ聞いてみる',stones:[stoneOf(9),stoneOf(12)].filter(Boolean),url:omiUrl()}));m.textContent='印刷できました'}catch(x){console.warn(x);m.textContent='印刷できませんでした。紙とふたを確かめてください。'}e.disabled=false},
  take(){showTake()},who(i){showTake(i)},close(){S.qr=false;over.innerHTML='';render()},
  demoOpen(i,e){const c=e.dataset.code;go('today');receive(c)},
  accept(){saveMe(incoming);incoming=null;over.innerHTML='';tab='me';render(true);effect(me.pair?.g||me.solo?.stones||[])},
  testSound(){effect([12,33,9])},
  reg(){S={buf:'',reg:'birth'};render(true)},edit(){S={buf:'',reg:'birth'};render(true)},
  copy(i,e){const f=$('#restore');f.select();const ok=()=>{e.textContent='コピーしました'};navigator.clipboard?navigator.clipboard.writeText(f.value).then(ok,()=>{e.textContent='上のリンクを長押しでコピーしてください'}):document.execCommand('copy')&&ok()},
  askDel(){dialog('削除しますか？','生年月日と診断結果を、このスマホから消します。','<button class="btn sub" data-act="close">やめる</button><button class="btn" data-act="del">削除する</button>')},
  del(){store.del(ME);me=null;over.innerHTML='';tab='today';S={buf:''};render(true)}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.closest('#idle'))return calm();const d=b.dataset;
  if(d.key)key(d.key);else if(d.go)go(d.go);else if(d.tab){tab=d.tab;render(true)}else if(d.act)ACT[d.act](+d.i,b)});
app.addEventListener('input',e=>{const t=e.target,d=t.dataset;if(d.name)return setName(+d.name,t.value);
  if(t.id==='sound')shop.mute=!t.checked;else if(t.id==='shopurl'){shop.url=t.value.trim();entryQr()}else if(d.loc){if(t.value.trim())shop.loc[d.loc]=t.value.trim();else delete shop.loc[d.loc]}
  else if(d.on){const n=+d.on;shop.off=shop.off.filter(x=>x!==n);if(!t.checked)shop.off.push(n)}else return;store.set(SHOP,shop)});
// 店頭画面の「Liko」を3秒長押しするとスタッフ設定へ
let hold;app.addEventListener('pointerdown',e=>{if(e.target.id==='logo')hold=setTimeout(()=>go('staff'),3000)});for(const n of['pointerup','pointercancel'])addEventListener(n,()=>clearTimeout(hold));
app.addEventListener('contextmenu',e=>{if(view==='shop')e.preventDefault()});

/* ---------- スプレッドシートの内容を取り込む ---------- */
function csv(t){const R=[[]];let f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){R.at(-1).push(f);f=''}else if(c==='\n'){R.at(-1).push(f);f='';R.push([])}else if(c!=='\r')f+=c}R.at(-1).push(f);return R.slice(1).filter(r=>r[0])}
const EL='木火土金水';
function applySheet(d){
  const st=csv(d['石']).map(r=>{const id=+r[0],old=stoneOf(id),el=EL.indexOf(r[2].trim());if(!Number.isInteger(id)||id<1||id>1023||!r[1]||el<0)return null;
    const t=[...r[3]].reduce((a,c)=>a+({恋:'l',人:'h',仕:'w'}[c]||''),'');
    return{id,name:r[1],el,t:t||'lhw',mean:(r[4]||'').replace(/。$/,''),kind:['染色','人工'].includes(r[5])?r[5]:'',care:r[6]||'',place:r[7]||'',photo:/^https:\/\//.test(r[8]||'')?r[8]:old?.photo||'beads/none.svg',on:r[9]!=='しない'}}).filter(Boolean);
  if(st.length)C.stones=st;
  const lu=[[],[],[],[],[]];csv(d['ラッキー']).forEach(r=>{const e=EL.indexOf(r[0].trim());if(e>=0&&r[1])lu[e].push([r[1],r[2]||''])});if(lu.every(a=>a.length))C.lucky=lu;
  csv(d['文章']).forEach(r=>{const k=r[0].split('.');let o=C;while(k.length>1&&o)o=Object.hasOwn(o,k[0])?o[k.shift()]:null;if(o&&Object.hasOwn(o,k[0])&&typeof o[k[0]]==='string'&&r[2])o[k[0]]=r[2]})}
async function loadSheet(){if(!CFG.sheet)return;const K='liko-sheet';try{const names=['石','ラッキー','文章'],t=await Promise.all(names.map(n=>fetch(`https://docs.google.com/spreadsheets/d/${CFG.sheet}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(n)}`,{signal:AbortSignal.timeout(6000)}).then(r=>{if(!r.ok)throw 0;return r.text()})));
    const d=Object.fromEntries(names.map((n,i)=>[n,t[i]]));if(!/^"?番号/.test(d['石']))throw 0;applySheet(d);store.set(K,d)}catch{const d=store.get(K);if(d)try{applySheet(d)}catch{}}}

/* ---------- 改行を文節の区切りにそろえる（iPhoneでも単語の途中で折り返さない） ---------- */
const KEEP=/(生年)\u0000(月日)|(すれ)\u0000(違)|(気に)\u0000(な)|(心を)\u0000(許)|(言い)\u0000(伝)/g,seen=new WeakSet();
const LONG=/([ァ-ヶー])(?=(アベンチュリン|タイガーアイ|ゴールドストーン|アマゾナイト|アメジスト|オブシディアン|ロードナイト|クォーツ|ジャスパー|フローライト|トルマリン|ターコイズ|カルサイト|レースアゲート))/g;
const chunks=t=>PHRASES(t).join('\u0000').replace(KEEP,m=>m.replace('\u0000','')).replace(LONG,'$1\u0000').split('\u0000');
function tidy(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),L=[];while(w.nextNode()){const n=w.currentNode;if(!seen.has(n)&&n.data.length>3&&/[ぁ-んァ-ヶ一-龠]/.test(n.data)&&!n.parentElement.closest('svg'))L.push(n)}
  for(const n of L){const p=chunks(n.data);seen.add(n);if(p.length<2)continue;const f=document.createDocumentFragment();p.forEach((x,i)=>{if(i)f.append(document.createElement('wbr'));const t=document.createTextNode(x);seen.add(t);f.append(t)});n.replaceWith(f)}}
for(const root of[app,over]){const mo=new MutationObserver(()=>{tidy(root);mo.takeRecords()});mo.observe(root,{childList:true,subtree:true})}

function boot(){const h=location.hash.slice(1);
  if(/^r-/.test(h)){view='today';try{history.replaceState(null,'',location.pathname+location.search)}catch{}render(true);return receive(h.slice(2))}
  view=['shop','staff','today'].includes(h)?h:CFG.start;S={step:'home',buf:''};over.innerHTML='';touch();render(true)}
addEventListener('hashchange',boot);
addEventListener('pageshow',e=>{if(e.persisted&&view==='today')render()});
loadSheet().finally(boot);
}
