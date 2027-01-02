// 《西游世界》玩法移植到《大圣传》3D 版：战斗成长、背包宝物、村镇人物、特殊地图。
import {artifactInfo,zones,settlements,godLines,towerVisitorNames} from './rpg-data.js';

export function initRPG(ctx){
const {THREE,scene:mainScene,avatar,terrainHeight,worldColliders,makeHero}=ctx;
const SAVE_KEY='xuehai_rpg_v1',SCALE=.14;

// ───────── 状态 ─────────
const fresh=()=>({
 player:{hp:160,maxHp:160,level:1,xp:0,next:100,coins:0},
 inventory:{桃子:2,草药:1,铜币:0,银币:0,金币:0,灵石:0,仙元石:0,金仙石:0},
 equipped:{},opened:{},slain:{},area:'花果山'
});
let S=fresh();
try{const d=JSON.parse(localStorage.getItem(SAVE_KEY));if(d&&d.player)S={...S,...d,player:{...S.player,...d.player},inventory:{...S.inventory,...d.inventory}}}catch(_){}
const P=S.player,inv=S.inventory,eq=S.equipped;
const save=()=>{try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));return true}catch(_){return false}};
const give=(name,n=1)=>{inv[name]=(inv[name]||0)+n};
const coins=n=>{P.coins+=n;inv.金币=P.coins}; // 金币只有一个数值来源
inv.金币=P.coins;

// ───────── 界面 ─────────
const css=document.createElement('style');css.textContent=`
#rpgstats{position:absolute;left:12px;top:106px;width:172px;padding:8px 10px;border:1px solid #c4a66a55;border-radius:10px;background:#07111bcc;font-size:11px;line-height:1.7}
.rbar{height:5px;background:#0008;border-radius:3px;overflow:hidden}.rbar i{display:block;height:100%;width:0;background:#c9453f}.rbar.xp i{background:#d9b04c}
#rpgmsg{position:absolute;left:50%;top:22%;transform:translateX(-50%);width:max-content;max-width:86vw;text-align:center;padding:8px 14px;border-radius:10px;background:#07111be8;border:1px solid #c4a66a77;font-size:13px;display:none}
#rpgside{position:absolute;right:12px;top:168px;display:flex;flex-direction:column;gap:7px;pointer-events:auto}
#rpgside button{border:1px solid #d9b76c;background:#171b22e6;color:#f5dca6;border-radius:12px;width:46px;height:42px;font-size:12px}
#rpgwin{position:fixed;inset:0;z-index:8;display:none;align-items:center;justify-content:center;padding:14px;background:#03070bcc;pointer-events:auto}
#rpgbox{width:min(720px,100%);max-height:86vh;overflow:auto;background:#101620;border:1px solid #b99a5c88;border-radius:16px;padding:16px;color:#ead9b6;font-size:13px;line-height:1.6}
#rpgbox button{background:#2a2118;border:1px solid #b99a5c;color:#f3dca9;border-radius:9px;padding:8px 11px;margin:3px}
#rpgbox button:disabled{opacity:.4}#rpgbox button.sel{background:#5a441f}
#rpgbox h2{margin:0 0 8px;font-size:18px;color:#f0c978}#rpgbox h3{margin:12px 0 4px;font-size:14px;color:#f0c978}
.rrow{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid #ffffff14}
#rpgpreview{position:static;inset:auto;z-index:auto;display:block;width:100%;height:190px;touch-action:none;background:#0a0f17;border-radius:10px}`;
document.head.appendChild(css);
const ui=document.getElementById('ui');
const add=(html)=>{const t=document.createElement('template');t.innerHTML=html.trim();const n=t.content.firstChild;ui.appendChild(n);return n};
const stats=add('<div id="rpgstats"><div id="rs1"></div><div class="rbar"><i id="rshp"></i></div><div class="rbar xp"><i id="rsxp"></i></div><div id="rs2"></div></div>');
const msgBox=add('<div id="rpgmsg"></div>');
const side=add('<div id="rpgside"><button id="ractbtn">拾/谈</button><button id="rmapbtn">舆图</button></div>');
const win=document.createElement('div');win.id='rpgwin';win.innerHTML='<div id="rpgbox"></div>';document.body.appendChild(win);
const box=win.firstChild;
for(const el of [win,side])for(const t of ['pointerdown','click'])el.addEventListener(t,e=>e.stopPropagation());
let msgTimer=0;
function msg(text){msgBox.textContent=text;msgBox.style.display='block';clearTimeout(msgTimer);msgTimer=setTimeout(()=>msgBox.style.display='none',3200)}
function hud(){
 document.getElementById('rs1').textContent=`🐵 齐天大圣 Lv.${P.level}　❤ ${Math.ceil(P.hp)}/${P.maxHp}`;
 document.getElementById('rshp').style.width=(P.hp/P.maxHp*100)+'%';
 document.getElementById('rsxp').style.width=Math.min(100,P.xp/P.next*100)+'%';
 document.getElementById('rs2').textContent=`🪙 ${P.coins}　${S.area}`;
}
function openWin(title,build){
 ctx.setPaused(true);win.style.display='flex';box.innerHTML='';
 const h=document.createElement('h2');h.textContent=title;box.appendChild(h);build(box);
 btn(box,'关闭',closeWin);
}
function closeWin(){win.style.display='none';preview.active=false;ctx.setPaused(false)}
const el=(parent,tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent.appendChild(n);return n};
const btn=(parent,label,fn,disabled)=>{const b=el(parent,'button',label);b.onclick=fn;b.disabled=!!disabled;return b};

// ───────── 成长与装备 ─────────
const BONUS={仙天甲:300,主将天甲:180,高级战甲:110,精良战甲:65,普通战甲:30,劣质战甲:12,护甲:20,帝王铠甲:180,头盔:15,护腕:15,巨银战装:80,天将战甲:100,'天灵盔·赤红':25,赤红手套:20,普通金甲:25,精良金甲:45,关圣天甲:150,关天盔:35,天云靴:20};
const SLOTS={body:['劣质战甲','普通战甲','精良战甲','高级战甲','主将天甲','仙天甲','巨银战装','天将战甲','普通金甲','精良金甲','关圣天甲','帝王铠甲','护甲'],head:['天灵盔·赤红','关天盔','头盔'],hands:['赤红手套','护腕'],feet:['天云靴']};
const slotOf=k=>Object.keys(SLOTS).find(s=>SLOTS[s].includes(k));
// 物品名与装备名不同的两件：护心甲、帝王铠甲
const ITEM_KEY={装备:'护甲',帝王铠甲装备:'帝王铠甲'},KEY_NAME={护甲:'花果山护心甲',头盔:'金纹护额',护腕:'玄铁护腕'};
function recalcHp(full){
 P.maxHp=160+(P.level-1)*15+Object.keys(BONUS).reduce((a,k)=>a+(eq[k]?BONUS[k]:0),0);
 P.hp=full?P.maxHp:Math.min(P.hp,P.maxHp);
}
function gainXP(n){
 P.xp+=n;
 while(P.xp>=P.next){P.xp-=P.next;P.level++;P.next=Math.floor(P.next*1.35);recalcHp(true);msg('升级成功！等级 '+P.level+'，生命恢复！')}
}
// 身上的盔甲外观
const wear=new THREE.Group();avatar.add(wear);
function refreshWear(){
 wear.clear();
 const part=(geo,color,x,y,z)=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.28,metalness:.8}));m.position.set(x,y,z);wear.add(m)};
 const body=SLOTS.body.find(k=>eq[k]);
 if(body){const c={帝王铠甲:0x526579,巨银战装:0xaebdcc,关圣天甲:0x2a8a6a,仙天甲:0xf4e7b0}[body]||0xb87a32;
  part(new THREE.BoxGeometry(1.5,1.15,.2),c,0,2.15,.83);for(const s of [-1,1])part(new THREE.SphereGeometry(.52,10,8),c,s*.92,2.72,0)}
 if(SLOTS.head.some(k=>eq[k]))part(new THREE.TorusGeometry(.53,.09,8,24),eq['天灵盔·赤红']?0xb8322c:0xffd65c,0,3.62,.05);
 if(eq.天云靴)for(const s of [-1,1])part(new THREE.TorusGeometry(.3,.08,6,14),0x8ce8ed,s*.34,.2,.25);
}

// ───────── 场景 ─────────
const areas={};let cur=null; // cur===null 表示花果山主场景
const materials=new Map(),mat=(c,basic)=>{const k=c+(basic?'b':'');if(!materials.has(k))materials.set(k,basic?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshStandardMaterial({color:c,roughness:.85}));return materials.get(k)};
const shape=(g,geo,c,x,y,z,basic)=>{const m=new THREE.Mesh(geo,mat(c,basic));m.position.set(x,y,z);g.add(m);return m};
const cube=(g,c,w,h,d,x,y,z,basic)=>shape(g,new THREE.BoxGeometry(w,h,d),c,x,y,z,basic);
const ball=(g,c,r,x,y,z,basic)=>shape(g,new THREE.SphereGeometry(r,10,8),c,x,y,z,basic);
const cone=(g,c,r,h,x,y,z,n=8)=>shape(g,new THREE.ConeGeometry(r,h,n),c,x,y,z);
function label(g,text,x,y,z,w=7){
 const cv=document.createElement('canvas');cv.width=384;cv.height=64;const c=cv.getContext('2d');
 c.font='bold 30px sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=6;c.strokeStyle='#000c';c.strokeText(text,192,32);c.fillStyle='#ffe9b8';c.fillText(text,192,32);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthWrite:false}));s.scale.set(w,w/6,1);s.position.set(x,y,z);g.add(s);return s;
}
const groundAt=(a,x,z)=>a?0:terrainHeight(x,z);
const blockedMain=(x,z,r=1.5)=>worldColliders.some(o=>Math.hypot(x-o.x,z-o.z)<(o.kind==='mountain'?o.r*.82:o.r)+r);
// 主场景里为物件找一块平缓无遮挡的空地
function freeSpot(x,z){
 for(let i=0;i<200;i++){const a=i*2.399,r=i*.5,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;
  if(!blockedMain(nx,nz)&&Math.abs(terrainHeight(nx,nz))<6)return [nx,nz]}
 return [x,z];
}

// ───────── 妖怪 ─────────
function makeMonster(color,boss){
 const g=new THREE.Group(),s=boss?1.9:1.15;
 const body=ball(g,color,.85,0,1.35,0);body.scale.y=1.25;ball(g,color,.55,0,2.65,.1);
 for(const k of [-1,1]){cone(g,0xe8dfc8,.15,.65,k*.36,3.2,0);ball(g,0xffdd55,.1,k*.2,2.75,.6,true);
  shape(g,new THREE.CylinderGeometry(.18,.24,1.1,7),color,k*.4,.5,0);shape(g,new THREE.CylinderGeometry(.16,.2,1.2,7),color,k*.95,1.5,.15).rotation.z=k*.5}
 g.scale.setScalar(s);return g;
}
function addEnemy(a,name,x,z,hp,damage,color,boss=false,key=null){
 const host=a?a.scene:mainScene,model=name==='关羽'?makeHero('erlang',0,0,1.5):makeMonster(color,boss);
 model.position.set(x,groundAt(a,x,z),z);host.add(model);
 const max=Math.round(hp*(boss?3.2:1.9));
 const e={name,x,z,home:[x,z],hp:max,maxHp:max,damage:Math.round(damage*1.35),boss,alive:true,cool:1,model,area:a,key};
 e.tag=label(host,name,x,0,z,boss?9:6);
 e.bar=cube(host,0xd8453a,1,.16,.16,x,0,z,true);
 (a?a.enemies:mainEnemies).push(e);
 if(key&&S.slain[key])kill(e,true);
 return e;
}
function kill(e,silent){
 e.alive=false;e.model.visible=e.tag.visible=e.bar.visible=false;
 if(silent)return;
 if(e.key)S.slain[e.key]=true;
 gainXP(e.boss?100:25);coins(e.boss?50:5);
 if(e.name==='帝王铠甲'){give('帝王铠甲装备');msg('帝王铠甲被击败！帝王战甲已收入背包。')}else msg('击败了 '+e.name+'！');
 save();
}
function hurtEnemy(e,dmg){
 e.hp-=dmg;
 if(e.name==='关羽'&&!tower.warriors&&e.hp<=e.maxHp*.2)e.hp=Math.max(1,e.maxHp*.2);
 burst(e.model.position.x,e.model.position.y+2,e.model.position.z);
 if(e.hp<=0)kill(e);
}
const fx=[];
function burst(x,y,z,r=1,color=0xffd66b){
 const m=new THREE.Mesh(new THREE.TorusGeometry(r,.12,6,24),new THREE.MeshBasicMaterial({color,transparent:true}));
 m.position.set(x,y,z);m.rotation.x=Math.PI/2;(cur?cur.scene:mainScene).add(m);fx.push({m,t:0});
}
let attackReady=0,skillReady=0,invincible=0;
const liveEnemies=()=>(cur?cur.enemies:mainEnemies).filter(e=>e.alive);
function attack(now){
 if(now<attackReady)return;attackReady=now+430;
 const fxx=Math.sin(avatar.rotation.y),fzz=Math.cos(avatar.rotation.y),p=avatar.position;
 for(const e of liveEnemies()){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz),reach=e.boss?6.5:5;
  if(d<reach&&dx*fxx+dz*fzz>=-1&&Math.abs(e.model.position.y-p.y)<5)hurtEnemy(e,25+P.level*5)}
}
let giant=0;
function skill(){
 const now=performance.now();
 if(ctx.isPaused())return;
 if(now<skillReady){msg('金箍棒巨大化冷却中：'+Math.ceil((skillReady-now)/1000)+' 秒');return}
 skillReady=now+5200;giant=now+1100;ctx.swing(900);
 const p=avatar.position;burst(p.x,p.y+1.5,p.z,6);burst(p.x,p.y+1,p.z,11);
 msg('这帮孙子吃我一棒！');
 for(const e of liveEnemies())if(Math.hypot(e.x-p.x,e.z-p.z)<14)hurtEnemy(e,190+P.level*20);
}
function die(){
 recalcHp(true);invincible=performance.now()+2500;travel('水帘洞');msg('大圣力竭，被猴群抬回水帘洞，生命已恢复。');
}
function damagePlayer(n,text){
 const now=performance.now();if(now<invincible)return;
 invincible=now+700;P.hp-=n;burst(avatar.position.x,avatar.position.y+2,avatar.position.z,1.2,0xff5544);
 if(text)msg(text);if(P.hp<=0)die();
}
function updateEnemies(dt,now){
 const p=avatar.position,flying=ctx.isFlying(),list=cur?cur.enemies:mainEnemies;
 for(const e of list){
  if(!e.alive)continue;
  let dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||1;const detect=e.area&&e.area.indoor?60:24,keep=e.boss?4:2.8;
  let tx=null,tz=null;
  if(!flying&&d<detect){if(d>keep){tx=dx/d;tz=dz/d}e.model.rotation.y=Math.atan2(dx,dz)}
  else{const hx=e.home[0]-e.x,hz=e.home[1]-e.z,h=Math.hypot(hx,hz);if(h>1){tx=hx/h;tz=hz/h;e.model.rotation.y=Math.atan2(hx,hz)}}
  if(tx!==null){const step=(e.boss?2.6:3.6)*dt,nx=e.x+tx*step,nz=e.z+tz*step;
   const blocked=e.area?e.area.colliders.some(o=>Math.hypot(nx-o.x,nz-o.z)<o.r+.8):Math.abs(terrainHeight(nx,nz)-terrainHeight(e.x,e.z))>.8;
   if(!blocked){e.x=nx;e.z=nz}}
  const y=groundAt(e.area,e.x,e.z)+Math.max(0,Math.sin(now*.004+e.home[0]))*.35,h=e.boss?7:4.4;
  e.model.position.set(e.x,y,e.z);e.tag.position.set(e.x,y+h+.7,e.z);e.bar.position.set(e.x,y+h,e.z);e.bar.scale.x=Math.max(.01,e.hp/e.maxHp*(e.boss?5:3));
  e.cool-=dt;
  const range=e.boss?9:4.5;
  if(!flying&&d<range&&e.cool<=0){e.cool=e.boss?2.2:1.8;burst(e.x,y+1.5,e.z,e.boss?3:1.4,0xff7a3a);
   damagePlayer(Math.max(1,Math.round(e.damage*(e.boss?.65:.42))),e.name+' 发动攻击！')}
 }
}

// ───────── 宝箱、人物、出入口 ─────────
const mainEnemies=[],mainThings=[];
const things=()=>cur?cur.things:mainThings;
function addThing(a,x,z,r,hint,act,model){
 const t={x,z,r,hint,act,model};(a?a.things:mainThings).push(t);return t;
}
function addChest(a,x,z,key,loot,rare,guarded=true){
 const g=new THREE.Group();g.position.set(x,groundAt(a,x,z),z);(a?a.scene:mainScene).add(g);
 cube(g,rare?0xc59a3a:0x7a5330,1.6,.9,1.1,0,.45,0);const lid=cube(g,0xe5bd62,1.7,.3,1.2,0,1.05,0);
 const t=addThing(a,x,z,3.5,'开启宝箱',()=>{
  if(S.opened[key]){msg('这个宝箱已经空了。');return}
  if(guarded){const guard=liveEnemies().find(e=>Math.hypot(e.x-x,e.z-z)<12);if(guard){msg(guard.name+'守着宝箱！先击败守护怪，再来开启。');return}}
  S.opened[key]=true;lid.position.set(0,1.5,-.5);lid.rotation.x=-1;
  for(const [n,c] of Object.entries(loot)){if(n==='金币')coins(c);else{give(n,c)}}
  if(rare)gainXP(45);save();msg('宝箱开启！获得 '+Object.entries(loot).map(([n,c])=>n+' ×'+c).join('、'));
 },g);
 if(S.opened[key]){lid.position.set(0,1.5,-.5);lid.rotation.x=-1}
 return t;
}
function addPerson(a,x,z,name,color,r,hint,act){
 const g=new THREE.Group();g.position.set(x,groundAt(a,x,z),z);(a?a.scene:mainScene).add(g);
 shape(g,new THREE.CylinderGeometry(.4,.7,1.8,8),color,0,1,0);ball(g,0xd6a985,.42,0,2.25,0);cone(g,0x3a2d22,.55,.4,0,2.65,0);
 label(g,name,0,3.5,0,5);
 return addThing(a,x,z,r,hint,act,g);
}
function talk(name,lines){
 let i=0;const show=()=>openWin(name,b=>{el(b,'p',lines[i]);if(i<lines.length-1)btn(b,'继续',()=>{i++;show()})});show();
}
const DOOR_HINT=n=>'进入'+n;
function addDoor(a,x,z,dest,color=0xe5bd62){
 const g=new THREE.Group();g.position.set(x,groundAt(a,x,z),z);(a?a.scene:mainScene).add(g);
 for(const s of [-1,1])cube(g,color,.6,5,.6,s*2,2.5,0);cube(g,color,5.4,.7,.8,0,5,0);label(g,dest,0,6.3,0,8);
 const disc=shape(g,new THREE.CircleGeometry(1.7,24),0x8ce8ed,0,2.2,0,true);disc.material=new THREE.MeshBasicMaterial({color:0x8ce8ed,transparent:true,opacity:.28,side:THREE.DoubleSide});
 return addThing(a,x,z,4,DOOR_HINT(dest),()=>travel(dest),g);
}

// ───────── 村镇与商店 ─────────
const DAYJOB={挑水人:'我正去溪边挑水，村里每天都要用水。',樵夫:'我在林子里砍些柴，晚上村民还要生火做饭。'};
const SHOPJOBS=['掌柜','铁匠','药商','商贩','货郎','钱庄掌柜'];
function talkNPC(n){
 const night=ctx.isNight();
 if(SHOPJOBS.includes(n.job)){if(night){msg(n.job+'：夜里打烊了，明早再来吧。');return}shop(n);return}
 const sect=n.kind.includes('宗门');
 const lines=night?['夜深了，我得回屋休息。明早再聊吧。']:DAYJOB[n.job]?[DAYJOB[n.job]]:
  sect?['我属于'+n.town+'的'+n.job+'。门中分外门、内门、杂役与执事，各有规矩。','修行要一步一步来，先完成门中差事，再争取进入内门。']:
  ['欢迎来到'+n.town+'。这里是'+(n.wealth==='贫穷'?'普通百姓生活的地方，房屋简朴。':'商旅往来之地，店铺和客栈都很齐全。'),'我是'+n.job+'，平日会自己忙活，不会一直站在原地。'];
 talk(n.town+' · '+n.job,lines);
}
function shop(n){
 const title=n.town+' · '+({铁匠:'铁匠铺',钱庄掌柜:'钱庄',药商:'药铺'}[n.job]||'杂货铺');
 openWin(title,b=>{
  el(b,'p',`当前金币 ${P.coins}，银币 ${inv.银币||0}`);
  const row=(text,label,ok,fn)=>{const r=el(b,'div',null,'rrow');el(r,'span',text);btn(r,label,()=>{fn();save();shop(n)},!ok)};
  if(!['铁匠','钱庄掌柜'].includes(n.job))for(const [name,price,desc] of [['桃子',12,'恢复25点生命'],['草药',20,'恢复45点生命'],['灵石',80,'稀有交换材料']])
   row(`${artifactInfo[name].icon} ${name} · ${desc} · ${price}金币`,'购买',P.coins>=price,()=>{coins(-price);give(name)});
  if(['掌柜','商贩','货郎','钱庄掌柜'].includes(n.job)){
   el(b,'h3','货币兑换（100 兑 1）');
   for(const [from,to] of [['铜币','银币'],['银币','金币'],['金币','灵石'],['灵石','仙元石'],['仙元石','金仙石']])
    row(`${from} ×100 → ${to} ×1（持有 ${inv[from]||0}）`,'兑换',(inv[from]||0)>=100,()=>{from==='金币'?coins(-100):give(from,-100);to==='金币'?coins(1):give(to)});
  }
  if(n.job==='铁匠'){
   el(b,'h3','战甲锻造（每次 20 银币）');
   for(const [from,to,need] of [['劣质战甲','普通战甲',5],['普通战甲','精良战甲',5],['精良战甲','高级战甲',5],['高级战甲','主将天甲',4],['主将天甲','仙天甲',4]]){
    const have=(inv[from]||0)+(from==='主将天甲'?inv.关圣天甲||0:0);
    row(`${from} ×${need} → ${to}（材料 ${have}）`,'锻造',have>=need&&(inv.银币||0)>=20,()=>{
     give('银币',-20);let rest=need;const own=Math.min(rest,inv[from]||0);give(from,-own);rest-=own;if(rest)give('关圣天甲',-rest);
     for(const k of [from,'关圣天甲'])if(!inv[k])delete eq[k];
     give(to);recalcHp(false);msg('锻造成功！获得'+to)});
   }
  }
 });
}
function buildTown(a,v,cx,cz){
 const host=a.scene,rich=['豪华','富贵','富足'].includes(v.wealth),sect=v.kind.includes('宗门'),s=v.scale||1;
 const roof=sect?(rich?0x9c7130:0x315b70):(rich?0x315b70:0x9e4937),count=v.buildings||4;
 for(let i=0;i<count;i++){
  const main=i===0,x=cx+((i%3)-1)*11*s,z=cz-Math.floor(i/3)*10*s,w=(main?8:5.4)*s,h=(main?5:3.4)*s;
  cube(host,rich?0xd6c59a:0x9b927b,w,h,w*.7,x,h/2,z);cone(host,roof,w*.75,h*.6,x,h*1.3,z,4).rotation.y=Math.PI/4;
  cube(host,0x493020,w*.2,h*.55,.15,x,h*.28,z+w*.36);a.colliders.push({x,z,r:w*.55});
 }
 label(host,v.name,cx,11*s,cz,13);cube(host,0xb7a17b,4,.08,18,cx,.05,cz+12);
 v.profession.forEach((job,i)=>{
  const ang=i/v.profession.length*Math.PI*2,x=cx+Math.cos(ang)*8,z=cz+13+Math.sin(ang)*5;
  const n={job,town:v.name,kind:v.kind,wealth:v.wealth};
  const t=addPerson(a,x,z,job,sect?0x3f5f8a:rich?0x8a4a3a:0x6b6a4a,3.2,(SHOPJOBS.includes(job)?'光顾':'交谈')+' · '+job,()=>talkNPC(n));
  t.walk={hx:x,hz:z,phase:i*1.7};
 });
}

// ───────── 野外区域 ─────────
const inZone=(z,x,y)=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h;
const zoneOf=(x,y)=>zones.find(z=>inZone(z,x,y))||zones.reduce((b,z)=>Math.hypot(x-z.x-z.w/2,y-z.y-z.h/2)<Math.hypot(x-b.x-b.w/2,y-b.y-b.h/2)?z:b);
// [名称,原地图x,原地图y,生命,伤害,颜色,首领]
const MOBS=[['小妖兵',570,360,65,9,0xd1a64e],['石甲妖',820,610,115,12,0x8b9a80],['夜叉',1450,730,145,14,0x4c6e8b],['海妖',2860,420,190,17,0x2ca6b0],['海妖',3200,1320,210,18,0x257b9a],['火焰巨妖',2200,1300,220,20,0xe85a27],['哥斯拉',3000,1950,650,28,0x347c64,1],['金刚',2600,2250,580,25,0x72513a,1],['铁扇公主',1780,1050,420,24,0xb52e45,1],['山精',690,520,45,8,0x7fc16b],['蜘蛛精',1120,300,65,11,0xb18ad5],['蜘蛛精',1370,490,65,11,0xb18ad5],['白骨精',1880,330,100,13,0xded6d1],['白骨精',2140,500,100,13,0xded6d1],['火焰小妖',1850,900,75,12,0xe47a35],['火焰小妖',2150,1050,75,12,0xe47a35],['牛魔王',1900,1500,950,30,0xb74b43,1],['巨魔',3450,2350,1800,34,0x49604b,1],['巨魔',3900,2750,1500,30,0x53654a,1],['帝王铠甲',4200,2920,2600,42,0x6f7890,1],['岩甲巨兽',3650,900,420,20,0x887d68],['毒雾妖',4050,1300,360,19,0x6d9b55],['深海魔将',4250,600,520,24,0x287e91,1],['东海龙王',3120,340,1100,28,0x237b9b,1],['珊瑚守卫',2910,560,260,16,0xd66b73],['深海夜叉',3330,620,390,21,0x236f91],['玄甲海龟',3440,300,760,25,0x397f78,1],['云岭守卫',5100,420,620,24,0x91b8c4,1],['玄冰巨兽',5500,1650,980,29,0x8dc6dc,1],['雷鸣石将',5100,2750,1150,32,0x77728f,1],['竹林妖王',820,4050,1050,30,0x4c9865,1],['赤岩巨蝎',2250,4050,900,28,0xbb7044,1],['沉船幽将',3750,4050,1200,31,0x347d88,1],['天宫镇殿将',5250,4100,1600,36,0xb49a68,1]];
const CHESTS=[[260,330],[520,1120],[1260,1010],[1600,1500],[2100,700],[2520,1250],[620,2200],[1160,2200],[1710,2200],[2100,2480],[2600,2500],[3850,2350],[4400,2900],[600,3500],[1400,3800],[2900,3800],[3500,3800],[4400,3800]].map((p,i)=>[...p,['珍珠','龙鳞','珊瑚','灵石'][i%4],false])
 .concat([[2860,300,'珍珠'],[3260,500,'龙鳞'],[3380,710,'龙珠'],[2940,700,'珊瑚'],[5000,500,'仙云宝匣'],[5500,1550,'冰晶宝匣'],[5100,2750,'雷纹宝匣'],[750,3900,'竹海宝匣'],[2250,3900,'赤岩宝匣'],[3750,3900,'沉船宝匣'],[5250,3900,'天宫宝匣']].map(c=>[...c,true]));
// [地点,原地图x,原地图y]
const GATES=[['白骨洞巢穴',1900,330],['牛魔王巢穴',1900,1500],['哥斯拉巢穴',3000,1950],['金刚巢穴',2600,2250],['铁扇公主芭蕉洞',2100,1100],['东海龙宫',3100,360],['摩神塔',5200,3550],['九重天庭',5750,250],['幽冥地府',2850,4200]];

function baseArea(name,color,sky,w,d,indoor){
 const scene=new THREE.Scene();scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,50,190);
 scene.add(new THREE.HemisphereLight(0xe4efff,0x443522,indoor?2:1.7));const sun=new THREE.DirectionalLight(0xffe4b8,indoor?1:2);sun.position.set(-30,60,30);scene.add(sun);
 const ground=shape(scene,new THREE.PlaneGeometry(w,d),new THREE.Color(color).getHex(),0,0,0);ground.rotation.x=-Math.PI/2;
 return {name,scene,indoor,hw:w/2-2,hd:d/2-2,colliders:[],enemies:[],things:[],spawn:[0,d/2-8],tick:null};
}
const rand=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function scatter(a,name,color,count){
 const r=rand([...name].reduce((s,c)=>s+c.charCodeAt(0),7));
 const kind=/雪|冰/.test(name)?'ice':/火|赤|荒/.test(name)?'rock':/海|潭|湾|岛/.test(name)?'coral':/林|竹|山$|森/.test(name)?'tree':'rock';
 for(let i=0;i<count;i++){const x=(r()-.5)*a.hw*1.9,z=(r()-.5)*a.hd*1.9;
  if(a.things.some(t=>Math.hypot(t.x-x,t.z-z)<6)||a.colliders.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+3)||Math.hypot(x-a.spawn[0],z-a.spawn[1])<8)continue;
  const s=.7+r()*1.1;
  if(kind==='tree'){shape(a.scene,new THREE.CylinderGeometry(.3,.45,3*s,6),0x4b3322,x,1.5*s,z);ball(a.scene,/桃/.test(name)?0xd9849c:0x3f7a48,1.7*s,x,3.7*s,z)}
  else if(kind==='ice')cone(a.scene,0xcfeaf5,.9*s,4*s,x,2*s,z,5);
  else if(kind==='coral'){for(let k=0;k<3;k++)cone(a.scene,0xd9776a,.25*s,2.4*s,x+k-1,1.2*s,z,6).rotation.z=(k-1)*.35}
  else shape(a.scene,new THREE.DodecahedronGeometry(1.5*s,0),/火|赤/.test(name)?0x8a4632:0x66706a,x,.8*s,z);
  a.colliders.push({x,z,r:1.1*s});
 }
}
function buildZone(zn){
 const a=baseArea(zn.name,zn.color,0x8fb2c4,zn.w*SCALE+24,zn.h*SCALE+24);
 const local=(x,y)=>[Math.max(-a.hw+6,Math.min(a.hw-6,(x-zn.x-zn.w/2)*SCALE)),Math.max(-a.hd+6,Math.min(a.hd-12,(y-zn.y-zn.h/2)*SCALE))];
 for(const v of settlements)if(zoneOf(v.x,v.y)===zn)buildTown(a,v,...local(v.x,v.y));
 // 名字与区域相同的出入口（白骨洞等）也放在本区域
 for(const [dest,x,y] of GATES)if(zoneOf(x,y)===zn){const p=local(x,y);addDoor(a,p[0],p[1],dest);a.colliders.push({x:p[0],z:p[1]-2.5,r:1})}
 CHESTS.forEach(([x,y,loot,rare],i)=>{if(zoneOf(x,y)===zn){const p=local(x,y);addChest(a,p[0]+3,p[1],'c'+i,{[loot]:1,金币:rare?25:8},rare)}});
 MOBS.forEach(([n,x,y,hp,dmg,color,boss],i)=>{if(zoneOf(x,y)===zn){const p=local(x,y);addEnemy(a,n,p[0],p[1]-3,hp,dmg,color,!!boss,'m'+i)}});
 scatter(a,zn.name,zn.color,Math.round(zn.w*zn.h/14000));
 return a;
}

// ───────── 特殊地图 ─────────
const SPECIAL={
 水帘洞(){
  const a=baseArea('水帘洞','#3e4a48',0x0d1a22,80,56,true);a.spawn=[-28,8];
  cube(a.scene,0x8cd9ee,.4,12,14,-40,6,8,true);
  for(let i=0;i<14;i++)cone(a.scene,0x59636a,2.5,7,-36+i*5.6,3,-26,6);
  addPerson(a,-16,-6,'猴小兵',0x9b6849,4,'与猴小兵交谈',()=>talk('猴小兵',['大王回来啦！瀑布后面就是水帘洞。我们已经备好桃子和清水！','大王，水帘洞是我们的家！洞里有石床、果盘和兵器架。']));
  addPerson(a,-6,-10,'老猴长老',0x7a6a5a,4,'与老猴长老交谈',()=>talk('老猴长老',['洞里妖气未散，深处那几个妖怪要当心。','若受了重伤，回洞里歇一歇便好。']));
  cube(a.scene,0x8c8371,4,1,3,-22,.5,14);ball(a.scene,0xf08a72,.6,-22,1.5,14);a.colliders.push({x:-22,z:14,r:2});
  addChest(a,-22,11,'cavePeach',{桃子:2},false,false);addChest(a,8,-18,'caveArmor',{装备:1},false,false);
  addEnemy(a,'水帘洞小妖',6,2,90,8,0x6e9b63,false,'caveA');addEnemy(a,'洞穴石妖',18,10,160,12,0x87958b,false,'caveB');addEnemy(a,'守洞妖将',28,-6,260,17,0xa45b45,true,'caveC');
  addDoor(a,-34,8,'花果山');return a;
 },
 铁扇公主芭蕉洞(){
  const a=baseArea('铁扇公主芭蕉洞','#6a3a2c',0x2a0f0a,70,52,true);a.spawn=[-26,14];
  for(let i=0;i<5;i++){shape(a.scene,new THREE.CircleGeometry(3,20),0xf05b27,-20+i*11,.06,-8+(i%2)*9,true).rotation.x=-Math.PI/2}
  a.tick=()=>{for(let i=0;i<5;i++)if(Math.hypot(avatar.position.x-(-20+i*11),avatar.position.z-(-8+(i%2)*9))<3&&!ctx.isFlying()&&avatar.position.y<.5)damagePlayer(7,'岩浆灼伤！快离开！')};
  addPerson(a,-8,12,'洞府侍女',0x8a3a6a,4,'与洞府侍女交谈',()=>talk('洞府侍女',['铁扇公主的芭蕉扇藏在内殿。小心岩浆和热风！']));
  addEnemy(a,'铁扇公主',18,-14,420,24,0xb52e45,true,'fan');
  addDoor(a,28,18,'火焰山');return a;
 },
 东海龙宫(){
  const a=baseArea('东海龙宫','#1d5a72',0x08344a,80,60,true);a.spawn=[-28,18];
  for(const x of [-24,-8,8,24])for(const z of [-20,4]){shape(a.scene,new THREE.CylinderGeometry(1,1.2,10,10),0xd66b73,x,5,z);ball(a.scene,0xf4e9d2,1.1,x,10.5,z,true);a.colliders.push({x,z,r:1.3})}
  addChest(a,-18,12,'palacePearl',{珍珠:2,金币:20},false,false);addChest(a,18,12,'palaceScale',{龙鳞:1,龙珠:1},false,false);
  addPerson(a,0,4,'东海龙王',0x237b9b,4.5,'与龙王交易',()=>openWin('东海龙王',b=>{el(b,'p','支付 20 金币，可换取龙宫法宝和灵石。当前金币 '+P.coins);
   btn(b,'成交',()=>{coins(-20);give('法宝');give('灵石');save();closeWin();msg('交易成功！获得龙宫法宝和灵石！')},P.coins<20)}));
  addEnemy(a,'龙宫巡海兵',12,-8,230,15,0x3c9ca8,false,'palaceA');addEnemy(a,'龙宫守门将',20,-18,520,24,0x246d8d,true,'palaceB');
  addDoor(a,30,22,'东海龙宫外海');return a;
 },
 摩神塔(){
  const a=baseArea('摩神塔','#6d6657',0x243050,80,80,true);a.spawn=[0,26];
  shape(a.scene,new THREE.CylinderGeometry(24,26,.3,40),0x9b927b,0,.1,0);
  for(let i=0;i<12;i++){const g=i*Math.PI/6;shape(a.scene,new THREE.CylinderGeometry(.8,1,14,8),0xc59a3a,Math.cos(g)*32,7,Math.sin(g)*32)}
  addPerson(a,0,16,'擂台司仪',0x6a3a8a,4,'开始挑战',()=>{
   if(tower.stage){msg('本关挑战尚未结束，击败当前所有对手即可进入下一关。');return}
   const key=Math.floor(Date.now()/86400000),names=Array.from({length:12},(_,i)=>towerVisitorNames[(key*7+i*5)%towerVisitorNames.length]);
   openWin('摩神塔',b=>{el(b,'p','今日报名的修行者：'+names.join('、'));el(b,'p','三关：巨灵神、一千天兵、关羽。中途离开或倒下需从第一关重来。');btn(b,'开始第一关',()=>{closeWin();stage(1)})});
  });
  addDoor(a,30,30,'天宫遗址');return a;
 },
 九重天庭(){
  const a=baseArea('九重天庭','#e7e0ca',0x78c8ef,70,60);
  cube(a.scene,0xc69d52,18,8,8,0,4,-20);cone(a.scene,0xe9d7a6,15,6,0,11,-20,4).rotation.y=Math.PI/4;cube(a.scene,0xb44b38,4,5,.3,0,2.5,-15.9);a.colliders.push({x:0,z:-20,r:10});
  for(let i=0;i<24;i++){const g=i*Math.PI/12;ball(a.scene,0xffffff,4,Math.cos(g)*38,-1,Math.sin(g)*32).scale.y=.45}
  addDoor(a,-24,20,'仙云群峰');return a;
 },
 幽冥地府(){
  const a=baseArea('幽冥地府','#3a2a33',0x100b12,70,60,true);
  cube(a.scene,0xf05b27,70,.1,8,0,.06,-8,true);cube(a.scene,0x70605b,10,.4,9,0,.2,-8);
  cube(a.scene,0xb7a18a,16,9,5,0,4.5,-22);cube(a.scene,0x392a31,6,6,.3,0,3,-19.4);a.colliders.push({x:0,z:-22,r:8.5});
  a.tick=()=>{const p=avatar.position;if(Math.abs(p.z+8)<3.5&&Math.abs(p.x)>5&&!ctx.isFlying()&&p.y<.5)damagePlayer(7,'忘川烈焰灼人！走石桥。')};
  addDoor(a,-24,20,'沉船海湾');return a;
 }
};
for(const name of ['白骨洞巢穴','牛魔王巢穴','哥斯拉巢穴','金刚巢穴'])SPECIAL[name]=()=>{
 const a=baseArea(name,'#4a4038',0x0f0c0a,84,60,true);a.spawn=[-32,18];
 for(let i=0;i<16;i++)cone(a.scene,0x5b5048,3,9,-40+i*5.4,4,-29,6);
 addChest(a,16,-6,name+'宝箱',{[name.length%2?'法宝':'灵石']:1,金币:5},false);
 addEnemy(a,'巢穴巡逻妖',-6,-4,120,10,0x8e704c,false,name+'1');addEnemy(a,'巢穴石魔',8,8,210,14,0x777d82,false,name+'2');addEnemy(a,'巢穴守将',20,-10,380,18,0x9a3f36,true,name+'3');
 addDoor(a,34,20,zoneOf(...GATES.find(g=>g[0]===name).slice(1)).name);return a;
};
function getArea(name){
 if(!areas[name]){const zn=zones.find(z=>z.name===name);areas[name]=SPECIAL[name]?SPECIAL[name]():buildZone(zn)}
 return areas[name];
}
function travel(name){
 if(tower.stage&&name!=='摩神塔')resetTower();
 fx.splice(0).forEach(f=>f.m.removeFromParent());
 cur=name==='花果山'?null:getArea(name);S.area=name;
 (cur?cur.scene:mainScene).add(avatar);
 const [x,z]=cur?cur.spawn:[0,8];avatar.position.set(x,groundAt(cur,x,z),z);
 for(const e of cur?cur.enemies:mainEnemies)if(e.alive){e.x=e.home[0];e.z=e.home[1];e.cool=1.5}
 ctx.resetView();closeWin();save();hud();msg('抵达 · '+name);
}

// ───────── 摩神塔三关 ─────────
const tower={stage:0,wave:[],done:0,warriors:false,guan:null,nextSlash:0};
function towerFoe(name,x,z,hp,dmg,color,boss){return addEnemy(getArea('摩神塔'),name,x,z,hp,dmg,color,boss)}
function clearTowerFoes(){
 const a=areas.摩神塔;if(!a)return;
 for(const e of a.enemies)a.scene.remove(e.model,e.tag,e.bar);a.enemies.length=0;
}
function resetTower(){clearTowerFoes();tower.stage=0;tower.wave=[];tower.done=0;tower.warriors=false;tower.guan=null}
function spawnWave(){
 clearTowerFoes();const amount=Math.min(25,1000-tower.done);
 tower.wave=Array.from({length:amount},(_,i)=>{const g=i/amount*Math.PI*2,r=14+(i%3)*3;return towerFoe('天兵',Math.cos(g)*r,Math.sin(g)*r,24,5,0xb9c9d8,false)});
 msg('第二关：第 '+(tower.done+1)+' 至 '+(tower.done+amount)+' 名天兵登台！');
}
function stage(n){
 clearTowerFoes();tower.stage=n;P.hp=Math.min(P.maxHp,P.hp+35);
 if(n===1){towerFoe('巨灵神',0,-8,360,18,0x9b8b78,true);msg('第一关：巨灵神登台！胜利可得巨斧与巨银战装。')}
 if(n===2){tower.done=0;spawnWave()}
 if(n===3){tower.warriors=false;tower.nextSlash=performance.now()+3500;tower.guan=towerFoe('关羽',0,-8,760,20,0x26764d,true);msg('第三关：关羽镇守擂台！留意青龙斩。')}
}
function updateTower(now){
 const a=areas.摩神塔;if(!tower.stage||cur!==a)return;
 if(tower.stage===1&&a.enemies.every(e=>!e.alive)){
  for(const k of ['巨斧','巨银战装','天灵盔·赤红','赤红手套'])give(k);save();stage(2);msg('第一关通关！获得巨斧、巨银战装、天灵盔·赤红和赤红手套。');
 }else if(tower.stage===2&&tower.wave.every(e=>!e.alive)){
  tower.done+=tower.wave.length;
  if(tower.done>=1000){coins(3000);give('普通金甲',10);save();stage(3);msg('第二关通关！获得3000金币和10副普通金甲。')}else spawnWave();
 }else if(tower.stage===3){
  const g=tower.guan;
  if(g.alive&&!tower.warriors&&g.hp<=g.maxHp*.2){tower.warriors=true;
   for(let i=0;i<20;i++){const t=i/20*Math.PI*2;towerFoe('铠甲战士',g.x+Math.cos(t)*14,g.z+Math.sin(t)*11,48,8,0x9babb9,false)}
   msg('关羽生命降至20%！召来20位铠甲战士助阵！')}
  if(g.alive&&now>=tower.nextSlash){tower.nextSlash=now+5200;burst(g.x,1.5,g.z,14,0x4ce0a0);
   if(Math.hypot(avatar.position.x-g.x,avatar.position.z-g.z)<16&&!ctx.isFlying())damagePlayer(20,'关羽施展青龙斩！')}
  if(!g.alive&&a.enemies.every(e=>!e.alive)){
   give('精良金甲',5);for(const k of ['青龙偃月刀','关圣天甲','关天盔','天云靴'])give(k);give('灵石',800);recalcHp(true);save();
   resetTower();msg('摩神塔三关通关！获得5件精良金甲、青龙偃月刀、关圣天甲、关天盔、天云靴和800灵石！');
  }
 }
}

// ───────── 背包 ─────────
const preview={active:false,rx:0,drag:null};
const canvas=document.createElement('canvas');canvas.id='rpgpreview';
let pr,ps,pc,proot;
function itemModel(name){
 const g=new THREE.Group(),gold=0xdca63d;
 if(name==='桃子'){ball(g,0xe96855,.9,0,0,0).scale.y=1.15;ball(g,0x75b94c,.35,.35,1.05,0).scale.set(1,.35,.6)}
 else if(name==='草药'){for(let i=0;i<5;i++)cone(g,i%2?0x75b94c:0x3e9a53,.18,1.8,Math.cos(i*1.26)*.35,0,Math.sin(i*1.26)*.35).rotation.z=Math.cos(i*1.26)*-.4}
 else if(/币|石$/.test(name)){if(/石/.test(name))shape(g,new THREE.OctahedronGeometry(1),/仙/.test(name)?gold:0x59b9ec,0,0,0);else shape(g,new THREE.CylinderGeometry(1,1,.22,28),{铜币:0x9b6032,银币:0xb8c9d4}[name]||gold,0,0,0).rotation.x=Math.PI/2}
 else if(/珠/.test(name))ball(g,name==='龙珠'?0x27a98d:0xf4e9d2,.9,0,0,0);
 else if(name==='珊瑚')for(let i=-1;i<2;i++)cone(g,0xe77b61,.22,2,i*.55,0,0).rotation.z=-i*.4;
 else if(name==='龙鳞')shape(g,new THREE.ConeGeometry(.9,1.8,4),0x27a98d,0,0,0).scale.z=.25;
 else if(/刀|斧|法宝/.test(name)){shape(g,new THREE.CylinderGeometry(.09,.09,2.6,8),0x543a2a,0,0,0);
  if(name==='法宝')ball(g,gold,.35,0,1.3,0);else cube(g,/青龙/.test(name)?0x3e9a73:0xb8c9d4,.9,/斧/.test(name)?.7:1.1,.12,.4,.95,0)}
 else if(/盔|头/.test(name)){ball(g,/赤/.test(name)?0xb8322c:gold,.9,0,0,0).scale.y=.7;for(const s of [-1,1])cone(g,0xffd66b,.18,.9,s*.65,.7,0)}
 else if(/手套|护腕/.test(name))for(const s of [-1,1])shape(g,new THREE.CylinderGeometry(.4,.3,1.1,12),/赤/.test(name)?0xb8322c:0x596b80,s*.55,0,0);
 else if(/靴/.test(name))for(const s of [-1,1]){cube(g,0x4b8fb0,.6,1,.6,s*.5,.2,0);cube(g,0x8ce8ed,.62,.35,1,s*.5,-.45,.2)}
 else{const c=/帝王|银/.test(name)?0x596b80:/关圣/.test(name)?0x2a8a6a:0x9b6032;cube(g,c,1.4,1.7,.45,0,0,0);for(const s of [-1,1])ball(g,c,.45,s*.9,.65,0);ball(g,gold,.22,0,.15,.3)}
 return g;
}
function showPreview(name){
 try{
  if(!pr){pr=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});pr.setSize(320,190,false);ps=new THREE.Scene();pc=new THREE.PerspectiveCamera(40,320/190,.1,50);pc.position.set(0,1,6);pc.lookAt(0,0,0);
   ps.add(new THREE.HemisphereLight(0xffffff,0x332211,2.2));const l=new THREE.DirectionalLight(0xffe0a0,2);l.position.set(3,4,5);ps.add(l)}
  if(proot)ps.remove(proot);proot=itemModel(name);ps.add(proot);preview.active=true;preview.rx=0;
  canvas.style.objectFit='contain';pr.render(ps,pc);
 }catch(_){preview.active=false}
}
canvas.onpointerdown=e=>{preview.drag=e.clientX;canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(preview.drag!=null&&proot){proot.rotation.y+=(e.clientX-preview.drag)*.012;preview.drag=e.clientX;pr.render(ps,pc)}};
canvas.onpointerup=canvas.onpointercancel=()=>preview.drag=null;
let selected=null,tab='origin';
function bag(){
 openWin('🎒 大圣的珍藏背包',b=>{
  el(b,'p',[['头部','head'],['身体','body'],['手部','hands'],['脚部','feet']].map(([n,s])=>{const k=SLOTS[s].find(k=>eq[k]);return n+'：'+(k?KEY_NAME[k]||k:'未穿戴')}).join('　'));
  const owned=Object.keys(inv).filter(n=>inv[n]>0);
  if(!owned.includes(selected))selected=owned[0]||null;
  const list=el(b,'div');
  for(const n of owned)btn(list,`${artifactInfo[n]?.icon||'🎁'} ${n} × ${inv[n]}`,()=>{selected=n;tab='origin';bag()}).classList.toggle('sel',n===selected);
  if(selected){
   b.appendChild(canvas);showPreview(selected);
   const info=artifactInfo[selected]||{origin:'这件物品的来历尚未被记载。',use:'暂时没有发现特殊用途。'};
   const tabs=el(b,'div');for(const [k,n] of [['origin','来历'],['use','用途']])btn(tabs,n,()=>{tab=k;bag()}).classList.toggle('sel',tab===k);
   el(b,'p',info[tab]);itemActions(el(b,'div'),selected);
  }
  btn(el(b,'div'),'💾 保存进度',()=>msg(save()?'存档成功！':'保存失败：浏览器存储不可用。'));
 });
}
function itemActions(box2,name){
 const done=text=>{recalcHp(false);refreshWear();hud();save();bag();msg(text)};
 const key=ITEM_KEY[name]||(slotOf(name)?name:null);
 if(key){
  if(eq[key])btn(box2,'卸下',()=>{delete eq[key];done('已卸下'+(KEY_NAME[key]||key))});
  else btn(box2,'穿戴',()=>{SLOTS[slotOf(key)].forEach(k=>delete eq[k]);eq[key]=true;done((KEY_NAME[key]||key)+'已穿戴！')});
 }else if(name==='桃子'||name==='草药'){
  const heal=name==='桃子'?25:45;
  btn(box2,'食用（+'+heal+'生命）',()=>{give(name,-1);P.hp=Math.min(P.maxHp,P.hp+heal);done('生命恢复！')},P.hp>=P.maxHp);
  btn(box2,'出售（5金币）',()=>{give(name,-1);coins(5);done('出售成功！')});
 }else if(name==='金币'){
  for(const [n,c] of [['桃子',10],['草药',15]])btn(box2,`购买${n}（${c}金币）`,()=>{coins(-c);give(n);done('购买成功！')},P.coins<c);
 }else if(['珍珠','龙鳞','龙珠','珊瑚','法宝'].includes(name)){
  const v=name==='龙珠'?50:name==='龙鳞'?25:12;btn(box2,`出售（${v}金币）`,()=>{give(name,-1);coins(v);done('宝物已兑换金币！')});
 }
}

// ───────── 舆图 ─────────
function map(){
 openWin('舆图 · 筋斗云',b=>{
  el(b,'p','当前位置：'+S.area+'。洞穴、龙宫、摩神塔、天庭、地府从对应区域的门进入。');
  for(const n of ['花果山','水帘洞',...zones.map(z=>z.name).filter(n=>n!=='花果山')])btn(b,n,()=>travel(n)).classList.toggle('sel',n===S.area);
 });
}

// ───────── 花果山主场景内容 ─────────
{
 const at=(x,z)=>freeSpot(x,z);
 addDoor(null,...at(-14,12),'水帘洞',0x8cd9ee);
 let p=at(14,14);addPerson(null,p[0],p[1],'土地公公',0x8a6a3a,4,'与土地公公交谈',()=>talk('土地公公',[...godLines[0],'打开「舆图」，便可驾筋斗云去往各处地界。']));
 p=at(26,30);addChest(null,p[0],p[1],'homeChest',{桃子:1,金币:15},false,false);
 [['小妖兵',20,36,65,9,0xd1a64e],['山精',-34,26,45,8,0x7fc16b],['石甲妖',38,-8,115,12,0x8b9a80]].forEach(([n,x,z,hp,d,c],i)=>{const q=at(x,z);addEnemy(null,n,q[0],q[1],hp,d,c,false,'h'+i)});
}

// ───────── 操作接入 ─────────
const nearest=()=>{const p=avatar.position;return things().filter(t=>Math.hypot(t.x-p.x,t.z-p.z)<t.r).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]};
function interact(){if(ctx.isPaused())return;const t=nearest();if(t)t.act();else msg('附近没有可以拾取或交谈的对象。')}
document.getElementById('ractbtn').onclick=interact;
document.getElementById('rmapbtn').onclick=map;
document.getElementById('bagbtn').onclick=bag;
document.getElementById('skillbtn').onclick=skill;
addEventListener('keydown',e=>{if(e.repeat)return;const k=e.key.toLowerCase();if(k==='e'||k==='f')interact();if(k==='k')skill();if(k==='b')win.style.display==='flex'?closeWin():bag();if(k==='m'&&!ctx.isPaused())map();if(e.key==='Escape'&&win.style.display==='flex')closeWin()});

// 存档所在区域恢复
recalcHp(false);if(P.hp<=0)P.hp=P.maxHp;refreshWear();
if(S.area==='摩神塔')S.area='天宫遗址';
if(S.area!=='花果山'){try{travel(S.area)}catch(err){console.warn('无法恢复区域',err);travel('花果山')}}
hud();
let hudTimer=0,saveTimer=0,hintThing=null;
const weapon=avatar.userData.weaponPivot;

return {
 get area(){return cur},
 update(dt,now,attacking){
  if(attacking)attack(now);
  const big=now<giant?3:1;weapon.scale.setScalar(big);
  updateEnemies(dt,now);updateTower(now);cur?.tick?.();
  for(const t of things())if(t.walk&&t.model){const w=t.walk;w.phase+=dt*.35;t.x=w.hx+Math.sin(w.phase)*1.6;t.z=w.hz+Math.cos(w.phase*.8)*1.2;t.model.position.set(t.x,0,t.z)}
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t+=dt;f.m.scale.setScalar(1+f.t*1.6);f.m.material.opacity=Math.max(0,1-f.t*2.2);if(f.t>.45){f.m.removeFromParent();f.m.geometry.dispose();f.m.material.dispose();fx.splice(i,1)}}
  const t=nearest();if(t!==hintThing){hintThing=t;if(t)msg(t.hint+'（拾/谈 或 E 键）')}
  if((hudTimer+=dt)>.15){hudTimer=0;hud()}
  if((saveTimer+=dt)>10){saveTimer=0;save()}
 },
 // 供测试与调试
 debug:{S,travel,interact,skill,bag,map,save,get area(){return cur},get enemies(){return liveEnemies()},things,tower,stage,getArea,zones}
};
}
