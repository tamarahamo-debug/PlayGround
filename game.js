import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas=document.getElementById('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x88c8ef);scene.fog=new THREE.Fog(0x88c8ef,24,62);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.05,180);camera.rotation.order='YXZ';

const colors={grass:0x78a83f,dirt:0x8a5632,stone:0x7f8179,wood:0x9b6840,leaves:0x557f32,sand:0xd9c66a};
const mats={};
function tex(name,base,detail){const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.fillStyle='#'+base.toString(16).padStart(6,'0');x.fillRect(0,0,16,16);let seed=name.length*97;for(let i=0;i<30;i++){seed=(seed*1664525+1013904223)>>>0;const n=(seed%4)-1;x.fillStyle=seed%3?'rgba(0,0,0,.10)':'rgba(255,255,255,.12';x.fillRect(seed%16,(seed>>>4)%16,1+(seed%2),1+(seed%2))}const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t}
for(const [n,c] of Object.entries(colors)) mats[n]=new THREE.MeshLambertMaterial({color:c,map:tex(n,c)});

const blocks=new Map(), group=new THREE.Group();scene.add(group);const worldSize=34;
function key(x,y,z){return `${x},${y},${z}`}function h(x,z){return Math.floor(2.2+Math.sin(x*.19)*1.7+Math.cos(z*.17)*1.4+Math.sin((x+z)*.09)*1.1)}
function addBlock(x,y,z,type){if(y<0)return;const geo=new THREE.BoxGeometry(.98,.98,.98);const b=new THREE.Mesh(geo,mats[type]);b.position.set(x,y,z);b.castShadow=true;b.receiveShadow=true;b.userData={type,x,y,z};group.add(b);blocks.set(key(x,y,z),b)}
function buildWorld(){for(const b of blocks.values())group.remove(b);blocks.clear();for(let x=-worldSize;x<=worldSize;x++)for(let z=-worldSize;z<=worldSize;z++){const hh=h(x,z);for(let y=-2;y<=hh;y++){const type=y===hh?'grass':(y>hh-3?'dirt':'stone');addBlock(x,y,z,type)}if(x*x+z*z<900&&((x*13+z*7)%19===0)){const bx=x,bz=z,base=h(x,z)+1;for(let y=0;y<5;y++)addBlock(bx,base+y,bz,'wood');for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=3;dy<=5;dy++)if(Math.abs(dx)+Math.abs(dz)+Math.abs(dy-4)<5)addBlock(bx+dx,base+dy,bz+dz,'leaves')}}}
buildWorld();

scene.add(new THREE.HemisphereLight(0xcceaff,0x6a7437,2.1));const sun=new THREE.DirectionalLight(0xfff1bd,2.2);sun.position.set(-25,38,-18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=sun.shadow.camera.bottom=-35;sun.shadow.camera.right=sun.shadow.camera.top=35;scene.add(sun);
// distant sky blocks / clouds
for(let i=0;i<16;i++){const cloud=new THREE.Group();for(let j=0;j<3;j++){const p=new THREE.Mesh(new THREE.BoxGeometry(5,1.1,2.5),new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.92}));p.position.x=j*4.2+(j%2)*1.2;cloud.add(p)}cloud.position.set(-45+i*7,20+(i%3)*2,-30-(i%5)*6);scene.add(cloud)}

let yaw=Math.PI*.12,pitch=-.08,playing=false,vy=0,grounded=false,selected=0;
const player={x:0,y:h(0,0)+3,z:5};camera.position.set(player.x,player.y,player.z);
const inventory=[['grass','Grass',0.8],['dirt','Dirt',1],['stone','Stone',1.2],['wood','Wood',1],['leaves','Leaves',1.8],['sand','Sand',1.4]];
const hotbar=document.getElementById('hotbar');inventory.forEach((it,i)=>{const s=document.createElement('div');s.className='slot'+(i===0?' active':'');s.innerHTML=`<div class="cubeIcon" style="--c:#${[colors.grass,colors.dirt,colors.stone,colors.wood,colors.leaves,colors.sand][i].toString(16).padStart(6,'0')}"></div><span class="count">${i===0?'64':'32'}</span>`;s.onclick=()=>select(i);hotbar.appendChild(s)});
function select(i){selected=i;[...hotbar.children].forEach((s,n)=>s.classList.toggle('active',n===i));showToast(inventory[i][1])}

const ray=new THREE.Raycaster(), keys={};addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Digit1')select(0);if(e.code==='Digit2')select(1);if(e.code==='Digit3')select(2);if(e.code==='Digit4')select(3);if(e.code==='Digit5')select(4);if(e.code==='Digit6')select(5)});addEventListener('keyup',e=>keys[e.code]=false);
function isSolid(x,y,z){return blocks.has(key(Math.round(x),Math.round(y),Math.round(z)))}
function canStand(x,y,z){for(const dx of [-.28,.28])for(const dz of [-.28,.28])if(isSolid(x+dx,y-.9,z+dz)||isSolid(x+dx,y-1.9,z+dz))return false;return true}

canvas.addEventListener('click',()=>{if(playing&&matchMedia('(pointer:fine)').matches)canvas.requestPointerLock?.()});document.addEventListener('pointerlockchange',()=>{});
addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=Math.max(-1.45,Math.min(1.45,pitch))}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function targetBlock(){ray.setFromCamera(new THREE.Vector2(0,0),camera);ray.far=7;const hits=ray.intersectObjects([...blocks.values()],false);return hits.length?h:hits[0]}
canvas.addEventListener('mousedown',e=>{if(!playing)return;if(e.button===0)mine();if(e.button===2)place()});
function mine(){const h=targetBlock();if(!h)return;const b=h.object;const pos=b.position;if(Math.abs(pos.x)>33||Math.abs(pos.z)>33)return;group.remove(b);blocks.delete(key(pos.x,pos.y,pos.z));showToast('Block mined')}
function place(){const h=targetBlock();if(!h)return;const b=h.object,n=h.face.normal;const p=b.position.clone().add(n);const x=Math.round(p.x),y=Math.round(p.y),z=Math.round(p.z);if(blocks.has(key(x,y,z)))return;if(Math.abs(x)<.6&&Math.abs(z-player.z)<.6&&Math.abs(y-player.y)<1.4)return;addBlock(x,y,z,inventory[selected][0]);showToast(inventory[selected][1]+' placed')}

function showToast(s){const t=document.getElementById('toast');t.textContent=s;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),900)}

const play=document.getElementById('playButton');play.onclick=()=>start();document.getElementById('resetButton').onclick=()=>{buildWorld();player.x=0;player.z=5;player.y=h(0,5)+3;showToast('New world generated')};
function start(){playing=true;document.body.classList.add('playing');if(matchMedia('(pointer:fine)').matches)canvas.requestPointerLock?.()}

let touchX=0,touchZ=0,jumping=false;const joystick=document.getElementById('joystick'),stick=document.getElementById('stick');let joyId=null;
joystick.addEventListener('pointerdown',e=>{joyId=e.pointerId;joystick.setPointerCapture(e.pointerId);joy(e)});joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joy(e)});joystick.addEventListener('pointerup',()=>{joyId=null;touchX=touchZ=0;stick.style.transform=''});
function joy(e){const r=joystick.getBoundingRect?.() || joystick.getBoundingClientRect();let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const m=Math.hypot(dx,dy),max=34;if(m>max){dx=dx/m*max;dy=dy/m*max}stick.style.transform=`translate(${dx}px,${dy}px)`;touchX=dx/max;touchZ=-dy/max}
let lookId=null,lastLX=0,lastLY=0;canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){lookId=e.pointerId;lastLX=e.clientX;lastLY=e.clientY}});canvas.addEventListener('pointermove',e=>{if(e.pointerId===lookId){yaw-=((e.clientX-lastLX)*.005);pitch-=((e.clientY-lastLY)*.005);pitch=Math.max(-1.45,Math.min(1.45,pitch));lastLX=e.clientX;lastLY=e.clientY}});
document.getElementById('jumpBtn').addEventListener('pointerdown',()=>jumping=true);document.getElementById('mineBtn').addEventListener('pointerdown',mine);document.getElementById('placeBtn').addEventListener('pointerdown',place);

let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(playing){let fx=(keys.KeyW||touchZ>0?1:0)-(keys.KeyS||touchZ<0?1:0),fz=(keys.KeyD||touchX>0?1:0)-(keys.KeyA||touchX<0?1:0);fx+=touchZ;fz+=touchX;const len=Math.hypot(fx,fz)||1;fx/=len;fz/=len;const speed=keys.ShiftLeft?7:4.8;const sin=Math.sin(yaw),cos=Math.cos(yaw);const dx=(fx*cos-fz*sin)*speed*dt,dz=(fz*cos+fx*sin)*speed*dt;if(!isSolid(player.x+dx,player.y-1,player.z))player.x+=dx;if(!isSolid(player.x,player.y-1,player.z+dz))player.z+=dz;if((keys.Space||jumping)&&grounded){vy=7;grounded=false}jumping=false;vy-=18*dt;player.y+=vy*dt;if(player.y<h(player.x,player.z)+2.3){player.y=h(player.x,player.z)+2.3;vy=0;grounded=true}else grounded=false;camera.position.set(player.x,player.y,player.z);camera.rotation.set(pitch,yaw,0);document.getElementById('coords').textContent=`XYZ ${Math.round(player.x)} / ${Math.round(player.y)} / ${Math.round(player.z)}`}renderer.render(scene,camera)}requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
