// VIZE Collage maker: smart grids, uncropped layouts, shape collages and freeform.
// Ported from the standalone "collage maker.html" into VIZE; Shape mode is new.
// Self-hosted fonts (the site's Content-Security-Policy blocks third-party font CDNs).
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/900.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/caveat/500.css';
import '@fontsource/caveat/700.css';
import '@fontsource/bebas-neue/400.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import '@fontsource/jetbrains-mono/400.css';
import './collage.css';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const cv=$('#cv'),ctx=cv.getContext('2d'),stage=$('#stage');
const mc=document.createElement('canvas').getContext('2d');
const FILT='filter' in ctx;
const ACC='#ff3d8b';
const IMGS=new Map();let uid=1;const nid=()=>'n'+Date.now().toString(36)+(uid++);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const PRESETS=[
 {id:'ig-square',name:'Instagram post',sub:'1:1',W:1080,H:1080},
 {id:'ig-portrait',name:'Instagram portrait',sub:'4:5',W:1080,H:1350},
 {id:'ig-story',name:'Story / Reel',sub:'9:16',W:1080,H:1920},
 {id:'ig-land',name:'Instagram landscape',sub:'1.91:1',W:1080,H:566},
 {id:'carousel',name:'Carousel panorama',sub:'4:5 slides',W:2160,H:1350},
 {id:'fb',name:'Facebook / link post',sub:'1.91:1',W:1200,H:630},
 {id:'pin',name:'Pinterest pin',sub:'2:3',W:1000,H:1500},
 {id:'yt',name:'YouTube thumbnail',sub:'16:9',W:1280,H:720},
 {id:'a4',name:'A4 print',sub:'300 dpi',W:2480,H:3508}];
const SWATCH=['#ffffff','#111111','#f2eee6','#e9e4dc','#d8342a','#f7c948','#1f3a5f','#2f6b4f','#f4c4c4','#9bc1e6'];
const GRADS=[['#ff9a8b','#ff6a88'],['#a1c4fd','#c2e9fb'],['#f6d365','#fda085'],['#84fab0','#8fd3f4'],['#232526','#414345'],['#fbc2eb','#a6c1ee'],['#ffecd2','#fcb69f'],['#0f2027','#2c5364']];
const FONTS=['Inter','Poppins','Figtree','DM Serif Display','Playfair Display','Caveat','Bebas Neue','Space Mono'];
const NF={b:100,c:100,s:100,g:0,sp:0,h:0};
const LOOKS={Original:{},Vivid:{b:104,c:112,s:140},Warm:{sp:25,s:115,b:104},Cool:{h:-8,s:90,b:103,c:104},Fade:{c:82,s:78,b:110},Mono:{g:100,c:108},Noir:{g:100,c:150,b:90},Retro:{sp:50,c:92,s:80,b:105}};
const HINTS={grid:'Photos fill a tidy grid. Pick a layout, or let Smart fit choose the one that crops your photos least.',justify:'Every photo stays whole and uncropped. Rows share a height, columns share a width, or every photo gets the same-size box.',shape:'Photos are packed into a shape (a heart, star, word or your own silhouette) and every photo stays whole.',free:'Place photos anywhere: move, resize, rotate, layer and align them.'};

let S={W:1080,H:1350,preset:'ig-portrait',slides:2,mode:'grid',lay:0,weights:null,prop:false,gap:14,pad:14,radius:6,border:0,bcol:'#ffffff',shadow:false,bg:{type:'solid',c1:'#ffffff',c2:'#f2eee6',ang:135},jstyle:'rows',jalign:'center',shape:{kind:'heart',text:'LOVE',stretch:false,backdrop:true,bcol:'#ff3d8b',outline:true,mask:null},items:[]};
const V={safe:false,g34:false};
let sel=new Set(),VK=1,DPR=1,guides=[],drag=null;

/* ---------- history ---------- */
const HS={st:[],i:-1};
function commit(){const s=JSON.stringify(S);if(HS.st[HS.i]===s)return;HS.st=HS.st.slice(0,HS.i+1);HS.st.push(s);if(HS.st.length>100)HS.st.shift();HS.i=HS.st.length-1;updUndo()}
function restore(){S=JSON.parse(HS.st[HS.i]);for(const id of [...sel])if(!byId(id))sel.delete(id);LC.n=-1;fitCanvas();syncUI();renderEdit();updUndo()}
function undo(){if(HS.i>0){HS.i--;restore()}}
function redo(){if(HS.i<HS.st.length-1){HS.i++;restore()}}
function updUndo(){$('#undoB').disabled=HS.i<=0;$('#redoB').disabled=HS.i>=HS.st.length-1}

/* ---------- helpers ---------- */
const byId=id=>S.items.find(i=>i.id===id);
const imgItems=()=>S.items.filter(i=>i.k==='img'&&IMGS.has(i.src));
const selItems=()=>[...sel].map(byId).filter(Boolean);
const selOne=()=>{const a=selItems();return a.length===1?a[0]:null};
const rotOf=it=>(it.k==='text'||S.mode==='free')?(it.rot||0):0;
const asp=it=>{const m=IMGS.get(it.src);return it.r90%2?m.h/m.w:m.w/m.h};
const fontStr=t=>`${t.bold?700:500} ${t.size}px "${t.font}", sans-serif`;
function tMeasure(t){mc.font=fontStr(t);const lines=String(t.text||' ').split('\n');const lh=t.size*1.18;const w=Math.max(t.size*.5,...lines.map(l=>mc.measureText(l).width));const padX=t.bgOn?t.size*.5:t.size*.08,padY=t.bgOn?t.size*.28:t.size*.04;return{lines,lh,w:w+2*padX,h:lines.length*lh+2*padY,padX,padY}}
function frameOf(it){if(it.k==='text'){const m=tMeasure(it);return{x:it.x-m.w/2,y:it.y-m.h/2,w:m.w,h:m.h}}return it.frame}
function toLocal(it,p){const f=frameOf(it);const a=-rotOf(it)*Math.PI/180,dx=p.x-(f.x+f.w/2),dy=p.y-(f.y+f.h/2);return{x:dx*Math.cos(a)-dy*Math.sin(a),y:dx*Math.sin(a)+dy*Math.cos(a),f}}
function hit(it,p){const l=toLocal(it,p);return Math.abs(l.x)<=l.f.w/2&&Math.abs(l.y)<=l.f.h/2}
function topAt(p,skip){const list=S.mode==='free'?[...S.items].reverse():[...S.items.filter(i=>i.k==='text').reverse(),...imgItems()];return list.find(it=>it!==skip&&frameOf(it)&&hit(it,p))}
function bw(f){return Math.max(0,Math.min(S.border,f.w/3,f.h/3))}
function inner(f){const b=bw(f);return{w:f.w-2*b,h:f.h-2*b,b}}
// Justify & shape frames already match each photo's proportions, so cover never crops
const effFit=it=>(S.mode==='justify'||S.mode==='shape')?'cover':it.fit;
function place(it,f){const m=IMGS.get(it.src);const iw=it.r90%2?m.h:m.w,ih=it.r90%2?m.w:m.h;const base=effFit(it)==='cover'?Math.max(f.w/iw,f.h/ih):Math.min(f.w/iw,f.h/ih);const s=base*(it.zoom||1),dw=iw*s,dh=ih*s;return{x:(f.w-dw)/2*(1+it.px),y:(f.h-dh)/2*(1+it.py),dw,dh}}
function visible(it){if(!it.frame)return 1;const f=inner(it.frame),P=place(it,f);const vw=Math.max(0,Math.min(f.w,P.x+P.dw)-Math.max(0,P.x)),vh=Math.max(0,Math.min(f.h,P.y+P.dh)-Math.max(0,P.y));return vw*vh/(P.dw*P.dh)}
function filt(it){const f={...NF,...it.flt};const p=[];if(f.b!==100)p.push(`brightness(${f.b}%)`);if(f.c!==100)p.push(`contrast(${f.c}%)`);if(f.s!==100)p.push(`saturate(${f.s}%)`);if(f.g)p.push(`grayscale(${f.g}%)`);if(f.sp)p.push(`sepia(${f.sp}%)`);if(f.h)p.push(`hue-rotate(${f.h}deg)`);return p.join(' ')||'none'}
let tT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('show'),2800)}

/* ---------- layouts ---------- */
function gridCells(L,W,H,pad,gap,wts,A,prop){const R=L.d==='rows';const iw=W-2*pad,ih=H-2*pad,G=L.g.length;
 const w=(wts&&wts.length===G)?wts:L.g.map(()=>1);const sum=w.reduce((a,b)=>a+b,0);
 const major=(R?ih:iw)-gap*(G-1);const cells=[],groups=[];let pos=pad,idx=0;
 L.g.forEach((cnt,gi)=>{const size=major*w[gi]/sum;groups.push({start:pos,size});
  const minor=(R?iw:ih)-gap*(cnt-1);const ws=[];for(let j=0;j<cnt;j++){const a=A[idx+j]||1;ws.push(prop?(R?a:1/a):1)}
  const ss=ws.reduce((a,b)=>a+b,0);let q=pad;
  ws.forEach(x=>{const m=minor*x/ss;cells.push(R?{x:q,y:pos,w:m,h:size}:{x:pos,y:q,w:size,h:m});q+=m+gap});
  idx+=cnt;pos+=size+gap});
 return{cells,groups,major,R,w,sum}}
function genLayouts(n){if(!n)return[];if(n===1)return[{d:'rows',g:[1]}];
 const r=Math.ceil(Math.sqrt(n)),C=[];const add=g=>{if(g.length&&g.every(x=>x>0)&&!C.some(c=>c.join()===g.join()))C.push(g)};
 const bal=(m,k,front)=>{const b=Math.floor(m/k),e=m%k;return Array.from({length:k},(_,i)=>b+((front?i<e:i>=k-e)?1:0))};
 for(let k=Math.max(1,r-1);k<=Math.min(n,r+1);k++){add(bal(n,k,true));add(bal(n,k,false))}
 if(n>=3)for(const k of [1,2,Math.max(1,r-1)]){if(k<n){const rest=bal(n-1,k,true);add([1,...rest]);add([...rest,1])}}
 if(n>=5)add([2,...bal(n-2,Math.max(1,r-1),true)]);
 const sc=g=>{const m=n/g.length;return g.reduce((a,x)=>a+(x-m)**2,0)/g.length+Math.abs(g.length-r)*.35};
 C.sort((a,b)=>sc(a)-sc(b));
 const out=[],sigs=new Set();
 C.forEach(g=>['rows','cols'].forEach(d=>{const L={d,g};const sig=gridCells(L,100,100,0,0,null,[],false).cells.map(c=>[c.x,c.y,c.w,c.h].map(Math.round).join(',')).sort().join('|');if(!sigs.has(sig)){sigs.add(sig);out.push(L)}}));
 return out.slice(0,16)}
let LC={n:-1,list:[]};
function curLayouts(){const n=imgItems().length;if(LC.n!==n)LC={n,list:genLayouts(n)};return LC.list}
function curLayout(){const Ls=curLayouts();return Ls[clamp(S.lay,0,Ls.length-1)]}
function partition(A,r){const tot=A.reduce((a,b)=>a+b,0);const rows=[];let cur=[],acc=0;
 for(let i=0;i<A.length;i++){const left=A.length-i,rowsLeft=r-rows.length,tgt=tot*(rows.length+1)/r;
  if(cur.length&&rowsLeft>1&&(left<=rowsLeft-1||Math.abs(acc+A[i]-tgt)>Math.abs(acc-tgt))){rows.push(cur);cur=[]}
  cur.push(A[i]);acc+=A[i]}
 rows.push(cur);return rows.length===r?rows:null}
function justify(A0,W,H,pad,gap,R){const n=A0.length;const W0=(R?W:H)-2*pad,H0=(R?H:W)-2*pad;const A=R?A0:A0.map(a=>1/a);let best=null;
 for(let r=1;r<=n;r++){const rows=partition(A,r);if(!rows)continue;const sA=rows.map(row=>row.reduce((a,b)=>a+b,0));
  const sInv=sA.reduce((t,s)=>t+1/s,0),sGap=rows.reduce((t,row,i)=>t+gap*(row.length-1)/sA[i],0);
  const w=Math.min(W0,(H0-gap*(r-1)+sGap)/sInv);const hs=rows.map((row,i)=>(w-gap*(row.length-1))/sA[i]);
  if(hs.some(h=>h<=2))continue;const area=hs.reduce((t,h,i)=>t+h*h*sA[i],0);
  if(!best||area>best.area)best={area,rows,hs,w}}
 if(!best)return A0.map(()=>({x:pad,y:pad,w:10,h:10}));
 const totH=best.hs.reduce((a,b)=>a+b,0)+gap*(best.rows.length-1);const al=S.jalign==='start'?0:S.jalign==='end'?1:.5;
 let y=pad+(H0-totH)*al;const out=[];
 best.rows.forEach((row,i)=>{const h=best.hs[i];const rw=row.reduce((t,a)=>t+a*h,0)+gap*(row.length-1);let x=pad+(W0-rw)/2;row.forEach(a=>{const w=a*h;out.push(R?{x,y,w,h}:{x:y,y:x,w:h,h:w});x+=w+gap});y+=h+gap});
 return out}
function uniform(A,W,H,pad,gap){const n=A.length,W0=W-2*pad,H0=H-2*pad;let best=null;
 for(let c=1;c<=n;c++){const r=Math.ceil(n/c),cw=(W0-gap*(c-1))/c,ch=(H0-gap*(r-1))/r;if(cw<=2||ch<=2)continue;let area=0;A.forEach(a=>{const w=Math.min(cw,ch*a);area+=w*w/a});if(!best||area>best.area)best={c,r,cw,ch,area}}
 const{c,cw,ch}=best;return A.map((a,i)=>{const row=Math.floor(i/c),col=i%c,inRow=Math.min(c,n-row*c),rowW=inRow*cw+gap*(inRow-1);const x0=pad+(W0-rowW)/2+col*(cw+gap),y0=pad+row*(ch+gap);const w=Math.min(cw,ch*a),h=w/a;return{x:x0+(cw-w)/2,y:y0+(ch-h)/2,w,h}})}
let GEO=null;
function layout(){const ims=imgItems();GEO=null;if(!ims.length)return;
 if(S.mode==='free'){ims.forEach((it,i)=>{if(!it.frame)it.frame=defFrame(it,i)});return}
 const A=ims.map(asp);let fr;
 if(S.mode==='grid'){const g=gridCells(curLayout(),S.W,S.H,S.pad,S.gap,S.weights,A,S.prop);GEO=g;fr=g.cells}
 else if(S.mode==='shape')fr=shapeFrames(A);
 else fr=S.jstyle==='uniform'?uniform(A,S.W,S.H,S.pad,S.gap):justify(A,S.W,S.H,S.pad,S.gap,S.jstyle!=='cols');
 ims.forEach((it,i)=>it.frame=fr[i])}
function defFrame(it,i){const a=asp(it);const w=Math.min(S.W*.45,S.H*.45*a),h=w/a;const o=(i%6)*S.W*.03;return{x:S.W/2-w/2+o,y:S.H/2-h/2+o,w,h}}
function natW(L,A){let j=0;return L.g.map(cnt=>{const a=A.slice(j,j+cnt);j+=cnt;return L.d==='rows'?1/a.reduce((s,x)=>s+x,0):1/a.reduce((s,x)=>s+1/x,0)})}
function bestLayout(){const A=imgItems().map(asp);let best=null;
 curLayouts().forEach((L,i)=>{const w=natW(L,A);const{cells}=gridCells(L,S.W,S.H,S.pad,S.gap,w,A,true);const v=cells.reduce((t,c,j)=>{const fa=c.w/c.h;return t+Math.min(A[j],fa)/Math.max(A[j],fa)},0)/cells.length;if(!best||v>best.v+1e-6)best={i,w,v,cells}});
 return best}

/* ---------- shape mode: pack whole photos into a silhouette ----------
   The shape is rasterised into a small mask. For a candidate photo height h, the
   shape is cut into horizontal bands of height h; in each band we find the spans
   that lie fully inside the shape and fill them left to right with photos at their
   own proportions (never cropped). A search then picks the largest h that still
   fits every photo, so the photos fill the shape as fully as possible. */
const SHAPES=[['heart','Heart'],['circle','Circle'],['star','Star'],['hexagon','Hexagon'],['diamond','Diamond'],['triangle','Triangle'],['text','Word'],['upload','Your shape']];
const MASKS=new Map(),TINTS=new Map();
let FEPOCH=0;
const SHAPE_FONT=s=>`900 ${s}px "Figtree","Inter",sans-serif`;
const shapeText=()=>(String(S.shape.text||'').trim()||'VIZE').slice(0,12);
document.fonts&&document.fonts.load(SHAPE_FONT(100),'VIZE').then(()=>{FEPOCH++;dirty()}).catch(()=>{});

function shapePoints(kind){
 if(kind==='heart'){const p=[];for(let i=0;i<180;i++){const t=i/180*Math.PI*2;p.push([16*Math.sin(t)**3,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))])}return p}
 if(kind==='star'){const p=[];for(let i=0;i<10;i++){const r=i%2?.5:1,a=-Math.PI/2+i*Math.PI/5;p.push([r*Math.cos(a),r*Math.sin(a)])}return p}
 if(kind==='hexagon')return Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)]);
 if(kind==='diamond')return[[0,-1],[.78,0],[0,1],[-.78,0]];
 if(kind==='triangle')return[[0,-1],[1.1,.9],[-1.1,.9]];
 return null}
function bounds(pts){const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
/** Map points into box b (stretching to the box, or centred at their own proportions) */
function norm(pts,b,keep){const B=bounds(pts);let sx=b.w/B.w,sy=b.h/B.h,ox=b.x,oy=b.y;
 if(keep){const s=Math.min(sx,sy);ox+=(b.w-B.w*s)/2;oy+=(b.h-B.h*s)/2;sx=sy=s}
 return pts.map(([x,y])=>[ox+(x-B.x)*sx,oy+(y-B.y)*sy])}
/** Split text into n balanced lines (by words when it has spaces, else by letters) */
function splitLines(t,n){const words=t.includes(' ')?t.split(/\s+/):[...t],sep=t.includes(' ')?' ':'';
 if(n<=1||words.length<n)return[words.join(sep)];
 const lines=[];let start=0;
 for(let k=n;k>0;k--){const left=words.length-start,take=Math.round(left/k);lines.push(words.slice(start,start+take).join(sep));start+=take}
 return lines.filter(Boolean)}
function measureLines(lines){mc.font=SHAPE_FONT(100);
 const ms=lines.map(l=>mc.measureText(l)),asc=Math.max(...ms.map(m=>m.actualBoundingBoxAscent)),desc=Math.max(...ms.map(m=>m.actualBoundingBoxDescent));
 const adv=(asc+desc)*1.1,ws=ms.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight);
 return{lines,ms,asc,adv,ws,tw:Math.max(1,...ws),th:Math.max(1,(lines.length-1)*adv+asc+desc)}}
/** Word shapes: break into the number of lines whose block best matches the canvas proportions */
let TM={key:''};
function textMetrics(){const t=shapeText(),{W,H,pad}=S,target=(W-2*pad)/(H-2*pad),key=t+'|'+target.toFixed(3)+'|'+FEPOCH;
 if(TM.key===key)return TM.m;
 let best=null;
 for(let n=1;n<=Math.min(4,t.replace(/\s/g,'').length);n++){const m=measureLines(splitLines(t,n));const err=Math.abs(Math.log((m.tw/m.th)/target));if(!best||err<best.err-.05)best={err,m}}
 TM={key,m:best.m};return best.m}
/** The shape's natural width/height ratio */
function shapeAspect(){const k=S.shape.kind;
 if(k==='circle')return 1;
 if(k==='text'){const t=textMetrics();return t.tw/t.th}
 if(k==='upload'){const m=MASKS.get(S.shape.mask);return m?m.width/m.height:1}
 const B=bounds(shapePoints(k));return B.w/B.h}
/** Where the shape sits on the canvas: inside the outer margin, at its own proportions unless stretched */
function shapeBox(){const{W,H,pad}=S,bw=W-2*pad,bh=H-2*pad;
 if(S.shape.stretch)return{x:pad,y:pad,w:bw,h:bh};
 const a=shapeAspect();let w=bw,h=bw/a;if(h>bh){h=bh;w=bh*a}
 return{x:pad+(bw-w)/2,y:pad+(bh-h)/2,w,h}}
function tinted(mask,color){const key=mask.dataset.id+'|'+color;let t=TINTS.get(key);
 if(!t){t=document.createElement('canvas');t.width=mask.width;t.height=mask.height;const g=t.getContext('2d');g.drawImage(mask,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,t.width,t.height);if(TINTS.size>20)TINTS.clear();TINTS.set(key,t)}
 return t}
/** A thin ring tracing an uploaded shape's border (its editing outline) */
function edgeOf(mask,color){const key=mask.dataset.id+'|edge|'+color;let t=TINTS.get(key);
 if(!t){t=document.createElement('canvas');t.width=mask.width;t.height=mask.height;const g=t.getContext('2d');
  g.drawImage(tinted(mask,color),0,0);g.globalCompositeOperation='destination-out';
  const d=Math.max(2,Math.round(Math.max(mask.width,mask.height)/180));
  for(const[dx,dy]of[[d,0],[-d,0],[0,d],[0,-d]])g.drawImage(mask,dx,dy);
  TINTS.set(key,t)}
 return t}
/** Draw the shape filled (backdrop & mask) or as a dashed outline (editing guide) */
function paintShape(c,b,how,color,lw=2){const k=S.shape.kind;c.save();
 if(k==='text'){const t=textMetrics();c.translate(b.x,b.y);const sx=b.w/t.tw,sy=b.h/t.th;c.scale(sx,sy);
  c.font=SHAPE_FONT(100);c.textAlign='left';c.textBaseline='alphabetic';
  if(how==='fill')c.fillStyle=color;else{c.strokeStyle=color;c.lineWidth=lw/Math.min(sx,sy);c.setLineDash([4*lw/sx,3*lw/sx])}
  t.lines.forEach((line,i)=>{const x=(t.tw-t.ws[i])/2+t.ms[i].actualBoundingBoxLeft,y=t.asc+i*t.adv;how==='fill'?c.fillText(line,x,y):c.strokeText(line,x,y)})}
 else if(k==='upload'){const m=MASKS.get(S.shape.mask);if(m)c.drawImage(how==='fill'?tinted(m,color):edgeOf(m,color),b.x,b.y,b.w,b.h)}
 else{c.beginPath();
  if(k==='circle')c.ellipse(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2,0,0,Math.PI*2);
  else norm(shapePoints(k),b,false).forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));
  c.closePath();
  if(how==='fill'){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.lineWidth=lw;c.setLineDash([lw*4,lw*3]);c.stroke()}}
 c.restore()}
/** Rasterise the shape; P holds per-column running counts of outside pixels for O(1) band checks */
let MK={key:''};
function shapeMask(){const b=shapeBox();const key=JSON.stringify([S.W,S.H,S.pad,S.shape.kind,S.shape.text,S.shape.stretch,S.shape.mask,FEPOCH]);
 if(MK.key===key)return MK;
 const R=Math.min(1,420/Math.max(b.w,b.h)),mw=Math.max(8,Math.round(b.w*R)),mh=Math.max(8,Math.round(b.h*R));
 const c=document.createElement('canvas');c.width=mw;c.height=mh;const g=c.getContext('2d',{willReadFrequently:true});
 paintShape(g,{x:0,y:0,w:mw,h:mh},'fill','#000');
 const d=g.getImageData(0,0,mw,mh).data,P=new Int32Array(mw*(mh+1));let inside=0;
 for(let x=0;x<mw;x++){let out=0;for(let y=0;y<mh;y++){P[x*(mh+1)+y]=out;if(d[(y*mw+x)*4+3]<128)out++;else inside++}P[x*(mh+1)+mh]=out}
 MK={key,b,R,mw,mh,P,area:inside/(R*R)};return MK}
/** Horizontal spans fully inside the shape between canvas rows y0 and y1 */
function bandSpans(M,y0,y1){const r0=clamp(Math.floor((y0-M.b.y)*M.R),0,M.mh),r1=clamp(Math.ceil((y1-M.b.y)*M.R),0,M.mh);
 if(r1<=r0)return[];const out=[],H1=M.mh+1;let st=-1;
 for(let x=0;x<=M.mw;x++){const ins=x<M.mw&&M.P[x*H1+r1]-M.P[x*H1+r0]===0;
  if(ins&&st<0)st=x;else if(!ins&&st>=0){out.push({x:M.b.x+st/M.R,w:(x-st)/M.R});st=-1}}
 return out}
/** The span inside the shape, between rows y0 and y1, that contains x (or null) */
function spanAt(M,y0,y1,x){return bandSpans(M,y0,y1).find(s=>x>=s.x&&x<=s.x+s.w)||null}
/**
 * Fill the shape with photos (aspects A), using justified rows: for a target height h,
 * each span inside the shape takes the photos that best fill it, then the row height is
 * adjusted so they span it edge to edge (re-checked so the row stays inside the shape).
 * Rows start `off` below the shape's top. Returns how many photos fit and their frames.
 */
function packShape(A,h,M,off=0){const gap=S.gap,n=A.length,out=[],bottom=M.b.y+M.b.h+.5;let i=0,y=M.b.y+off;
 while(i<n&&y+h*.4<=bottom){
  const spans=bandSpans(M,y,Math.min(y+h,bottom));
  if(!spans.length){y+=Math.max(1,h*.15);continue}   // creep down until the shape has room
  let rowH=0;const row=[];
  for(const s of spans){if(i>=n)break;
   // Photos that best fill this span at height h
   let k=0,sa=0;
   while(i+k<n){const sa2=sa+A[i+k],w2=sa2*h+gap*k;
    if(w2<=s.w){k++;sa=sa2;continue}
    const wNow=sa*h+gap*Math.max(0,k-1);
    if(!k||w2-s.w<s.w-wNow){k++;sa=sa2}
    break}
   const gaps=gap*(k-1);
   // Row height that makes them fill the span; never more than 1.5x the target
   let hr=Math.min(h*1.5,(s.w-gaps)/sa),sp=s;
   for(let t=0;t<5;t++){const s2=spanAt(M,y,Math.min(y+hr,bottom),s.x+s.w/2);
    if(!s2){hr*=.85;continue}sp=s2;const need=sa*hr+gaps;if(need<=s2.w+.5&&y+hr<=bottom)break;
    hr=Math.min(hr*.98,(s2.w-gaps)/sa,bottom-y)}
   if(hr<h*.6)continue;   // too cramped here: leave this span empty rather than shrink a photo to a sliver
   row.push({i,k,sa,hr,sp});rowH=Math.max(rowH,hr);i+=k}
  if(!row.length){y+=Math.max(1,h*.15);continue}
  for(const r of row){const rw=r.sa*r.hr+gap*(r.k-1);let x=r.sp.x+(r.sp.w-rw)/2;const yy=y+(rowH-r.hr)/2;
   for(let j=0;j<r.k;j++){const w=A[r.i+j]*r.hr;out.push({x,y:yy,w,h:r.hr});x+=w+gap}}
  y+=rowH+gap}
 return{placed:i,frames:out}}
let SF={key:''};
/** Largest photo height that fits all n photos, for rows shifted down by `frac` of a row */
function bestHeight(A,M,frac){const n=A.length,sum=A.reduce((s,a)=>s+a,0);
 const fits=h=>packShape(A,h,M,frac*(h+S.gap)).placed>=n;
 // Start from the height that would cover the shape's area, then bracket and bisect
 let lo=Math.sqrt(M.area/sum)*.9;
 while(lo>4&&!fits(lo))lo*=.85;
 if(lo<=4)return 0;
 let hi=lo;for(let t=0;t<40&&fits(hi);t++)hi*=1.06;
 for(let t=0;t<16;t++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}
 return lo}
function shapeFrames(A){const M=shapeMask(),n=A.length;if(!n)return[];
 const key=M.key+'|'+S.gap+'|'+A.map(a=>a.toFixed(4)).join(',');if(SF.key===key)return SF.frames;
 // Where the row grid starts matters (e.g. a heart's thin top lobes can waste a whole
 // row), so try several vertical offsets and keep the one that allows the biggest photos.
 let best={h:0,frac:0};
 for(let f=0;f<4;f++){const h=bestHeight(A,M,f/4);if(h>best.h*1.001)best={h,frac:f/4}}
 const frames=best.h?packShape(A,best.h,M,best.frac*(best.h+S.gap)).frames
  :justify(A,S.W,S.H,S.pad,S.gap,true);   // shape too small for this many photos
 SF={key,frames};return frames}
function shapeIcon(k){
 if(k==='text')return'<svg viewBox="0 0 40 40"><text x="20" y="27" text-anchor="middle" font-size="19" font-weight="900" font-family="Figtree,Inter,sans-serif">Aa</text></svg>';
 if(k==='upload')return'<svg class="o" viewBox="0 0 40 40"><path d="M20 26V11m-6 6 6-6 6 6M11 30h18"/></svg>';
 if(k==='circle')return'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15"/></svg>';
 const pts=norm(shapePoints(k),{x:5,y:5,w:30,h:30},true);
 return`<svg viewBox="0 0 40 40"><path d="M${pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')}Z"/></svg>`}
function syncShapeUI(){const sh=S.shape;
 $('#shapes').innerHTML=SHAPES.map(([k,l])=>`<button class="shp${sh.kind===k?' on':''}" data-shape="${k}" aria-pressed="${sh.kind===k}">${shapeIcon(k)}<span>${l}</span></button>`).join('');
 $('#shTextW').hidden=sh.kind!=='text';$('#shUpW').hidden=sh.kind!=='upload';$('#shColW').hidden=!sh.backdrop;$('#shOutW').hidden=sh.backdrop;
 const ti=$('#shText');if(document.activeElement!==ti)ti.value=sh.text;
 $$('#o-shape [data-sh]').forEach(i=>{if(i.type==='checkbox')i.checked=!!sh[i.dataset.sh];else if(i.type==='color')i.value=sh.bcol})}
/** Turn an uploaded image into a mask: transparency if it has any, otherwise dark = inside */
function loadMask(file){return new Promise((res,rej)=>{const url=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{URL.revokeObjectURL(url);const w0=im.naturalWidth||512,h0=im.naturalHeight||512,s=Math.min(1,700/Math.max(w0,h0));
  const w=Math.max(1,Math.round(w0*s)),h=Math.max(1,Math.round(h0*s));
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,w,h);const img=g.getImageData(0,0,w,h),d=img.data;
  let clear=0;for(let i=3;i<d.length;i+=4)if(d[i]<200)clear++;const useAlpha=clear>d.length/4*.02;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const on=useAlpha?d[i+3]>=128:(d[i+3]>=128&&(.299*d[i]+.587*d[i+1]+.114*d[i+2])<128);
   d[i]=d[i+1]=d[i+2]=0;d[i+3]=on?255:0;if(on){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)return rej(new Error('empty'));
  g.putImageData(img,0,0);
  // Crop to the shape itself so it fills its box
  const m=document.createElement('canvas');m.width=x1-x0+1;m.height=y1-y0+1;m.getContext('2d').drawImage(c,x0,y0,m.width,m.height,0,0,m.width,m.height);
  m.dataset.id=nid();res(m)};
 im.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('unreadable'))};im.src=url})}
$('#maskFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const m=await loadMask(f);MASKS.set(m.dataset.id,m);S.shape={...S.shape,kind:'upload',mask:m.dataset.id};commit();syncUI();toast('Shape loaded. Your photos now fill it.')}
 catch(x){toast(x.message==='empty'?'No shape found in that image. Use a dark shape on a light background, or a transparent PNG.':'Couldn’t read that image.')}});
/* ---------- drawing ---------- */
function rr(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function cover(c,src,x,y,w,h){const sw=src.width,sh=src.height,s=Math.max(w/sw,h/sh),dw=sw*s,dh=sh*s;c.drawImage(src,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
let CHK=null;
function drawBg(c,ui){const{W,H}=S,b=S.bg;
 if(b.type==='solid'){c.fillStyle=b.c1;c.fillRect(0,0,W,H)}
 else if(b.type==='grad'){const a=b.ang*Math.PI/180,vx=Math.sin(a),vy=-Math.cos(a),L=Math.abs(W/2*vx)+Math.abs(H/2*vy);const g=c.createLinearGradient(W/2-vx*L,H/2-vy*L,W/2+vx*L,H/2+vy*L);g.addColorStop(0,b.c1);g.addColorStop(1,b.c2);c.fillStyle=g;c.fillRect(0,0,W,H)}
 else if(b.type==='blur'){const f=imgItems()[0],m=f&&IMGS.get(f.src);if(m){c.save();c.imageSmoothingQuality='high';cover(c,m.tiny,0,0,W,H);c.fillStyle='rgba(0,0,0,.16)';c.fillRect(0,0,W,H);c.restore()}else{c.fillStyle=b.c1;c.fillRect(0,0,W,H)}}
 else if(ui){if(!CHK){const p=document.createElement('canvas');p.width=p.height=32;const g=p.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,32,32);g.fillStyle='#d9d9d9';g.fillRect(0,0,16,16);g.fillRect(16,16,16,16);CHK=c.createPattern(p,'repeat')}c.fillStyle=CHK;c.fillRect(0,0,W,H)}}
function drawImg(c,it,k){const f=it.frame,m=IMGS.get(it.src);if(!f||!m)return;
 const r=Math.min(S.radius,f.w/2,f.h/2),b=bw(f);c.save();c.translate(f.x+f.w/2,f.y+f.h/2);c.rotate(rotOf(it)*Math.PI/180);c.globalAlpha=it.op??1;
 const x0=-f.w/2,y0=-f.h/2;
 if(S.shadow){c.save();c.shadowColor='rgba(0,0,0,.38)';c.shadowBlur=Math.max(f.w,f.h)*.045*k;c.shadowOffsetY=Math.max(f.w,f.h)*.014*k;c.fillStyle=b?S.bcol:'#777';rr(c,x0,y0,f.w,f.h,r);c.fill();c.restore()}
 if(b){c.fillStyle=S.bcol;rr(c,x0,y0,f.w,f.h,r);c.fill()}
 const ix=x0+b,iy=y0+b,iw=f.w-2*b,ih=f.h-2*b;c.save();rr(c,ix,iy,iw,ih,Math.max(0,r-b));c.clip();
 if(effFit(it)==='blur'){c.imageSmoothingQuality='high';cover(c,m.tiny,ix,iy,iw,ih);c.fillStyle='rgba(0,0,0,.12)';c.fillRect(ix,iy,iw,ih)}
 const P=place(it,{w:iw,h:ih});c.translate(ix+P.x+P.dw/2,iy+P.y+P.dh/2);if(it.r90)c.rotate(it.r90*Math.PI/2);if(it.flip)c.scale(-1,1);
 const fs=filt(it);if(FILT&&fs!=='none')c.filter=fs;const w0=it.r90%2?P.dh:P.dw,h0=it.r90%2?P.dw:P.dh;c.imageSmoothingQuality='high';c.drawImage(m.el,-w0/2,-h0/2,w0,h0);
 c.restore();c.restore()}
function drawText(c,t,k){const m=tMeasure(t);c.save();c.translate(t.x,t.y);c.rotate((t.rot||0)*Math.PI/180);c.globalAlpha=t.op??1;
 if(t.bgOn){c.save();c.globalAlpha*=(t.bgA??80)/100;c.fillStyle=t.bgc;rr(c,-m.w/2,-m.h/2,m.w,m.h,t.size*.3);c.fill();c.restore()}
 c.font=fontStr(t);c.fillStyle=t.color;c.textBaseline='middle';c.textAlign=t.align||'center';
 const x=t.align==='left'?-m.w/2+m.padX:t.align==='right'?m.w/2-m.padX:0;
 if(t.shadow){c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=t.size*.22*k;c.shadowOffsetY=t.size*.05*k}
 m.lines.forEach((l,i)=>c.fillText(l,x,-m.h/2+m.padY+m.lh*(i+.55)));c.restore()}
function render(c,k,ui){drawBg(c,ui);if(S.mode==='shape'&&S.shape.backdrop)paintShape(c,shapeBox(),'fill',S.shape.bcol);const list=S.mode==='free'?S.items:[...imgItems(),...S.items.filter(i=>i.k==='text')];
 list.forEach(it=>it.k==='text'?drawText(c,it,k):drawImg(c,it,k))}
function overlay(c){const{W,H}=S,u=1/VK;c.save();
 if(S.mode==='shape'&&S.shape.outline&&!S.shape.backdrop)paintShape(c,shapeBox(),'stroke',ACC,1.5*u);
 if(S.preset==='carousel'){c.setLineDash([8*u,6*u]);c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=1.5*u;for(let i=1;i<S.slides;i++){const x=W*i/S.slides;c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke()}c.setLineDash([]);
  c.font=`600 ${12*u}px "Inter",sans-serif`;c.textBaseline='middle';c.textAlign='center';for(let i=0;i<S.slides;i++){const x=W*(i+.5)/S.slides;c.fillStyle='rgba(0,0,0,.6)';rr(c,x-30*u,8*u,60*u,22*u,11*u);c.fill();c.fillStyle='#fff';c.fillText('Slide '+(i+1),x,19*u)}}
 if(V.safe){const zones=[[0,H*.13,'Profile bar area'],[H*(1-.177),H,'Reply bar area']];c.font=`600 ${12*u}px "Inter",sans-serif`;c.textAlign='center';c.textBaseline='middle';
  zones.forEach(([a,b,l])=>{c.fillStyle='rgba(255,61,139,.2)';c.fillRect(0,a,W,b-a);c.setLineDash([6*u,5*u]);c.strokeStyle=ACC;c.lineWidth=1.5*u;c.beginPath();const y=a?a:b;c.moveTo(0,y);c.lineTo(W,y);c.stroke();c.setLineDash([]);const tx='Keep clear: '+l.toLowerCase(),tw=c.measureText(tx).width+24*u;c.fillStyle='rgba(0,0,0,.65)';rr(c,W/2-tw/2,(a+b)/2-11*u,tw,22*u,11*u);c.fill();c.fillStyle='#fff';c.fillText(tx,W/2,(a+b)/2)})}
 if(V.g34){const gw=Math.min(W,H*3/4),gh=Math.min(H,W*4/3),x=(W-gw)/2,y=(H-gh)/2;c.fillStyle='rgba(0,0,0,.5)';c.beginPath();c.rect(0,0,W,H);c.rect(x,y,gw,gh);c.fill('evenodd');c.strokeStyle='#fff';c.lineWidth=1.5*u;c.strokeRect(x,y,gw,gh)}
 if(drag&&drag.t==='pan'&&drag.swap){if(drag.target){const f=drag.target.frame;c.fillStyle='rgba(255,61,139,.32)';c.fillRect(f.x,f.y,f.w,f.h);c.strokeStyle=ACC;c.lineWidth=3*u;c.strokeRect(f.x,f.y,f.w,f.h)}
  const m=IMGS.get(drag.it.src),s=Math.min(W,H)*.2,a=asp(drag.it),gw=a>1?s:s*a,gh=a>1?s/a:s,p=drag.pt;c.globalAlpha=.88;c.save();rr(c,p.x-gw/2,p.y-gh/2,gw,gh,6*u);c.clip();c.drawImage(m.thumbC,p.x-gw/2,p.y-gh/2,gw,gh);c.restore();c.globalAlpha=1;c.strokeStyle='#fff';c.lineWidth=2*u;rr(c,p.x-gw/2,p.y-gh/2,gw,gh,6*u);c.stroke()}
 c.strokeStyle=ACC;c.lineWidth=1*u;guides.forEach(g=>{c.beginPath();if(g.x!=null){c.moveTo(g.x,0);c.lineTo(g.x,H)}else{c.moveTo(0,g.y);c.lineTo(W,g.y)}c.stroke()});
 const one=sel.size===1;
 selItems().forEach(it=>{const f=frameOf(it);if(!f)return;c.save();c.translate(f.x+f.w/2,f.y+f.h/2);c.rotate(rotOf(it)*Math.PI/180);c.strokeStyle=ACC;c.lineWidth=2.5*u;c.strokeRect(-f.w/2,-f.h/2,f.w,f.h);
  if(one&&(S.mode==='free'||it.k==='text')){c.lineWidth=1.5*u;c.beginPath();c.moveTo(0,-f.h/2);c.lineTo(0,-f.h/2-ROT*u);c.stroke();
   [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sy])=>{c.fillStyle='#fff';c.fillRect(sx*f.w/2-5*u,sy*f.h/2-5*u,10*u,10*u);c.strokeRect(sx*f.w/2-5*u,sy*f.h/2-5*u,10*u,10*u)});
   c.beginPath();c.arc(0,-f.h/2-ROT*u,7*u,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.stroke()}
  c.restore()});
 c.restore()}
const ROT=28;
let need=false;function dirty(){if(!need){need=true;requestAnimationFrame(paint)}}
function paint(){need=false;layout();ctx.setTransform(VK*DPR,0,0,VK*DPR,0,0);ctx.clearRect(0,0,S.W,S.H);render(ctx,VK*DPR,true);overlay(ctx);
 const v=$('#vis');const it=selOne();if(v&&it&&it.k==='img')v.textContent=Math.round(visible(it)*100)}
function fitCanvas(){const r=stage.getBoundingClientRect();const k=Math.max(.02,Math.min((r.width-40)/S.W,(r.height-40)/S.H));VK=k;DPR=Math.min(3,window.devicePixelRatio||1);
 cv.style.width=S.W*k+'px';cv.style.height=S.H*k+'px';cv.width=Math.round(S.W*k*DPR);cv.height=Math.round(S.H*k*DPR);dirty()}
new ResizeObserver(fitCanvas).observe(stage);

/* ---------- images ---------- */
function prep(el,name,sample){const w=el.naturalWidth||el.width,h=el.naturalHeight||el.height;let src=el,dw=w,dh=h;const MAX=3200;
 if(Math.max(w,h)>MAX){const s=MAX/Math.max(w,h);const c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d').drawImage(el,0,0,c.width,c.height);src=c;dw=c.width;dh=c.height}
 const mk=(max,blur)=>{const s=max/Math.max(dw,dh),c=document.createElement('canvas');c.width=Math.max(1,Math.round(dw*s));c.height=Math.max(1,Math.round(dh*s));const g=c.getContext('2d');g.imageSmoothingQuality='high';
  if(blur&&FILT){g.filter=`blur(${Math.round(max/26)}px)`;const o=max/12;g.drawImage(src,-o,-o,c.width+2*o,c.height+2*o)}else g.drawImage(src,0,0,c.width,c.height);return c};
 const thumbC=mk(240);return{el:src,w:dw,h:dh,ow:w,oh:h,name,sample:!!sample,tiny:FILT?mk(240,true):mk(28),thumbC,thumb:thumbC.toDataURL('image/jpeg',.75)}}
function loadFile(f){return new Promise((res,rej)=>{const url=URL.createObjectURL(f);const im=new Image();im.onload=()=>res(prep(im,f.name||'Pasted image'));im.onerror=()=>{URL.revokeObjectURL(url);rej(f.name)};im.src=url})}
const newImg=src=>({k:'img',id:nid(),src,fit:'cover',zoom:1,px:0,py:0,flip:false,r90:0,flt:{},look:'Original',rot:0,op:1,frame:null});
async function addFiles(files){const list=[...files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name||''));if(!list.length){toast('No images found in that drop.');return}
 const hadSamples=imgItems().some(it=>IMGS.get(it.src).sample);if(hadSamples){S.items=S.items.filter(it=>!(it.k==='img'&&IMGS.get(it.src).sample));sel.clear()}
 let ok=0,bad=[];const fit=imgItems()[0]?.fit||'cover';
 for(const f of list){try{const m=await loadFile(f);const id=nid();IMGS.set(id,m);const it=newImg(id);it.fit=fit;if(S.mode==='free')it.frame=defFrame(it,imgItems().length);S.items.push(it);ok++}catch(e){bad.push(e)}}
 countChanged();renderEdit();commit();
 toast(ok?`Added ${ok} photo${ok>1?'s':''}${bad.length?`; couldn't read ${bad.length} (HEIC and RAW aren't supported by browsers)`:''}.`:`Couldn't read ${bad.length===1?'that file':'those files'}. Try JPG, PNG or WebP.`)}
function countChanged(){LC.n=-1;if(S.mode==='grid'){const b=bestLayout();if(b){S.lay=b.i;S.weights=b.w;S.prop=true}}else{S.lay=0;S.weights=null}syncUI()}

/* sample photos, drawn so the tool opens mid-use */
function sample(kind){const D={dusk:[1500,1000],sea:[1200,900],dunes:[1000,1500],pines:[1100,1100],city:[900,1200]}[kind];const[w,h]=D;const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');let sd=kind.length*977;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
 const lg=(y0,y1,st)=>{const gr=g.createLinearGradient(0,y0,0,y1);st.forEach((s,i)=>gr.addColorStop(i/(st.length-1),s));return gr};
 const ridge=(base,amp,col,s0,f=1)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=w/60){g.lineTo(x,base+Math.sin(x/w*5*f+s0)*amp*.5+Math.sin(x/w*13*f+s0*2)*amp*.22+Math.sin(x/w*31+s0*3)*amp*.08)}g.lineTo(w,h);g.fill()};
 const sun=(x,y,r,col)=>{const gr=g.createRadialGradient(x,y,r*.6,x,y,r*3.2);gr.addColorStop(0,'rgba(255,240,210,.55)');gr.addColorStop(1,'rgba(255,240,210,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
 if(kind==='dusk'){g.fillStyle=lg(0,h,['#1b2a5e','#7a4f8f','#f39a7c','#ffd8a8']);g.fillRect(0,0,w,h);sun(w*.62,h*.56,h*.09,'#fff2d6');ridge(h*.6,h*.2,'#6a4a7a',1);ridge(h*.7,h*.18,'#43305c',2.3);ridge(h*.83,h*.12,'#211936',4.1)}
 if(kind==='sea'){g.fillStyle=lg(0,h*.56,['#7fb8ec','#ffd9bd']);g.fillRect(0,0,w,h*.56);sun(w*.5,h*.5,h*.07,'#fff6e4');g.fillStyle=lg(h*.56,h,['#3b7aa6','#0f2f4f']);g.fillRect(0,h*.56,w,h);g.fillStyle='rgba(255,236,205,.7)';for(let i=0;i<14;i++){const y=h*.58+i*h*.026,ww=w*(.14-i*.008)*(0.7+rnd()*.6);g.fillRect(w*.5-ww/2,y,ww,h*.006)}}
 if(kind==='dunes'){g.fillStyle=lg(0,h*.7,['#ffcf8a','#ff8a5c','#d4566a']);g.fillRect(0,0,w,h);sun(w*.35,h*.4,w*.08,'#fff1d0');ridge(h*.55,h*.14,'#e08a4d',.5,.6);ridge(h*.66,h*.16,'#c2602f',2,.7);ridge(h*.8,h*.12,'#8e3b21',3.5,.8)}
 if(kind==='pines'){g.fillStyle=lg(0,h,['#d9ebe4','#f2f6ef']);g.fillRect(0,0,w,h);['#9dbdb2','#6f9a8d','#3f6e5f','#1f4239'].forEach((col,L)=>{g.fillStyle=col;const base=h*(.5+L*.13),sz=h*(.1+L*.05);for(let x=-sz;x<w+sz;x+=sz*(.55+rnd()*.4)){const th=sz*(1.4+rnd()*.9);g.beginPath();g.moveTo(x,base-th);g.lineTo(x-sz*.42,base);g.lineTo(x+sz*.42,base);g.fill()}g.fillRect(0,base-1,w,h)})}
 if(kind==='city'){g.fillStyle=lg(0,h,['#0b1230','#2a3b77','#5d4f8a']);g.fillRect(0,0,w,h);g.fillStyle='#f5ecd2';g.beginPath();g.arc(w*.75,h*.18,w*.06,0,7);g.fill();for(let i=0;i<60;i++){g.fillStyle=`rgba(255,255,255,${rnd()*.7})`;g.fillRect(rnd()*w,rnd()*h*.45,2,2)}
  for(let L=0;L<2;L++){let x=-10;while(x<w){const bw2=w*(.08+rnd()*.12),bh=h*(L?.25+rnd()*.25:.35+rnd()*.3);g.fillStyle=L?'#070b1c':'#141d40';g.fillRect(x,h-bh,bw2,bh);g.fillStyle=L?'rgba(255,205,110,.85)':'rgba(255,215,140,.35)';for(let yy=h-bh+12;yy<h-10;yy+=22)for(let xx=x+8;xx<x+bw2-10;xx+=16)if(rnd()<.35)g.fillRect(xx,yy,7,10);x+=bw2+4}}}
 return c}

/* ---------- UI sync ---------- */
const icon={l:'M4 3v18M8 6h12v4H8zM8 14h7v4H8z',c:'M12 3v18M6 6h12v4H6zM8 14h8v4H8z',r:'M20 3v18M4 6h12v4H4zM9 14h7v4H9z',t:'M3 4h18M6 8h4v12H6zM14 8h4v7h-4z',m:'M3 12h18M6 6h4v12H6zM14 8h4v8h-4z',b:'M3 20h18M6 4h4v12H6zM14 9h4v7h-4z',dh:'M4 4v16M20 4v16M10 7h4v10h-4z',dv:'M4 4h16M4 20h16M7 10h10v4H7z'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24"><path d="${icon[n]}"/></svg>`;
const ALN={l:'Align left',c:'Align centre',r:'Align right',t:'Align top',m:'Align middle',b:'Align bottom',dh:'Distribute horizontally',dv:'Distribute vertically'};
function syncUI(){const n=imgItems().length;
 $$('#modeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.mode===S.mode));$('#modeHint').textContent=HINTS[S.mode];
 $('#o-grid').hidden=S.mode!=='grid';$('#o-just').hidden=S.mode!=='justify';$('#o-free').hidden=S.mode!=='free';$('#o-shape').hidden=S.mode!=='shape';syncShapeUI();
 renderLays();$('#nPh').textContent=n;
 const fits=new Set(imgItems().map(i=>i.fit));$$('#fitAll button').forEach(b=>b.classList.toggle('on',fits.size===1&&fits.has(b.dataset.fitall)));
 $$('#jstyle button').forEach(b=>b.classList.toggle('on',b.dataset.js===S.jstyle));$$('#jalign button').forEach(b=>b.classList.toggle('on',b.dataset.ja===S.jalign));
 $$('#jalign button').forEach((b,i)=>b.textContent=S.jstyle==='cols'?['Left','Center','Right'][i]:['Top','Center','Bottom'][i]);
 $('#presets').innerHTML=PRESETS.map(p=>`<button class="preset${S.preset===p.id?' on':''}" data-preset="${p.id}"><span>${p.name}</span><small>${p.sub} · ${p.id==='carousel'?'1080 × 1350 each':p.W+' × '+p.H}</small></button>`).join('');
 $('#slidesW').hidden=S.preset!=='carousel';$('#slides').value=S.slides;$('#cw').value=S.W;$('#ch').value=S.H;
 $$('[data-v]').forEach(i=>i.checked=V[i.dataset.v]);
 const big=Math.max(S.W,S.H);$$('#p-style [data-s]').forEach(i=>{const k=i.dataset.s;if(i.type==='checkbox')i.checked=!!S[k];else{if(i.type==='range'){i.max=Math.round(big*(k==='radius'?.15:k==='pad'?.12:.07))}i.value=S[k]}});
 $$('[data-o]').forEach(o=>{const k=o.dataset.o;o.textContent=(k==='ang'?S.bg.ang+'°':S[k]+'px')});
 $('[data-s=prop]').checked=S.prop;
 $$('#bgSeg button').forEach(b=>b.classList.toggle('on',b.dataset.bgt===S.bg.type));$('#bgSolid').hidden=S.bg.type!=='solid';$('#bgGrad').hidden=S.bg.type!=='grad';
 $('[data-bg=c1]').value=S.bg.c1;$('[data-bg=ang]').value=S.bg.ang;
 $('#bgNote').textContent=S.bg.type==='blur'?'Uses a soft blur of your first photo.':S.bg.type==='none'?'Transparent: export as PNG or WebP to keep it (JPG fills white).':'';
 $('#swatches').innerHTML=SWATCH.map(c=>`<button data-sw="${c}" style="background:${c}" class="${S.bg.type==='solid'&&S.bg.c1===c?'on':''}" aria-label="Background ${c}"></button>`).join('');
 $('#grads').innerHTML=GRADS.map((g,i)=>`<button data-gr="${i}" style="background:linear-gradient(135deg,${g[0]},${g[1]})" class="${S.bg.type==='grad'&&S.bg.c1===g[0]&&S.bg.c2===g[1]?'on':''}" aria-label="Gradient ${i+1}"></button>`).join('');
 const pr=PRESETS.find(p=>p.id===S.preset);$('#info').textContent=`${S.W} × ${S.H} px · ${pr?pr.name:'Custom size'} · ${n} photo${n===1?'':'s'}`;
 $('#snote').hidden=!imgItems().some(i=>IMGS.get(i.src).sample);$('#empty').hidden=n>0||S.items.length>0;
 renderStrip();dirty()}
function renderLays(){const ims=imgItems(),A=ims.map(asp);const Ls=curLayouts();const H=Math.round(100*S.H/S.W);
 $('#lays').innerHTML=Ls.length?Ls.map((L,i)=>`<button class="lay${S.mode==='grid'&&i===clamp(S.lay,0,Ls.length-1)?' on':''}" data-lay="${i}" aria-label="Layout ${i+1}"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="xMidYMid meet">${gridCells(L,100,H,3,3,null,A,false).cells.map(r=>`<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w.toFixed(1)}" height="${r.h.toFixed(1)}" rx="1.5"/>`).join('')}</svg></button>`).join(''):'<p class="hint">Add photos to see layouts.</p>'}
function renderStrip(){$('#strip').innerHTML=imgItems().map(it=>`<div class="th${sel.has(it.id)?' on':''}" draggable="true" data-th="${it.id}" title="${esc(IMGS.get(it.src).name)}"><img src="${IMGS.get(it.src).thumb}" alt=""><button class="x" data-del="${it.id}" aria-label="Remove photo">×</button></div>`).join('')+'<label class="th add" for="file"><span>+</span>Add</label>'}
function showTab(t){$$('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));$$('.pane').forEach(p=>p.hidden=p.id!=='p-'+t)}

/* ---------- edit pane ---------- */
const rng=(f,l,min,max,v,u='')=>`<label class="rng"><span>${l}<output data-u="${u}">${v}${u}</output></span><input type="range" data-f="${f}" min="${min}" max="${max}" value="${v}"></label>`;
const alignHTML=multi=>`<label class="lbl">${multi?'Align to each other':'Align on canvas'}</label><div class="al${multi?' w8':''}">${['l','c','r','t','m','b',...(multi?['dh','dv']:[])].map(a=>`<button data-al="${a}" title="${ALN[a]}" aria-label="${ALN[a]}">${ic(a)}</button>`).join('')}</div>`;
const fv=(it,k)=>({...NF,...it.flt})[k];
const arrHTML=it=>`<h3>Arrange</h3>${alignHTML(false)}${rng('rot','Rotation',-180,180,Math.round(it.rot||0),'°')}${rng('op','Opacity',10,100,Math.round((it.op??1)*100),'%')}<div class="btns"><button data-act="front">To front</button><button data-act="fwd">Forward</button><button data-act="bwd">Backward</button><button data-act="back">To back</button></div>`;
function renderEdit(){const p=$('#p-edit'),items=selItems();
 if(!items.length){p.innerHTML=`<h3>Nothing selected</h3><p class="hint">Click a photo or a text on the canvas to edit it.</p><ul class="tips"><li>Drag a photo onto another cell to swap them.</li><li>Scroll over a selected photo to zoom into it.</li><li><kbd>Ctrl/⌘ Z</kbd> undo, <kbd>Del</kbd> remove, <kbd>Ctrl/⌘ D</kbd> duplicate.</li><li>Arrow keys nudge in Freeform, <kbd>Shift</kbd> for bigger steps.</li><li>Paste images straight in with <kbd>Ctrl/⌘ V</kbd>.</li></ul>`;return}
 if(items.length>1){const can=S.mode==='free'||items.every(i=>i.k==='text');p.innerHTML=`<h3>${items.length} items selected</h3>${can?alignHTML(true):'<p class="hint">Switch to Freeform to align several photos.</p>'}<div class="btns"><button data-act="del" class="danger">Delete ${items.length}</button></div>`;return}
 const it=items[0];
 if(it.k==='text'){p.innerHTML=`<h3>Text</h3><textarea data-f="text" rows="3" aria-label="Text">${esc(it.text)}</textarea>
  <label class="lbl">Font</label><select data-f="font">${FONTS.map(f=>`<option${f===it.font?' selected':''}>${f}</option>`).join('')}</select>
  ${rng('size','Size',10,Math.round(Math.max(S.W,S.H)*.25),Math.round(it.size),'px')}
  <div class="rowc"><input type="color" data-f="color" value="${it.color}" aria-label="Text colour"><button data-act="bold" class="${it.bold?'on':''}">Bold</button><div class="seg" style="flex:1">${['left','center','right'].map(a=>`<button data-ta="${a}" class="${it.align===a?'on':''}">${a[0].toUpperCase()+a.slice(1)}</button>`).join('')}</div></div>
  <div class="sw">${['#ffffff','#111111','#d8342a','#f7c948','#1f3a5f','#2f6b4f'].map(c=>`<button data-tc="${c}" style="background:${c}" aria-label="Text colour ${c}"></button>`).join('')}</div>
  <label class="chk"><input type="checkbox" data-f="bgOn"${it.bgOn?' checked':''}> Label background</label>
  <div class="rowc"><input type="color" data-f="bgc" value="${it.bgc}" aria-label="Label colour">${rng('bgA','Label opacity',10,100,it.bgA??80,'%')}</div>
  <label class="chk"><input type="checkbox" data-f="shadow"${it.shadow?' checked':''}> Drop shadow</label>
  ${arrHTML(it)}<div class="btns"><button data-act="dup">Duplicate</button><button data-act="del" class="danger">Delete</button></div>`;return}
 const m=IMGS.get(it.src),free=S.mode==='free',just=S.mode==='justify'||S.mode==='shape';
 p.innerHTML=`<div class="ehead"><img src="${m.thumb}" alt=""><div><b>${esc(m.name)}</b><span>${m.ow} × ${m.oh}px · showing <output id="vis">${Math.round(visible(it)*100)}</output>% of the photo</span></div></div>
  ${just?`<p class="hint">${S.mode==='shape'?'Shape':'No-crop'} mode shows every photo whole. Zoom in below only if you want to crop this one.</p>`:`<label class="lbl">${free?'Photo in its frame':'Photo in its cell'}</label><div class="seg">${[['cover','Fill (crop)'],['contain','Fit whole'],['blur','Fit + blur']].map(([v,l])=>`<button data-fit="${v}" class="${it.fit===v?'on':''}">${l}</button>`).join('')}</div>`}
  ${rng('zoom','Zoom',100,500,Math.round(it.zoom*100),'%')}
  <label class="lbl">Position</label><div class="posrow"><div class="pos">${[-1,0,1].flatMap(y=>[-1,0,1].map(x=>`<button data-pos="${x},${y}" aria-label="Position ${x},${y}"><i></i></button>`)).join('')}</div><p class="hint">Or drag the photo on the canvas${free?' while holding Alt':''}.</p></div>
  <div class="btns"><button data-act="flip">Flip</button><button data-act="r90">Rotate 90°</button><button data-act="resetcrop">Reset</button></div>
  <h3>Look</h3><div class="chips">${Object.keys(LOOKS).map(n=>`<button data-look="${n}" class="${it.look===n?'on':''}">${n}</button>`).join('')}</div>
  ${rng('b','Brightness',50,150,fv(it,'b'),'%')}${rng('c','Contrast',50,160,fv(it,'c'),'%')}${rng('s','Saturation',0,200,fv(it,'s'),'%')}
  ${FILT?'':'<p class="hint">This browser can’t apply looks on the canvas, so they are skipped.</p>'}
  <button class="wide" data-act="lookall">Apply this look to all photos</button>
  ${free?arrHTML(it):''}
  <div class="btns"><button data-act="replace">Replace</button><button data-act="dup">Duplicate</button><button data-act="del" class="danger">Delete</button></div>`}
$('#p-edit').addEventListener('input',e=>{const t=e.target,f=t.dataset.f;if(!f)return;const it=selOne();if(!it)return;
 const v=t.type==='checkbox'?t.checked:t.type==='range'?+t.value:t.value;
 if(t.type==='range'){const o=t.parentElement.querySelector('output');if(o)o.textContent=t.value+(o.dataset.u||'')}
 if(f==='zoom')it.zoom=v/100;else if('bcs'.includes(f)&&f.length===1){it.flt={...it.flt,[f]:v};it.look='Custom';$$('[data-look]').forEach(b=>b.classList.remove('on'))}
 else if(f==='op')it.op=v/100;else{it[f]=v;if(f==='font'||f==='text')document.fonts.load(fontStr(it),it.text).then(dirty).catch(()=>{})}
 dirty()});
$('#p-edit').addEventListener('change',()=>commit());

/* ---------- actions ---------- */
function boxOf(it){const f=frameOf(it);return{x:f.x,y:f.y,w:f.w,h:f.h}}
function moveTo(it,x,y){if(it.k==='text'){const f=frameOf(it);it.x+=x-f.x;it.y+=y-f.y}else{it.frame={...it.frame,x,y}}}
function align(a){layout();const its=selItems().filter(i=>S.mode==='free'||i.k==='text');if(!its.length)return;
 const bs=its.map(boxOf);let R;if(its.length===1)R={x:S.pad,y:S.pad,w:S.W-2*S.pad,h:S.H-2*S.pad};else{const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));R={x,y,w:Math.max(...bs.map(b=>b.x+b.w))-x,h:Math.max(...bs.map(b=>b.y+b.h))-y}}
 if(a==='dh'||a==='dv'){const H=a==='dh';const o=its.map((it,i)=>({it,b:bs[i]})).sort((p,q)=>H?p.b.x-q.b.x:p.b.y-q.b.y);if(o.length<3)return toast('Select three or more to distribute.');
  const tot=o.reduce((t,p)=>t+(H?p.b.w:p.b.h),0),sp=((H?R.w:R.h)-tot)/(o.length-1);let pos=H?R.x:R.y;o.forEach(p=>{H?moveTo(p.it,pos,p.b.y):moveTo(p.it,p.b.x,pos);pos+=(H?p.b.w:p.b.h)+sp})}
 else its.forEach((it,i)=>{const b=bs[i];let{x,y}=b;if(a==='l')x=R.x;if(a==='c')x=R.x+(R.w-b.w)/2;if(a==='r')x=R.x+R.w-b.w;if(a==='t')y=R.y;if(a==='m')y=R.y+(R.h-b.h)/2;if(a==='b')y=R.y+R.h-b.h;moveTo(it,x,y)});
 commit();dirty()}
function setMode(m){if(m===S.mode)return;layout();if(m==='free'){imgItems().forEach(it=>{it.frame={...it.frame};it.rot=0})}S.mode=m;if(m==='grid'){const b=bestLayout();if(b){S.lay=b.i;S.weights=b.w;S.prop=true}}commit();syncUI();renderEdit()}
function setSize(W,H,pid){W=Math.round(clamp(W,100,6000));H=Math.round(clamp(H,100,6000));const sx=W/S.W,sy=H/S.H,s=Math.min(sx,sy);
 S.items.forEach(it=>{if(it.k==='text'){it.x*=sx;it.y*=sy;it.size*=s}else if(it.frame&&S.mode==='free'){const f=it.frame,cx=(f.x+f.w/2)*sx,cy=(f.y+f.h/2)*sy;it.frame={x:cx-f.w*s/2,y:cy-f.h*s/2,w:f.w*s,h:f.h*s}}});
 ['gap','pad','radius','border'].forEach(k=>S[k]=Math.round(S[k]*s));S.W=W;S.H=H;S.preset=pid;
 if(S.mode==='grid'&&S.prop){const b=bestLayout();if(b){S.lay=b.i;S.weights=b.w}}
 fitCanvas();syncUI();commit()}
function shuffleArr(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
async function saveBlob(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return true}
const X={fmt:'png',sc:1};
function updX(){$$('#xfmt button').forEach(b=>b.classList.toggle('on',b.dataset.xf===X.fmt));$$('#xsc button').forEach(b=>b.classList.toggle('on',+b.dataset.xs===X.sc));$('#xqw').hidden=X.fmt==='png';
 const w=Math.round(S.W*X.sc),h=Math.round(S.H*X.sc),car=S.preset==='carousel';$('#xsplitW').hidden=!car;
 $('#xdim').textContent=`${w} × ${h} px`+(car&&$('#xsplit').checked?` → ${S.slides} slides of ${Math.round(w/S.slides)} × ${h}`:'');
 $('#xnote').textContent=X.fmt==='jpeg'&&S.bg.type==='none'?'JPG has no transparency, so the background will be white.':''}
function renderTo(sc,fmt){layout();const oc=document.createElement('canvas');oc.width=Math.round(S.W*sc);oc.height=Math.round(S.H*sc);const c=oc.getContext('2d');c.setTransform(sc,0,0,sc,0,0);if(fmt==='jpeg'&&S.bg.type==='none'){c.fillStyle='#fff';c.fillRect(0,0,S.W,S.H)}render(c,sc,false);return oc}
async function doSave(){const b=$('#saveB');b.disabled=true;b.textContent='Preparing…';
 try{await document.fonts.ready;const oc=renderTo(X.sc,X.fmt),mime='image/'+X.fmt,q=+$('#xq').value/100;const base=($('#xname').value.trim().replace(/[^\w\- ]+/g,'').slice(0,60))||'collage';
  const toB=c=>new Promise(r=>c.toBlob(r,mime,q));const ext=bl=>bl.type==='image/jpeg'?'jpg':bl.type==='image/webp'?'webp':'png';const out=[];
  if(S.preset==='carousel'&&$('#xsplit').checked){const n=S.slides,sw=oc.width/n;for(let i=0;i<n;i++){const c=document.createElement('canvas');c.width=Math.round(sw);c.height=oc.height;c.getContext('2d').drawImage(oc,Math.round(i*sw),0,c.width,c.height,0,0,c.width,c.height);const bl=await toB(c);out.push({name:`${base}-${i+1}.${ext(bl)}`,bl})}}
  else{const bl=await toB(oc);out.push({name:`${base}.${ext(bl)}`,bl})}
  let n=0;for(const o of out){if(!await saveBlob(o.name,o.bl))break;n++}
  if(n){$('#xm').hidden=true;toast(n>1?`Saved ${n} slides.`:`Saved ${out[0].name}.`)}}
 catch(e){toast('Export failed: the image may be too large. Try a smaller scale.')}
 b.disabled=false;b.textContent='Save'}
function act(a,el){const it=selOne(),ims=imgItems();
 switch(a){
 case 'undo':return undo();case 'redo':return redo();
 case 'export':$('#xm').hidden=false;updX();$('#saveB').focus();return;
 case 'xclose':$('#xm').hidden=true;return;
 case 'save':return doSave();
 case 'copy':{if(!navigator.clipboard||!window.ClipboardItem){toast('Copying images isn’t supported in this browser.');return}
  const p=new Promise(r=>{document.fonts.ready.then(()=>renderTo(X.sc,'png').toBlob(r,'image/png'))});
  navigator.clipboard.write([new ClipboardItem({'image/png':p})]).then(()=>toast('Collage copied. Paste it anywhere.')).catch(()=>toast('Your browser blocked copying here.'));return}
 case 'addText':{const t={k:'text',id:nid(),text:'Your caption',font:'Inter',size:Math.round(Math.min(S.W,S.H)*.075),color:'#ffffff',bold:true,align:'center',bgOn:true,bgc:'#111111',bgA:80,shadow:false,x:S.W/2,y:S.H*.86,rot:0,op:1};
  S.items.push(t);sel=new Set([t.id]);commit();showTab('edit');renderEdit();renderStrip();dirty();const ta=$('#p-edit textarea');if(ta){ta.focus();ta.select()}return}
 case 'clearSamples':S.items=S.items.filter(i=>!(i.k==='img'&&IMGS.get(i.src).sample));sel.clear();countChanged();renderEdit();commit();return;
 case 'smart':{if(!ims.length)return;S.mode='grid';const b=bestLayout();S.lay=b.i;S.weights=b.w;S.prop=true;ims.forEach(i=>{i.fit='cover';i.zoom=1;i.px=0;i.py=0});commit();syncUI();renderEdit();toast(`Smart fit: this layout keeps ${Math.round(b.v*100)}% of your photos visible.`);return}
 case 'even':S.weights=null;S.prop=false;commit();syncUI();return;
 case 'shuffle':{if(ims.length<2)return;if(S.mode==='free'){const fr=shuffleArr(ims.map(i=>i.frame));ims.forEach((i,j)=>{const f=fr[j],a=asp(i),cx=f.x+f.w/2,cy=f.y+f.h/2,ar=Math.sqrt(f.w*f.h);const w=ar*Math.sqrt(a),h=ar/Math.sqrt(a);i.frame={x:cx-w/2,y:cy-h/2,w,h}})}
  else{const idx=S.items.map((x,i)=>x.k==='img'?i:-1).filter(i=>i>=0);const sh=shuffleArr(idx.map(i=>S.items[i]));idx.forEach((i,j)=>S.items[i]=sh[j])}commit();syncUI();return}
 case 'arrange':{const b=bestLayout();if(!b)return;ims.forEach((i,j)=>{const c=b.cells[j],a=asp(i),w=Math.min(c.w,c.h*a),h=w/a;i.frame={x:c.x+(c.w-w)/2,y:c.y+(c.h-h)/2,w,h};i.rot=0;i.zoom=1;i.px=0;i.py=0;i.fit='cover'});commit();dirty();return}
 case 'scatter':{const n=ims.length;if(!n)return;const cols=Math.ceil(Math.sqrt(n*S.W/S.H)),rows=Math.ceil(n/cols);
  ims.forEach((i,j)=>{const a=asp(i),base=Math.min(S.W/cols,S.H/rows)*1.08*(.9+Math.random()*.2),w=a>=1?base:base*a,h=w/a;const row=Math.floor(j/cols),inRow=Math.min(cols,n-row*cols),cw=S.W/cols;const cx0=S.W/2+((j%cols)-(inRow-1)/2)*cw+(Math.random()-.5)*S.W*.06,cy0=S.H*(row+.5)/rows+(Math.random()-.5)*S.H*.05;const cx=clamp(cx0,w/2+S.pad,S.W-w/2-S.pad),cy=clamp(cy0,h/2+S.pad,S.H-h/2-S.pad);i.frame={x:cx-w/2,y:cy-h/2,w,h};i.rot=Math.round((Math.random()-.5)*22);i.fit='cover';i.zoom=1});
  S.border=Math.max(S.border,Math.round(Math.min(S.W,S.H)*.018));S.bcol='#ffffff';S.shadow=true;S.radius=Math.min(S.radius,4);commit();syncUI();return}
 case 'custom':return setSize(+$('#cw').value||S.W,+$('#ch').value||S.H,'custom');
 case 'maskPick':$('#maskFile').click();return;
 }
 if(!sel.size)return;
 switch(a){
 case 'del':S.items=S.items.filter(i=>!sel.has(i.id));const hadImg=ims.length!==imgItems().length;sel.clear();if(hadImg)countChanged();else syncUI();renderEdit();commit();return;
 case 'dup':{const nw=[];selItems().forEach(i=>{const c=JSON.parse(JSON.stringify(i));c.id=nid();if(c.k==='text'){c.x+=S.W*.03;c.y+=S.H*.03}else if(S.mode==='free'&&c.frame){c.frame.x+=S.W*.03;c.frame.y+=S.H*.03}S.items.splice(S.items.indexOf(i)+1,0,c);nw.push(c.id)});sel=new Set(nw);if(nw.some(id=>byId(id).k==='img'))countChanged();else syncUI();renderEdit();commit();return}
 }
 if(!it)return;
 switch(a){
 case 'flip':it.flip=!it.flip;break;
 case 'r90':it.r90=((it.r90||0)+1)%4;if(S.mode==='free'&&it.frame){const f=it.frame,cx=f.x+f.w/2,cy=f.y+f.h/2;it.frame={x:cx-f.h/2,y:cy-f.w/2,w:f.h,h:f.w}}break;
 case 'resetcrop':it.zoom=1;it.px=0;it.py=0;break;
 case 'lookall':imgItems().forEach(i=>{i.flt={...it.flt};i.look=it.look});toast('Look applied to every photo.');break;
 case 'replace':$('#rep').click();return;
 case 'bold':it.bold=!it.bold;break;
 case 'front':case 'back':case 'fwd':case 'bwd':{const i=S.items.indexOf(it);S.items.splice(i,1);const j=a==='front'?S.items.length:a==='back'?0:clamp(i+(a==='fwd'?1:-1),0,S.items.length);S.items.splice(j,0,it);break}
 default:return}
 commit();renderEdit();syncUI()}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target.closest('button,[data-th]');if(!t)return;const d=t.dataset;
 if(d.del){sel=new Set([d.del]);act('del');return}
 if(d.th){sel=new Set([d.th]);showTab('edit');renderEdit();renderStrip();dirty();return}
 if(d.act)return act(d.act,t);
 if(d.tab)return showTab(d.tab);
 if(d.mode)return setMode(d.mode);
 if(d.lay!=null){S.mode='grid';S.lay=+d.lay;S.weights=null;S.prop=false;commit();syncUI();renderEdit();return}
 if(d.fitall){imgItems().forEach(i=>{i.fit=d.fitall;i.zoom=1;i.px=0;i.py=0});commit();syncUI();renderEdit();return}
 if(d.js){S.jstyle=d.js;commit();syncUI();return}
 if(d.ja){S.jalign=d.ja;commit();syncUI();return}
 if(d.preset){const p=PRESETS.find(x=>x.id===d.preset);return setSize(p.id==='carousel'?1080*S.slides:p.W,p.H,p.id)}
 if(d.bgt){S.bg.type=d.bgt;commit();syncUI();return}
 if(d.sw){S.bg={...S.bg,type:'solid',c1:d.sw};commit();syncUI();return}
 if(d.gr!=null){const g=GRADS[+d.gr];S.bg={...S.bg,type:'grad',c1:g[0],c2:g[1]};commit();syncUI();return}
 if(d.shape){S.shape={...S.shape,kind:d.shape};if(d.shape==='upload'&&!MASKS.has(S.shape.mask))$('#maskFile').click();commit();syncUI();return}
 if(d.xf){X.fmt=d.xf;updX();return}
 if(d.xs){X.sc=+d.xs;updX();return}
 if(d.al)return align(d.al);
 const it=selOne();if(!it)return;
 if(d.fit){it.fit=d.fit;if(d.fit!=='cover'){it.zoom=1}it.px=0;it.py=0}
 else if(d.pos){const[x,y]=d.pos.split(',').map(Number);it.px=x;it.py=y}
 else if(d.look){it.flt={...LOOKS[d.look]};it.look=d.look}
 else if(d.ta)it.align=d.ta;else if(d.tc)it.color=d.tc;else return;
 commit();renderEdit();syncUI()});
$('aside').addEventListener('input',e=>{const t=e.target,d=t.dataset;
 if(d.s){S[d.s]=t.type==='checkbox'?t.checked:t.type==='range'?+t.value:t.value;if(d.s==='prop')S.weights=null;const o=$(`[data-o="${d.s}"]`);if(o)o.textContent=t.value+'px';if(d.s==='prop')syncUI();dirty()}
 else if(d.bg){S.bg[d.bg]=d.bg==='ang'?+t.value:t.value;if(d.bg==='c1')S.bg.type='solid';const o=$('[data-o=ang]');o.textContent=S.bg.ang+'°';dirty()}
 else if(d.v){V[d.v]=t.checked;dirty()}
 else if(d.sh){S.shape={...S.shape,[d.sh]:t.type==='checkbox'?t.checked:t.value};if(t.type==='checkbox')syncShapeUI();dirty()}});
$('aside').addEventListener('change',e=>{const d=e.target.dataset;if(d.s||d.bg||d.sh){commit();syncUI()}if(e.target.id==='slides'){S.slides=+e.target.value;setSize(1080*S.slides,1350,'carousel')}});
$('#xq').addEventListener('input',e=>$('#xqo').textContent=e.target.value+'%');$('#xsplit').addEventListener('change',updX);
$('#xm').addEventListener('click',e=>{if(e.target.id==='xm')$('#xm').hidden=true});
$('#file').addEventListener('change',e=>{addFiles(e.target.files);e.target.value=''});
$('#rep').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';const it=selOne();if(!f||!it||it.k!=='img')return;try{const m=await loadFile(f);const id=nid();IMGS.set(id,m);it.src=id;it.zoom=1;it.px=0;it.py=0;if(S.mode==='free'&&it.frame){const a=asp(it),f2=it.frame,ar=Math.sqrt(f2.w*f2.h),cx=f2.x+f2.w/2,cy=f2.y+f2.h/2;it.frame={x:cx-ar*Math.sqrt(a)/2,y:cy-ar/Math.sqrt(a)/2,w:ar*Math.sqrt(a),h:ar/Math.sqrt(a)}}commit();syncUI();renderEdit()}catch(x){toast('Couldn’t read that file.')}});
document.addEventListener('paste',e=>{if(e.target.closest&&e.target.closest('input,textarea'))return;const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();addFiles(fs)}});
let dragDepth=0;const isFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
document.addEventListener('dragenter',e=>{if(isFiles(e)){dragDepth++;$('#drop').hidden=false}});
document.addEventListener('dragleave',e=>{if(isFiles(e)&&--dragDepth<=0){dragDepth=0;$('#drop').hidden=true}});
document.addEventListener('dragover',e=>{if(isFiles(e))e.preventDefault()});
document.addEventListener('drop',e=>{if(isFiles(e)){e.preventDefault();dragDepth=0;$('#drop').hidden=true;addFiles(e.dataTransfer.files)}});
/* strip reorder */
const strip=$('#strip');let dragTh=null;
strip.addEventListener('dragstart',e=>{const t=e.target.closest('[data-th]');if(!t)return;dragTh=t.dataset.th;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','')});
strip.addEventListener('dragover',e=>{if(!dragTh)return;e.preventDefault();$$('.th.over').forEach(x=>x.classList.remove('over'));e.target.closest('[data-th]')?.classList.add('over')});
strip.addEventListener('drop',e=>{if(!dragTh)return;e.preventDefault();const t=e.target.closest('[data-th]');if(t&&t.dataset.th!==dragTh){const a=byId(dragTh),b=byId(t.dataset.th);const ia=S.items.indexOf(a);S.items.splice(ia,1);S.items.splice(S.items.indexOf(b)+(ia<=S.items.indexOf(b)?1:0),0,a);commit();syncUI()}dragTh=null});
strip.addEventListener('dragend',()=>{dragTh=null;$$('.th.over').forEach(x=>x.classList.remove('over'))});

/* canvas pointer */
const cpt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/VK,y:(e.clientY-r.top)/VK}};
function handleAt(it,p){const l=toLocal(it,p),f=l.f,r=12/VK;for(const[sx,sy]of[[-1,-1],[1,-1],[1,1],[-1,1]])if(Math.hypot(l.x-sx*f.w/2,l.y-sy*f.h/2)<r)return{sx,sy};if(Math.hypot(l.x,l.y+f.h/2+ROT/VK)<r)return{rot:true};return null}
function gutterAt(p){if(!GEO||GEO.groups.length<2)return null;const q=GEO.R?p.y:p.x,tol=Math.max(S.gap/2,7/VK);for(let i=0;i<GEO.groups.length-1;i++){const g=GEO.groups[i],c=g.start+g.size+S.gap/2;if(Math.abs(q-c)<=tol)return i}return null}
function snap(bb,d,skip){const th=7/VK,xs=[0,S.pad,S.W/2,S.W-S.pad,S.W],ys=[0,S.pad,S.H/2,S.H-S.pad,S.H];
 S.items.forEach(it=>{if(skip.has(it.id))return;const f=frameOf(it);if(!f||rotOf(it))return;xs.push(f.x,f.x+f.w/2,f.x+f.w);ys.push(f.y,f.y+f.h/2,f.y+f.h)});
 const g=[];const one=(vals,tg,dd)=>{let best=null;vals.forEach(v=>tg.forEach(t=>{const df=t-(v+dd);if(Math.abs(df)<th&&(!best||Math.abs(df)<Math.abs(best.df)))best={df,t}}));return best};
 const bx=one([bb.x,bb.x+bb.w/2,bb.x+bb.w],xs,d.x),by=one([bb.y,bb.y+bb.h/2,bb.y+bb.h],ys,d.y);
 if(bx){d.x+=bx.df;g.push({x:bx.t})}if(by){d.y+=by.df;g.push({y:by.t})}guides=g;return d}
cv.addEventListener('pointerdown',e=>{if(e.button>0)return;layout();const p=cpt(e),free=S.mode==='free',one=selOne();
 if(one&&(free||one.k==='text')){const h=handleAt(one,p);if(h){const f=frameOf(one),c={x:f.x+f.w/2,y:f.y+f.h/2};if(h.rot)drag={t:'rot',it:one,c};else{const a=rotOf(one)*Math.PI/180,ax=-h.sx*f.w/2,ay=-h.sy*f.h/2;drag={t:'rs',it:one,sx:h.sx,sy:h.sy,rot:a,f0:{...f},size0:one.size,anchor:{x:c.x+ax*Math.cos(a)-ay*Math.sin(a),y:c.y+ax*Math.sin(a)+ay*Math.cos(a)}}}cv.setPointerCapture(e.pointerId);return}}
 let it=topAt(p);
 if(!free&&(!it||it.k!=='text')&&S.mode==='grid'){const g=gutterAt(p);if(g!=null){drag={t:'gut',gi:g,w:[...GEO.w]};cv.setPointerCapture(e.pointerId);return}}
 if(!it){sel.clear();renderEdit();renderStrip();dirty();return}
 if(e.shiftKey){sel.has(it.id)?sel.delete(it.id):sel.add(it.id)}else if(!sel.has(it.id))sel=new Set([it.id]);
 showTab('edit');renderEdit();renderStrip();
 if(it.k==='img'&&(!free||e.altKey))drag={t:'pan',it,start:p,px:it.px,py:it.py,cell:free?null:{...it.frame},swap:false,target:null,pt:p};
 else drag={t:'move',start:p,orig:new Map(selItems().filter(i=>free||i.k==='text').map(i=>[i.id,i.k==='text'?{x:i.x,y:i.y}:{...i.frame}]))};
 cv.setPointerCapture(e.pointerId);dirty()});
cv.addEventListener('pointermove',e=>{const p=cpt(e);
 if(!drag){layout();let cur='default';const one=selOne();const h=one&&(S.mode==='free'||one.k==='text')&&handleAt(one,p);
  if(h)cur=h.rot?'grab':(h.sx*h.sy>0?'nwse-resize':'nesw-resize');else if(S.mode==='grid'&&gutterAt(p)!=null&&!(topAt(p)?.k==='text'))cur=GEO.R?'row-resize':'col-resize';else if(topAt(p))cur=S.mode==='free'||topAt(p).k==='text'?'move':'grab';cv.style.cursor=cur;return}
 if(drag.t==='move'){let d={x:p.x-drag.start.x,y:p.y-drag.start.y};const its=[...drag.orig.keys()].map(byId).filter(Boolean);if(!its.length)return;
  const bs=its.map(i=>{const o=drag.orig.get(i.id);if(i.k==='text'){const f=frameOf(i);return{x:o.x-f.w/2,y:o.y-f.h/2,w:f.w,h:f.h}}return o});
  const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));const bb={x,y,w:Math.max(...bs.map(b=>b.x+b.w))-x,h:Math.max(...bs.map(b=>b.y+b.h))-y};
  if(!e.ctrlKey&&!e.metaKey)d=snap(bb,d,new Set(drag.orig.keys()));else guides=[];
  its.forEach(i=>{const o=drag.orig.get(i.id);if(i.k==='text'){i.x=o.x+d.x;i.y=o.y+d.y}else i.frame={...o,x:o.x+d.x,y:o.y+d.y}})}
 else if(drag.t==='pan'){const it=drag.it;drag.pt=p;const c=drag.cell;
  if(c&&(p.x<c.x||p.x>c.x+c.w||p.y<c.y||p.y>c.y+c.h)){drag.swap=true;it.px=drag.px;it.py=drag.py;const t=topAt(p,it);drag.target=t&&t.k==='img'?t:null}
  else{drag.swap=false;drag.target=null;const f=inner(it.frame),P=place(it,f);const a=-rotOf(it)*Math.PI/180,dx0=p.x-drag.start.x,dy0=p.y-drag.start.y,dx=dx0*Math.cos(a)-dy0*Math.sin(a),dy=dx0*Math.sin(a)+dy0*Math.cos(a);
   const sx=(f.w-P.dw)/2,sy=(f.h-P.dh)/2;it.px=Math.abs(sx)>.5?clamp(drag.px+dx/sx,-1,1):0;it.py=Math.abs(sy)>.5?clamp(drag.py+dy/sy,-1,1):0}}
 else if(drag.t==='gut'){const G=GEO;const g=G.groups[drag.gi],g2=G.groups[drag.gi+1],comb=g.size+g2.size,q=G.R?p.y:p.x;const a=clamp(q-g.start-S.gap/2,comb*.08,comb*.92);const unit=G.major/G.sum;const w=[...G.w];w[drag.gi]=a/unit;w[drag.gi+1]=(comb-a)/unit;S.weights=w}
 else if(drag.t==='rot'){let ang=Math.atan2(p.y-drag.c.y,p.x-drag.c.x)*180/Math.PI+90;if(e.shiftKey)ang=Math.round(ang/15)*15;else{const s=Math.round(ang/45)*45;if(Math.abs(ang-s)<4)ang=s}ang=((ang+540)%360)-180;drag.it.rot=Math.round(ang*10)/10}
 else if(drag.t==='rs'){const it=drag.it,a=drag.rot,vx=p.x-drag.anchor.x,vy=p.y-drag.anchor.y;const lx=vx*Math.cos(-a)-vy*Math.sin(-a),ly=vx*Math.sin(-a)+vy*Math.cos(-a);
  let w=Math.max(20,lx*drag.sx),h=Math.max(20,ly*drag.sy);const f0=drag.f0;if(it.k==='text'||!e.shiftKey){const s=Math.max(w/f0.w,h/f0.h);w=f0.w*s;h=f0.h*s}
  const ox=drag.sx*w/2,oy=drag.sy*h/2,cx=drag.anchor.x+ox*Math.cos(a)-oy*Math.sin(a),cy=drag.anchor.y+ox*Math.sin(a)+oy*Math.cos(a);
  if(it.k==='text'){it.size=Math.max(6,drag.size0*w/f0.w);it.x=cx;it.y=cy}else it.frame={x:cx-w/2,y:cy-h/2,w,h}}
 dirty()});
function endDrag(){if(!drag)return;if(drag.t==='pan'&&drag.swap&&drag.target){const a=drag.it,b=drag.target,ia=S.items.indexOf(a),ib=S.items.indexOf(b);S.items[ia]=b;S.items[ib]=a;renderStrip()}
 const wasRot=drag.t==='rot'||drag.t==='rs';drag=null;guides=[];commit();dirty();if(wasRot)renderEdit()}
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
let wT;cv.addEventListener('wheel',e=>{const p=cpt(e);layout();const it=topAt(p);if(!it||it.k!=='img'||!sel.has(it.id))return;e.preventDefault();it.zoom=clamp((it.zoom||1)*Math.exp(-e.deltaY*.0015),1,5);const z=$('[data-f=zoom]');if(z){z.value=Math.round(it.zoom*100);z.parentElement.querySelector('output').textContent=z.value+'%'}dirty();clearTimeout(wT);wT=setTimeout(commit,350)},{passive:false});
cv.addEventListener('dblclick',e=>{const it=topAt(cpt(e));if(it&&it.k==='text'){showTab('edit');const ta=$('#p-edit textarea');if(ta){ta.focus();ta.select()}}});
let nT;document.addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,textarea,select'))return;
 if(!$('#xm').hidden){if(e.key==='Escape')$('#xm').hidden=true;return}
 const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(mod&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}if(mod&&k==='y'){e.preventDefault();redo();return}if(mod&&k==='d'){e.preventDefault();act('dup');return}
 if((e.key==='Delete'||e.key==='Backspace')&&sel.size){e.preventDefault();act('del');return}
 if(e.key==='Escape'){sel.clear();renderEdit();renderStrip();dirty();return}
 if(e.key.startsWith('Arrow')&&sel.size){const s=e.shiftKey?10:1,dx=e.key==='ArrowLeft'?-s:e.key==='ArrowRight'?s:0,dy=e.key==='ArrowUp'?-s:e.key==='ArrowDown'?s:0;let mv=false;
  selItems().forEach(i=>{if(i.k==='text'){i.x+=dx;i.y+=dy;mv=true}else if(S.mode==='free'){i.frame={...i.frame,x:i.frame.x+dx,y:i.frame.y+dy};mv=true}});if(mv){e.preventDefault();dirty();clearTimeout(nT);nT=setTimeout(commit,400)}}});
document.fonts&&document.fonts.addEventListener('loadingdone',()=>{FEPOCH++;dirty()});document.fonts&&document.fonts.ready.then(dirty);

/* ---------- start ---------- */
[['dusk','Dusk ridge'],['sea','Harbour sunset'],['dunes','Dune walk'],['pines','Misty pines'],['city','City night']].forEach(([k,n])=>{const id=nid();IMGS.set(id,prep(sample(k),'Sample · '+n,true));S.items.push(newImg(id))});
{const b=bestLayout();S.lay=b.i;S.weights=b.w;S.prop=true}
fitCanvas();syncUI();renderEdit();commit();updX();
