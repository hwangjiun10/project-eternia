import * as THREE from 'three';
import { extractPartner } from './reference-sheet.js';
import {
  ARENA_RULES, ELEMENTS, calculateDamage, canRespawn,
  spendEnergy, restoreHealth, nextHand
} from './arena-rules.js';

const $ = (id) => document.getElementById(id);
const PARTNERS = [
  {id:'ashcat',name:'잿냥이',element:'fire',icon:'🔥',role:'근접 돌파',art:'ashcat'},
  {id:'emberbird',name:'화관조',element:'fire',icon:'🔥',role:'원거리 지원',art:'emberbird'},
  {id:'magma',name:'용암갑수',element:'fire',icon:'🔥',role:'방어 수호',art:'magma'},
  {id:'droplet',name:'물방울물범',element:'water',icon:'💧',role:'회복 지원',art:'droplet'},
  {id:'coralserpent',name:'산호뱀',element:'water',icon:'💧',role:'연속 공격',art:'coralserpent'},
  {id:'mistjelly',name:'안개해파리',element:'water',icon:'💧',role:'둔화 제어',art:'mistjelly'},
  {id:'mossdeer',name:'이끼사슴',element:'grass',icon:'🌿',role:'회복 수호',art:'mossdeer'},
  {id:'flowerowl',name:'꽃부엉이',element:'grass',icon:'🌿',role:'원거리 지원',art:'flowerowl'},
  {id:'mushroom',name:'버섯수호자',element:'grass',icon:'🌿',role:'소환 방어',art:'mushroom'},
  {id:'rockboar',name:'바위멧돼지',element:'earth',icon:'🪨',role:'돌진 공격',art:'rockboar'},
  {id:'claygolem',name:'점토골렘',element:'earth',icon:'🪨',role:'중장 방어',art:'claygolem'},
  {id:'crystalfox',name:'수정여우',element:'earth',icon:'🪨',role:'마법 지원',art:'crystalfox'}
];
const COUNTER = {fire:'water',water:'earth',earth:'grass',grass:'fire'};
const COUNTER_PARTNER = {fire:'droplet',water:'rockboar',earth:'mossdeer',grass:'ashcat'};
const CARD_DEFS = [
  {id:'bolt',cost:2,icon:'✦',color:'#ff9a61',glow:'rgba(255,128,79,.35)',kind:'enemy',titles:{fire:'화염 탄환',water:'물의 창',grass:'가시 화살',earth:'암석 탄환'},desc:'적 파트너 단일 피해'},
  {id:'shield',cost:2,icon:'⬡',color:'#7bded6',glow:'rgba(90,220,207,.32)',kind:'ally',titles:{fire:'잿불 방패',water:'물방울 방패',grass:'나무껍질 방패',earth:'암석 방패'},desc:'4초간 받는 피해 감소'},
  {id:'heal',cost:3,icon:'✚',color:'#9de8a5',glow:'rgba(121,222,143,.3)',kind:'ally',titles:{fire:'온기의 불씨',water:'회복의 파도',grass:'생명의 꽃',earth:'대지의 숨결'},desc:'파트너 체력 회복'},
  {id:'snare',cost:2,icon:'❋',color:'#c1a1ff',glow:'rgba(179,137,255,.35)',kind:'enemy',titles:{fire:'재의 속박',water:'빙결 안개',grass:'덩굴 속박',earth:'모래 함정'},desc:'적 파트너 이동 둔화'},
  {id:'scout',cost:3,icon:'♢',color:'#ffd28a',glow:'rgba(250,202,115,.32)',kind:'place',titles:{fire:'불씨 정찰병',water:'물결 정령',grass:'새싹 정령',earth:'자갈 골렘'},desc:'아군 보조 유닛 소환'},
  {id:'burst',cost:4,icon:'✹',color:'#ffcb83',glow:'rgba(255,165,87,.4)',kind:'enemy',titles:{fire:'태양 폭발',water:'해일 충격',grass:'뿌리 폭풍',earth:'대지진'},desc:'강력한 파트너 공격'},
  {id:'overdrive',cost:3,icon:'➤',color:'#9bceff',glow:'rgba(103,175,255,.34)',kind:'ally',titles:{fire:'열풍 가속',water:'해류 가속',grass:'숲의 질주',earth:'대지 추진'},desc:'5초간 공격·이동 강화'},
  {id:'barrier',cost:4,icon:'▰',color:'#b9a2ff',glow:'rgba(157,131,255,.34)',kind:'place',titles:{fire:'용암 장벽',water:'산호 장벽',grass:'고목 장벽',earth:'화강암 장벽'},desc:'적 진격을 잠시 차단'}
];

let renderer, scene, camera, targetPlane, raycaster;
let playerCore, enemyCore, playerPartner, enemyPartner;
let supports = [], projectiles = [], barriers = [];
let elapsed = 0, timeLeft = ARENA_RULES.matchSeconds, overtime = false, overtimeLeft = ARENA_RULES.overtimeSeconds;
let playerEnergy = ARENA_RULES.startingEnergy, cpuEnergy = ARENA_RULES.startingEnergy;
let playerEnergyClock = 0, cpuEnergyClock = 0, cpuDecisionClock = 3, uiClock = 0;
let started = false, paused = false, selectedPlacement = null;
let hand = [], nextCardIndex = 4, deck = CARD_DEFS.map(card => card.id);
let toastTimer = 0, lastFrame = 0;
const textureLoader = new THREE.TextureLoader();
const clock = new THREE.Clock();
let partnerSheetImage = null;
const PARTNER_SPAWN_Z = 5.4;
const colorOf = (element) => new THREE.Color(ELEMENTS[element].color);

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = 2.1;
}
function partnerById(id) {
  return PARTNERS.find(partner => partner.id === id) || PARTNERS[0];
}
function enemyFor(partner) {
  return partnerById(COUNTER_PARTNER[partner.element] || 'droplet');
}
function makeMat(color, roughness, metalness, emissive) {
  return new THREE.MeshStandardMaterial({
    color: color,
    roughness: roughness === undefined ? .55 : roughness,
    metalness: metalness === undefined ? .18 : metalness,
    emissive: emissive || 0x000000,
    emissiveIntensity: emissive ? .28 : 0
  });
}
function addBox(parent, x, y, z, sx, sy, sz, material, bevel) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function createCrystal(x, z, color, scale) {
  const mat = new THREE.MeshStandardMaterial({color:color,metalness:.55,roughness:.19,emissive:color,emissiveIntensity:.42});
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(scale,0),mat);
  crystal.position.set(x,scale*.85,z);
  crystal.rotation.y = Math.PI/4;
  crystal.castShadow = true;
  scene.add(crystal);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(scale*.55,scale*.72,.25,6),makeMat(0x21414a,.34,.65));
  base.position.set(x,.12,z);
  base.castShadow = true;
  scene.add(base);
}
function buildArena() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07141d);
  scene.fog = new THREE.Fog(0x07141d, 28, 52);
  camera = new THREE.OrthographicCamera(-7,7,13,-13,.1,100);
  camera.position.set(0,27,13);
  camera.lookAt(0,0,0);

  scene.add(new THREE.HemisphereLight(0x9ee9e3,0x18212a,1.45));
  const key = new THREE.DirectionalLight(0xffe5bd,2.05);
  key.position.set(-8,18,9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left = -15;
  key.shadow.camera.right = 15;
  key.shadow.camera.top = 20;
  key.shadow.camera.bottom = -20;
  scene.add(key);
  const rim = new THREE.PointLight(0x39d8c5,2.2,30);
  rim.position.set(0,7,-2);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14,27),makeMat(0x152b35,.86,.12));
  floor.rotation.x = -Math.PI/2;
  floor.position.y = -.16;
  floor.receiveShadow = true;
  scene.add(floor);

  const tileGeo = new THREE.BoxGeometry(.9,.16,.9);
  const tileMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.62,metalness:.15});
  const count = 12*24;
  const tiles = new THREE.InstancedMesh(tileGeo,tileMat,count);
  const dummy = new THREE.Object3D();
  let index = 0;
  for(let row=0;row<24;row++){
    for(let col=0;col<12;col++){
      const x = (col-5.5)*.91;
      const z = (row-11.5)*.91;
      dummy.position.set(x,-.015,z);
      dummy.rotation.set(0,0,0);
      dummy.updateMatrix();
      tiles.setMatrixAt(index,dummy.matrix);
      let tone = ((row+col)%2===0)?0x29434b:0x203941;
      if(Math.abs(x)<2.28) tone = ((row+col)%2===0)?0x38545a:0x304a52;
      if(Math.abs(z)<.48) tone = ((col%2)===0)?0x496d6d:0x3b5d63;
      tiles.setColorAt(index,new THREE.Color(tone));
      index++;
    }
  }
  tiles.instanceMatrix.needsUpdate = true;
  if(tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  tiles.receiveShadow = true;
  scene.add(tiles);

  const borderMat = makeMat(0x1c726c,.34,.62,0x0a8279);
  const borderGlow = makeMat(0x49c9b5,.24,.5,0x1aa895);
  addBox(scene,-5.78,.22,0,.34,.62,22.7,borderMat);
  addBox(scene,5.78,.22,0,.34,.62,22.7,borderMat);
  addBox(scene,0,.22,-11.28,12,.62,.34,borderMat);
  addBox(scene,0,.22,11.28,12,.62,.34,borderMat);
  addBox(scene,-5.78,.57,0,.11,.1,22.7,borderGlow);
  addBox(scene,5.78,.57,0,.11,.1,22.7,borderGlow);

  const runeMat = new THREE.MeshStandardMaterial({color:0x55cbbb,emissive:0x1a9f91,emissiveIntensity:.65,transparent:true,opacity:.65});
  const rune = new THREE.Mesh(new THREE.TorusGeometry(1.4,.045,8,64),runeMat);
  rune.rotation.x = Math.PI/2;
  rune.position.set(0,.13,0);
  scene.add(rune);
  const innerRune = new THREE.Mesh(new THREE.TorusGeometry(.72,.025,6,48),runeMat);
  innerRune.rotation.x = Math.PI/2;
  innerRune.position.set(0,.14,0);
  scene.add(innerRune);

  for(let z=-9.5;z<=9.6;z+=3.8){
    createCrystal(-6.22,z,0x41b9a5,.62);
    createCrystal(6.22,z,0x41b9a5,.62);
  }
  createCrystal(-4.8,-11.7,0x54d3ba,.9);
  createCrystal(4.8,-11.7,0x54d3ba,.9);
  createCrystal(-4.8,11.7,0x54d3ba,.9);
  createCrystal(4.8,11.7,0x54d3ba,.9);

  playerCore = createCore('player',9.7,'fire');
  enemyCore = createCore('enemy',-9.7,'water');

  targetPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(11,22),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false,side:THREE.DoubleSide})
  );
  targetPlane.rotation.x = -Math.PI/2;
  targetPlane.position.y = .1;
  scene.add(targetPlane);
  raycaster = new THREE.Raycaster();
}
function createCore(team,z,element) {
  const root = new THREE.Group();
  root.position.set(0,0,z);
  scene.add(root);
  const tint = colorOf(element);
  const metal = makeMat(0x596b72,.31,.78);
  const gold = makeMat(0xe4c18b,.27,.76,0x65451d);
  const glow = new THREE.MeshStandardMaterial({color:tint,metalness:.48,roughness:.16,emissive:tint,emissiveIntensity:.8});
  const dark = makeMat(0x1a2d38,.34,.7);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.62,1.82,.48,10),metal);
  plinth.position.y=.28; plinth.castShadow=true; plinth.receiveShadow=true; root.add(plinth);
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.32,1.52,.24,10),dark);
  lower.position.y=.62; root.add(lower);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35,.105,10,48),gold);
  ring.rotation.x=Math.PI/2; ring.position.y=.77; root.add(ring);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(.83,1.02,1.12,8),metal);
  tower.position.y=1.27; tower.castShadow=true; root.add(tower);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.86,.085,8,36),gold);
  band.rotation.x=Math.PI/2; band.position.y=1.38; root.add(band);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.88,0),glow);
  crystal.position.y=2.2; crystal.scale.set(.86,1.35,.86); crystal.castShadow=true; root.add(crystal);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(.9,.055,8,32),glow);
  crown.rotation.x=Math.PI/2; crown.position.y=2.77; root.add(crown);
  for(let i=0;i<4;i++){
    const spike = new THREE.Mesh(new THREE.ConeGeometry(.19,.65,5),gold);
    const a=i*Math.PI/2+Math.PI/4;
    spike.position.set(Math.cos(a)*1.18,.86,Math.sin(a)*1.18);
    spike.rotation.z=Math.cos(a)*-.32;
    spike.rotation.x=Math.sin(a)*.32;
    root.add(spike);
  }
  const light = new THREE.PointLight(tint,2.5,7);
  light.position.y=2.1; root.add(light);
  return {team,element,group:root,hp:ARENA_RULES.coreHealth,maxHp:ARENA_RULES.coreHealth,missileClock:1.1,light};
}
function applyPartnerSheet(unit) {
  if(!partnerSheetImage||!unit)return false;
  try{
    const stage=Math.max(1,Math.min(5,Number(unit.stage)||1));
    const canvas=extractPartner(partnerSheetImage,unit.config.art,stage);
    if(!canvas||!canvas.width||!canvas.height)return false;
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    unit.sprite.material.map=texture;
    unit.sprite.material.needsUpdate=true;
    const height=4.6;
    unit.baseSpriteHeight=height;
    unit.baseSpriteWidth=THREE.MathUtils.clamp(height*canvas.width/Math.max(1,canvas.height),2.8,6.2);
    unit.sprite.scale.set(unit.baseSpriteWidth,height,1);
    unit.sprite.position.y=2.35;
    unit.sprite.frustumCulled=false;
    unit.sprite.visible=true;
    unit.fallback.visible=false;
    unit.usingCodexSheet=true;
    return true;
  }catch(error){
    console.warn('파트너 도감 이미지를 적용하지 못했습니다:',unit.config.id,error);
    return false;
  }
}
function loadPartnerSheet() {
  const image=new Image();
  image.decoding='async';
  image.onload=()=>{
    partnerSheetImage=image;
    [playerPartner,enemyPartner,...supports].filter(Boolean).forEach(unit=>applyPartnerSheet(unit));
    const status=$('artStatus');
    if(status)status.textContent='60개 파트너 원화 로딩 완료';
  };
  image.onerror=()=>{
    const status=$('artStatus');
    if(status)status.textContent='도감 원화 로딩 실패 · 기본 진화 이미지를 사용합니다.';
    console.warn('codex-sheet.avif를 불러오지 못했습니다. 기존 진화 SVG를 사용합니다.');
  };
  image.src=new URL('../assets/partners/codex-sheet.avif?art=second-codex-v1',import.meta.url).href;
}
function createUnit(config,team,z,stage=1) {
  const root = new THREE.Group();
  root.position.set(team==='player'?-0.45:0.45,0,z);
  root.visible=true;
  scene.add(root);
  const elementColor = colorOf(config.element);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.02,32),new THREE.MeshBasicMaterial({color:0x02080d,transparent:true,opacity:.5,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=.055; root.add(shadow);
  const aura = new THREE.Mesh(new THREE.TorusGeometry(1.12,.055,8,40),new THREE.MeshBasicMaterial({color:elementColor,transparent:true,opacity:.82}));
  aura.rotation.x=Math.PI/2; aura.position.y=.1; root.add(aura);
  const fallback = new THREE.Mesh(new THREE.SphereGeometry(.82,20,16),new THREE.MeshStandardMaterial({color:elementColor,roughness:.28,metalness:.22,emissive:elementColor,emissiveIntensity:.34}));
  fallback.position.y=1.25; fallback.scale.set(1.05,1.28,.82); root.add(fallback);
  const spriteMaterial = new THREE.SpriteMaterial({transparent:true,depthWrite:false,opacity:1});
  const sprite = new THREE.Sprite(spriteMaterial);
  sprite.position.y=2.35;
  sprite.scale.set(4.6,4.6,1);
  sprite.frustumCulled=false;
  sprite.visible=false;
  root.add(sprite);
  const unit={
    config,team,stage:Math.max(1,Math.min(5,Number(stage)||1)),element:config.element,group:root,sprite,aura,fallback,baseSpriteHeight:4.6,baseSpriteWidth:4.6,motion:'idle',attackPose:0,phaseOffset:team==='player'?0:Math.PI*.7,
    x:root.position.x,z:root.position.z,
    hp:ARENA_RULES.partnerHealth,maxHp:ARENA_RULES.partnerHealth,
    alive:true,hasBeenSummoned:true,respawnAt:0,attackClock:.8,coreClock:1.2,
    shieldUntil:0,slowUntil:0,boostUntil:0,blockedUntil:0,
    lastDamage:0,motion:'idle',attackPose:0,phaseOffset:team==='player'?0:Math.PI*.7,
    usingCodexSheet:false
  };
  textureLoader.load(new URL('../assets/partners/evolutions/'+config.art+'-stage-'+unit.stage+'.svg',import.meta.url).href,texture=>{
    if(unit.usingCodexSheet)return;
    texture.colorSpace=THREE.SRGBColorSpace;
    sprite.material.map=texture;
    sprite.material.needsUpdate=true;
    sprite.visible=true;
    fallback.visible=false;
    const height=4.6;unit.baseSpriteHeight=height;
    unit.baseSpriteWidth=THREE.MathUtils.clamp(height*texture.image.width/Math.max(1,texture.image.height),2.8,6.2);
    sprite.scale.set(unit.baseSpriteWidth,height,1);
    sprite.position.y=2.35;
  },undefined,()=>{fallback.visible=true;});
  applyPartnerSheet(unit);
  return unit;
}
function setUnitZ(unit,z) {
  unit.z=z;
  unit.group.position.z=z;
}
function removeGroup(group) {
  if(group && group.parent) group.parent.remove(group);
}
function setCoreElement(core,element) {
  core.element=element;
  const newColor=colorOf(element);
  core.light.color.copy(newColor);
}
function resetMatch() {
  if(playerPartner) removeGroup(playerPartner.group);
  if(enemyPartner) removeGroup(enemyPartner.group);
  supports.forEach(unit=>removeGroup(unit.group));
  projectiles.forEach(item=>removeGroup(item.mesh));
  barriers.forEach(item=>removeGroup(item.mesh));
  supports=[]; projectiles=[]; barriers=[];
  const playerConfig=partnerById($('partnerSelect').value);
  const enemyConfig=enemyFor(playerConfig);
  const selectedStage=Math.max(1,Math.min(5,Number($('partnerStageSelect')?.value)||1));
  playerPartner=createUnit(playerConfig,'player',PARTNER_SPAWN_Z,selectedStage);
  enemyPartner=createUnit(enemyConfig,'enemy',-PARTNER_SPAWN_Z,selectedStage);
  for(const unit of [playerPartner,enemyPartner]){
    unit.alive=false;
    unit.hasBeenSummoned=false;
    unit.group.visible=false;
    unit.respawnAt=0;
  }
  setCoreElement(playerCore,playerConfig.element);
  setCoreElement(enemyCore,enemyConfig.element);
  playerCore.hp=playerCore.maxHp=ARENA_RULES.coreHealth;
  enemyCore.hp=enemyCore.maxHp=ARENA_RULES.coreHealth;
  playerCore.missileClock=1.1; enemyCore.missileClock=1.5;
  elapsed=0; timeLeft=ARENA_RULES.matchSeconds; overtime=false; overtimeLeft=ARENA_RULES.overtimeSeconds;
  playerEnergy=ARENA_RULES.startingEnergy; cpuEnergy=ARENA_RULES.startingEnergy;
  playerEnergyClock=0; cpuEnergyClock=0; cpuDecisionClock=2.5; uiClock=0;
  selectedPlacement=null; paused=false;
  hand=deck.slice(0,4); nextCardIndex=4;
  started=false;
  $('playerName').textContent=playerConfig.name;
  $('playerElement').textContent=ELEMENTS[playerConfig.element].name;
  $('enemyName').textContent=enemyConfig.name;
  $('enemyElement').textContent=ELEMENTS[enemyConfig.element].name;
  $('partnerMini').textContent=playerConfig.icon;
  $('startPanel').classList.remove('hidden');
  $('endPanel').classList.add('hidden');
  $('arenaHint').textContent='파트너가 상대 거점을 향해 진격한다';
  renderCards();
  updateUI(true);
}
function startMatch() {
  resetMatch();
  started=true;
  $('startPanel').classList.add('hidden');
  showToast('파트너 카드의 소환 버튼을 눌러 출전시키세요.');
  $('matchPhase').textContent='LIVE BATTLE';
  updateUI(true);
}
function partnerDeath(unit) {
  if(!unit.alive) return;
  unit.alive=false;
  unit.respawnAt=elapsed+ARENA_RULES.partnerRespawnSeconds;
  unit.group.visible=false;
  if(unit.team==='player'){
    showToast('파트너가 쓰러졌습니다 · 거점 미사일 가동');
  } else {
    showToast('상대 파트너 격파 · 거점으로 진격!');
  }
}
function applyUnitDamage(target,baseDamage,attackerElement) {
  if(!target || !target.alive) return 0;
  const guarded=elapsed<target.shieldUntil;
  const damage=calculateDamage(baseDamage,attackerElement,target.element,guarded);
  target.hp=Math.max(0,target.hp-damage);
  target.lastDamage=elapsed;
  if(target.hp<=0) partnerDeath(target);
  return damage;
}
function damageCore(core,amount,sourceTeam) {
  if(core.hp<=0) return;
  core.hp=Math.max(0,core.hp-Math.max(0,amount));
  if(core.hp<=0){
    finishMatch(sourceTeam,'거점이 파괴되었습니다.');
    return;
  }
  if(overtime){
    finishMatch(sourceTeam,'연장전에서 먼저 거점에 피해를 입혔습니다.');
  }
}
function finishMatch(winner,message) {
  if(!started) return;
  started=false; paused=false;
  $('resultTitle').textContent=winner==='player'?'승리!':winner==='enemy'?'패배':'무승부';
  $('resultMessage').textContent=message;
  $('endPanel').classList.remove('hidden');
  $('matchPhase').textContent='MATCH ENDED';
}
function launchProjectile(from,target,damage,color,attackerElement,speed) {
  if(!target || !target.alive) return;
  const mat=new THREE.MeshStandardMaterial({color:color,emissive:color,emissiveIntensity:1.1,roughness:.2,metalness:.25});
  const geometry=new THREE.SphereGeometry(.18,10,10);
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.position.copy(from);
  const halo=new THREE.Mesh(new THREE.SphereGeometry(.29,8,8),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:.22}));
  mesh.add(halo);
  scene.add(mesh);
  projectiles.push({mesh,target,damage,attackerElement,speed:speed||9,life:3});
}
function updateProjectiles(dt) {
  for(let i=projectiles.length-1;i>=0;i--){
    const item=projectiles[i];
    if(!item.target || !item.target.alive || item.life<=0){
      removeGroup(item.mesh); projectiles.splice(i,1); continue;
    }
    const destination=new THREE.Vector3(item.target.group.position.x,1.45,item.target.group.position.z);
    const delta=destination.sub(item.mesh.position);
    const distance=delta.length();
    item.life-=dt;
    if(distance<.34){
      applyUnitDamage(item.target,item.damage,item.attackerElement);
      makeImpact(item.mesh.position,item.mesh.material.color);
      removeGroup(item.mesh); projectiles.splice(i,1);
    }else{
      item.mesh.position.add(delta.normalize().multiplyScalar(item.speed*dt));
      item.mesh.rotation.x+=dt*5;
    }
  }
}
function makeImpact(position,color) {
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.12,.035,6,18),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:.9}));
  ring.rotation.x=Math.PI/2;
  ring.position.copy(position);
  scene.add(ring);
  let life=.38;
  const animate=()=>{
    if(life<=0){removeGroup(ring);return;}
    const dt=.035; life-=dt;
    ring.scale.multiplyScalar(1.12);
    ring.material.opacity=Math.max(0,life/.38);
    requestAnimationFrame(animate);
  };
  animate();
}
function spawnSupport(team,x,z,element) {
  const artByElement={fire:'emberbird',water:'coralserpent',grass:'flowerowl',earth:'crystalfox'};
  const config={art:artByElement[element]||'emberbird',element:element};
  const root=new THREE.Group();
  root.position.set(x,0,z);
  scene.add(root);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:0x02070b,transparent:true,opacity:.35}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=.045; root.add(shadow);
  const fallback=new THREE.Mesh(new THREE.SphereGeometry(.34,12,12),new THREE.MeshStandardMaterial({color:colorOf(element),emissive:colorOf(element),emissiveIntensity:.2}));
  fallback.position.y=.65; root.add(fallback);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false}));
  sprite.position.y=.95; sprite.scale.set(1.5,1.5,1); sprite.visible=false; root.add(sprite);
  textureLoader.load('./assets/partners/evolutions/'+config.art+'-stage-1.svg',texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;sprite.material.map=texture;sprite.material.needsUpdate=true;sprite.visible=true;fallback.visible=false;
  });
  supports.push({team,element,group:root,sprite,z,x,hp:280,alive:true,attackClock:.8,speed:1.3});
}
function spawnBarrier(x,z,element,team) {
  const group=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({color:colorOf(element),emissive:colorOf(element),emissiveIntensity:.65,transparent:true,opacity:.78,metalness:.25,roughness:.24});
  const wall=new THREE.Mesh(new THREE.BoxGeometry(5.1,1.65,.3),material);
  wall.position.y=.88;
  group.add(wall);
  const capMat=makeMat(0xd9f0e8,.24,.65);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(5.4,.13,.4),capMat);
  cap.position.y=1.77;group.add(cap);
  group.position.set(x,0,z);
  scene.add(group);
  barriers.push({mesh:group,until:elapsed+4.2,team});
  if(team==='player') enemyPartner.blockedUntil=Math.max(enemyPartner.blockedUntil,elapsed+2.3);
}
function playCard(cardId,position) {
  const card=CARD_DEFS.find(item=>item.id===cardId);
  if(!card || !started || paused) return false;
  const spent=spendEnergy(playerEnergy,card.cost);
  if(!spent.ok){showToast('에너지가 부족합니다.');return false;}
  if(card.kind==='ally' && !playerPartner.alive){showToast('파트너가 전장에 없어서 사용할 수 없습니다.');return false;}
  if(card.kind==='enemy' && !enemyPartner.alive){showToast('공격 대상이 없습니다.');return false;}
  if(card.kind==='place' && !position){selectedPlacement=cardId;showToast('내 진영의 전장 위치를 터치하세요.');$('handHint').textContent='전장 아래쪽을 터치해 배치';return false;}

  playerEnergy=spent.energy;
  if(card.id==='bolt'){
    launchProjectile(new THREE.Vector3(playerPartner.group.position.x,.9,playerPartner.z),enemyPartner,235, colorOf(playerPartner.element),playerPartner.element,12);
  }else if(card.id==='shield'){
    playerPartner.shieldUntil=Math.max(playerPartner.shieldUntil,elapsed+4.3);
    playerPartner.aura.material.opacity=1;
    showToast('파트너에게 원소 방패를 씌웠습니다.');
  }else if(card.id==='heal'){
    playerPartner.hp=restoreHealth(playerPartner.hp,360,playerPartner.maxHp);
    showToast('파트너 체력을 회복했습니다.');
  }else if(card.id==='snare'){
    enemyPartner.slowUntil=Math.max(enemyPartner.slowUntil,elapsed+3);
    enemyPartner.blockedUntil=Math.max(enemyPartner.blockedUntil,elapsed+.65);
    showToast('상대 파트너의 진격을 늦췄습니다.');
  }else if(card.id==='scout'){
    spawnSupport('player',position.x,position.z,playerPartner.element);
    showToast('보조 파트너를 배치했습니다.');
  }else if(card.id==='burst'){
    launchProjectile(new THREE.Vector3(0,2,7.7),enemyPartner,410,colorOf(playerPartner.element),playerPartner.element,8);
    showToast('강력한 원소 공격을 발동했습니다.');
  }else if(card.id==='overdrive'){
    playerPartner.boostUntil=Math.max(playerPartner.boostUntil,elapsed+5);
    showToast('파트너의 이동과 공격이 강화됩니다.');
  }else if(card.id==='barrier'){
    spawnBarrier(position.x,position.z,playerPartner.element,'player');
    showToast('진격로에 방어 장벽을 세웠습니다.');
  }
  const result=nextHand(deck,hand,nextCardIndex);
  hand=result.hand;nextCardIndex=result.nextIndex;
  selectedPlacement=null;
  renderCards();
  updateUI(true);
  return true;
}
function cpuPlay() {
  if(!started || paused) return;
  const near=playerPartner.alive && enemyPartner.alive && Math.abs(playerPartner.z-enemyPartner.z)<5;
  if(enemyPartner.alive && enemyPartner.hp<enemyPartner.maxHp*.62 && cpuEnergy>=3){
    cpuEnergy-=3;
    enemyPartner.hp=restoreHealth(enemyPartner.hp,300,enemyPartner.maxHp);
    showToast('상대가 회복 카드를 사용했습니다.');
    return;
  }
  if(near && cpuEnergy>=2 && Math.random()<.56){
    cpuEnergy-=2;
    playerPartner.slowUntil=Math.max(playerPartner.slowUntil,elapsed+2.2);
    return;
  }
  if(cpuEnergy>=3 && supports.filter(unit=>unit.team==='enemy'&&unit.alive).length<1){
    cpuEnergy-=3;
    spawnSupport('enemy',.8,-6.7,enemyPartner.element);
    return;
  }
  if(near && cpuEnergy>=4 && Math.random()<.48){
    cpuEnergy-=4;
    launchProjectile(new THREE.Vector3(enemyPartner.group.position.x,1,enemyPartner.z),playerPartner,330,colorOf(enemyPartner.element),enemyPartner.element,8);
  }
}
function updatePartner(unit,opponent,dt) {
  if(!unit.alive)return;
  unit.group.visible=true;
  const toward=unit.team==='player'?-1:1;
  unit.attackClock-=dt;unit.coreClock-=dt;
  unit.attackPose=Math.max(0,(unit.attackPose||0)-dt);
  const distance=opponent.alive?Math.abs(unit.z-opponent.z):99;
  if(opponent.alive&&distance<2.35){
    unit.motion='attack';
    if(unit.attackClock<=0){
      const damage=unit.config.id==='magma'||unit.config.id==='claygolem'?138:155;
      const from=new THREE.Vector3(unit.group.position.x,1.35,unit.z+(unit.team==='player'?-1:1)*.3);
      launchProjectile(from,opponent,damage,colorOf(unit.element),unit.element,8.2);
      unit.attackClock=ARENA_RULES.partnerAttackInterval;
      unit.attackPose=.52;
    }
  }else{
    const targetCore=unit.team==='player'?enemyCore:playerCore;
    const distanceToCore=Math.abs(targetCore.group.position.z-unit.z);
    if(!opponent.alive&&distanceToCore<1.85){
      unit.motion='attack';
      if(unit.coreClock<=0){
        damageCore(targetCore,ARENA_RULES.partnerCoreDamage,unit.team);
        unit.coreClock=1.65;unit.attackPose=.46;
        makeImpact(new THREE.Vector3(0,1.2,targetCore.group.position.z),colorOf(unit.element));
      }
    }else if(elapsed>=unit.blockedUntil){
      unit.motion='walk';
      const slowed=elapsed<unit.slowUntil?.52:1;
      const boosted=elapsed<unit.boostUntil?1.28:1;
      const speed=unit.config.id==='rockboar'?1.12:unit.config.id==='mossdeer'?1.16:.92;
      setUnitZ(unit,unit.z+toward*speed*slowed*boosted*dt);
    }else unit.motion='idle';
  }
  const gait=elapsed*9+(unit.phaseOffset||0),walking=unit.motion==='walk';
  const attack=Math.min(1,(unit.attackPose||0)/.52);
  const hit=elapsed-(unit.lastDamage||-99)<.2;
  unit.group.position.x=Math.sin(elapsed*2.1+(unit.team==='player'?0:1.5))*.12+(walking?Math.sin(gait)*.085:attack*(unit.team==='player'?.14:-.14));
  unit.group.scale.set(1,hit?.9:1,hit?1.08:1);
  if(unit.sprite.visible){
    const baseH=unit.baseSpriteHeight||4.6,baseW=unit.baseSpriteWidth||4.6;
    const bounce=walking?Math.abs(Math.sin(gait))*.24:Math.sin(elapsed*3+(unit.phaseOffset||0))*.055;
    const squash=walking?Math.abs(Math.sin(gait))*.04:0;
    unit.sprite.position.y=2.35+bounce+attack*.2;
    unit.sprite.material.rotation=walking?Math.sin(gait)*.05:attack*(unit.team==='player'?.17:-.17);
    unit.sprite.scale.set(baseW*(1+attack*.13+(hit?.04:0)),baseH*(1-squash-attack*.07-(hit?.08:0)),1);
  }
  unit.aura.rotation.z+=dt*.7;
  unit.aura.material.opacity=elapsed<unit.shieldUntil?.95:.58;
}
function updateSupports(dt) {
  for(let i=supports.length-1;i>=0;i--){
    const unit=supports[i];
    const foe=unit.team==='player'?enemyPartner:playerPartner;
    const direction=unit.team==='player'?-1:1;
    if(!foe.alive){
      unit.alive=false; removeGroup(unit.group); supports.splice(i,1); continue;
    }
    unit.attackClock-=dt;
    if(Math.abs(unit.z-foe.z)<2.7){
      if(unit.attackClock<=0){
        launchProjectile(new THREE.Vector3(unit.x,.85,unit.z),foe,56,colorOf(unit.element),unit.element,10);
        unit.attackClock=1.65;
      }
    }else{
      unit.z+=direction*unit.speed*dt;
      unit.group.position.z=unit.z;
    }
    unit.sprite.position.y=.95+Math.sin(elapsed*5+i)*.05;
  }
}
function updateBaseMissiles(core,ownPartner,targetPartner,dt) {
  if(!ownPartner.hasBeenSummoned || ownPartner.alive || !targetPartner.alive) {core.missileClock=1.2;return;}
  core.missileClock-=dt;
  if(core.missileClock<=0){
    const from=new THREE.Vector3(core.group.position.x,2.25,core.group.position.z);
    launchProjectile(from,targetPartner,ARENA_RULES.coreMissileDamage,colorOf(core.element),core.element,9.5);
    core.missileClock=ARENA_RULES.coreMissileInterval;
  }
}
function updateEnergy(dt) {
  const multiplier=timeLeft<=60&&!overtime?ARENA_RULES.lateEnergyMultiplier:1;
  playerEnergyClock+=dt*multiplier;
  cpuEnergyClock+=dt*multiplier;
  while(playerEnergyClock>=ARENA_RULES.energyInterval){
    playerEnergy=Math.min(ARENA_RULES.maxEnergy,playerEnergy+1);
    playerEnergyClock-=ARENA_RULES.energyInterval;
  }
  while(cpuEnergyClock>=ARENA_RULES.energyInterval){
    cpuEnergy=Math.min(ARENA_RULES.maxEnergy,cpuEnergy+1);
    cpuEnergyClock-=ARENA_RULES.energyInterval;
  }
}
function updateRespawns() {
  if(!enemyPartner.alive && canRespawn({alive:false,respawnAt:enemyPartner.respawnAt,now:elapsed,energy:cpuEnergy})){
    cpuEnergy-=ARENA_RULES.partnerRespawnCost;
    const old=enemyPartner;
    removeGroup(old.group);
    enemyPartner=createUnit(old.config,'enemy',-PARTNER_SPAWN_Z,old.stage);
    showToast('상대 파트너가 재소환되었습니다.');
  }
}
function updateBarriers() {
  for(let i=barriers.length-1;i>=0;i--){
    if(elapsed>=barriers[i].until){
      removeGroup(barriers[i].mesh);
      barriers.splice(i,1);
    }
  }
}
function updateClock(dt) {
  if(!overtime){
    timeLeft=Math.max(0,timeLeft-dt);
    if(timeLeft<=0){
      if(playerCore.hp===enemyCore.hp){
        overtime=true;overtimeLeft=ARENA_RULES.overtimeSeconds;
        $('matchPhase').textContent='SUDDEN DEATH';
        showToast('연장전! 먼저 거점에 피해를 입히면 승리합니다.');
      }else{
        finishMatch(playerCore.hp>enemyCore.hp?'player':'enemy','시간 종료 · 거점 체력으로 승패 결정');
      }
    }
  }else{
    overtimeLeft=Math.max(0,overtimeLeft-dt);
    if(overtimeLeft<=0) finishMatch(playerCore.hp>enemyCore.hp?'player':playerCore.hp<enemyCore.hp?'enemy':'draw','연장전 종료');
  }
}
function updateGame(dt) {
  elapsed+=dt;
  updateClock(dt);
  if(!started) return;
  updateEnergy(dt);
  updateRespawns();
  cpuDecisionClock-=dt;
  if(cpuDecisionClock<=0){cpuPlay();cpuDecisionClock=4.4+Math.random()*2.5;}
  updatePartner(playerPartner,enemyPartner,dt);
  updatePartner(enemyPartner,playerPartner,dt);
  updateSupports(dt);
  updateBaseMissiles(playerCore,playerPartner,enemyPartner,dt);
  updateBaseMissiles(enemyCore,enemyPartner,playerPartner,dt);
  updateProjectiles(dt);
  updateBarriers();
  playerCore.group.rotation.y=Math.sin(elapsed*.7)*.035;
  enemyCore.group.rotation.y=-Math.sin(elapsed*.7)*.035;
  playerCore.light.intensity=2.3+Math.sin(elapsed*3)*.35;
  enemyCore.light.intensity=2.3+Math.sin(elapsed*3+1)*.35;
  if(playerPartner.alive && enemyPartner.alive){
    $('arenaHint').textContent='파트너가 중앙 전선에서 교전 중';
  }else if(!playerPartner.alive){
    $('arenaHint').textContent='거점 미사일 가동 · 7초 뒤 재소환';
  }else if(!enemyPartner.alive){
    $('arenaHint').textContent='상대 파트너 격파 · 거점으로 진격';
  }
  uiClock+=dt;
  if(uiClock>=.12){uiClock=0;updateUI(false);}
}
function renderCards() {
  const container=$('cardHand');
  container.innerHTML='';
  hand.forEach(id=>{
    const card=CARD_DEFS.find(item=>item.id===id);
    if(!card) return;
    const button=document.createElement('button');
    button.type='button';
    button.className='arena-card';
    button.style.setProperty('--card-color',card.color);
    button.style.setProperty('--card-glow',card.glow);
    button.dataset.card=card.id;
    button.innerHTML='<span class="card-cost">'+card.cost+'</span><span class="card-art">'+card.icon+'</span><span class="card-title">'+card.titles[playerPartner.config.element]+'</span><span class="card-detail">'+card.desc+'</span>';
    button.addEventListener('click',()=>{
      if(card.kind==='place'){
        if(playerEnergy<card.cost){showToast('에너지가 부족합니다.');return;}
        selectedPlacement=card.id;
        $('handHint').textContent=card.id==='scout'?'내 진영의 빈 곳을 터치하세요':'중앙 전선에 장벽을 배치하세요';
        showToast('전장에 배치할 위치를 터치하세요.');
        renderCards();
      }else{
        playCard(card.id,null);
      }
    });
    if(playerEnergy<card.cost || (card.kind==='ally'&&!playerPartner.alive) || (card.kind==='enemy'&&!enemyPartner.alive)) button.disabled=true;
    if(selectedPlacement===card.id) button.classList.add('selected');
    container.appendChild(button);
  });
}
function updateUI(force) {
  $('matchTimer').textContent=overtime?'OT '+Math.ceil(overtimeLeft):formatTime(timeLeft);
  $('enemyCoreText').textContent=Math.ceil(enemyCore.hp)+' / '+enemyCore.maxHp;
  $('playerCoreText').textContent=Math.ceil(playerCore.hp)+' / '+playerCore.maxHp;
  $('enemyCoreBar').style.width=(enemyCore.hp/enemyCore.maxHp*100)+'%';
  $('playerCoreBar').style.width=(playerCore.hp/playerCore.maxHp*100)+'%';
  $('energyText').textContent=String(Math.floor(playerEnergy));
  $('energyBar').style.width=(playerEnergy/ARENA_RULES.maxEnergy*100)+'%';
  if(playerPartner){
    $('partnerHpText').textContent=playerPartner.alive?'체력 '+Math.ceil(playerPartner.hp)+' / '+playerPartner.maxHp:(playerPartner.hasBeenSummoned?'전투 불능':'아직 소환하지 않음');
    $('partnerHpBar').style.width=(playerPartner.alive?playerPartner.hp/playerPartner.maxHp*100:0)+'%';
    const button=$('partnerButton');
    if(playerPartner.alive){
      $('partnerState').textContent='파트너 진격 중';
      button.disabled=true;button.textContent='전장 진격 중';
    }else{
      const wait=Math.max(0,playerPartner.respawnAt-elapsed);
      if(wait>0){$('partnerState').textContent='재소환 대기';button.disabled=true;button.textContent='재소환 '+Math.ceil(wait)+'초';}
      else if(playerEnergy<ARENA_RULES.partnerRespawnCost){
        $('partnerState').textContent=playerPartner.hasBeenSummoned?'재소환 에너지 부족':'소환 에너지 부족';
        button.disabled=true;button.textContent='에너지 5 필요';
      }else{
        $('partnerState').textContent=playerPartner.hasBeenSummoned?'재소환 가능':'파트너 출전 대기';
        button.disabled=!started;
        button.textContent=playerPartner.hasBeenSummoned?'파트너 재소환 · 5':'파트너 소환 · 5';
      }
    }
  }
  $('energyNote').textContent=timeLeft<=60&&!overtime?'후반 에너지 회복 증가':'1.2초마다 +1';
  if(force) renderCards();
  else{
    document.querySelectorAll('.arena-card').forEach(button=>{
      const card=CARD_DEFS.find(item=>item.id===button.dataset.card);
      button.disabled=playerEnergy<card.cost||(card.kind==='ally'&&!playerPartner.alive)||(card.kind==='enemy'&&!enemyPartner.alive);
    });
  }
}
function formatTime(seconds) {
  const value=Math.max(0,Math.ceil(seconds));
  return Math.floor(value/60)+':'+String(value%60).padStart(2,'0');
}
function onArenaPointer(event) {
  if(!selectedPlacement || !started || paused) return;
  const rect=renderer.domElement.getBoundingClientRect();
  const pointer=new THREE.Vector2(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObject(targetPlane,false);
  if(!hits.length) return;
  const point=hits[0].point;
  const x=THREE.MathUtils.clamp(point.x,-4.5,4.5);
  const z=THREE.MathUtils.clamp(point.z,-9.5,9.5);
  if(selectedPlacement==='scout' && z<.2){showToast('보조 유닛은 내 진영에 배치해야 합니다.');return;}
  if(selectedPlacement==='barrier' && (z<-3.3||z>3.3)){showToast('장벽은 중앙 전선에 배치해야 합니다.');return;}
  const id=selectedPlacement;
  playCard(id,{x,z});
  $('handHint').textContent='카드를 선택해 전투에 개입하세요';
}
function resize() {
  if(!renderer || !camera) return;
  const width=window.innerWidth;
  const height=window.innerHeight;
  const aspect=width/height;
  const viewHeight=27;
  camera.left=-viewHeight*aspect/2;
  camera.right=viewHeight*aspect/2;
  camera.top=viewHeight/2;
  camera.bottom=-viewHeight/2;
  camera.updateProjectionMatrix();
  renderer.setSize(width,height,false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
}
function animate() {
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  if(toastTimer>0){
    toastTimer-=dt;
    if(toastTimer<=0) $('toast').classList.remove('show');
  }
  if(started&&!paused) updateGame(dt);
  if(renderer&&scene&&camera) renderer.render(scene,camera);
}
function bindUI() {
  $('startButton').addEventListener('click',startMatch);
  $('rematchButton').addEventListener('click',()=>{startMatch();});
  $('restartButton').addEventListener('click',()=>{
    started=false;
    $('startPanel').classList.remove('hidden');
    $('endPanel').classList.add('hidden');
    resetMatch();
  });
  $('pauseButton').addEventListener('click',()=>{
    if(!started) return;
    paused=!paused;
    $('pauseButton').textContent=paused?'계속하기':'일시정지';
    if(paused) showToast('전투가 일시정지되었습니다.');
  });
  $('partnerButton').addEventListener('click',()=>{
    if(!started||!playerPartner) return;
    if(!canRespawn({alive:playerPartner.alive,respawnAt:playerPartner.respawnAt,now:elapsed,energy:playerEnergy})){
      showToast('아직 재소환할 수 없습니다.');return;
    }
    playerEnergy-=ARENA_RULES.partnerRespawnCost;
    const old=playerPartner;
    const isRespawn=old.hasBeenSummoned;
    removeGroup(old.group);
    playerPartner=createUnit(old.config,'player',PARTNER_SPAWN_Z,old.stage);
    playerPartner.group.visible=true;
    $('partnerMini').textContent=old.config.icon;
    showToast(isRespawn?'파트너가 다시 전장에 합류했습니다.':'파트너가 전장에 출전했습니다.');
    updateUI(true);
  });
  $('arena3d').addEventListener('pointerdown',onArenaPointer);
}
function init() {
  try{
    const host=$('arena3d');
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.16;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    buildArena();
    bindUI();
    resize();
    loadPartnerSheet();
    resetMatch();
    window.addEventListener('resize',resize,{passive:true});
    animate();
  }catch(error){
    console.error(error);
    $('fatalError').classList.remove('hidden');
  }
}
init();
