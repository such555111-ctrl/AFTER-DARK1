const $=id=>document.getElementById(id), tg=window.Telegram.WebApp;
tg.ready(); tg.expand(); if(tg.disableVerticalSwipes) tg.disableVerticalSwipes();
let S={money:500,charm:1,car:false,color:0x47e5ff,love:{},day:1}, driving=false, job=null, ready=false;
const api=async(body)=>{const r=await fetch('/api/save',{method:body?'POST':'GET',headers:{'X-Init-Data':tg.initData,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});if(!r.ok)throw r.status;return r.json()};
const save=()=>api(S).catch(()=>$('hud').textContent='Не удалось сохранить');
const hud=()=>$('hud').textContent=`💵 ${S.money}$  ✨ харизма ${S.charm}  🌙 ночь ${S.day}`+(job?'  📦 доставь к жёлтому маяку':'');

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x140b2e); scene.fog=new THREE.Fog(0x140b2e,40,130);
const cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,300);
const R=new THREE.WebGLRenderer({antialias:true}); R.setSize(innerWidth,innerHeight); R.setPixelRatio(Math.min(devicePixelRatio,2)); document.body.prepend(R.domElement);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)};
scene.add(new THREE.HemisphereLight(0x8c7bff,0x2a0f33,1));
function mesh(g,c,x,y,z,glow){const m=new THREE.Mesh(g,glow?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);scene.add(m);return m}
const box=(w,h,d,c,x,y,z,g)=>mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,g);
box(230,1,230,0x1a1726,0,-.5,0);

const places={'1,1':['🏨 Гостиница',0xff3d9a,'hotel'],'-1,0':['🍸 Клуб',0xa45bff,'club'],'0,-1':['👕 Одежда',0x47e5ff,'shop'],'1,-1':['🚗 Автосалон',0xffb02e,'cars'],'-1,1':['🏠 Квартира',0x5dff9b,'home'],'0,1':['📦 Курьерка',0xfff14a,'job']};
const spots=[];
for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
  const p=places[i+','+j], x=i*30,z=j*30,h=p?8:10+Math.abs(i*7+j*13)%18;
  box(18,h,18,p?0x3b2a5e:0x241c40,x,h/2,z);
  for(let y=3;y<h;y+=4)box(18.2,.25,18.2,p?p[1]:[0xff3d9a,0x47e5ff,0x57407f][Math.abs(i+j+y)%3],x,y,z,true);
  if(p){box(6,4,.5,p[1],x,2,z+9.3,true);spots.push({name:p[0],type:p[2],x,z:z+11})}
}
function person(c,x,z){const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.45,.7,1.8,10),new THREE.MeshLambertMaterial({color:c}));body.position.y=.9;
  const head=new THREE.Mesh(new THREE.SphereGeometry(.45,12,12),new THREE.MeshLambertMaterial({color:0xf1c7a8}));head.position.y=2.25;
  g.add(body,head);g.position.set(x,0,z);scene.add(g);return g}
const me=person(S.color,15,22);
const car=box(2.6,1.2,4.2,0xff2244,0,.6,0);car.visible=false;
const beacon=box(1.2,30,1.2,0xfff14a,0,15,0,true);beacon.visible=false;

const girls=[
 {n:'Алиса',a:24,c:0xff3d9a,x:15,z:0,t:'дерзкая, любит уверенных',like:1,price:200},
 {n:'Марина',a:29,c:0xb06bff,x:-15,z:-30,t:'спокойная, ценит внимание',like:0,price:300},
 {n:'Вика',a:26,c:0xff7b4a,x:45,z:30,t:'весёлая, обожает шутки',like:2,price:250},
 {n:'Диана',a:31,c:0x3dffd0,x:-45,z:15,t:'роскошная, смотрит на стиль и машину',like:1,price:500}];
girls.forEach(g=>g.m=person(g.c,g.x,g.z));
const lines=[['Спросить, как прошёл вечер','💬'],['Уверенный комплимент','🔥'],['Пошутить','😄']];

const close=()=>$('win').style.display='none';
function win(text,btns){const w=$('win');w.textContent=text;w.style.display='block';
  [...btns,['Уйти',close]].forEach(([t,f])=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;w.append(b)})}
function night(text){close();const f=$('fade');f.textContent=text;f.style.opacity=1;setTimeout(()=>{f.style.opacity=0;S.day++;hud();save()},3000)}
function talk(g,msg){const love=S.love[g.n]||0;
  const b=lines.map(([t,e],i)=>[e+' '+t,()=>{if(g.last===S.day+'-'+i)return talk(g,'Это ты уже говорил. Попробуй другое.');g.last=S.day+'-'+i;
    const d=i===g.like?10+S.charm*2:3;S.love[g.n]=Math.min(100,love+d);save();talk(g,i===g.like?'Она улыбается: ей нравится.':'Она вежливо кивает.')}]);
  const date=(cost)=>{if(S.money<cost)return talk(g,'Не хватает денег.');S.money-=cost;night(`Вы с ${g.n} уезжаете в отель.\n\nСвет гаснет… Наступает утро.`)};
  b.push([`💵 Платная встреча, ${g.price}$`,()=>date(g.price)]);
  if(love>=60)b.push(['💋 Позвать к себе',()=>date(0)]);
  win(`${g.n}, ${g.a} — ${g.t}. Симпатия ${love}/100. ${msg||''}`,b)}
function buy(cost,fn){if(S.money<cost)return win('Не хватает денег. Заработай в курьерке.',[]);S.money-=cost;fn();hud();save();close()}
function use(s){
 if(s.type==='job')win('Доставка по ночному городу: 150$.',[['Взять заказ',()=>{job={x:(Math.floor(Math.random()*6)-3)*30+15,z:(Math.floor(Math.random()*6)-3)*30+15};beacon.position.set(job.x,15,job.z);beacon.visible=true;close();hud()}]]);
 if(s.type==='shop')win('Новый образ: харизма +1, 200$.',[['Голубой',0x47e5ff],['Белый',0xffffff],['Красный',0xff2244]].map(([n,c])=>[n,()=>buy(200,()=>{S.color=c;S.charm++;paint()})]));
 if(s.type==='cars')win(S.car?'Машина уже твоя.':'Спорткар: 1500$.',S.car?[]:[['Купить',()=>buy(1500,()=>S.car=true)]]);
 if(s.type==='club')win('Вечер в клубе: харизма +1, 100$.',[['Потанцевать',()=>buy(100,()=>S.charm++)]]);
 if(s.type==='home')win('Твоя квартира.',[['Лечь спать',()=>night('Ты отсыпаешься до следующей ночи.')]]);
 if(s.type==='hotel')win('Гостиница. Сюда приезжают после удачных свиданий.',[]);
}
const paint=()=>me.children[0].material.color.set(S.color);

const keys={};let jx=0,jy=0;
onkeydown=e=>keys[e.code]=true;onkeyup=e=>keys[e.code]=false;
const joy=$('joy'),move=e=>{const r=joy.getBoundingClientRect();jx=Math.max(-1,Math.min(1,(e.clientX-r.x-60)/50));jy=Math.max(-1,Math.min(1,(e.clientY-r.y-60)/50))};
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);move(e)};joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))move(e)};
joy.onpointerup=joy.onpointercancel=()=>jx=jy=0;
const blocked=(x,z)=>Math.abs(x)>104||Math.abs(z)>104||(Math.abs(x-Math.round(x/30)*30)<10&&Math.abs(z-Math.round(z/30)*30)<10);
const near=(a,x,z,d)=>Math.hypot(a.x-x,a.z-z)<d;
let prev=0,target=null;
function loop(t){
  requestAnimationFrame(loop);const dt=Math.min((t-prev)/1000,.05);prev=t;const p=me.position;
  if($('win').style.display!=='block'){
    const x=jx+(keys.KeyD?1:0)-(keys.KeyA?1:0),z=jy+(keys.KeyS?1:0)-(keys.KeyW?1:0),v=(driving?28:11)*dt/Math.max(1,Math.hypot(x,z));
    if(!blocked(p.x+x*v,p.z))p.x+=x*v;if(!blocked(p.x,p.z+z*v))p.z+=z*v;
    if(x||z)car.rotation.y=me.rotation.y=Math.atan2(x,z);
  }
  car.position.set(p.x,.6,p.z);car.visible=driving;me.visible=!driving;
  girls.forEach((g,i)=>{if(!near(p,g.m.position.x,g.m.position.z,6))g.m.position.z=g.z+Math.sin(t/3000+i)*6});
  if(job&&near(p,job.x,job.z,4)){job=null;beacon.visible=false;S.money+=150;hud();save()}
  const g=girls.find(g=>near(p,g.m.position.x,g.m.position.z,4)),s=spots.find(s=>near(p,s.x,s.z,4));
  target=g?['💬 '+g.n,()=>talk(g)]:s?[s.name,()=>use(s)]:S.car?[driving?'🚶 Выйти':'🚗 Сесть в машину',()=>driving=!driving]:null;
  const a=$('act');a.style.display=target&&ready?'block':'none';if(target&&a.textContent!==target[0])a.textContent=target[0];
  cam.position.set(p.x,22,p.z+20);cam.lookAt(p.x,0,p.z-3);R.render(scene,cam);
}
$('act').onclick=()=>target&&target[1]();
api().then(d=>{Object.assign(S,d||{});paint();ready=true;hud()}).catch(()=>$('hud').textContent='Нет доступа. Открой игру через своего бота.');
requestAnimationFrame(loop);
