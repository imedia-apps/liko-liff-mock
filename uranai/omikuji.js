// おみくじの紙（B1 Pro・50×80mm・300dpi）を1枚の白黒画像にして、店頭のモニターから印刷する
const OMI=(()=>{
const W=568,H=944,X0=0,Y0=12,CW=567,CH=920; // 印刷できる幅は48mm
const YOMI=['まっすぐ伸びる','しなやかに咲く','みんなを照らす','そっと照らす','どっしり構える','実りを育てる','きたえて輝く','みがいて光る','おおらかに流れる','めぐみを注ぐ'];
// タイプ×恋愛・人間関係・仕事。1行9文字まで、4行まで
const TEXT=[
['ゆっくり信頼を|積み重ねる恋。|好きの気持ちは|短くても言葉に。','筋の通った態度が|信頼を集めます。|相手の考えにも|耳をかたむけて。','長く育てる仕事に|強い人。毎日ひとつ|積み上げるのが|いちばんの近道。'],
['寄り添う優しさが|あなたの魅力。|小さなわがままが|距離を縮めます。','聞き上手で自然と|人が集まります。|疲れる前にひとりの|時間をつくって。','人を支えながら|自分も伸びる人。|得意な人と組むと|高く登れます。'],
['まっすぐな好意が|一番の武器。少し|待つ余裕を持つと、|もっと伝わります。','自分から声を|かけられる人。|静かな人の話を|最後まで聞くと吉。','始まりの一歩に|向いています。|細かい仕上げは|得意な人に頼って。'],
['一対一の時間で|魅力が深まる人。|気になることは|早めに話してみて。','少人数の深い縁が|合っています。|大切な人から順に|灯りを向けて。','ひとつのことを|深めて光る人。|集中できる時間を|先に決めて守って。'],
['そばにいるだけで|ほっとされる人。|行き先をひとつ|決めて誘ってみて。','相談されやすい人。|全部を背負わず、|一緒に考えるのが|ちょうどいい距離。','まとめ役が似合い、|信用が力になる人。|小さく始める日を|先に決めて。'],
['尽くす愛が深い人。|してあげた分だけ|受け取って。|頼るのも愛情です。','さりげない気配りで|信頼される人。|できないことは|早めに伝えて。','育てる、教える、|整える仕事が吉。|経験をメモに残すと|財産になります。'],
['好きになったら|行動あるのみ。|時々は弱音も見せて|距離を縮めて。','頼まれると放って|おけない人。|正論の前にまず|「わかるよ」を。','締め切りや勝負に|強い人。休む日も|予定に入れると、|切れ味が続きます。'],
['大切にされるほど|花ひらく人。|察してほしい思いを|一度言葉に。','心を許した人とは|長く続きます。|合わない日こそ|決めつけないで。','質を高める仕事が|得意です。完璧の|手前で一度見せると|もっと良くなる。'],
['新しい景色を一緒に|見られる人と吉。|こまめな連絡を|ひとつ約束して。','だれとでもすぐ|打ち解けられる人。|大事な約束だけは|書き留めておいて。','変化のある場所で|力が伸びます。|やることは三つに|しぼってみて。'],
['言葉にならない|思いも分かる人。|「こう思ったよ」と|確かめてみて。','そっと支える心が|伝わる人。|気持ちが重い日は|早めにひと休み。','調べる、考える、|支える仕事が吉。|ひらめきは消える|前にメモを。']];
const PAIR=['「いつもありがとう」を理由つきで伝える','次に会う日を今日のうちに決める','今日の楽しかったことをひとつ話す','助かったことをひとつ言葉で伝える'];
const A='"Zen Antique",serif',B='900 ',MF='"Zen Old Mincho",serif';
const NUM='〇一二三四五六七八九十';
const img=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
// 縦書き：1文字ずつ置く。のばし棒とかっこは回し、句読点と小さい字は右上へ寄せる
const cells=t=>t.match(/\d{2}|[\s\S]/gu)||[];
function vert(c,t,x,y,s,step,font){c.font=font(s);c.textAlign='center';c.textBaseline='middle';
  for(const ch of cells(t)){const m=y+s/2;c.save();c.translate(x,m);
    if(/[ー〜～「」『』（）()…―－]/.test(ch)){c.rotate(Math.PI/2);if(ch==='ー')c.scale(1,-1);c.fillText(ch,0,0)}
    else if(/[、。]/.test(ch))c.fillText(ch,s*.62,-s*.6);
    else if(/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch))c.fillText(ch,s*.1,-s*.1);
    else if(/^\d{2}$/.test(ch)){c.scale(.86,1);c.fillText(ch,0,0)}
    else c.fillText(/\d/.test(ch)?String.fromCharCode(ch.charCodeAt(0)+65248):ch,0,0);
    c.restore();y+=s*step}
  return y}
// 言葉の切れ目で折り返す
function wrap(t,max){const f=k=>wrap1(t,k),n=f(max).length,lo=Math.max(5,...PHRASES(t).map(p=>cells(p).length));let m=max;while(m>lo&&f(m-1).length===n)m--;return f(m)}
function wrap1(t,max){const o=[''];for(const p of PHRASES(t)){const n=cells(p).length;if(cells(o.at(-1)).length+n<=max)o[o.length-1]+=p;else if(n<=max)o.push(p);else for(const k of cells(p)){if(cells(o.at(-1)).length>=max)o.push('');o[o.length-1]+=k}}return o.filter(Boolean)}
function bead(im,n){const k=document.createElement('canvas');k.width=k.height=n;const c=k.getContext('2d',{willReadFrequently:true});c.fillStyle='#fff';c.fillRect(0,0,n,n);if(im)c.drawImage(im,0,0,n,n);const d=c.getImageData(0,0,n,n),g=new Float32Array(n*n);let lo=255,hi=0;
  const inside=i=>Math.hypot(i%n-n/2+.5,(i/n|0)-n/2+.5)<n*.44;
  for(let i=0;i<n*n;i++){g[i]=d.data[i*4]*.3+d.data[i*4+1]*.59+d.data[i*4+2]*.11;if(inside(i)){lo=Math.min(lo,g[i]);hi=Math.max(hi,g[i])}}
  for(let i=0;i<n*n;i++)g[i]=inside(i)?((g[i]-lo)/(hi-lo||1)-.5)*1.2*255+140:255;
  for(let i=0;i<n*n;i++){const v=g[i]<128?0:255,e=g[i]-v,x=i%n;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255;if(!inside(i))continue;if(x<n-1)g[i+1]+=e*7/16;if(x)g[i+n-1]+=e*3/16;g[i+n]+=e*5/16;if(x<n-1)g[i+n+1]+=e/16}
  c.putImageData(d,0,0);c.strokeStyle='#000';c.lineWidth=2;c.beginPath();c.arc(n/2,n/2,n*.46,0,7);c.stroke();return k}
// o={stem,theme,step,stones:[{id,name}],url}
async function draw(o){
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d',{willReadFrequently:true}),name=C.types[o.stem].name,lines=TEXT[o.stem][o.theme].split('|'),head=C.themes[o.theme].name,step=wrap(o.step,9),all=name+lines.join('')+head+o.step+o.stones.map(s=>s.name).join('')+'四柱推命第番守り今日の一歩毎日の運勢を占うならこれがおすすめオンラインショップへ'+NUM+YOMI[o.stem];
  try{await Promise.all([document.fonts.load('30px "Zen Antique"',all),document.fonts.load('900 30px "Zen Old Mincho"',all)])}catch{}
  const[art,logo,...bi]=await Promise.all([img(`omikuji/${o.stem}.png`),img('omikuji/logo.png'),...o.stones.map(s=>img(`beads/${String(s.id).padStart(2,'0')}.webp`))]);
  c.fillStyle='#fff';c.fillRect(0,0,W,H);c.translate(X0,Y0);c.strokeStyle=c.fillStyle='#000';
  const fr=(a,k,w)=>{const r=CW-a,b=CH-a;c.lineWidth=w;c.beginPath();c.moveTo(a+k,a);c.lineTo(r-k,a);c.arc(r,a,k,Math.PI,Math.PI/2,true);c.lineTo(r,b-k);c.arc(r,b,k,-Math.PI/2,Math.PI,true);c.lineTo(a+k,b);c.arc(a,b,k,0,-Math.PI/2,true);c.lineTo(a,a+k);c.arc(a,a,k,Math.PI/2,0,true);c.closePath();c.stroke()};
  fr(3,22,4);fr(12,22,2);
  const fA=s=>s+'px '+A,fM=s=>B+s+'px '+MF,dot=(x1,y1,x2,y2)=>{c.save();c.setLineDash([0,8]);c.lineCap='round';c.lineWidth=3.4;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.restore()};
  const mid=(t,x,y,s,f,ls=0)=>{c.font=f(s);c.textBaseline='middle';c.textAlign='left';const w=[...t].map(k=>c.measureText(k).width+ls),W=w.reduce((a,b)=>a+b)-ls;let q=x-W/2;[...t].forEach((k,i)=>{c.fillText(k,q,y);q+=w[i]})};
  // 上：ロゴをまん中に、右に番号、左に「四柱推命」
  const lw=158;if(logo)c.drawImage(logo,(CW-lw)/2,30,lw,lw*logo.height/logo.width);
  {const t='第'+NUM[o.stem+1]+'番';vert(c,t,492,44,29,1.24,fA);vert(c,'四柱推命',75,34,27,1.14,fA)}
  if(art)c.drawImage(art,40,164,300,170);mid(YOMI[o.stem],190,356,30,fA,1);
  {const n=[...name].length,s=n>1?100:124;vert(c,name,438,163+(212-(s*1.06*n-s*.06))/2,s,1.06,fA)}
  dot(40,386,CW-40,386);
  // 本文：右から、見出し・4行・区切り・見出し・行
  const cols=1+lines.length+1+step.length,P=Math.min(50,(480-26)/cols),total=cols*P+26;let x=CW/2+total/2-P/2;const y=403;
  vert(c,head,x+3,y,33,1.14,fA);for(const l of lines){x-=P;vert(c,l,x,y,30.5,1,fM)}
  x-=P/2+13;dot(x,y,x,y+272);x-=13+P/2;vert(c,'今日の一歩',x+3,y,33,1.06,fA);for(const l of step){x-=P;vert(c,l,x,y,30.5,1,fM)}
  dot(40,692,CW-40,692);
  // 守り石
  mid('守り石',78,730,26,fA,1);
  const one=o.stones.length<2;o.stones.forEach((s,i)=>{const bx=one?170:132+i*200,cy=730;c.drawImage(bead(bi[i],54),bx,cy-27);
    const nm=(one?[s.name.replace(/[ 　]+/g,' ')]:s.name.replace(/[ 　]+/g,'|').replace(/([ァ-ヶー])(?=(アベンチュリン|タイガーアイ|ゴールドストーン|アマゾナイト|アメジスト|オブシディアン|ロードナイト|クォーツ|ジャスパー|フローライト|トルマリン|ターコイズ|カルサイト|レースアゲート|オニキス|マラカイト|ハウライト|ジェード))/,'$1|').split('|')),tx=bx+62,w=one?290:134;
    let f=one?27:23;c.font=fM(f);const mw=Math.max(...nm.map(t=>c.measureText(t).width));if(mw>w)f=Math.floor(f*w/mw);c.font=fM(f);c.textAlign='left';c.textBaseline='middle';nm.forEach((t,k)=>c.fillText(t,tx,cy+(k-(nm.length-1)/2)*(f+4)))});
  // QR：毎日の運勢用のチャーム（オンラインショップ）
  const q=qrcode(0,'M');q.addData(o.url);q.make();const n=q.getModuleCount(),z=Math.max(3,Math.floor(120/n)),qs=n*z,qx=46,qy=768+Math.round((116-qs)/2);for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))c.fillRect(qx+k*z,qy+r*z,z,z);
  const cx=(qx+qs+14+CW-30)/2;mid('毎日の運勢を占うなら',cx,786,28,fM,0);mid('これがおすすめ',cx,826,37,fA,2);mid('オンラインショップへ',cx,865,24,fM,0);
  // 白か黒だけにする
  const d=c.getImageData(0,0,W,H);for(let i=0;i<d.data.length;i+=4){const v=d.data[i]*.3+d.data[i+1]*.59+d.data[i+2]*.11>150?255:0;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}c.putImageData(d,0,0);
  return cv}

/* ---------- プリンター（NIIMBOT B1 Pro） ---------- */
let client=null,device=null,lib=null,busy=false,again=null,wanted=false,on=()=>{};
const can=()=>!!navigator.bluetooth?.requestDevice;
const load=()=>lib||(lib=new Promise((ok,ng)=>{const s=document.createElement('script');s.src='niimbot.js';s.onload=()=>ok(window.niimbluelib);s.onerror=()=>{lib=null;s.remove();ng(new Error('load'))};document.head.append(s)}));
const ready=()=>!!client?.isConnected();
async function open(){const N=await load(),k=new N.NiimbotBluetoothClient();k.on('disconnect',()=>{if(client===k){on();if(wanted)retry(3000)}});await k.connect({authorizedDevice:device});client=k;try{k.startHeartbeat()}catch{}on()}
function retry(ms){clearTimeout(again);again=setTimeout(async()=>{if(!wanted||ready()||busy)return;try{await open()}catch{retry(Math.min(ms*2,60000))}},ms)}
// 端末の選択画面はボタンを押したときしか出せないので、スタッフ設定で最初に1回つなぐ
async function connect(){const N=await load(),svc=N.BleDefaultConfiguration?.SERVICES||['e7810a71-73ae-499d-8c15-faa9aef0c3f2'];
  device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'B1'},{namePrefix:'NIIMBOT'},{services:svc}],optionalServices:svc});wanted=true;await open()}
async function print(cv){if(busy)throw new Error('busy');if(!ready())throw new Error('off');busy=true;let t=null;
  try{const N=await load(),e=N.ImageEncoder.encodeCanvas(cv,N.PageColorType?.SingleColor,'top');try{client.stopHeartbeat()}catch{}
    t=client.protocol.newPrintTask(client.getPrintTaskType()||'D110M_V4',{totalPages:1,density:3,labelType:N.LabelType.WithGaps,statusTimeoutMs:8000});
    let tm;try{await Promise.race([(async()=>{await t.printInit();await t.printPage(e,1);await t.waitForPageFinished();await t.waitForFinished()})(),new Promise((_,ng)=>{tm=setTimeout(()=>ng(new Error('timeout')),40000)})])}finally{clearTimeout(tm);try{client.protocol.cancelStatusPoll()}catch{}}}
  finally{if(t&&ready())try{await t.printEnd()}catch{}busy=false;try{if(ready())client.startHeartbeat()}catch{}if(wanted&&!ready())retry(1000)}}
return{draw,can,load,ready,connect,print,PAIR,TEXT,YOMI,get busy(){return busy},set onchange(f){on=f}}
})();
