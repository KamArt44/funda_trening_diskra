const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const slides=$$('.slide'), count=slides.length;
const pad=n=>String(n).padStart(2,'0');
const logo='<svg viewBox="0 0 52 44" aria-hidden="true"><path d="M4 39V21a15 15 0 0 1 30 0v18" stroke="currentColor" stroke-width="7" fill="none"/><path d="M18 39V21a15 15 0 0 1 30 0v18" stroke="currentColor" stroke-width="7" fill="none" opacity=".58"/></svg>';
slides.forEach((s,i)=>{
  s.insertAdjacentHTML('beforeend','<header class="slidehead"><div class="brand">'+logo+'дискретно</div><div class="label">'+s.dataset.name+'</div></header><footer class="slidefoot"><span class="micro">МАИ &nbsp; / &nbsp; 2026</span><span class="num">'+pad(i+1)+' <i>/ '+pad(count)+'</i></span></footer>');
  const b=document.createElement('button');
  b.setAttribute('aria-label',(i+1)+'. '+s.dataset.name);b.title=b.getAttribute('aria-label');
  b.onclick=()=>go(i+1);$('#jump').append(b);
});
const marks={yes:'<svg viewBox="0 0 24 24"><path d="M5 12l5 5L19 7"/></svg>',no:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>'};
const topics=['Булева логика','Группы, кольца и поля','Делимость и сравнения','Индукция и суммы','Арифметические функции','Производящие функции'];
const diag=[[[],[],[],[1,2,3,4],[],[]],[[3],[],[1],[],[2],[4]]];
$('#rows').innerHTML=topics.map((t,i)=>'<div class="topic"><span>'+t+'</span>'+diag.map(arr=>'<div class="marks" aria-label="Верно '+(4-arr[i].length)+' из 4">'+[1,2,3,4].map(k=>'<i class="'+(arr[i].includes(k)?'no':'yes')+'"></i>').join('')+'</div>').join('')+'</div>').join('');
$$('.yes,.no').forEach(el=>el.innerHTML=marks[el.className]);
const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
function forecast(n){
 const gross=45000*n,direct=10000*n,cost=direct+7000,profit=gross-cost,pct=profit/gross*100;
 $('#gross').textContent=money(gross);$('#net').textContent=money(profit);$('#cost').textContent=money(cost);
 $('#direct').textContent=money(direct);$('#rate').textContent=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(pct)+'%';
 $('#surplus').style.width=pct+'%';$('#spend').style.width=(100-pct)+'%';
 $$('[data-n]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.n===n)));
}
$$('[data-n]').forEach(b=>b.onclick=()=>forecast(+b.dataset.n));
forecast(2);
let profile='a',loaded=false;
const app=$('#app');
function pick(id){
  profile=id;
  if(loaded)app.contentWindow.postMessage({action:'pick',profile:id},'*');
  $$('[data-profile]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.profile===id)));
}
$$('[data-profile]').forEach(b=>b.onclick=()=>pick(b.dataset.profile));
$('#restart').onclick=()=>pick('a');
window.addEventListener('message',e=>{
 if(e.source!==app.contentWindow)return;
 if(e.data?.action==='ready'){loaded=true;pick(profile)}
 if(e.data?.action==='move'&&current===4&&[1,-1].includes(e.data.dir))go(current+e.data.dir);
});
app.srcdoc=APP;
let current=1;
function go(n){
 n=Math.min(count,Math.max(1,n));
 current=n;
 slides.forEach((el,i)=>el.classList.toggle('active',i+1===n));
 $$('#jump button').forEach((el,i)=>{if(i+1===n)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 $('#prev').disabled=n===1;$('#next').disabled=n===count;
 if(location.hash!=='#'+n){try{history.replaceState(null,'','#'+n)}catch{location.hash=n}}
 if(document.activeElement===app)$('#stage').focus({preventScroll:true});
}
function fromURL(){go(parseInt(location.hash.slice(1),10)||1)}
addEventListener('hashchange',fromURL);
$('#prev').onclick=()=>go(current-1);
$('#next').onclick=()=>go(current+1);
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{ $('#full').title='Используйте F11' }}
$('#full').onclick=fullscreen;
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const key=e.key;
 if(['ArrowRight','ArrowDown','PageDown',' '].includes(key))go(current+1);
 else if(['ArrowLeft','ArrowUp','PageUp'].includes(key))go(current-1);
 else if(key==='Home')go(1);
 else if(key==='End')go(count);
 else if(/^[1-8]$/.test(key))go(+key);
 else if(e.code==='KeyF')fullscreen();
 else return;
 e.preventDefault();
});
let touch;
addEventListener('touchstart',e=>{touch=e.changedTouches[0]},{passive:true});
addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)go(current+(dx<0?1:-1));touch=null},{passive:true});
function size(){document.documentElement.style.setProperty('--k',Math.min(innerWidth/1600,innerHeight/900))}
addEventListener('resize',size);size();fromURL();
addEventListener('beforeprint',()=>{forecast(2);pick('a')});
// A dotted trefoil projected in depth. Draw only once, including for offline use.
(function draw(){
 const canvas=$('#knot'),c=canvas.getContext('2d'),tau=2*Math.PI;
 c.scale(2,2);c.translate(430,430);
 const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};
 const nodes=[];
 for(let i=0;i<270;i++){
  const t=tau*i/270,cs=Math.cos(t),sn=Math.sin(t),a=2+Math.cos(3*t),b=-3*Math.sin(3*t);
  const x=a*Math.cos(2*t),y=a*Math.sin(2*t),z=Math.sin(3*t);
  const u=b*Math.cos(2*t)-2*y,v=b*Math.sin(2*t)+2*x,w=3*Math.cos(3*t),L=Math.hypot(u,v,w),R=Math.hypot(u,v);
  for(let j=0;j<52;j++){
   const k=tau*j/52,q=Math.cos(k),r=Math.sin(k);
   const dx=-q*v/R-r*u*w/(L*R),dy=q*u/R-r*v*w/(L*R),dz=r*R/L;
   const X=x+dx*.84,Y=y+dy*.84,Z=z+dz*.84;
   const f=94*(1+Z*.048);
   const px=X*.71+Y*.704,py=Y*.71-X*.704;
   const l=(dz*.5-dy*.54+dx*.21+1)*.5;
   nodes.push([Z,px*f-14,py*f+19,l,j,i,dz]);
  }
 }
 nodes.sort((a,b)=>a[0]-b[0]);
 for(const [z,x,y,l,j,i,dz] of nodes){
  const light=Math.max(0,Math.min(1,.17+.28*z+l*.72));
  const color=j%13===0?[255,185,120]:[195,255,124];
  const tone=color.map((v,k)=>Math.round([7,62,47][k]+(v-[7,62,47][k])*light));
  dot(x,y,1.35+light*1.95,'rgb('+tone.join(',')+')');
 }
})();

