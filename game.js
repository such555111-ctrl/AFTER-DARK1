const $=id=>document.getElementById(id);
const tg=window.Telegram?.WebApp || {
  initData:'', ready(){}, expand(){}, HapticFeedback:null,
  showAlert(message){alert(message)}
};
try { tg.ready(); tg.expand(); if(tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch(e) { console.warn('Telegram WebApp init:',e); }

// Ошибки, происходящие до запуска игрового цикла, больше не оставляют экран на «Загрузка…».
let bootErrorShown=false;
function showBootError(message){
  if(bootErrorShown)return; bootErrorShown=true;
  const hud=$('hud'); if(hud) hud.textContent='Не удалось запустить игру.\n'+message+'\nОбнови игру через меню Telegram.';
  console.error('[AFTER DARK]',message);
}
window.addEventListener('error',e=>showBootError(e.message||'Ошибка JavaScript'));
window.addEventListener('unhandledrejection',e=>showBootError(String(e.reason||'Ошибка загрузки')));

let S={money:500,charm:1,car:false,color:0x47e5ff,love:{},day:1,xp:0,claimedDay:0,weather:'auto'}, driving=false, job=null, ready=false;
const api=async(body)=>{
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
  try{
    const r=await fetch('/api/save',{method:body?'POST':'GET',headers:{'X-Init-Data':tg.initData||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:'no-store'});
    if(!r.ok)throw new Error(r.status===403?'Telegram не передал данные авторизации (открой игру кнопкой бота).':`Сервер сохранений ответил: ${r.status}`);
    return await r.json();
  }catch(e){if(e.name==='AbortError')throw new Error('Сервер сохранений не ответил за 12 секунд.');throw e}
  finally{clearTimeout(timer)}
};
let saveWarningShown=false;
const save=()=>api(S).catch(e=>{console.warn('[AFTER DARK] Save failed:',e);if(!saveWarningShown){saveWarningShown=true;toast('Не удалось сохранить прогресс. Проверь соединение с сервером.')}});
const level=()=>1+Math.floor((S.xp||0)/100);
const hud=()=>$('hud').textContent=`💵 ${S.money}$  ✨ харизма ${S.charm}  ⭐ ур. ${level()}  🌙 ночь ${S.day}`+(job?'  📦 доставь к жёлтому маяку':'')+(goals[S.goal||0]?`\n🎯 ${goals[S.goal||0][0]} (+${goals[S.goal||0][2]}$)`:'\n🏆 Все задания выполнены');

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x140b2e); scene.fog=new THREE.Fog(0x140b2e,40,130);
const cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,300);
const R=new THREE.WebGLRenderer({antialias:true}); R.setSize(innerWidth,innerHeight); R.setPixelRatio(Math.min(devicePixelRatio,2)); document.body.prepend(R.domElement);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)};
scene.add(new THREE.HemisphereLight(0x8c7bff,0x2a0f33,1));
function mesh(g,c,x,y,z,glow){const m=new THREE.Mesh(g,glow?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);scene.add(m);return m}
const box=(w,h,d,c,x,y,z,g)=>mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,g);
const ground=box(350,1,350,0x1a1726,0,-.5,0);

const places={'1,1':['🏨 Гостиница',0xff3d9a,'hotel'],'-1,0':['🍸 Клуб',0xa45bff,'club'],'0,-1':['👕 Одежда',0x47e5ff,'shop'],'1,-1':['🚗 Автосалон',0xffb02e,'cars'],'-1,1':['🏠 Квартира',0x5dff9b,'home'],'0,1':['📦 Курьерка',0xfff14a,'job']};
Object.assign(places,{'3,2':['🍸 Клуб Neon',0xff3d9a,'club'],'-3,-2':['🍸 Клуб Velvet',0x47e5ff,'club']});let inClub=false;
const spots=[],towers=[];
const tex=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const q=c.getContext('2d');q.fillStyle='#000';q.fillRect(0,0,128,256);
  for(let x=10;x<120;x+=20)for(let y=12;y<230;y+=22){q.fillStyle=Math.random()<.4?['#ffcf7a','#7ad8ff','#ff8fc8'][Math.random()*3|0]:'#0d0a18';q.fillRect(x,y,11,13)}
  return new THREE.CanvasTexture(c)});
for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  const p=places[i+','+j], x=i*30,z=j*30,h=p?8:10+Math.abs(i*7+j*13)%18;
  box(20,.25,20,0x35304a,x,.12,z);
  const b=box(18,h,18,0,x,h/2,z);b.material=new THREE.MeshLambertMaterial({color:p?0x4a3670:0x2c2350,emissive:0xffffff,emissiveMap:tex[Math.abs(i*3+j)%4],transparent:true});towers.push({b,x,z,h});
  const neon=p?p[1]:[0xff3d9a,0x47e5ff,0xa45bff][Math.abs(i+j+h)%3];
  [[18.4,.4,0,9],[18.4,.4,0,-9],[.4,18.4,9,0],[.4,18.4,-9,0]].forEach(([w,d,dx,dz])=>box(w,.4,d,neon,x+dx,h,z+dz,true));
  if(p){box(6,4,.5,p[1],x,2,z+9.3,true);spots.push({name:p[0],type:p[2],x,z:z+11});
    const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.font='bold 60px system-ui';q.textAlign='center';q.fillStyle='#fff';q.shadowColor='#'+p[1].toString(16).padStart(6,'0');q.shadowBlur=20;q.fillText(p[0],256,84);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),fog:false}));sp.scale.set(12,3,1);sp.position.set(x,h+3,z+9);scene.add(sp)}
}
const stars=new THREE.BufferGeometry();stars.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:900},(_,i)=>i%3===1?40+Math.random()*60:Math.random()*300-150),3));
scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xffffff,size:.6,fog:false})));
function makeCar(col){const g=new THREE.Group(),add=(geo,c,x,y,z,glow)=>{const m=mesh(geo,c,x,y,z,glow);g.add(m);return m},B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  add(B(2.4,.7,4.4),col,0,.8,0);add(B(2.1,.7,2.2),0x1b2740,0,1.5,-.2);add(B(2.15,.15,1.6),col,0,1.9,-.3);
  [-1,1].forEach(a=>{[-1.45,1.45].forEach(z=>add(new THREE.CylinderGeometry(.5,.5,.35,12),0x0c0c12,a*1.2,.5,z).rotation.z=Math.PI/2);
    add(B(.5,.25,.1),0xfff3c0,a*.75,.9,2.22,true);add(B(.5,.25,.1),0xff2030,a*.75,.9,-2.22,true)});
  scene.add(g);return g}
function faceTex(skin,hair,fem,style,closed){const c=document.createElement('canvas');c.width=512;c.height=256;const q=c.getContext('2d'),hex=n=>'#'+n.toString(16).padStart(6,'0');
  q.fillStyle=hex(skin);q.fillRect(0,0,512,256);
  const oval=(x,y,rx,ry,col)=>{q.fillStyle=col;q.beginPath();q.ellipse(x,y,rx,ry,0,0,7);q.fill()};
  if(fem){const iris=['#4a8fe0','#8a4fc4','#2f9e74','#b0662c'][style%4];q.lineCap='round';
    [-1,1].forEach(a=>{const x=128+a*28;oval(x+a*6,143,11,5,'#ff6b7a30');
      if(!closed){oval(x,119,15,11,'#fff');oval(x,120,9,11,iris);oval(x,122,4.5,6,'#160d1c');oval(x-3,115,3.2,3.8,'#fff');oval(x+4,126,1.6,1.6,'#fff')}
      q.strokeStyle='#1c0f14';q.lineWidth=4;q.beginPath();q.moveTo(x-a*15,117);q.quadraticCurveTo(x,closed?126:102,x+a*17,113);q.lineTo(x+a*22,109);q.stroke();
      q.strokeStyle=hex(hair);q.lineWidth=2.5;q.beginPath();q.moveTo(x-13,98);q.quadraticCurveTo(x,93,x+13,98);q.stroke()});
    q.strokeStyle='#a0605a';q.lineWidth=2;q.beginPath();q.moveTo(127,142);q.lineTo(130,144);q.stroke();
    q.strokeStyle='#a8324f';q.lineWidth=3;q.beginPath();q.moveTo(118,163);q.quadraticCurveTo(128,171,138,163);q.stroke();
  }else{[-1,1].forEach(a=>{const x=128+a*27;if(fem){oval(x+a*14,148,15,9,'#ff6b7a33');oval(x,115,17,10,'#7a3b5e44')}
    oval(x,119,13,7,'#fff');oval(x,119,6.5,6.5,['#3b6ea5','#5a361c','#3f7a4a'][style%3]);oval(x,119,3,3,'#111');oval(x+2,117,1.6,1.6,'#fff');
    q.strokeStyle='#1c0f0a';q.lineWidth=fem?3.5:2;q.beginPath();q.moveTo(x-14,118);q.quadraticCurveTo(x,107,x+14,118);if(fem)q.lineTo(x+a*19,111);q.stroke();
    q.strokeStyle=hex(hair);q.lineWidth=fem?3:5;q.beginPath();q.moveTo(x-15,103);q.quadraticCurveTo(x,95,x+15,102);q.stroke()});
  q.strokeStyle='#8a504055';q.lineWidth=2;q.beginPath();q.moveTo(122,143);q.quadraticCurveTo(128,148,134,143);q.stroke();
  q.fillStyle='#a5645a';q.beginPath();q.moveTo(111,164);q.quadraticCurveTo(121,154,128,159);q.quadraticCurveTo(135,154,145,164);q.quadraticCurveTo(128,179,111,164);q.fill();
  q.strokeStyle='#6e1f33';q.lineWidth=1.5;q.beginPath();q.moveTo(111,164);q.quadraticCurveTo(128,167,145,164);q.stroke();}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
function person(c,x,z,hair,style=0){const g=new THREE.Group(),fem=hair!==undefined,skin=[0xf1c7a8,0xe8b48f,0xf6d3bd][style%3],hc=fem?hair:0x2b1b12;
  const part=(geo,col,px,py,pz,to=g,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:col,roughness:.65}));m.position.set(px,py,pz);m.scale.set(sx,sy,sz);m.castShadow=true;to.add(m);return m};
  const ball=(r)=>new THREE.SphereGeometry(r,20,16),lathe=pts=>new THREE.LatheGeometry(pts.map(([a,b])=>new THREE.Vector2(a,b)),24);
  part(lathe(fem?[[0,1.02],[.48,1.04],[.36,1.45],[.23,1.7],[.34,2.02],[.3,2.18],[.1,2.24],[0,2.24]]:[[0,1.08],[.33,1.1],[.3,1.5],[.45,2.05],[.35,2.2],[0,2.25]]),c,0,0,0,g,1,1,.72);
  part(new THREE.CylinderGeometry(.09,.11,.2,12),skin,0,2.29,0);
  const head=part(new THREE.SphereGeometry(.29,48,32),0xffffff,0,2.6,0,g,.92,1.12,.95);head.material.map=faceTex(skin,hc,fem,style);if(fem)g.face=[head.material.map,faceTex(skin,hc,fem,style,true)];
  part(ball(.035),skin,0,2.56,.275,g,.8,1.3,1);[-1,1].forEach(a=>part(ball(.06),skin,a*.265,2.6,0,g,.5,1.2,.8));
  // Face details sit just above the painted face texture: glossy eyes, brows and a subtle smile.
  g.blinkParts=[];
  if(!fem)[-1,1].forEach(a=>{
    const eye=part(new THREE.SphereGeometry(.052,16,12),0xfaf7f4,a*.105,2.635,.255,g,1,.62,.34);
    part(new THREE.SphereGeometry(.027,16,12),style%3===0?0x4777a8:style%3===1?0x65432d:0x39765b,a*.105,2.635,.276,g,1,1,.35);
    part(ball(.012),0x111018,a*.105,2.635,.286,g,1,1,.35);
    part(ball(.009),0xffffff,a*.095,2.648,.292,g,1,1,.35);
    const lid=part(new THREE.SphereGeometry(.058,16,12),skin,a*.105,2.657,.268,g,1,.02,.28);
    g.blinkParts.push({lid,base:.02});
    const brow=part(new THREE.CylinderGeometry(.012,.012,.085,8),hc,a*.11,2.72,.252,g,1,1,.7);brow.rotation.z=-a*.12;
  });
  part(new THREE.SphereGeometry(.025,12,8),skin,0,2.59,.286,g,.55,.8,.55);
  const smile=!fem&&part(new THREE.TorusGeometry(.045,.007,6,16,Math.PI),0x8e4653,0,2.535,.274,g,1,.55,.35);if(smile)smile.rotation.z=Math.PI;
  if(fem)[-2,-1,0,1,2].forEach(i=>{const b=part(new THREE.ConeGeometry(.065,.17,8),hc,i*.09,2.82-Math.abs(i)*.012,.255-Math.abs(i)*.028,g,1,1,.4);b.rotation.z=Math.PI+i*.14});
  part(new THREE.SphereGeometry(.33,24,16,0,Math.PI*2,0,Math.PI*.4),hc,0,2.64,-.02,g,1,1.1,1.05).rotation.x=-.25;
  if(fem){part(ball(.3),hc,0,2.55,-.11,g,1.15,1.2,.7);
    if(style%3===0)part(new THREE.CylinderGeometry(.26,.34,.75,20),hc,0,2.15,-.2,g,1,1,.45);
    if(style%3===1){part(ball(.14),hc,0,2.9,-.2);part(new THREE.CylinderGeometry(.12,.03,.8,12),hc,0,2.45,-.4).rotation.x=.3}
    if(style%3===2)[-1,1].forEach(a=>part(ball(.14),hc,a*.3,2.42,-.05,g,.8,1.9,.9));
    [-1,1].forEach(a=>part(ball(.035),0xffd966,a*.28,2.52,.02));
    // Вечерний образ: отдельный силуэт платья, тонкие бретели и украшения.
    const dress=[0x171421,0x28152c,0x14232c,0x38202b,0x20202a,0x25172e][style%6];
    const fabric=new THREE.MeshStandardMaterial({color:dress,roughness:.38,metalness:.12});
    const skirt=new THREE.Mesh(lathe([[.29,1.02],[.34,1.12],[.28,1.48],[.245,1.72],[.29,1.94],[.26,2.02]]),fabric);
    skirt.position.y=0;skirt.scale.set(1,1,1);g.add(skirt);skirt.castShadow=true;
    const trim=new THREE.MeshStandardMaterial({color:c,roughness:.3,metalness:.25});
    [-1,1].forEach(a=>{part(new THREE.CylinderGeometry(.025,.025,.42,8),c,a*.17,1.94,.18,g,1,1,.7);part(ball(.045),0xffd98a,a*.31,2.48,.04,g,.8,1.1,.8)});
    const belt=part(new THREE.TorusGeometry(.285,.018,8,32),0xd6b36a,0,1.48,0);belt.rotation.x=Math.PI/2;
    // Несколько прядей добавляют объём причёске.
    [-1,1].forEach(a=>{const strand=part(new THREE.CylinderGeometry(.055,.055,.58,10),hc,a*.23,2.34,.12,g,.9,1.0,.8);strand.rotation.z=a*.12});
    part(new THREE.TorusGeometry(.075,.012,8,20),0xffd98a,-.27,2.59,.015).rotation.x=Math.PI/2;
    part(new THREE.TorusGeometry(.075,.012,8,20),0xffd98a,.27,2.59,.015).rotation.x=Math.PI/2;
  }
  g.knees=[];
  const limb=(px,py,len,r1,r2,col,end,leg)=>{const p=new THREE.Group(),low=new THREE.Group(),h=len/2,mid=(r1+r2)/2;p.position.set(px,py,0);low.position.y=-h;g.add(p);p.add(low);
    part(ball(r1),col,0,0,0,p);part(new THREE.CylinderGeometry(r1,mid,h,16),col,0,-h/2,0,p);part(ball(mid),col,0,0,0,low);part(new THREE.CylinderGeometry(mid,r2,h,16),col,0,-h/2,0,low);
    if(leg){part(ball(.11),end,0,-h,.08,low,.8,.6,1.6);if(fem)part(new THREE.CylinderGeometry(.025,.015,.13,8),end,0,-h-.05,-.05,low)}
    else{part(ball(.065),end,0,-h-.05,0,low,.8,1.4,.55);part(ball(.025),end,px>0?-.045:.045,-h-.03,.02,low,1,2,1)}
    g.knees.push(low);return p};
  const lc=fem?skin:0x222233,shoe=fem?c:0x111118,ax=fem?.36:.5;
  g.limbs=[limb(-.17,1.18,1.08,.15,.065,lc,shoe,1),limb(.17,1.18,1.08,.15,.065,lc,shoe,1),limb(ax,2.08,.92,.085,.045,skin,skin),limb(-ax,2.08,.92,.085,.045,skin,skin)];
  g.limbs[2].rotation.z=.1;g.limbs[3].rotation.z=-.1;g.head=head;
  g.blinkClock=Math.random()*2;g.blinking=0;g.phase=Math.random()*Math.PI*2;
  g.baseY=0;g.fem=fem;
  const sh=new THREE.Mesh(new THREE.CircleGeometry(.6,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.4}));sh.rotation.x=-Math.PI/2;sh.position.y=.28;g.add(sh);
  g.position.set(x,0,z);scene.add(g);return g}
const walk=(m,t,on)=>{
  const phase=t/145+m.phase, swing=on?Math.sin(phase):0;
  m.limbs.forEach((l,i)=>{
    const a=on?Math.sin(phase+(i===1||i===2?Math.PI:0)):0;
    l.rotation.x=a*(i<2?.55:.4);
    m.knees[i].rotation.x=on?(i<2?Math.max(0,Math.cos(phase+(i===1?Math.PI:0)))*.9:-.35):(i<2?Math.sin(t/950+m.phase+i)*.025:-.12);
  });
  // Breathing, weight shifts, small head movements and natural idle gestures.
  const idleBob=Math.sin(t/720+m.phase)*.014;
  m.position.y=on?Math.abs(Math.sin(phase))*.055:idleBob;
  m.head.rotation.y=on?0:Math.sin(t/1550+m.phase)*.16;
  m.head.rotation.x=on?-.025:Math.sin(t/1100+m.phase)*.025;
  m.limbs[2].rotation.z=(m.fem?.1:-.1)+(on?swing*.10:Math.sin(t/1050+m.phase)*.025);
  m.limbs[3].rotation.z=(m.fem?-.1:.1)+(on?-swing*.10:Math.sin(t/1050+m.phase+1)*.025);
  if(m.face)m.head.material.map=m.face[m.blinking>0?1:0];
  // Random natural blinks; eyelids briefly cover the eyes.
  m.blinkClock-=.016;
  if(m.blinkClock<=0&&m.blinking<=0){m.blinking=.16;m.blinkClock=2.4+Math.random()*3.2}
  if(m.blinking>0){m.blinking-=.016;const k=Math.max(0,Math.sin((1-m.blinking/.16)*Math.PI));m.blinkParts.forEach(o=>o.lid.scale.y=o.base+k*.075)}
  else m.blinkParts.forEach(o=>o.lid.scale.y=o.base);
};
const me=person(S.color,15,22);
const car=makeCar(0xff2244);car.visible=false;
const beacon=box(1.2,30,1.2,0xfff14a,0,15,0,true);beacon.visible=false;

const girls=[
 {n:'Алиса',a:24,c:0xff3d9a,x:15,z:0,t:'дерзкая, любит уверенных',like:1,price:200},
 {n:'Марина',a:29,c:0xb06bff,x:-15,z:-30,t:'спокойная, ценит внимание',like:0,price:300},
 {n:'Вика',a:26,c:0xff7b4a,x:45,z:30,t:'весёлая, обожает шутки',like:2,price:250},
 {n:'Диана',a:31,c:0x3dffd0,x:-45,z:15,t:'роскошная, смотрит на стиль и машину',like:1,price:500}];
girls.push(
 {n:'Соня',a:23,c:0xfff14a,x:75,z:-45,t:'мечтательная, любит комплименты',like:1,price:220},
 {n:'Кира',a:28,c:0xff2244,x:-75,z:60,t:'спортивная, ценит юмор',like:2,price:350});
const hairs=[0x2b1b12,0x111111,0xc4561f,0xf0d58a,0x7a3b1e,0x8a2be2];
girls.forEach((g,i)=>g.m=person(g.c,g.x,g.z,hairs[i],i));
const rim=new THREE.DirectionalLight(0xffd9e8,.6);rim.position.set(2,6,10);scene.add(rim);
const faceFill=new THREE.PointLight(0xffc7df,.38,16,2);faceFill.position.set(0,3.2,2);scene.add(faceFill);

// истории: [её реплика, удачный ответ, неудачный]; morning — утро после свидания
const stories={
'Алиса':{m:'«Обычно я ухожу до рассвета. Сегодня почему-то осталась на кофе».',s:[['«Спорим, ты не решишься позвать меня гулять без плана?»','Пошли. План испортит всё.','Мне надо подумать.'],['«Все видят во мне только дерзость».','А что видят те, кто смотрит дольше?','Ну так веди себя тише.'],['«Я хочу уехать к морю. Глупо?»','Глупо не попробовать.','А деньги где возьмёшь?']]},
'Марина':{m:'«С тобой тихо. Мне это нравится больше любых слов».',s:[['«Я работаю в ночную смену в клинике. Устала».','Посиди, расскажешь, как прошло.','Зато платят, наверное.'],['«Люблю, когда помнят мелочи».','Кофе без сахара, верно?','Мелочи — это ерунда.'],['«Иногда мне страшно снова доверять».','Торопить не буду.','Да брось, расслабься.']]},
'Вика':{m:'«Ты храпишь. Мило, но я всё записала».',s:[['«Оцени мой анекдот: один из десяти?»','Одиннадцать, за подачу.','Двойка.'],['«Я выступаю в стендап-клубе, только никому!»','Сяду в первый ряд.','И кто туда ходит?'],['«Смеюсь, даже когда грустно».','Со мной можно и не смеяться.','Вот и смейся дальше.']]},
'Диана':{m:'«Неплохо. Ты удивил меня, а это редкость».',s:[['«Дорогие часы меня не впечатляют. Что впечатлит?»','Человек, который умеет слушать.','Часы подороже.'],['«У меня своя галерея. Все хотят скидку».','Я хочу экскурсию, за полную цену.','А мне скидку дашь?'],['«Роскошь надоедает, знаешь?»','Тогда шаурма на набережной.','Отдай её мне.']]},
'Соня':{m:'«Мне снилось, что мы гуляли по крышам. Повторим?»',s:[['«Видишь ту звезду? Я её назвала».','И как зовут? Хочу поздороваться.','Это спутник.'],['«Пишу стихи в метро».','Прочтёшь, когда будешь готова.','Кому они нужны?'],['«Боюсь, что мечты так и останутся мечтами».','Начнём с одной на этой неделе.','Скорее всего.']]},
'Кира':{m:'«Пробежка в семь. Отговорки не принимаются».',s:[['«Догонишь меня до угла?»','Только если поддашься, чемпионка.','Бегать ночью? Нет.'],['«После травмы ушла из спорта».','Теперь играешь по своим правилам.','Бывает.'],['«Открываю свой зал. Трясусь».','Буду первым клиентом.','Прогоришь.']]}};
let focus=null;
function story(g){S.story=S.story||{};S.told=S.told||{};const n=S.story[g.n]||0,q=stories[g.n].s[n];
  if(!q)return talk(g,'Вы уже многое знаете друг о друге.');
  if(S.told[g.n]===S.day)return talk(g,'«Остальное в другую ночь».');
  const answer=ok=>()=>{S.told[g.n]=S.day;S.story[g.n]=n+(ok?1:0);S.love[g.n]=Math.max(0,Math.min(100,(S.love[g.n]||0)+(ok?18:-5)));if(ok)awardXP(15,'Доверие');save();talk(g,ok?'Она смотрит тебе в глаза чуть дольше обычного.':'Она отводит взгляд.')};
  const opts=[[q[1],answer(true)],[q[2],answer(false)]];if(Math.random()<.5)opts.reverse();win(g.n+': '+q[0],opts)}
// дороги, фонари, трафик
for(let k=-6;k<=5;k++){const r=k*30+15;for(let d=-160;d<=160;d+=8){box(.3,.05,3,0x8d87a8,r,.02,d,true);box(3,.05,.3,0x8d87a8,d,.02,r,true)}}
for(let i=-6;i<=5;i++)for(let j=-6;j<=5;j++){const x=i*30+20,z=j*30+20;box(.2,5,.2,0x555068,x,2.5,z);mesh(new THREE.SphereGeometry(.45,8,8),0xffd98a,x,5,z,true)}
const traffic=[...Array(10)].map((_,i)=>({m:makeCar([0x47e5ff,0xffb02e,0xdddde8,0xa45bff][i%4]),v:(i%2?-1:1)*(9+i%4*3)}));
traffic.forEach((c,i)=>{c.m.position.set(i*23-100,0,(i%7-3)*30+(i%2?18:12));c.m.rotation.y=c.v>0?Math.PI/2:-Math.PI/2});
const map=document.createElement('canvas');map.width=map.height=110;map.style.cssText='position:fixed;right:10px;top:100px;background:#1f1140cc;border-radius:10px';document.body.append(map);
const mc=map.getContext('2d');
function drawMap(){mc.clearRect(0,0,110,110);const dot=(x,z,c,r)=>{mc.fillStyle=c;mc.fillRect(55+x/3.2-r,55+z/3.2-r,r*2,r*2)};
  spots.forEach(s=>dot(s.x,s.z,'#'+places[Math.round(s.x/30)+','+Math.round((s.z-11)/30)][1].toString(16).padStart(6,'0'),3));
  girls.forEach(g=>dot(g.m.position.x,g.m.position.z,'#ff3d9a',2));if(job)dot(job.x,job.z,'#fff14a',4);dot(me.position.x,me.position.z,'#fff',3)}
// задания по порядку
const goals=[['Познакомься: симпатия 20 у любой девушки',()=>Object.values(S.love).some(v=>v>=20),100],
 ['Накопи 1000$',()=>S.money>=1000,200],['Купи машину',()=>S.car,300],
 ['Симпатия 60 у любой девушки',()=>Object.values(S.love).some(v=>v>=60),400],
 ['Подружись с тремя (симпатия 60)',()=>Object.values(S.love).filter(v=>v>=60).length>=3,1000]];
function checkGoal(){const q=goals[S.goal||0];if(q&&q[1]()){S.money+=q[2];S.goal=(S.goal||0)+1;tg.HapticFeedback&&tg.HapticFeedback.notificationOccurred('success');save();hud()}}
function awardXP(amount,reason=''){const before=level();S.xp=(S.xp||0)+amount;if(level()>before){S.money=(S.money||0)+100;toast(`Новый уровень ${level()}! Бонус 100$`)}else if(reason)toast(`${reason}: +${amount} XP`);hud();save()}

const lines=[['Спросить, как прошёл вечер','💬'],['Уверенный комплимент','🔥'],['Пошутить','😄']];

const close=()=>{$('win').style.display='none';focus=null};
function win(text,btns){if(focus)say(text,focus);const w=$('win');w.textContent=text;w.style.display='block';
  [...btns,['Уйти',close]].forEach(([t,f])=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;w.append(b)})}
function night(text){const m=text.split('\n').pop();if(m.includes('«'))say(m,(girls.find(g=>m.startsWith(g.n))||{}).m);close();const f=$('fade');f.textContent=text;f.style.opacity=1;f.style.pointerEvents='auto';dest=null;jx=jy=0;setTimeout(()=>{f.style.opacity=0;f.style.pointerEvents='none';S.day++;hud();save()},3000)}

// Романтические сцены 18+: только взрослые персонажи, взаимное согласие и художественная цензура.
let activeRomance=null;
function romanceBreath(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    const ctx=new AC(),length=Math.floor(ctx.sampleRate*1.6),buf=ctx.createBuffer(1,length,ctx.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*.18;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    src.buffer=buf;filter.type='lowpass';filter.frequency.value=650;
    const now=ctx.currentTime;
    gain.gain.setValueAtTime(.001,now);gain.gain.linearRampToValueAtTime(.018,now+.35);
    gain.gain.setValueAtTime(.018,now+.8);gain.gain.exponentialRampToValueAtTime(.001,now+1.5);
    src.connect(filter).connect(gain).connect(ctx.destination);src.start(now);src.stop(now+1.55);
    setTimeout(()=>ctx.close().catch(()=>{}),1900);
  }catch(e){console.warn('Romance ambience unavailable:',e)}
}
function romanceOverlay(g){
  const old=document.getElementById('romance-scene');if(old)old.remove();
  const style=document.createElement('style');style.id='romance-style';
  style.textContent=`
  #romance-scene{position:fixed;z-index:30;inset:0;background:radial-gradient(ellipse at 50% 40%,#503052 0%,#160d24 58%,#05030b 100%);display:flex;align-items:center;justify-content:center;padding:22px;text-align:center;overflow:hidden}
  #romance-scene .room{position:absolute;inset:0;background:linear-gradient(180deg,#100b20aa 0%,transparent 35%,#080611 100%)}
  #romance-scene .moon{position:absolute;right:12%;top:12%;width:70px;height:70px;border-radius:50%;background:#ffe5cb;box-shadow:0 0 55px #ffb6c977;opacity:.7}
  #romance-scene .bed{position:absolute;left:8%;right:8%;bottom:9%;height:34%;border-radius:48% 48% 16px 16px;background:linear-gradient(165deg,#74516f,#30203f 60%,#191324);box-shadow:0 -16px 50px #e58bc522,inset 0 12px 25px #e9b5d633;overflow:hidden}
  #romance-scene .pillow{position:absolute;top:8%;width:32%;height:34%;border-radius:50%;background:#b88cae;filter:blur(3px);opacity:.8}
  #romance-scene .pillow.one{left:16%}#romance-scene .pillow.two{right:16%}
  #romance-scene .silhouette{position:absolute;bottom:25%;width:28%;height:27%;border-radius:48% 48% 35% 35%;background:linear-gradient(145deg,#211729,#100d19);filter:blur(8px);transform-origin:50% 90%;animation:romance-sway 2.8s ease-in-out infinite alternate}
  #romance-scene .silhouette.one{left:24%;animation-delay:-.5s}#romance-scene .silhouette.two{right:24%;animation-delay:-1.3s}
  #romance-scene .blanket{position:absolute;left:8%;right:8%;bottom:8%;height:28%;border-radius:55% 55% 14px 14px;background:linear-gradient(155deg,#a65c91,#51345e 65%,#241a35);filter:blur(2px);box-shadow:0 -8px 35px #f4a8d322;animation:blanket-wave 2.4s ease-in-out infinite alternate}
  #romance-scene .copy{position:relative;z-index:2;max-width:460px;margin-top:-22vh;text-shadow:0 2px 15px #000}
  #romance-scene .copy h2{font-size:23px;margin:0 0 12px}#romance-scene .copy p{line-height:1.55;color:#f5ddec}
  #romance-scene .actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
  #romance-scene button{position:relative;z-index:3;min-width:145px}
  @keyframes romance-sway{from{transform:translateY(0) rotate(-2deg)}to{transform:translateY(-9px) rotate(2deg)}}
  @keyframes blanket-wave{from{transform:translateY(0) scaleY(.98)}to{transform:translateY(-5px) scaleY(1.03)}}
  @media(prefers-reduced-motion:reduce){#romance-scene .silhouette,#romance-scene .blanket{animation:none}}
  `;
  document.head.appendChild(style);
  const root=document.createElement('section');root.id='romance-scene';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
  root.innerHTML=`<div class="room"></div><div class="moon"></div><div class="bed"><div class="pillow one"></div><div class="pillow two"></div></div><div class="silhouette one"></div><div class="silhouette two"></div><div class="blanket"></div><div class="copy"><h2>Тихая ночь вместе</h2><p id="romance-line">${g.n}: «Мне спокойно рядом с тобой. Давай просто побудем вместе».</p><div class="actions"><button id="romance-stop">Остановить сцену</button></div></div>`;
  document.body.appendChild(root);
  return root;
}
function finishRomance(g,completed){
  if(!activeRomance)return;
  clearTimeout(activeRomance.timer);activeRomance=null;
  const root=document.getElementById('romance-scene');if(root)root.remove();
  const style=document.getElementById('romance-style');if(style)style.remove();
  if(!completed){toast('Вы остановились. Её границы уважают — отношения не пострадали.');focus=g.m;return}
  S.love=S.love||{};S.love[g.n]=Math.min(100,(S.love[g.n]||0)+8);
  S.mood=Math.min(100,(S.mood||50)+12);S.lastRomance={name:g.n,day:S.day};
  awardXP(15,'Тёплый вечер вместе');
  const f=$('fade');f.textContent=`Утро наступает незаметно…\n\n${g.n}: «Доброе утро. Я рада, что мы провели этот вечер вместе».\n\nОтношения +8 · Настроение +12`;f.style.opacity=1;f.style.pointerEvents='auto';
  setTimeout(()=>{f.style.opacity=0;f.style.pointerEvents='none';S.day++;hud();save();toast('Новая глава отношений с '+g.n)},3200);
}
function startRomance(g,cost){
  const root=romanceOverlay(g);
  const lines=[
    '«Мне нравится быть рядом с тобой».',
    '«Давай никуда не спешить. Этот вечер только наш».',
    '«Обними меня… Вот так. Мне хорошо».',
    '«Спасибо, что слышишь меня».'
  ];
  let index=0;
  const line=root.querySelector('#romance-line');
  const stop=()=>finishRomance(g,false);
  root.querySelector('#romance-stop').addEventListener('click',stop);
  activeRomance={timer:null};
  const tick=()=>{
    if(!activeRomance)return;
    if(index>=lines.length){finishRomance(g,true);return}
    line.textContent=g.n+': '+lines[index];
    say(g.n+': '+lines[index],g.m);romanceBreath();index++;
    activeRomance.timer=setTimeout(tick,2300);
  };
  activeRomance.timer=setTimeout(tick,800);
}

function talk(g,msg){focus=g.m;focus.rotation.y=0;const love=S.love[g.n]||0;
  const b=lines.map(([t,e],i)=>[e+' '+t,()=>{if(g.last===S.day+'-'+i)return talk(g,'Это ты уже говорил. Попробуй другое.');g.last=S.day+'-'+i;
    const d=i===g.like?10+S.charm*2:3;S.love[g.n]=Math.min(100,love+d);if(d>5)awardXP(5,'Хороший разговор');save();talk(g,i===g.like?'«Ой, спасибо. Ты умеешь поднять настроение».':'«Хм, интересная мысль. Расскажи ещё».')}]);
  const date=(cost)=>{if(S.money<cost)return talk(g,'Не хватает денег.');
    if(cost===0&&love<60)return talk(g,'Сначала нужно лучше узнать друг друга.');
    win(`${g.n}: «Я хочу провести с тобой вечер. Только если ты тоже этого хочешь. В любой момент мы можем остановиться».`,
      [['💞 Согласиться',()=>{S.money-=cost;save();close();startRomance(g,cost)}],
       ['Не сейчас',()=>talk(g,'Она улыбается: «Конечно. Спасибо, что спросил(а)»')]])};
  b.unshift(['🗣 Поговорить по душам',()=>story(g)],['🌆 Позвать на свидание',()=>invite(g)]);
  if(g.price)b.push([`💵 Пригласить на вечер, ${g.price}$`,()=>date(g.price)]);
  relation(g,b);
  b.unshift(['✍️ Написать своими словами',()=>chat(g)]);
  b.push(['💐 Подарить цветы, 50$',()=>{S.gift=S.gift||{};if(S.gift[g.n]===S.day)return talk(g,'Цветы уже были этой ночью.');if(S.money<50)return talk(g,'Не хватает денег.');S.money-=50;S.gift[g.n]=S.day;S.love[g.n]=Math.min(100,love+8);awardXP(4,'Подарок');hud();save();talk(g,'Ей приятно.')}]);
  if(love>=60)b.push(['💞 Интимный вечер (18+)',()=>date(0)]);
  win(`${g.n}, ${g.a} лет (18+) — ${g.t}. Симпатия ${love}/100. ${msg||''}`,b)}
function buy(cost,fn){if(S.money<cost)return win('Не хватает денег. Заработай в курьерке.',[]);S.money-=cost;fn();hud();save();close()}
const road=()=>(Math.floor(Math.random()*10)-5)*30+15;
function setJob(o){let x,z;do{x=road();z=road()}while(Math.hypot(x-me.position.x,z-me.position.z)<30);job={x,z,start:performance.now(),...o};beacon.position.set(job.x,15,job.z);beacon.visible=true;hud()}
function toast(t){const d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;top:40%;transform:translateX(-50%);background:#1f1140ee;padding:12px 18px;border-radius:12px;text-align:center;pointer-events:none';document.body.append(d);setTimeout(()=>d.remove(),2500)}
function finishJob(){const j=job;job=null;beacon.visible=false;
  if(j.pickup){setJob({taxi:true});return toast('Пассажир в машине. Вези к жёлтому маяку.')}
  const fast=performance.now()-j.start<20000?100:0,pay=(j.taxi?300:S.car?220:150)+fast+(S.boost===S.day?50:0);S.money+=pay;S.xp=(S.xp||0)+25+(fast?10:0);toast(`+${pay}$ · +${25+(fast?10:0)} XP`+(fast?' · бонус за скорость':''));hud();save()}
const arrowGeo=new THREE.ConeGeometry(.6,1.8,8);arrowGeo.rotateX(Math.PI/2);const arrow=mesh(arrowGeo,0xfff14a,0,4.5,0,true);arrow.visible=false;
function use(s){
 if(s.type==='job')win('Заказы по ночному городу. Быстрее 20 секунд: бонус 100$.',[['Доставка',()=>{close();setJob()}],...(S.car?[['🚕 Такси, 300$',()=>{close();setJob({pickup:true})}]]:[])]);
 if(s.type==='shop')win('Новый образ: харизма +1, 200$.',[['Голубой',0x47e5ff],['Белый',0xffffff],['Красный',0xff2244]].map(([n,c])=>[n,()=>buy(200,()=>{S.color=c;S.charm++;paint()})]));
 if(s.type==='cars')win('Автосалон. Чем круче машина, тем проще подкатить.',cars.map(([n,cost],k)=>[`${n}, ${cost}$`,()=>buy(cost,()=>{S.car=true;S.carType=k;setCar()})]));
 if(s.type==='club')win(s.name+'. Вход 50$.',[['Зайти внутрь',()=>enterClub()]]);
 if(s.type==='home')win(S.pent?'Твой пентхаус.':'Твоя квартира.',[['Лечь спать',()=>night('Ты отсыпаешься до следующей ночи.')],...(S.pent?[]:[['Обустроить пентхаус, 2000$ (харизма +5)',()=>buy(2000,()=>{S.pent=true;S.charm+=5})]])]);
 if(s.type==='hotel')win('Гостиница. Сюда приезжают после удачных свиданий.',[]);
}
const paint=()=>me.children[0].material.color.set(S.color);

const keys={};let jx=0,jy=0;
onkeydown=e=>{keys[e.code]=true;if(e.code==='Escape')close();if(e.code==='KeyM')journal.click()};onkeyup=e=>keys[e.code]=false;
const joy=$('joy'),knob=document.createElement('div');joy.append(knob);
knob.style.cssText='position:absolute;left:36px;top:36px;width:48px;height:48px;border-radius:50%;background:#47e5ffaa';
let yaw=0,dist=18,stick=null,sx=0,sy=0;const look=new Map(),el=R.domElement;
el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);
  if(stick===null&&e.clientX<innerWidth/2){stick=e.pointerId;sx=e.clientX;sy=e.clientY;joy.style.left=sx-62+'px';joy.style.top=sy-62+'px';joy.style.bottom='auto';joy.style.opacity=1}
  else look.set(e.pointerId,[e.clientX,e.clientY])};
el.onpointermove=e=>{
  if(e.pointerId===stick){let x=(e.clientX-sx)/50,y=(e.clientY-sy)/50;const l=Math.max(1,Math.hypot(x,y));jx=x/l;jy=y/l;knob.style.transform=`translate(${jx*40}px,${jy*40}px)`;return}
  const o=look.get(e.pointerId);if(!o)return;
  if(look.size===1)yaw-=(e.clientX-o[0])*.008;
  else{const other=[...look].find(([id])=>id!==e.pointerId)[1];dist=Math.max(9,Math.min(34,dist+(Math.hypot(o[0]-other[0],o[1]-other[1])-Math.hypot(e.clientX-other[0],e.clientY-other[1]))*.08))}
  look.set(e.pointerId,[e.clientX,e.clientY])};
el.onpointerup=el.onpointercancel=e=>{look.delete(e.pointerId);if(e.pointerId===stick){stick=null;jx=jy=0;knob.style.transform='';joy.style.opacity=.4}};
const blocked=(x,z)=>inClub?Math.abs(x-400)>13||Math.abs(z)>13:Math.abs(x)>164||Math.abs(z)>164||(Math.abs(x-Math.round(x/30)*30)<10&&Math.abs(z-Math.round(z/30)*30)<10);
const near=(a,x,z,d)=>Math.hypot(a.x-x,a.z-z)<d;
let prev=0,target=null;
function loop(t){
  requestAnimationFrame(loop);const dt=Math.min((t-prev)/1000,.05);prev=t;const p=me.position;
  if($('win').style.display!=='block'){
    const ix=jx+(keys.KeyD?1:0)-(keys.KeyA?1:0),iz=jy+(keys.KeyS?1:0)-(keys.KeyW?1:0),run=Math.hypot(jx,jy)>.97||keys.ShiftLeft;
    let x=ix*Math.cos(yaw)+iz*Math.sin(yaw),z=-ix*Math.sin(yaw)+iz*Math.cos(yaw),v;
    if(ix||iz)dest=null;else if(dest){const dx=dest.x-p.x,dz=dest.z-p.z,l=Math.hypot(dx,dz);if(l<.7||(blocked(p.x+dx/l,p.z)&&blocked(p.x,p.z+dz/l)))dest=null;else{x=dx/l;z=dz/l}}
    v=(driving?28+(S.carType||0)*5:run||sprint?15:8)*dt/Math.max(1,Math.hypot(x,z));
    if(!blocked(p.x+x*v,p.z))p.x+=x*v;if(!blocked(p.x,p.z+z*v))p.z+=z*v;
    if(x||z)car.rotation.y=me.rotation.y=Math.atan2(x,z);
  }
  car.position.set(p.x,0,p.z);car.visible=driving&&!focus;me.visible=!driving;
  girls.forEach((g,i)=>{if(g.club){const busy=focus===g.m;if(!busy)g.m.rotation.y=Math.sin(t/600+i*2)*1.2;walk(g.m,t*.7+i*90,!busy);return}const on=!near(p,g.m.position.x,g.m.position.z,6);if(on){g.m.position.z=g.z+Math.sin(t/3000+i)*6;g.m.rotation.y=Math.cos(t/3000+i)>0?0:Math.PI}walk(g.m,t,on)});
  club(t,p);
  walk(me,t,(dest||jx||jy||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD)&&$('win').style.display!=='block');
  traffic.forEach(c=>{c.m.position.x+=c.v*dt;if(Math.abs(c.m.position.x)>170)c.m.position.x=-Math.sign(c.v)*170});
  extra(t,dt,p);
  animate(dt);
  sounds(t,$('win').style.display!=='block'&&!!(dest||jx||jy||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD));
  moon.position.set(p.x+18,40,p.z+12);moon.target.position.copy(p);marker.visible=!!dest;if(dest)marker.position.set(dest.x,.35,dest.z);
  arrow.visible=!!job&&!focus;if(job){arrow.position.set(p.x,4.5,p.z);arrow.rotation.y=Math.atan2(job.x-p.x,job.z-p.z)}
  if(ready){checkGoal();drawMap()}
  if(job&&near(p,job.x,job.z,4))finishJob();
  const g=girls.find(g=>near(p,g.m.position.x,g.m.position.z,4)),s=spots.find(s=>near(p,s.x,s.z,4));
  target=g&&driving?['😎 Подкатить: '+g.n,()=>hit(g)]:inClub&&!g&&p.z>9?['🚪 Выйти из клуба',leaveClub]:inClub&&!g&&p.z<-8?['🍹 Бар и танцы, 100$',()=>win('Бар.',[['Потанцевать: харизма +1',()=>buy(100,()=>{S.charm++})]])]:g?['💬 '+g.n,()=>talk(g,g.n+': '+hello(g))]:s?[s.name,()=>use(s)]:S.car&&!inClub?[driving?'🚶 Выйти':'🚗 Сесть в машину',()=>driving=!driving]:null;
  const a=$('act');a.style.display=target&&ready?'block':'none';if(target&&a.textContent!==target[0])a.textContent=target[0];
  const goal=new THREE.Vector3(p.x+Math.sin(yaw)*dist,dist*1.05,p.z+Math.cos(yaw)*dist);cam.position.lerp(goal,Math.min(1,dt*10));cam.lookAt(p.x,1.5,p.z);
  towers.forEach(o=>{const hid=[.2,.4,.6,.8,1].some(k=>Math.abs(p.x+(cam.position.x-p.x)*k-o.x)<10&&Math.abs(p.z+(cam.position.z-p.z)*k-o.z)<10&&cam.position.y*k<o.h+2);o.b.material.opacity=hid?.25:1});
  if(focus){cam.position.set(focus.position.x,3,focus.position.z+6.5);cam.lookAt(focus.position.x,.7,focus.position.z);me.visible=false}R.render(scene,cam);
}
// деревья
for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)[[-9,9],[9,9]].forEach(([a,b])=>{const x=i*30+a,z=j*30+b;mesh(new THREE.CylinderGeometry(.18,.25,1.8,8),0x4a3128,x,1.1,z);mesh(new THREE.IcosahedronGeometry(1.2,1),(i+j)%2?0x1f6b52:0x2a7a46,x,2.8,z)});
// Уличные фонари и локальные световые пятна делают кварталы глубже.
const lampGlow=new THREE.MeshBasicMaterial({color:0xffd99a});
for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)if((i+j)%2===0){
  const x=i*30+13,z=j*30+13;
  mesh(new THREE.CylinderGeometry(.07,.11,5.2,8),0x282638,x,2.6,z);
  const arm=mesh(new THREE.BoxGeometry(.85,.08,.08),0x383044,x-.35,5.05,z);arm.rotation.y=.2;
  const bulb=mesh(new THREE.SphereGeometry(.16,12,8),0xffd99a,x-.72,4.98,z,true);
  const halo=new THREE.PointLight(0xffc98b,.55,13,2);halo.position.set(x-.72,4.8,z);scene.add(halo);
}
// прохожие
const folk=[...Array(14)].map((_,i)=>({m:person([0x556688,0x885566,0x447766,0x99774c][i%4],(i%7-3)*30+(i%2?11.5:18.5),i*14-95,i%3?[0x111111,0xc4561f,0x7a3b1e][i%3]:undefined,i),v:(i%2?1:-1)*(2+i%3*.6)}));
// дождь
const drops=new Float32Array(1800);for(let i=0;i<1800;i+=3){drops[i]=Math.random()*60-30;drops[i+1]=Math.random()*30;drops[i+2]=Math.random()*60-30}
const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(drops,3));
const rain=new THREE.Points(rg,new THREE.PointsMaterial({color:0x9fc8ff,size:.12,transparent:true,opacity:.7}));scene.add(rain);
function extra(t,dt,p){
  folk.forEach(f=>{const q=f.m.position;q.z+=f.v*dt;if(Math.abs(q.z)>165)q.z=-Math.sign(f.v)*165;f.m.rotation.y=f.v>0?0:Math.PI;walk(f.m,t,true)});
  rain.visible=!inClub&&(!focus&&(S.weather==='rain'||(S.weather==='auto'&&S.day%3===0)));rain.position.set(p.x,0,p.z);
  for(let i=1;i<1800;i+=3){drops[i]-=25*dt;if(drops[i]<0)drops[i]+=30}rg.attributes.position.needsUpdate=true}
// телефон и музыка
function topButton(text,top,fn){const b=document.createElement('button');b.textContent=text;b.style.cssText=`position:fixed;right:10px;top:${top+44}px;margin:0;padding:8px 12px`;b.onclick=fn;document.body.insertBefore(b,$('win'));return b}
const voiceBtn=topButton('🗣 Голоса: вкл.',402,()=>{
  voicesEnabled=!voicesEnabled;
  if(!voicesEnabled&&window.speechSynthesis)window.speechSynthesis.cancel();
  voiceBtn.textContent=voicesEnabled?'🗣 Голоса: вкл.':'🔇 Голоса: выкл.';
  toast(voicesEnabled?'Голоса персонажей включены':'Голоса персонажей выключены');
});
let voiceMood=0;
const voiceMoodNames=['Естественно','Мягко','Энергично'];
topButton('🎙 Тембр',446,()=>{voiceMood=(voiceMood+1)%voiceMoodNames.length;toast('Озвучка: '+voiceMoodNames[voiceMood])});
topButton('📱',174,()=>{if(!ready)return;const known=girls.filter(g=>S.love[g.n]>0);
  win(known.length?'Контакты. Позвать на улицу можно при симпатии 40.':'Контактов пока нет. Познакомься с кем-нибудь.',known.map(g=>[`${g.n} ❤ ${S.love[g.n]}`,()=>{
    if(S.love[g.n]<40)return win(g.n+': «Мы ещё мало знакомы».',[]);
    g.club=false;g.x=Math.max(-5,Math.min(4,Math.round((me.position.x-15)/30)))*30+15;g.z=Math.max(-155,Math.min(155,me.position.z));g.m.position.set(g.x,0,g.z);
    win(g.n+': «Я на соседней улице, найди меня».',[])}]))});
// Журнал игрока: прогресс, ежедневная награда, погода и достижения.
const journal=topButton('📒 Журнал',490,()=>{
  const friends=Object.entries(S.love||{}).filter(([,v])=>v>=60).length;
  const next=goals[S.goal||0];
  const achievements=[
    ['Первое знакомство',Object.values(S.love||{}).some(v=>v>=20)],
    ['Свой круг',friends>=3],['На колёсах',!!S.car],['Знаток ночи',(S.xp||0)>=300],['Свой пентхаус',!!S.pent]
  ];
  const rows=[
    [`⭐ Уровень ${level()} · ${S.xp||0} XP`,()=>toast('Каждые 100 XP открывают новый уровень и бонус 100$.')],
    [`🎯 ${next?next[0]:'Все сюжетные задания пройдены'}`,()=>toast(next?'Выполняй задания, чтобы получить награду.':'Ты прошёл основную цепочку!')],
    [`💝 Близкие знакомства: ${friends}`,()=>toast('Симпатия 60+ считается близким знакомством.')],
    [`🎁 Ежедневный бонус ${S.claimedDay===S.day?'уже получен':'доступен: 150$ и 20 XP'}`,()=>{
      if(S.claimedDay===S.day)return toast('Бонус этой ночи уже получен.');
      S.claimedDay=S.day;S.money+=150;awardXP(20);hud();save();toast('Получено: 150$ и 20 XP');close();
    }],
    [`🌦 Погода: ${S.weather==='rain'?'Дождь':S.weather==='clear'?'Ясно':'Авто'}`,()=>{
      S.weather=S.weather==='auto'?'rain':S.weather==='rain'?'clear':'auto';
      rain.visible=!inClub&&(S.weather==='rain'||(S.weather==='auto'&&S.day%3===0));
      toast('Режим погоды: '+(S.weather==='rain'?'дождь':S.weather==='clear'?'ясно':'автоматически'));save();
    }],
    [`🗺 Мини-карта: ${map.style.display==='none'?'выключена':'включена'}`,()=>{map.style.display=map.style.display==='none'?'block':'none';toast('Мини-карта обновлена')}],
    [`🏅 Достижения: ${achievements.filter(a=>a[1]).length}/${achievements.length}`,()=>win('Достижения\\n'+achievements.map(a=>(a[1]?'✓ ':'○ ')+a[0]).join('\\n'),[])]
  ];
  win(`ПАСПОРТ НОЧНОГО ГОРОДА\\nБаланс: ${S.money}$ · Харизма: ${S.charm}\\nУровень ${level()} · До следующего: ${100-((S.xp||0)%100)} XP`,rows);
});

let ac=null,timer=null,step=0;
const music=topButton('🔇',220,()=>{if(timer){clearInterval(timer);timer=null;music.textContent='🔇';return}
  ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume();music.textContent='🎵';
  const tone=(f,len,vol,type)=>{const o=ac.createOscillator(),v=ac.createGain(),n=ac.currentTime;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(0,n);v.gain.linearRampToValueAtTime(vol,n+.05);v.gain.exponentialRampToValueAtTime(.001,n+len);o.connect(v).connect(ac.destination);o.start(n);o.stop(n+len)};
  timer=setInterval(()=>{const chord=[[220,261.6,329.6],[174.6,220,261.6],[196,246.9,293.7],[164.8,196,246.9]][(step>>3)%4];
    if(step%8===0)chord.forEach(f=>tone(f,3,.04,'triangle'));if(step%2===0)tone(chord[0]/2,.4,.08,'sine');tone(chord[step%3]*2,.25,.02,'sine');step++},350)});
// графика
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.25;R.outputEncoding=THREE.sRGBEncoding;
scene.fog.color.set(0x241448);scene.background.set(0x140b2e);
scene.traverse(o=>{if(o.isMesh&&!o.material.isMeshBasicMaterial){o.castShadow=o.receiveShadow=true}});
const moon=new THREE.DirectionalLight(0x9db4ff,.55);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);Object.assign(moon.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:100});moon.shadow.bias=-.001;scene.add(moon,moon.target);
mesh(new THREE.SphereGeometry(7,24,24),0xfff1d0,-90,75,-170,true).material.fog=false;
const gc=document.createElement('canvas');gc.width=gc.height=64;{const q=gc.getContext('2d'),g=q.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffd98aaa');g.addColorStop(1,'#ffd98a00');q.fillStyle=g;q.fillRect(0,0,64,64)}
const glowMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(gc),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),glowGeo=new THREE.PlaneGeometry(11,11);glowGeo.rotateX(-Math.PI/2);
for(let i=-6;i<=5;i++)for(let j=-6;j<=5;j++){const m=new THREE.Mesh(glowGeo,glowMat);m.position.set(i*30+20,.3,j*30+20);scene.add(m)}
// управление: тап по земле, бег, камера
let dest=null,sprint=false,tap=null;
const ringGeo=new THREE.RingGeometry(.6,.9,24);ringGeo.rotateX(-Math.PI/2);const marker=mesh(ringGeo,0x47e5ff,0,.35,0,true);marker.visible=false;
el.addEventListener('pointerdown',e=>tap={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp});
el.addEventListener('pointerup',e=>{if(!tap||tap.id!==e.pointerId||e.timeStamp-tap.t>250||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10||$('win').style.display==='block')return;
  const ray=new THREE.Raycaster(),hit=new THREE.Vector3();ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
  if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),hit))dest=hit});
const runBtn=topButton('🚶',266,()=>{sprint=!sprint;runBtn.textContent=sprint?'🏃':'🚶'});
topButton('🧭',312,()=>{yaw=0;dist=18});
let low=false;topButton('✨',358,()=>{low=!low;moon.castShadow=!low;rain.material.visible=!low;R.setPixelRatio(low?1:Math.min(devicePixelRatio,2));toast(low?'Быстрая графика':'Красивая графика')});
// голоса: читаем только реплики в «кавычках»
const greet=['«Привет. Не ожидала тебя увидеть».','«Хорошая ночь, правда?»','«О, это снова ты. Мне нравится».','«Проводишь меня немного?»'];
let voicesEnabled=true;
function say(text,m){
  if(!voicesEnabled)return;
  const q=(text.match(/[«“]([^»”]+)[»”]/)||[])[1],syn=window.speechSynthesis;
  if(!syn)return;
  const ja=/отводит/.test(text)?'もう…':/приятно|дольше|улыбается/.test(text)?'ふふ、ありがとう！':greet.some(x=>text.includes(x))?'こんばんは！':null;
  if(!q&&!ja)return;
  syn.cancel();
  const jv=syn.getVoices().find(v=>v.lang.toLowerCase().startsWith('ja'));
  if(ja&&jv){const e=new SpeechSynthesisUtterance(ja);e.voice=jv;e.lang=jv.lang;e.pitch=1.2;syn.speak(e)}
  if(!q)return;
  const u=new SpeechSynthesisUtterance(q),v=syn.getVoices().filter(v=>v.lang.toLowerCase().startsWith('ru'));
  const i=Math.max(0,girls.findIndex(g=>g.m===m))%6;
  u.lang='ru-RU';u.voice=v.find(v=>/milena|irina|svetlana|katya|female/i.test(v.name))||v[0]||null;
  const basePitch=[1.12,1.02,1.16,.99,1.1,1.04][i],baseRate=[.97,.91,1.04,.94,.96,1.0][i];
  u.pitch=basePitch+([0,.12,-.05][voiceMood]);u.rate=baseRate+([0,-.07,.08][voiceMood]);u.volume=.94;
  // Реплики озвучиваются с индивидуальным темпом и мягкой интонацией.
  syn.speak(u);
}
// стиль: сумочки и жакеты
girls.forEach((g,i)=>{const add=(geo,col,x,y,z)=>{const o=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:col,roughness:.35,metalness:.3}));o.position.set(x,y,z);o.castShadow=true;g.m.add(o)};
  add(new THREE.BoxGeometry(.14,.26,.34),[0x111118,0xd9b45b,0xf2f2f2][i%3],.6,1.2,0);
  const n=new THREE.TorusGeometry(.14,.015,8,24);n.rotateX(Math.PI/2.4);add(n,0xffd966,0,2.2,.05);
  if(i%2)add(new THREE.CylinderGeometry(.33,.29,.5,20,1,true,.5,Math.PI*2-1),0x1c1a28,0,1.9,0)});
// асфальт и небо
function paintTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));return new THREE.CanvasTexture(c)}
const asphalt=paintTex(256,256,q=>{q.fillStyle='#999';q.fillRect(0,0,256,256);for(let i=0;i<7000;i++){const v=80+Math.random()*150|0;q.fillStyle=`rgb(${v},${v},${v})`;q.fillRect(Math.random()*256,Math.random()*256,2,2)}});
asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;asphalt.repeat.set(30,30);ground.material=new THREE.MeshStandardMaterial({color:0x2c2940,map:asphalt,roughness:.55,metalness:.25});
scene.background=paintTex(2,256,q=>{const g=q.createLinearGradient(0,0,0,256);g.addColorStop(0,'#05030f');g.addColorStop(.6,'#1d1145');g.addColorStop(1,'#6b2a63');q.fillStyle=g;q.fillRect(0,0,2,256)});
// звуки: шаги, мотор, дождь
let sfx=null,engine,engineVol,rainVol,stepAt=0,noise;
addEventListener('pointerdown',()=>{if(sfx)return sfx.resume();const A=window.AudioContext||window.webkitAudioContext;sfx=new A();
  noise=sfx.createBuffer(1,sfx.sampleRate,sfx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  engine=sfx.createOscillator();engine.type='sawtooth';engine.frequency.value=55;engineVol=sfx.createGain();engineVol.gain.value=0;const lp=sfx.createBiquadFilter();lp.frequency.value=300;engine.connect(lp).connect(engineVol).connect(sfx.destination);engine.start();
  const r=sfx.createBufferSource();r.buffer=noise;r.loop=true;rainVol=sfx.createGain();rainVol.gain.value=0;r.connect(rainVol).connect(sfx.destination);r.start()},true);
function sounds(t,moving){if(!sfx)return;engineVol.gain.value=driving?.05:0;engine.frequency.value=moving?95:55;rainVol.gain.value=rain.visible?.025:0;
  if(moving&&!driving&&t-stepAt>(sprint?250:380)){stepAt=t;const n=sfx.createBufferSource(),v=sfx.createGain(),f=sfx.createBiquadFilter();n.buffer=noise;f.frequency.value=700;v.gain.setValueAtTime(.12,sfx.currentTime);v.gain.exponentialRampToValueAtTime(.001,sfx.currentTime+.09);n.connect(f).connect(v).connect(sfx.destination);n.start(0,0,.1)}}
// 3D-модели: girl1.glb … girl6.glb и player.glb; без файла остаётся старая фигура
const actors=[];
if(THREE.GLTFLoader)[me,...girls.map(g=>g.m)].forEach((holder,i)=>new THREE.GLTFLoader().load(i?`girl${i}.glb`:'player.glb',gltf=>{
  const model=gltf.scene,bb=new THREE.Box3().setFromObject(model),k=2.9/(bb.max.y-bb.min.y||1);model.scale.setScalar(k);model.position.y=-bb.min.y*k;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
  holder.children.forEach(c=>c.visible=false);holder.add(model);
  const mix=new THREE.AnimationMixer(model),find=re=>{const c=gltf.animations.find(a=>re.test(a.name));return c&&mix.clipAction(c)};
  const idle=find(/idle|stand/i)||(gltf.animations[0]&&mix.clipAction(gltf.animations[0])),go=find(/walk/i)||idle;
  if(idle)idle.play();actors.push({holder,mix,idle,go,now:idle,last:holder.position.clone()})},undefined,()=>{}));
function animate(dt){actors.forEach(a=>{const next=a.holder.position.distanceTo(a.last)>.01?a.go:a.idle;a.last.copy(a.holder.position);
  if(next&&next!==a.now){a.now.fadeOut(.2);next.reset().fadeIn(.2).play();a.now=next}a.mix.update(dt)})}
// свидания: вкус у каждой свой, раз за ночь
const places2=[['☕ Кофейня',60],['🎬 Кино',90],['🌉 Прогулка по набережной',0]];
const taste={'Алиса':2,'Марина':0,'Вика':1,'Диана':1,'Соня':2,'Кира':2};
const talks=[['«Здесь уютно. О чём мечтаешь ты?»','Рассказать честно',10,'Отшутиться',3],
 ['«Как тебе финал? Я бы всё переписала».','Спросить, как именно',10,'Сказать, что уснул',-4],
 ['«Смотри, как город отражается в воде».','Помолчать вместе',10,'Проверить телефон',-6]];
const change=(g,d)=>{S.love[g.n]=Math.max(0,Math.min(100,(S.love[g.n]||0)+d));save()};
function invite(g){S.out=S.out||{};
  if((S.love[g.n]||0)<20)return talk(g,'«Давай сначала поболтаем».');
  if(S.out[g.n]===S.day)return talk(g,'«Мы уже гуляли этой ночью».');
  win('Куда позвать? '+g.n+': '+g.t+'.',places2.map(([name,cost],k)=>[`${name}${cost?', '+cost+'$':''}`,()=>{
    if(S.money<cost)return talk(g,'Не хватает денег.');S.money-=cost;S.out[g.n]=S.day;const fav=taste[g.n]===k;change(g,fav?12:4);hud();
    const [line,a,x,b,y]=talks[k],end=d=>()=>{change(g,d);talk(g,d>5?'«Спасибо за вечер. Мне правда понравилось».':'«Ладно, в другой раз будет лучше».')};
    win((fav?'Ты угадал: это её любимое место. ':'')+g.n+': '+line,[[a,end(x)],[b,end(y)]])}]))}
// случайные ночные события
const events=[
 ['Прохожий потерял кошелёк.',[['Вернуть владельцу',()=>{S.charm++;return 'Он благодарит тебя. Харизма +1.'}],['Пройти мимо',()=>'Ты идёшь дальше.']]],
 ['Уличный музыкант играет твою любимую мелодию.',[['Бросить 20$',()=>{if(S.money<20)return 'В карманах пусто.';S.money-=20;S.boost=S.day;return 'Настроение отличное: доставки этой ночью дороже на 50$.'}],['Послушать и уйти',()=>'Приятная минута.']]],
 ['Таксист просит подменить его на один рейс.',[['Помочь',()=>{S.money+=120;return 'Заработано 120$.'}],['Отказаться',()=>'Не в этот раз.']]],
 ['Незнакомец предлагает пари: угадай, орёл или решка, ставка 100$.',['Орёл','Решка'].map(side=>[side,()=>{if(S.money<100)return 'Нечего ставить.';const ok=Math.random()<.5;S.money+=ok?100:-100;return ok?'Угадал! +100$.':'Мимо. -100$.'}])]];
setInterval(()=>{if(!ready||focus||$('win').style.display==='block'||$('fade').style.opacity==='1'||Math.random()>.5)return;
  const [text,opts]=events[Math.random()*events.length|0];dest=null;jx=jy=0;
  win(text,opts.map(([t,f])=>[t,()=>{const r=f();hud();save();win(r,[])}]))},45000);
// клуб внутри
const tiles=[];box(30,1,30,0x140a22,400,-.5,0);
for(let i=0;i<6;i++)for(let j=0;j<6;j++)tiles.push(box(3.8,.1,3.8,0xff3d9a,390+i*4,.06,-10+j*4,true));
box(30,3,.5,0x2a1446,400,1.5,-14.5);box(.5,3,30,0x2a1446,385.5,1.5,0);box(.5,3,30,0x2a1446,414.5,1.5,0);box(10,1.4,1.5,0xffb02e,400,.7,-12,true);
['Лера','Ника','Ева','Мила','Яна','Злата','Арина','Кристина'].forEach((n,i)=>{
  const g={n,a:22+i,c:[0xff3d9a,0x47e5ff,0xffd14a,0xa45bff,0xff5a5a,0x3dffd0,0xffffff,0xff8fd0][i],x:391+(i%4)*6,z:i<4?-5:3,like:i%3,price:0,club:true,t:['любит танцы','ценит юмор','ищет серьёзные отношения','обожает скорость'][i%4]};
  g.m=person(g.c,g.x,g.z,[0x2b1b12,0xf0d58a,0xc4561f,0x111111,0x8a2be2,0x7a3b1e][i%6],i);girls.push(g);taste[n]=i%3;
  stories[n]={m:'«Это была лучшая ночь за долгое время».',s:[['«Ты часто здесь бываешь?»','Сегодня не зря пришёл.','Да каждый день, скукота.'],['«Мне нужен честный человек. Ты такой?»','Стараюсь. Проверь.','Смотря когда.'],['«Что для тебя отношения?»','Быть рядом и не врать.','Без обязательств.']]}});
let back=null;
function enterClub(){if(S.money<50)return win('Не хватает денег.',[]);S.money-=50;back=me.position.clone();inClub=true;driving=false;dest=null;me.position.set(400,0,9);yaw=0;close();hud();save()}
function leaveClub(){inClub=false;dest=null;me.position.copy(back)}
function club(t,p){map.style.display=inClub?'none':'block';if(!inClub)return;rain.visible=false;tiles.forEach((m,i)=>m.material.color.setHSL(((i%7)/7+t/4000)%1,.8,.32))}
// машины
const cars=[['Спорткар',1500,0xff2244,[1,1,1]],['Внедорожник',3000,0x1f2937,[1.15,1.35,1.05]],['Суперкар',6000,0xffc400,[1.05,.8,1.2]]];
function setCar(){const c=cars[S.carType||0];car.children[0].material.color.set(c[2]);car.scale.set(...c[3])}
function hit(g){S.hit=S.hit||{};if(S.hit[g.n]===S.day)return toast('Уже подкатывал этой ночью.');S.hit[g.n]=S.day;
  const ok=Math.random()<.35+(S.carType||0)*.2+S.charm*.03;if(ok){S.love[g.n]=Math.min(100,(S.love[g.n]||0)+8+(S.carType||0)*4);driving=false}
  const t=ok?'«Классная тачка. Давай пообщаемся».':'«Машиной меня не удивишь».';save();say(t,g.m);win(g.n+': '+t,ok?[['Подойти поговорить',()=>talk(g)]]:[])}
// отношения и ревность
function relation(g,b){S.dating=S.dating||[];
  if(S.dating.includes(g.n))b.unshift(['💔 Расстаться (вы встречаетесь ❤️)',()=>{S.dating=S.dating.filter(n=>n!==g.n);S.love[g.n]=20;save();talk(g,'«Что ж. Прощай».')}]);
  else if((S.love[g.n]||0)>=60)b.unshift(['💞 Предложить встречаться',()=>{S.dating.push(g.n);save();talk(g,'«Да. Но учти: делить тебя я ни с кем не буду».')}])}
const seen={};let carSet=false;
setInterval(()=>{if(!ready)return;if(!carSet){carSet=true;setCar()}
  girls.forEach(g=>{const v=S.love[g.n]||0;
    if(g.n in seen&&v>seen[g.n])(S.dating||[]).filter(n=>n!==g.n).forEach(n=>{const ex=girls.find(x=>x.n===n),near2=ex.m.position.distanceTo(me.position)<35;
      if(!near2&&Math.random()>.25)return;S.dating=S.dating.filter(x=>x!==n);S.love[n]=seen[n]=20;save();
      const t=near2?'«Я всё видела. Между нами всё кончено».':'«Мне рассказали про тебя. Мы расстаёмся».';say(t,ex.m);toast(`💔 ${n}: ${t}`)});
    seen[g.n]=S.love[g.n]||0})},1000);
// крыши и рекламные щиты
towers.forEach((o,i)=>{if(i%3===0){box(.25,4,.25,0x777099,o.x+4,o.h+2,o.z-4);box(.6,.6,.6,0xff2030,o.x+4,o.h+4,o.z-4,true)}else if(i%3===1)box(5,2,4,0x3a3160,o.x-3,o.h+1,o.z);else if(i%7===2)box(12,4,.4,[0xff3d9a,0x47e5ff,0xffb02e][i%3],o.x,o.h+3,o.z,true)});
// настроение и память
const moods=['в отличном настроении','задумчивая','уставшая','игривая','немного грустная'];
const moodOf=g=>moods[(S.day*7+g.n.charCodeAt(0)+g.n.length)%moods.length];
function hello(g){S.last=S.last||{};const was=S.last[g.n],love=S.love[g.n]||0;S.last[g.n]=S.day;
  let t=was===undefined?'«Мы знакомы? Ну, попробуй удивить».':S.day-was>=3?'«Ты куда пропал? Я уже решила, что забыл».':(S.dating||[]).includes(g.n)?'«Привет, любимый. Я думала о тебе».':love>=40?'«Рада тебя видеть. Как прошла ночь?»':greet[Math.random()*greet.length|0];
  return t+' (Сейчас она '+moodOf(g)+'.)'}
// пара скучает, если о ней забыть
let lastDay=0;setInterval(()=>{if(!ready||S.day===lastDay)return;if(lastDay)(S.dating||[]).forEach(n=>{if(S.day-((S.last||{})[n]??S.day)>=3){S.love[n]=Math.max(0,(S.love[n]||0)-7);toast(n+' скучает и обижается. Загляни к ней.')}});lastDay=S.day;save()},1500);
// финальные главы историй
[['Алиса','«Я взяла два билета к морю. Едешь?»','Еду. Расскажи, когда.','Посмотрим как-нибудь.'],['Марина','«Мне дали отпуск. Впервые хочу провести его не одна».','Составим план вместе.','Отоспись лучше.'],['Вика','«Сегодня мой первый большой концерт. Трясусь».','Я в зале. Смотри на меня.','Главное не облажайся.'],['Диана','«Я выставляю свою картину. Никто не знает, что она моя».','Покажи. Мне важно, что ты чувствовала.','За сколько продашь?'],['Соня','«Мои стихи хотят напечатать. А вдруг засмеют?»','Пусть. Первым куплю я.','Могут и засмеять.'],['Кира','«Зал открылся. Останешься после всех?»','Останусь. Отметим, чем захочешь.','Мне завтра рано.']].forEach(([n,...q])=>stories[n].s.push(q));
// ответы без ключа: по ключевым словам
const replies=[
 [/дура|тупая|отстань|заткнись|уродин/i,-3,['Так со мной не разговаривают.','Обидно. Я, пожалуй, помолчу.']],
 [/привет|здравствуй|добрый|хай/i,1,['Привет! Как проходит твоя ночь?','Привет. Рада, что написал.']],
 [/красив|милая|нравишься|классн|шикарн/i,2,['Приятно слышать. Умеешь ты.','Ты всем так говоришь? Ладно, засчитано.']],
 [/как (ты|дела)|настроени/i,1,['Сегодня я {mood}. А ты как?','Я {mood}, если честно. Расскажи лучше про себя.']],
 [/гулять|кино|кофе|свидан|встрет/i,1,['Звучит неплохо. Позови меня на свидание, выберем место.','Я не против. Только без опозданий.']],
 [/люблю|скучал/i,2,['Не торопись с такими словами… но мне тепло.','Я тоже о тебе думала.']],
 [/прости|извини/i,1,['Ладно, проехали.','Хорошо, что ты это сказал.']],
 [/работ|занима|увлека|мечта/i,1,['Обо мне так: {trait}. А о чём мечтаешь ты?','Это долгая история. Спроси при встрече, по душам.']]];
function localReply(g,text){const pick=a=>a[Math.random()*a.length|0];
  const hit=replies.find(r=>r[0].test(text));
  const line=hit?pick(hit[2]):pick(['Интересно. И что дальше?','Хм, расскажи подробнее.','Даже не знаю, что сказать. А ты сам как думаешь?','Неожиданно. Продолжай.']);
  return {reply:line.replace('{mood}',moodOf(g)).replace('{trait}',g.t),delta:hit?hit[1]:0}}
// переписка с ИИ
const logs={};
function chat(g){const log=logs[g.n]=logs[g.n]||[];focus=g.m;g.m.rotation.y=0;
  win(log.slice(-4).map(m=>(m.role==='user'?'Ты: ':g.n+': ')+m.content).join('\n\n')||g.n+' ждёт, что ты скажешь.',[]);focus=g.m;
  const w=$('win'),inp=document.createElement('input'),send=document.createElement('button');w.style.whiteSpace='pre-line';
  inp.maxLength=300;inp.placeholder='Твоё сообщение…';inp.style.cssText='width:100%;padding:12px;margin-top:10px;border-radius:10px;border:1px solid #ff8ac7;background:#100b20;color:#fff;font:16px system-ui;user-select:text';
  inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')send.click()};send.textContent='Отправить';
  send.onclick=async()=>{const text=inp.value.trim();if(!text)return;send.disabled=true;send.textContent='Она печатает…';
    try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Init-Data':window.Telegram?.WebApp?.initData||''},body:JSON.stringify({name:g.n,love:S.love[g.n]||0,mood:moodOf(g),dating:(S.dating||[]).includes(g.n),history:[...log.slice(-8),{role:'user',content:text}]})});
      if(!r.ok&&r.status!==503)throw r.status;const j=r.ok?await r.json():localReply(g,text);log.push({role:'user',content:text},{role:'assistant',content:j.reply});
      S.chats=S.chats||{};const k=g.n+S.day;S.chats[k]=(S.chats[k]||0)+1;if(S.chats[k]<=5)S.love[g.n]=Math.max(0,Math.min(100,(S.love[g.n]||0)+j.delta));save();
      if(focus===g.m&&w.style.display==='block'){chat(g);say('«'+j.reply+'»',g.m)}}
    catch(e){send.disabled=false;send.textContent='Не получилось. Ещё раз'}};
  w.append(inp,send)}
$('act').onclick=()=>target&&target[1]();
api().then(d=>{
  if(d&&typeof d==='object')Object.assign(S,d);
  S.xp=S.xp||0;S.claimedDay=S.claimedDay||0;S.weather=S.weather||'auto';
  paint();if(Array.isArray(S.pos)&&S.pos.length>=2)me.position.set(Number(S.pos[0])||0,0,Number(S.pos[1])||0);
  ready=true;hud();
  setInterval(()=>{const q=[Math.round(me.position.x),Math.round(me.position.z)];if(q[0]>300)return;if(String(q)!==String(S.pos)){S.pos=q;save()}},10000);
}).catch(e=>{
  console.warn('[AFTER DARK] Initial save load failed:',e);
  // Игра всё равно запускается локально; при доступном API прогресс можно будет сохранить позже.
  ready=true;hud();
  toast(e.message||'Сохранение временно недоступно. Игра запущена без синхронизации.');
});
requestAnimationFrame(loop);
