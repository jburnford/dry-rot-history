const $ = id => document.getElementById(id);
const atlas = $('atlas');
const keys = {Building:'Buildings',Ship:'Ships',Mine:'Mines',Flora:'Regional floras'};
const enabled = new Set(Object.keys(keys));
// Preferred label offsets in map units, with a separate scale for the Thames inset.
const london = {sunbury:[-49,-38],wimbledon:[18,-3],kensington:[-25,-24],
  mayfair:[-35,-47],keate:[-15,-44],limehouse:[-54,-27],adelphi:[-4,28],woolwich:[-8,38]};
const offsets = {rostock:[18,-6],mardnas:[19,2],petersburg:[-10,30],zealand:[-14,18],plymouth:[17,5],
  suhl:[23,40],gotha:[-30,0],harz:[-28,-25],halle:[32,-13],berlin:[17,-10],
  freiberg:[20,10],schemnitz:[18,3],carinthia:[24,-10],idrija:[14,17]};
const names = {Building:'Building', Ship:'Ship', Mine:'Mine timber', Flora:'Regional flora'};
let all=[], visible=[], current, zoom=1, cx=530, cy=380;
const date = r => (r.id==='woolwich'?'c. ':'')+r.year;
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));

function point(id,[lon,lat]){
  if(id in london) return [18+(lon+.51)*700,567+(51.565-lat)*1124];
  // Lambert azimuthal equal-area, central meridian 10°E, origin 52°N.
  const rad=Math.PI/180, a=(lon-10)*rad, b=lat*rad, c=52*rad;
  const {sin,cos,sqrt}=Math;
  const k=6371/2.7*sqrt(2/(1+sin(c)*sin(b)+cos(c)*cos(b)*cos(a)));
  return [510+k*cos(b)*sin(a),452-k*(cos(c)*sin(b)-sin(c)*cos(b)*cos(a))];
}
function el(tag,attrs={},text){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(text!==undefined)node.textContent=text;
  return node;
}
function bind(node,fn){
  node.addEventListener('click',fn);
  node.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}
  });
}
function marker(r){
  const [x,y]=r.xy, [dx,dy]=(london[r.id]||offsets[r.id]||[16,0]);
  const abovePoint=["sunbury","limehouse","keate"].includes(r.id);
  const right=dx>=0||abovePoint;
  const g=el('g',{class:r.category,role:'button',tabindex:0,transform:'translate('+x+' '+y+')',
    'aria-label':r.name+', '+r.date,'data-id':r.id});
  const label=el('text',{class:'label','text-anchor':right?'start':'end',x:dx,y:dy+5},r.name+'  ');
  if(r.id in london)label.style.fontSize='15px';
  const closePair=r.id==='keate'||r.id==='adelphi';
  label.append(el('tspan',{class:'date',dx:3},date(r)));
  if(Math.hypot(dx,dy)>23)g.append(el('path',{class:'leader',d:'M0 0 L'+(abovePoint?0:dx+(right?-4:4))+' '+dy}));
  g.append(el('circle',{r:closePair?7:13,class:'halo'}));
  const dot=['Mine','Ship'].includes(r.category)
    ? el('rect',{x:-6.5,y:-6.5,width:13,height:13,transform:r.category==='Mine'?'rotate(45)':'',class:'marker'})
    : el('circle',{r:closePair?4:7,class:'marker'});
  g.append(dot,el('circle',{r:closePair?5:10,fill:'transparent'}),label);
  $('places').append(g);
  const box=label.getBBox();
  g.insertBefore(el('rect',{x:box.x-2,y:box.y-3,width:box.width+4,height:box.height+6,fill:'transparent'}),label);
  bind(g,()=>choose(r));
  r.g=g;
}
function view(z,x=cx,y=cy){
  zoom=clamp(z,1,4);
  const w=1060/zoom,h=760/zoom;
  cx=clamp(x,w/2,1060-w/2);cy=clamp(y,h/2,760-h/2);
  atlas.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));
  atlas.classList.toggle('zoomed',zoom>1);
  $('minus').disabled=zoom===1;
  $('plus').disabled=zoom===4;
}
function center(r){
  const bounds=r.g.getBBox();
  return [r.xy[0]+bounds.x+bounds.width/2,r.xy[1]+bounds.y+bounds.height/2];
}
function choose(r,move=false){
  if(!r)return;
  current=r;
  for(const s of all){
    s.g.classList.toggle('active',s===r);
    s.g.setAttribute('aria-pressed',String(r===s));
  }
  if(move&&zoom>1)view(zoom,...center(r));
  $('counter').textContent='Record '+(visible.indexOf(r)+1)+' of '+visible.length;
  $('jump').value=r.id;
  const entry=$('entry');
  entry.replaceChildren();
  function field(tag,cls,value){
    const node=document.createElement(tag);
    node.className=cls; node.textContent=value;entry.append(node);
    return node;
  }
  field('div','tag '+r.category,names[r.category]).prepend(Object.assign(document.createElement('i'),{className:'dot'}));
  field('h2','',r.name);
  field('div','location',r.location);
  field('div','dateLine',r.date);
  field('p','',r.account);
  field('p','reading',r.assessment);
  const refs=field('div','refs','');
  for(const [name,url] of [[r.citation,r.url],[r.related,r.link]]){
    if(url)refs.append(Object.assign(document.createElement('a'),{href:url,target:'_blank',rel:'noopener',textContent:name+' ↗'}));
  }
  history.replaceState(null,'','#'+r.id);
}
function update(focusId){
  const end=+$('until').value;
  $('year').textContent=end;
  for(const b of $('keys').querySelectorAll('button'))b.setAttribute('aria-pressed',enabled.has(b.dataset.kind));
  visible=all.filter(r=>enabled.has(r.category)&&r.year<=end);
  for(const r of all)r.g.style.display=visible.includes(r)?'':'none';
  const inset=visible.filter(r=>r.id in london);
  $('london').style.display=inset.length?'':'none';
  if(inset.length){
    const first=date(inset[0]),last=date(inset.at(-1));
    $('londonDates').textContent=first===last?first:first+" – "+last;
  }
  $('jump').replaceChildren(...visible.map(r=>new Option(date(r)+'   ·   '+r.name,r.id)));
  for(const id of ['prev','next','jump'])$(id).disabled=visible.length<2;
  if(visible.length)choose(visible.find(r=>r.id===focusId)||(visible.includes(current)?current:visible.at(-1)),true);
  else{
    $('counter').textContent='No records';
    $('entry').textContent='Choose another type of evidence or a later year.';
  }
}
function init(data){
  const requested=location.hash.slice(1);
  all=data.features.map(f=>({...f.properties,id:f.id,xy:point(f.id,f.geometry.coordinates)}));
  for(const r of all)marker(r);
  for(const [kind,name] of Object.entries(keys)){
    const b=document.createElement('button');
    b.dataset.kind=kind;b.className='key '+kind;b.textContent=name;
    b.prepend(Object.assign(document.createElement('i'),{className:'dot'}));
    b.onclick=()=>{if(enabled.has(kind))enabled.delete(kind);else enabled.add(kind);update()};
    $('keys').append(b);
  }
  $('until').oninput=()=>update();
  $('reset').onclick=()=>{
    Object.keys(keys).forEach(k=>enabled.add(k));$('until').value=1812;view(1);update('mardnas');
  };
  $('jump').onchange=e=>choose(visible.find(r=>r.id===e.target.value),true);
  for(const [id,step] of [['prev',-1],['next',1]]){
    $(id).onclick=()=>choose(visible[(visible.indexOf(current)+step+visible.length)%visible.length],true);
  }
  $('fit').onclick=()=>view(1);
  $('plus').onclick=()=>view(zoom*1.5,...(zoom===1&&current?center(current):[cx,cy]));
  $('minus').onclick=()=>view(zoom/1.5);
  $('detail').onclick=()=>view(2.28,236,630);
  bind($('london'),$('detail').onclick);
  view(1);update(all.some(r=>r.id===requested)?requested:'mardnas');
}
let drag;
atlas.addEventListener('pointerdown',e=>{
  if(zoom===1||!e.isPrimary)return;
  drag={x:e.clientX,y:e.clientY,cx,cy,scale:1060/zoom/atlas.clientWidth};
});
atlas.addEventListener('pointermove',e=>{
  if(!drag||!e.isPrimary)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)<4&&!drag.moved)return;
  drag.moved=true;
  atlas.setPointerCapture(e.pointerId);atlas.classList.add('dragging');
  view(zoom,drag.cx-dx*drag.scale,drag.cy-dy*drag.scale);
});
for(const ev of ['pointerup','pointercancel'])atlas.addEventListener(ev,()=>{drag=null;atlas.classList.remove('dragging')});
fetch('sites.geojson').then(r=>r.json()).then(init).catch(e=>{
  $('entry').textContent='The map data could not load. Try reloading or open the map PDF.';console.error(e);
});
