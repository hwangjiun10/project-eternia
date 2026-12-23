import { ELEMENTS, REGIONS, PARTNERS, ADVANTAGE, ITEMS, CARDS, getElementMultiplier } from './catalog.js';

const $ = (q) => document.querySelector(q);
const canvas = $('#world');
let ctx = canvas.getContext('2d', { alpha: false });
const modalRoot = $('#modal-root');
const modalTitle = $('#modal-title');
const modalEyebrow = $('#modal-eyebrow');
const modalDesc = $('#modal-desc');
const modalBody = $('#modal-body');
const toastNode = $('#toast');
const touchZone = $('#touch-zone');
const touchKnob = $('#touch-knob');
if ((navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window) document.body.classList.add('touch-device');

const STARTERS = ['ashcat','droplet','mossdeer','thunderwolf','rockboar'];
const ICONS = {
 ashcat:'🐈',emberbird:'🐦',magma:'🌋',droplet:'🦭',coralserpent:'🐉',mistjelly:'🪼',
 mossdeer:'🦌',flowerowl:'🦉',mushroom:'🍄',thunderwolf:'🐺',thunderbird:'🦅',
 magbeetle:'🪲',rockboar:'🐗',claygolem:'🗿',crystalfox:'🦊'
};
const WEAPON_POOL = [
 {id:'emberblade',name:'홍염의 검',type:'불',effect:'근접 공격력 +8',icon:'⚔',rarity:'희귀'},
 {id:'lavahammer',name:'용암 망치',type:'불·땅',effect:'범위 공격력 +10',icon:'🔨',rarity:'영웅'},
 {id:'tidewand',name:'해류 지팡이',type:'물',effect:'회복 효과 +10%',icon:'杖',rarity:'고급'},
 {id:'coral_spear',name:'산호창',type:'물',effect:'관통 피해 +8',icon:'🔱',rarity:'영웅'},
 {id:'vinebow',name:'덩굴 활',type:'풀',effect:'속박 지속 +1초',icon:'🏹',rarity:'고급'},
 {id:'nature_staff',name:'자연의 지팡이',type:'풀',effect:'지원 효과 +8%',icon:'❧',rarity:'희귀'},
 {id:'stormblade',name:'뇌전검',type:'번개',effect:'연속 공격 +8',icon:'⚡',rarity:'전설'},
 {id:'stormbow',name:'폭풍 석궁',type:'번개',effect:'연쇄 피해 +10',icon:'➶',rarity:'영웅'},
 {id:'crystalshield',name:'수정 방패',type:'땅',effect:'방어력 +12',icon:'⬡',rarity:'희귀'},
 {id:'earthaxe',name:'대지의 도끼',type:'땅',effect:'장벽 내구도 +12',icon:'🪓',rarity:'일반'}
];
const FIRST_BY_ELEMENT = Object.fromEntries(ELEMENTS.map((el,i)=>[el.id,STARTERS[i]]));
const DEFAULT_DECK = ['summon','flare','tide','vine','storm','wall','shield','dash'];

function freshState(){
 return {
  version:2,started:false,
  player:{nickname:'방랑자',level:1,xp:0,gems:120,coins:350,wins:0},
  active:'ashcat',owned:[],progress:{},region:'verdant',position:{x:1780,y:1380},
  items:{exp:2,skill:1,bond:1,firestone:0,waterstone:0,grassstone:0,lightningstone:0,earthstone:0},
  weapons:[],equipped:{},cards:DEFAULT_DECK.slice(),deck:DEFAULT_DECK.slice(),
  quests:{hunt:0,travel:0,collect:0,gather:0},claimed:[],totalBattles:0
 };
}
function loadState(){
 try{
  const raw=localStorage.getItem('eternia-v2');
  if(raw){const s=JSON.parse(raw);if(s&&s.version===2)return normalizeState(s);}
 }catch(e){console.warn('ETERNIA save could not be read',e);}
 const base=freshState();
 try{
  const old=JSON.parse(localStorage.getItem('eternia-save')||'null');
  if(old){
   const el=ELEMENTS[Math.max(0,Math.min(4,Number(old.type)||0))];
   const id=FIRST_BY_ELEMENT[el.id];
   base.started=true;base.active=id;base.owned=[id];
   base.region=el.region;base.player.xp=Math.max(0,Number(old.xp)||0);
   base.player.wins=Math.max(0,Number(old.wins)||0);
   base.progress[id]={stage:Math.max(1,Math.min(5,Number(old.stage)||1)),level:1,xp:0,bond:0};
  }
 }catch(e){}
 return base;
}
function normalizeState(s){
 const b=freshState();
 s.player=Object.assign(b.player,s.player||{});
 s.items=Object.assign(b.items,s.items||{});
 s.quests=Object.assign(b.quests,s.quests||{});
 s.position=Object.assign(b.position,s.position||{});
 s.progress=s.progress||{};s.owned=Array.isArray(s.owned)?s.owned:[];
 s.weapons=Array.isArray(s.weapons)?s.weapons:[];
 s.cards=Array.isArray(s.cards)?s.cards:DEFAULT_DECK.slice();
 s.deck=Array.isArray(s.deck)?s.deck:DEFAULT_DECK.slice();
 s.claimed=Array.isArray(s.claimed)?s.claimed:[];
 if(!PARTNERS.some(p=>p.id===s.active))s.active=s.owned[0]||'ashcat';
 if(!REGIONS.some(r=>r.id===s.region))s.region='verdant';
 return s;
}
let state=loadState();
function save(){try{localStorage.setItem('eternia-v2',JSON.stringify(state));}catch(e){toast('저장 공간을 사용할 수 없습니다.');}}
function getPartner(id=state.active){return PARTNERS.find(p=>p.id===id)||PARTNERS[0];}
function getProgress(id=state.active){
 if(!state.progress[id])state.progress[id]={stage:1,level:1,xp:0,bond:0,defeats:0};
 return state.progress[id];
}
function getElement(id=state.active){return ELEMENTS.find(e=>e.id===getPartner(id).element)||ELEMENTS[0];}
function getRegion(){return REGIONS.find(r=>r.id===state.region)||REGIONS[0];}
function getStoneKey(element){return element+'stone';}
function getStats(id=state.active){
 const p=getPartner(id),pr=getProgress(id),base={공격:50,방어:45,체력:100,속도:50};
 p.stats.forEach((k,i)=>base[k]=(base[k]||50)+([12,10,18,8][i]||0));
 const mult=1+(pr.stage-1)*.24+(pr.level-1)*.035;
 return {공격:Math.round(base.공격*mult),방어:Math.round(base.방어*mult),체력:Math.round(base.체력*mult),속도:Math.round(base.속도*mult)};
}
function xpNeed(level){return 60+level*35;}
function levelUpPartner(id,amount){
 const pr=getProgress(id);pr.xp+=amount;
 while(pr.xp>=xpNeed(pr.level)&&pr.level<50){pr.xp-=xpNeed(pr.level);pr.level++;}
}
function playerXp(amount){
 state.player.xp+=amount;
 while(state.player.xp>=90+state.player.level*45){state.player.xp-=90+state.player.level*45;state.player.level++;state.player.gems+=15;toast('플레이어 레벨 상승! 보석 15개 획득');}
}
function elementName(id){return (ELEMENTS.find(e=>e.id===id)||ELEMENTS[0]).name;}
function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
let toastTimer=0;
function toast(message){
 toastNode.textContent=message;toastNode.classList.add('show');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastNode.classList.remove('show'),2300);
}
function openModal(eyebrow,title,description,body){
 stopPractice();
 modalEyebrow.textContent=eyebrow||'ETERNIA';
 modalTitle.textContent=title;
 modalDesc.textContent=description||'';
 modalBody.innerHTML=body||'';
 modalRoot.classList.remove('hidden');
 renderPartnerPreviews(modalBody);
}
function closeModal(){stopPractice();modalRoot.classList.add('hidden');}
$('#modal-close').addEventListener('click',closeModal);
modalRoot.addEventListener('click',e=>{if(e.target===modalRoot)closeModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modalRoot.classList.contains('hidden'))closeModal();});

function setupTitle(){
 const grid=$('#starter-grid');
 const ids=state.started&&state.owned.length
  ?[state.active,...state.owned.filter(id=>id!==state.active)].slice(0,5)
  :STARTERS;
 grid.innerHTML=ids.map(id=>{
  const p=getPartner(id),el=getElement(id),selected=state.active===id,stage=state.progress[id]?.stage||1;
  return '<button class="starter '+(selected?'selected':'')+'" style="--el:'+el.color+'" data-starter="'+id+'" aria-pressed="'+selected+'"><canvas class="partner-preview starter-preview" data-partner="'+id+'" data-stage="'+stage+'" width="120" height="80"></canvas><b>'+p.forms[stage-1]+'</b><small>'+el.name+' · '+p.role+'</small></button>';
 }).join('');
 if(state.started&&state.owned.length){
  $('#title-message').innerHTML='<button class="lobby-start" data-action="continue">모험 이어하기</button><div class="lobby-save-note">이 기기에 저장된 모험 기록이 있습니다.<br>선택한 파트너로 여정을 계속합니다.</div>';
 }else{
  $('#title-message').innerHTML='<button class="lobby-start" data-action="begin-adventure">선택한 파트너와 출발</button><div class="lobby-save-note">첫 파트너는 언제든 도감과 파트너 메뉴에서 확인할 수 있습니다.</div>';
 }
 $('#ui').classList.remove('playing');
 requestAnimationFrame(()=>renderPartnerPreviews(grid));
}
function enterWorld(){
 $('#title-screen').classList.add('hidden');
 $('#ui').classList.add('playing');
 $('#field-hint').innerHTML=getRegion().name+'<span>WASD / 방향키로 이동 · 가까운 필드 몬스터와 상호작용</span>';
 updateHud();save();
}
function chooseStarter(id){
 const allowed=state.started?state.owned:STARTERS;
 if(!allowed.includes(id))return;
 state.active=id;
 if(!state.started)state.region=getElement(id).region;
 document.querySelectorAll('.starter').forEach(node=>{
  const selected=node.dataset.starter===id;
  node.classList.toggle('selected',selected);
  node.setAttribute('aria-pressed',String(selected));
 });
 renderPartnerPreviews($('#starter-grid'));
}
function startAdventure(){
 const id=state.active;
 if(state.started&&state.owned.includes(id)){save();enterWorld();return;}
 if(!STARTERS.includes(id))return;
 state.started=true;state.active=id;state.owned=[id];state.region=getElement(id).region;
 state.progress[id]={stage:1,level:1,xp:0,bond:0,defeats:0};
 state.position={x:1780,y:1380};
 player.x=1780;player.y=1380;player.fx=1715;player.fy=1408;
 camera.x=player.x-window.innerWidth*.5;camera.y=player.y-window.innerHeight*.52;
 buildEnvironment();save();enterWorld();
 toast(getPartner(id).forms[0]+'와 모험을 시작합니다.');
}
setupTitle();

function updateHud(){
 const p=getPartner(),el=getElement(),pr=getProgress();
 $('#nickname').textContent=state.player.nickname;
 $('#player-level').textContent='Lv.'+state.player.level;
 $('#gems').textContent=state.player.gems;
 $('#coins').textContent=state.player.coins;
 $('#region-name').textContent=getRegion().name;
 $('#region-sub').textContent=getRegion().subtitle;
 $('#region-chip').style.borderColor=el.color+'88';
 $('#region-chip').style.boxShadow='0 0 18px '+el.color+'26';
 $('#field-hint').innerHTML=getRegion().name+'<span>'+p.forms[pr.stage-1]+' · '+pr.stage+'단계 파트너가 함께하고 있습니다.</span>';
}
function statValue(id,stat){return getStats(id)[stat]||50;}
function formDetailHtml(p,pr){
 return '<div class="evo-row">'+p.forms.map((name,i)=>'<div class="evo-step '+(i+1===pr.stage?'current':'')+'"><div class="evo-num">STAGE '+(i+1)+'</div><div class="evo-name">'+name+'</div><div class="muted" style="margin-top:5px">'+(i+1<=pr.stage?'확인 완료':'미발견')+'</div></div>').join('')+'</div>';
}
function partnerDetail(id){
 const p=getPartner(id),pr=getProgress(id),el=getElement(id),stats=getStats(id);
 const equipped=state.equipped[id]||null;
 openModal('PARTNER RECORD · '+el.name,p.forms[pr.stage-1],p.species+' / '+p.role,
 '<div class="detail-layout"><div><div class="hero-art" style="--glow:'+el.color+'55"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="'+pr.stage+'" width="400" height="280"></canvas></div><div class="inline-row" style="justify-content:space-between;margin:12px 0"><span class="muted">'+el.icon+' '+el.name+' 속성 · '+p.rarity+' · '+pr.stage+'단계</span><span class="muted">Lv.'+pr.level+'</span></div><div class="progress"><i style="width:'+Math.min(100,pr.xp/xpNeed(pr.level)*100)+'%"></i></div><div class="muted" style="margin-top:5px">경험치 '+pr.xp+' / '+xpNeed(pr.level)+' · 친밀도 '+pr.bond+'</div><div class="notice">'+safeText(p.lore)+'</div><div class="inline-row"><button class="btn" data-action="partner-train" data-id="'+id+'">경험치 결정 사용</button><button class="btn ghost" data-action="partner-bond" data-id="'+id+'">친밀도 열매</button></div></div><div><div class="muted">능력치</div><div class="stat-grid"><div class="stat"><b>'+stats.체력+'</b><span>체력</span></div><div class="stat"><b>'+stats.공격+'</b><span>공격력</span></div><div class="stat"><b>'+stats.방어+'</b><span>방어력</span></div><div class="stat"><b>'+stats.속도+'</b><span>이동속도</span></div></div><div class="muted" style="margin:14px 0 7px">진화 경로</div>'+formDetailHtml(p,pr)+(pr.stage<5?'<div class="notice">다음 진화 모습 · '+safeText(p.looks[pr.stage])+'</div>':'<div class="notice">궁극 형태 · '+safeText(p.looks[4])+'</div>')+'<div class="skill-list" style="margin-top:14px"><div class="skill" style="--accent:'+el.color+'"><b>패시브</b><p>'+p.passive+'</p></div><div class="skill"><b>일반 공격</b><p>'+p.basicAttack+'</p></div><div class="skill"><b>액티브 스킬</b><p>'+p.activeSkill+'</p></div><div class="skill"><b>궁극기 · '+p.ultimate.split(':')[0]+'</b><p>'+p.ultimate+'</p></div></div><div class="list-row"><span>전용 무기</span><strong>'+(equipped||'미장착')+'</strong></div><div class="inline-row" style="margin-top:12px"><button class="btn" data-action="evolve">진화 메뉴 열기</button><button class="btn ghost" data-action="choose-active" data-id="'+id+'">대표 파트너 설정</button></div></div></div>'
 );
}
function openPartnerMenu(){
 const cards=state.owned.map(id=>{
  const p=getPartner(id),pr=getProgress(id),el=getElement(id);
  return '<button class="partner-tile '+(state.active===id?'selected':'')+'" data-action="partner-detail" data-id="'+id+'"><div class="tile-top"><span>'+el.icon+' '+el.name+'</span><span>STAGE '+pr.stage+'</span></div><div class="tile-art"><canvas class="partner-preview" data-partner="'+id+'" data-stage="'+pr.stage+'" width="140" height="100"></canvas></div><div class="tile-name">'+p.forms[pr.stage-1]+'</div><div class="tile-sub">'+p.species+' · '+p.role+'</div></button>';
 }).join('');
 openModal('PARTNER ARCHIVE','파트너','함께 모험하는 파트너와 현재 성장 상태를 확인합니다.',
 '<div class="inline-row" style="justify-content:space-between;margin-bottom:14px"><span class="muted">보유 파트너 '+state.owned.length+' / 15</span><button class="btn ghost" data-action="codex">전체 도감 보기</button></div><div class="grid">'+(cards||'<div class="notice">아직 파트너가 없습니다. 첫 파트너를 선택해 주세요.</div>')+'</div>');
}
function openCodex(){
 const tiles=PARTNERS.map(p=>{
  const owned=state.owned.includes(p.id),pr=owned?getProgress(p.id):null,el=getElement(p.id);
  return '<button class="partner-tile" data-action="codex-detail" data-id="'+p.id+'"><div class="tile-top"><span>'+el.icon+' '+el.name+'</span><span>'+(owned?'보유 · '+pr.stage+'/5':'미발견')+'</span></div><div class="tile-art"><canvas class="partner-preview '+(owned?'':'locked')+'" data-partner="'+p.id+'" data-stage="'+(owned?pr.stage:1)+'" width="140" height="100"></canvas></div><div class="tile-name">'+(owned?p.forms[pr.stage-1]:'미확인 파트너')+'</div><div class="tile-sub">'+p.species+' · '+p.role+'</div></button>';
 }).join('');
 openModal('BESTIARY · 15 SPECIES','파트너 도감','다섯 속성, 열다섯 종족의 다섯 단계 진화 경로를 확인합니다. 잠긴 파트너의 정보도 미리 볼 수 있습니다.',
 '<div class="inline-row" style="justify-content:space-between;margin-bottom:13px"><span class="muted">수집 '+state.owned.length+' / 15 종족 · 전체 진화 형태 75종</span><span class="muted">미발견은 실루엣으로 표시</span></div><div class="grid">'+tiles+'</div>');
}
function openCodexDetail(id){
 const p=getPartner(id),owned=state.owned.includes(id),pr=owned?getProgress(id):{stage:0,level:0,xp:0,bond:0},el=getElement(id);
 const stageRows=p.forms.map((name,i)=>'<div class="evo-step '+(owned&&i+1===pr.stage?'current':'')+'"><div class="evo-num">STAGE '+(i+1)+'</div><div class="evo-name">'+name+'</div><div class="muted" style="margin-top:6px">'+p.looks[i]+'</div></div>').join('');
 openModal('BESTIARY ENTRY · '+el.name,p.species,el.name+' 속성 · '+p.rarity+' · '+p.role,
 '<div class="detail-layout"><div><div class="hero-art" style="--glow:'+el.color+'55"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="'+(owned?pr.stage:1)+'" width="400" height="280"></canvas></div><div class="notice">'+p.lore+'</div><div class="muted">'+(owned?'보유 중 · Lv.'+pr.level+' · 현재 '+pr.stage+'단계':'아직 발견하지 못한 종족입니다. 해당 속성 지역을 탐험해 보세요.')+'</div></div><div><div class="muted" style="margin-bottom:10px">5단계 진화 도감</div><div class="evo-row">'+stageRows+'</div><div class="skill-list" style="margin-top:14px"><div class="skill"><b>전투 역할</b><p>'+p.role+'</p></div><div class="skill"><b>고유 무기</b><p>'+p.weapon+'</p></div><div class="skill"><b>패시브</b><p>'+p.passive+'</p></div><div class="skill"><b>일반 공격</b><p>'+p.basicAttack+'</p></div><div class="skill"><b>액티브 스킬</b><p>'+p.activeSkill+'</p></div><div class="skill"><b>궁극기</b><p>'+p.ultimate+'</p></div></div><div class="inline-row" style="margin-top:14px"><button class="btn ghost" data-action="codex">도감으로</button>'+(owned?'<button class="btn" data-action="partner-detail" data-id="'+id+'">파트너 카드</button>':'')+'</div></div></div>');
}
function openEvolution(){
 const id=state.active,p=getPartner(),pr=getProgress(),el=getElement(),next=pr.stage+1;
 if(next>5){openModal('AWAKENING COMPLETE','궁극 진화 완료','이 파트너는 다섯 번째 진화를 마쳤습니다.','<div class="hero-art" style="--glow:'+el.color+'66"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="5" width="400" height="280"></canvas></div><div class="notice">'+p.forms[4]+' · '+p.ultimate+'</div>');return;}
 const levelReq=[0,5,12,22,35][next-1];
 const stoneReq=[0,1,2,3,5][next-1];
 const stone=getStoneKey(p.element),have=state.items[stone]||0;
 const ok=pr.level>=levelReq&&have>=stoneReq;
 const stepCards=p.forms.map((n,i)=>'<div class="evo-step '+(i+1===pr.stage?'current':'')+'"><div class="evo-num">STAGE '+(i+1)+'</div><div class="evo-name">'+n+'</div></div>').join('');
 openModal('EVOLUTION ALTAR','진화의 제단',p.species+' · '+p.forms[pr.stage-1]+'에서 '+p.forms[next-1]+'로 성장합니다.',
 '<div class="evo-row">'+stepCards+'</div><div class="detail-layout" style="margin-top:20px"><div class="hero-art" style="--glow:'+el.color+'55"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="'+pr.stage+'" width="400" height="280"></canvas></div><div><h3 style="color:#f5dfb6;margin:0 0 10px">'+p.forms[pr.stage-1]+' → '+p.forms[next-1]+'</h3><div class="notice">'+p.looks[next-1]+'</div><div class="list-row"><span>파트너 레벨</span><strong>'+pr.level+' / '+levelReq+' '+(pr.level>=levelReq?'✓':'· 부족')+'</strong></div><div class="list-row"><span>'+ITEMS.find(x=>x.id===stone)?.name+'</span><strong>'+have+' / '+stoneReq+' '+(have>=stoneReq?'✓':'· 부족')+'</strong></div><div class="list-row"><span>필드 전투 경험</span><strong>'+pr.defeats+'회</strong></div><button class="btn" data-action="evolve-now" '+(ok?'':'disabled')+' style="margin-top:15px">진화 실행</button><p class="muted" style="margin-top:8px">'+(ok?'진화 시 성장석을 소모하며 외형·기본 능력치가 상승합니다.':'요구 레벨과 속성 성장석을 모아야 합니다. 성장석은 해당 지역 몬스터와 재료 소환에서 얻을 수 있습니다.')+'</p></div></div>');
}
function evolveNow(){
 const p=getPartner(),pr=getProgress(),next=pr.stage+1,levelReq=[0,5,12,22,35][next-1],need=[0,1,2,3,5][next-1],key=getStoneKey(p.element);
 if(next>5||pr.level<levelReq||(state.items[key]||0)<need){toast('진화 조건이 아직 충족되지 않았습니다.');return;}
 state.items[key]-=need;pr.stage=next;state.player.gems+=10;save();updateHud();
 for(let i=0;i<60;i++)particles.push({x:state.position.x+(Math.random()-.5)*80,y:state.position.y+(Math.random()-.5)*80,vx:(Math.random()-.5)*80,vy:(Math.random()-.5)*90,life:1.3,color:getElement().color});
 toast('진화 성공! '+p.forms[next-1]+'로 성장했습니다.');openEvolution();
}

function openItems(){
 const rows=ITEMS.map(item=>'<div class="list-row"><div class="inline-row"><span style="font-size:20px;color:#e9d39e">'+item.icon+'</span><div><b>'+item.name+'</b><div class="muted">'+item.desc+'</div></div></div><strong>× '+(state.items[item.id]||0)+'</strong></div>').join('');
 openModal('INVENTORY','아이템 보관함','탐험과 전투, 임무에서 얻은 육성 재료입니다.','<div class="inline-row" style="justify-content:space-between;margin-bottom:8px"><span class="muted">보유 아이템</span><button class="btn ghost" data-action="summon">재료 소환</button></div>'+rows+'<div class="notice">경험치 결정은 현재 대표 파트너에게 사용됩니다. 성장석은 진화 단계에 따라 필요한 수량이 달라집니다.</div><div class="inline-row"><button class="btn" data-action="use-exp">경험치 결정 사용</button><button class="btn ghost" data-action="use-bond">친밀도 열매 사용</button></div>');
}
function useExp(id=state.active){
 if((state.items.exp||0)<1){toast('경험치 결정이 부족합니다.');return;}
 state.items.exp--;levelUpPartner(id,40);save();openItems();toast('경험치 결정 사용 · 파트너 경험치 +40');
}
function useBond(id=state.active){
 if((state.items.bond||0)<1){toast('친밀도 열매가 부족합니다.');return;}
 state.items.bond--;getProgress(id).bond+=10;save();openItems();toast('친밀도가 10 상승했습니다.');
}
function openEquipment(){
 const id=state.active,p=getPartner(id),owned=state.weapons;
 const list=WEAPON_POOL.map(w=>{
  const has=owned.includes(w.id),equipped=state.equipped[id]===w.name;
  return '<div class="game-card"><span class="cost">'+w.icon+'</span><h4>'+w.name+'</h4><p>'+w.type+' 속성 · '+w.effect+'</p><button class="btn '+(has?'':'ghost')+'" data-action="equip" data-id="'+w.id+'" '+(has?'':'disabled')+'>'+(equipped?'장착 중':has?'장착하기':'미보유')+'</button></div>';
 }).join('');
 openModal('EQUIPMENT','전용 무기','파트너마다 어울리는 무기를 장착합니다. 무기 획득은 게임 내 재화로 진행됩니다.',
 '<div class="notice">현재 파트너: '+p.forms[getProgress(id).stage-1]+' · 장착 중: '+(state.equipped[id]||'없음')+'</div><div class="card-grid">'+list+'</div><div class="inline-row" style="margin-top:14px"><button class="btn" data-action="summon" data-kind="equipment">무기 소환</button></div>');
}
function equipWeapon(weaponId){
 const w=WEAPON_POOL.find(x=>x.id===weaponId);
 if(!w||!state.weapons.includes(weaponId)){toast('아직 보유하지 않은 무기입니다.');return;}
 state.equipped[state.active]=w.name;save();openEquipment();toast(w.name+' 장착 완료');
}
function openDeck(){
 const deck=state.deck||DEFAULT_DECK;
 const cards=CARDS.map(c=>{
  const el=ELEMENTS.find(e=>e.id===c.element)||ELEMENTS[0],owned=state.cards.includes(c.id);
  return '<div class="game-card"><span class="cost">'+c.cost+' ◈</span><div class="muted">'+el.name+' · '+c.type+' · '+c.rarity+'</div><h4>'+c.name+'</h4><p>'+c.desc+'</p><button class="btn '+(deck.includes(c.id)?'':'ghost')+'" data-action="toggle-deck" data-id="'+c.id+'" '+(owned?'':'disabled')+'>'+(deck.includes(c.id)?'덱에서 제외':owned?'덱에 추가':'미보유 · 소환 필요')+'</button></div>';
 }).join('');
 openModal('TACTICAL DECK','카드 덱','소유한 카드 중 정확히 8장을 선택해 전략 전투 덱을 구성합니다.',
 '<div class="inline-row" style="justify-content:space-between;margin-bottom:12px"><span class="muted">현재 덱 '+deck.length+' / 8장 · 카드 보유 '+state.cards.length+'장</span><span class="muted">소환으로 카드 획득</span></div><div class="card-grid">'+cards+'</div><div class="notice">현재 배틀은 로컬 AI 연습전입니다. 친구와의 실시간 PvP는 서버 연결 전입니다.</div>');
}
function toggleDeck(id){
 if(!CARDS.some(c=>c.id===id))return;
 if(!state.cards.includes(id)){toast('아직 보유하지 않은 카드입니다. 카드 소환에서 획득하세요.');return;}
 if(state.deck.includes(id)){if(state.deck.length<=4){toast('덱은 최소 4장 이상 유지해야 합니다.');return;}state.deck=state.deck.filter(x=>x!==id);}
 else{if(state.deck.length>=8){toast('덱은 최대 8장입니다. 먼저 카드를 제외하세요.');return;}state.deck.push(id);}
 save();openDeck();
}
function openSummon(kind){
 const k=kind||'materials';
 const content='<div class="inline-row" style="gap:8px;margin-bottom:14px"><button class="btn" data-action="summon" data-kind="materials">육성 재료</button><button class="btn ghost" data-action="summon" data-kind="equipment">전용 무기</button><button class="btn ghost" data-action="summon" data-kind="cards">속성 카드</button></div>'+
 '<div class="hero-art" style="min-height:120px;margin-bottom:14px;--glow:#b8a4ff55"><span class="big-symbol">◇</span></div><h3 style="color:#f4dfbd">'+({materials:'성장 재료 소환',equipment:'전용 무기 소환',cards:'속성 카드 소환'}[k])+'</h3><p class="muted">1회 30 보석 · 10회 270 보석 · 모든 확률과 보상은 게임 내에서 확인할 수 있습니다.</p>'+
 '<div class="list-row"><span>일반</span><strong>50%</strong></div><div class="list-row"><span>고급</span><strong>30%</strong></div><div class="list-row"><span>희귀</span><strong>15%</strong></div><div class="list-row"><span>영웅</span><strong>4%</strong></div><div class="list-row"><span>전설</span><strong>1%</strong></div>'+
 '<div class="inline-row" style="margin-top:16px"><button class="btn" data-action="gacha-pull" data-kind="'+k+'" data-count="1">1회 소환 · 30 ✧</button><button class="btn" data-action="gacha-pull" data-kind="'+k+'" data-count="10">10회 소환 · 270 ✧</button></div><div id="gacha-result" class="notice" style="display:none"></div>';
 openModal('ARCANE SUMMON','마력 소환','파트너 자체가 아니라 성장 재료·무기·속성 카드를 획득합니다. 현금 결제나 유료 재화 구매는 포함하지 않습니다.',content);
}
function pullGacha(kind,count){
 const cost=count===10?270:30;
 if(state.player.gems<cost){toast('보석이 부족합니다. 탐험과 임무에서 획득할 수 있습니다.');return;}
 state.player.gems-=cost;
 const results=[];
 const rarities=['일반','고급','희귀','영웅','전설'],weights=[50,30,15,4,1];
 for(let i=0;i<count;i++){
  let roll=Math.random()*100,rarity='일반';
  for(let j=0;j<weights.length;j++){if(roll<weights[j]){rarity=rarities[j];break;}roll-=weights[j];}
  if(kind==='materials'){
   const pools={일반:['exp','bond'],고급:['skill','bond'],희귀:[getStoneKey(getPartner().element),'exp'],영웅:[getStoneKey(getPartner().element),'skill'],전설:['skill',getStoneKey(getPartner().element)]};
   const pool=pools[rarity],item=pool[Math.floor(Math.random()*pool.length)];
   state.items[item]=(state.items[item]||0)+1;results.push((ITEMS.find(x=>x.id===item)?.name||item)+' ['+rarity+']');
  }else if(kind==='equipment'){
   const pool=WEAPON_POOL.filter(x=>x.rarity===rarity),w=pool[Math.floor(Math.random()*pool.length)];
   if(!state.weapons.includes(w.id)){state.weapons.push(w.id);results.push(w.name+' ['+w.rarity+']');}
   else{state.player.coins+=80;results.push('중복 '+w.name+' → 코인 +80');}
  }else{
   const pool=CARDS.filter(x=>x.rarity===rarity),c=pool[Math.floor(Math.random()*pool.length)];
   if(!state.cards.includes(c.id)){state.cards.push(c.id);results.push(c.name+' ['+c.rarity+']');}
   else{state.player.coins+=50;results.push('중복 '+c.name+' → 코인 +50');}
  }
 }
 state.quests.collect+=count;save();updateHud();
 const result=$('#gacha-result');
 if(result){result.style.display='block';result.innerHTML='<b>획득 결과</b><p>'+results.map(safeText).join('<br>')+'</p>';}
 toast(count+'회 소환 완료');
}
const REGION_MONSTERS={
 ember:['잿불 정찰자','용암 딱정벌레','화산 새끼수호자'],
 aqua:['산호 유영체','심해 물방울','안개 해파리'],
 verdant:['포자 토끼','덩굴 수호자','이끼 벌레'],
 storm:['전류 박쥐','폭풍 정찰자','자기장 구체'],
 terra:['수정 두더지','암석 멧돼지','점토 파수꾼']
};
function openMap(){
 const html=REGIONS.map(r=>{
  const el=ELEMENTS.find(e=>e.id===r.element);
  return '<button class="partner-tile" data-action="travel" data-id="'+r.id+'"><div class="tile-top"><span>'+el.icon+' '+el.name+' 속성</span><span>'+(state.region===r.id?'현재 위치':'이동')+'</span></div><div class="tile-art" style="color:'+el.color+'">'+({ember:'♨',aqua:'❖',verdant:'❧',storm:'ϟ',terra:'⬡'}[r.id])+'</div><div class="tile-name">'+r.name+'</div><div class="tile-sub">'+r.subtitle+'</div><div class="muted" style="margin-top:8px">'+r.desc+'</div></button>';
 }).join('');
 openModal('WORLD ATLAS','세계 지도','다섯 속성 지역은 각기 다른 생태계와 몬스터, 환경 효과를 지닙니다.', '<div class="grid">'+html+'</div>');
}
function travelTo(id){
 if(!REGIONS.some(r=>r.id===id))return;
 state.region=id;state.position={x:1780,y:1380};player.x=1780;player.y=1380;player.fx=1715;player.fy=1408;camera.x=player.x-window.innerWidth*.5;camera.y=player.y-window.innerHeight*.52;state.quests.travel++;buildEnvironment();save();updateHud();closeModal();toast(getRegion().name+'에 도착했습니다.');
}
function openMissions(){
 const tasks=[
  {id:'hunt',name:'필드 몬스터 사냥',desc:'필드 몬스터를 3회 처치하세요.',progress:state.quests.hunt,goal:3,reward:'코인 120 · 성장석 1개'},
  {id:'travel',name:'새 지역 탐험',desc:'다른 속성 지역으로 이동하세요.',progress:Math.min(1,state.quests.travel),goal:1,reward:'보석 25개'},
  {id:'gather',name:'필드 자원 채집',desc:'필드 광석·약초·보물상자를 5회 조사하세요.',progress:state.quests.gather||0,goal:5,reward:'코인 150 · 경험치 결정 2개'},
  {id:'collect',name:'마력 소환 체험',desc:'재료·무기·카드 소환을 1회 진행하세요.',progress:state.quests.collect,goal:1,reward:'경험치 결정 2개'}
 ];
 const html=tasks.map(t=>{
  const done=t.progress>=t.goal,claimed=state.claimed.includes(t.id);
  return '<div class="list-row"><div style="flex:1"><b>'+t.name+'</b><div class="muted">'+t.desc+'</div><div class="progress" style="margin-top:8px"><i style="width:'+Math.min(100,t.progress/t.goal*100)+'%"></i></div><div class="muted" style="margin-top:5px">'+t.progress+' / '+t.goal+' · 보상: '+t.reward+'</div></div><button class="btn" data-action="claim-quest" data-id="'+t.id+'" '+(!done||claimed?'disabled':'')+'>'+(claimed?'수령 완료':done?'보상 받기':'진행 중')+'</button></div>';
 }).join('');
 openModal('FIELD CONTRACTS','탐험 의뢰','사냥·이동·채집·소환 활동을 통해 탐험 보상을 얻으세요.',html);
}
function claimQuest(id){
 if(state.claimed.includes(id)){toast('이미 보상을 받았습니다.');return;}
 const goals={hunt:3,travel:1,gather:5,collect:1};
 if((state.quests[id]||0)<goals[id]){toast('임무 진행도가 부족합니다.');return;}
 state.claimed.push(id);
 if(id==='hunt'){state.player.coins+=120;const key=getStoneKey(getPartner().element);state.items[key]=(state.items[key]||0)+1;}
 if(id==='travel')state.player.gems+=25;
 if(id==='gather'){state.player.coins+=150;state.items.exp+=2;}
 if(id==='collect')state.items.exp+=2;
 save();updateHud();openMissions();toast('의뢰 보상을 획득했습니다.');
}
function openFriends(){
 openModal('SOCIAL GUILD','친구와 함께','계정·친구·초대 코드는 서버 인증과 실시간 동기화가 연결된 뒤 사용할 수 있습니다.',
 '<div class="hero-art" style="min-height:140px;--glow:#8bcfff44"><span class="big-symbol">♙</span></div><div class="notice"><b>온라인 기능 상태: 서버 연결 전</b><br>현재 버전은 브라우저 로컬 저장 기반입니다. 회원 가입, 친구 검색, 방 코드, 협동 탐험, 실시간 PvP를 완료했다고 표시하지 않습니다. 이 기능을 열려면 인증·데이터베이스·실시간 통신 서버와 서버 측 전투 검증이 추가되어야 합니다.</div><div class="list-row"><span>로컬 플레이 기록</span><strong>사용 가능</strong></div><div class="list-row"><span>친구 검색 / 초대</span><strong>서버 필요</strong></div><div class="list-row"><span>실시간 PvP</span><strong>서버 필요</strong></div><button class="btn" data-action="battle">연습 전투 해보기</button>');
}
function openProfile(){
 openModal('TRAVELER PROFILE','모험가 정보','이 기기에 저장되는 로컬 프로필입니다.',
 '<div class="detail-layout"><div class="hero-art"><span class="big-symbol">✦</span></div><div><div class="list-row"><span>닉네임</span><strong>'+safeText(state.player.nickname)+'</strong></div><label class="muted" for="nickname-input">닉네임 변경</label><input id="nickname-input" maxlength="12" value="'+safeText(state.player.nickname)+'" style="display:block;width:100%;padding:10px;margin:8px 0;background:#ffffff0a;color:white;border:1px solid #ffffff33;border-radius:9px"><button class="btn" data-action="save-nickname">변경 저장</button><div class="list-row"><span>플레이어 레벨</span><strong>'+state.player.level+'</strong></div><div class="list-row"><span>승리 횟수</span><strong>'+state.player.wins+'</strong></div><div class="list-row"><span>보유 파트너</span><strong>'+state.owned.length+' / 15</strong></div></div></div>');
}
function openSettings(){
 openModal('SYSTEM SETTINGS','설정','현재 프로토타입의 화면 방향·저장 방식·조작 방법입니다.',
 '<div class="list-row"><span>화면 방향</span><strong>가로형 레이아웃</strong></div><div class="list-row"><span>저장 방식</span><strong>이 기기 브라우저 로컬 저장</strong></div><div class="list-row"><span>PC 조작</span><strong>WASD / 방향키 / Space</strong></div><div class="list-row"><span>모바일 조작</span><strong>가상 조이스틱 / 상호작용</strong></div><div class="list-row"><span>그래픽</span><strong>2D 캔버스 · 패럴랙스 배경</strong></div><div class="notice">브라우저가 허용하지 않으면 화면 방향을 강제로 고정할 수 없습니다. 세로 화면에서는 기기를 가로로 돌려 주세요.</div>');
}
let practice=null,practiceTimer=0;
function stopPractice(){if(practiceTimer){clearInterval(practiceTimer);practiceTimer=0;}if(practice&&practice.active)practice.active=false;}
function openBattle(){
 openModal('TACTICAL ARENA','전략 배틀','8장 덱과 에너지 운용을 시험하는 로컬 AI 연습전입니다. 친구와의 실시간 PvP는 서버 연결 후 제공됩니다.',
 '<div class="battle-wrap"><div class="battle-side"><div class="muted">내 전장</div><h3 style="color:#f1d6a0">파트너 전술단</h3><p class="muted">현재 대표 파트너: '+getPartner().forms[getProgress().stage-1]+'</p><div class="battle-arena"><span class="battle-unit">'+ICONS[state.active]+'</span><b>VS</b><span class="battle-unit">♜</span></div><div class="list-row"><span>덱 카드</span><strong>'+state.deck.length+' / 8</strong></div></div><div class="battle-side"><div class="muted">대전 방식</div><h3 style="color:#f1d6a0">전략 카드 연습전</h3><p class="muted">카드를 배치해 상대 거점 체력을 먼저 0으로 만드세요. 시간이 흐르면 에너지가 회복됩니다.</p><div class="list-row"><span>전투 규칙</span><strong>거점 HP 1000</strong></div><div class="list-row"><span>에너지</span><strong>최대 10 · 자동 회복</strong></div><button class="btn" data-action="start-practice">AI 연습전 시작</button></div></div><div class="notice">현재 구현: 로컬 AI 상대와 카드 사용·에너지 회복·거점 체력 전투. 미구현: 다른 사용자와 실시간 매칭 및 서버 동기화.</div><button class="btn ghost" data-action="deck">8장 덱 편집</button>');
}
function startPractice(){
 if(state.deck.length!==8){toast('전략 전투는 정확히 8장의 카드 덱이 필요합니다.');return;}
 practice={active:true,playerHp:1000,enemyHp:1000,energy:5,maxEnergy:10,time:0,lastEnemy:0,shield:0,slowTime:0,boostTime:0,allyUnits:[],enemyUnits:[],enemyElement:ADVANTAGE[getPartner().element],ended:false};
 renderPractice();
 practiceTimer=setInterval(()=>{
  if(!practice||!practice.active)return;
  stepPractice(.25);
  if(practice.enemyHp<=0||practice.playerHp<=0||practice.time>=120){finishPractice();return;}
  updatePracticeHud();
 },250);
}
function renderPractice(){
 const hand=(state.deck||DEFAULT_DECK).slice(0,8).map(id=>CARDS.find(c=>c.id===id)).filter(Boolean);
 modalEyebrow.textContent='LOCAL AI SKIRMISH';modalTitle.textContent='전술 거점전';modalDesc.textContent='8장 덱을 배치해 전선을 밀어내세요. 에너지는 초당 1씩 회복됩니다.';
 modalBody.innerHTML='<div class="battle-wrap"><div class="battle-side"><div class="muted">아군 거점</div><div class="list-row"><b>HP <span id="p-hp">1000</span></b><span id="p-shield">보호막 0</span></div><div class="progress"><i id="p-bar" style="width:100%;background:#87d5bf"></i></div></div><div class="battle-side"><div class="muted">상대 거점 · '+elementName(practice.enemyElement)+' 속성</div><div class="list-row"><b>HP <span id="e-hp">1000</span></b><span id="battle-time">0초</span></div><div class="progress"><i id="e-bar" style="width:100%;background:#e99b83"></i></div></div></div><div class="battle-arena" style="margin:12px 0"><span class="battle-unit">'+ICONS[state.active]+'</span><div><b>실시간 전장</b><div class="muted">에너지 <span id="energy-label">5.0</span> / 10</div><div class="battle-energy" style="width:160px;margin:7px auto"><i id="energy-bar" style="width:50%"></i></div><div class="muted" id="battle-log">유닛을 배치해 상대 거점으로 진격하세요.</div></div><span class="battle-unit">♜</span></div><div id="unit-lane" class="unit-lane" aria-label="실시간 유닛 전장"></div><div class="card-grid">'+hand.map(c=>'<div class="game-card"><span class="cost">'+c.cost+' ◈</span><div class="muted">'+c.type+' · '+elementName(c.element)+' · '+c.rarity+'</div><h4>'+c.name+'</h4><p>'+c.desc+'</p><button class="btn" data-action="use-card" data-id="'+c.id+'">배치</button></div>').join('')+'</div><div class="inline-row" style="justify-content:space-between;margin-top:14px"><span class="muted">적 정찰대가 일정 간격으로 진격합니다.</span><button class="btn ghost" data-action="leave-practice">전투 종료</button></div>';
 updatePracticeHud();
}
function updatePracticeHud(){
 if(!practice)return;
 const p=practice;
 const set=(id,value)=>{const n=$(id);if(n)n.textContent=value;};
 const bar=(id,value,max)=>{const n=$(id);if(n)n.style.width=Math.max(0,value/max*100)+'%';};
 set('#p-hp',Math.ceil(p.playerHp));set('#e-hp',Math.ceil(p.enemyHp));set('#p-shield','보호막 '+Math.ceil(p.shield));set('#battle-time',Math.floor(p.time)+'초');
 set('#energy-label',p.energy.toFixed(1));bar('#p-bar',p.playerHp,1000);bar('#e-bar',p.enemyHp,1000);bar('#energy-bar',p.energy,10);
 const lane=$('#unit-lane');
 if(lane){
  const units=[...p.allyUnits.map(u=>({u,side:'ally'})),...p.enemyUnits.map(u=>({u,side:'enemy'}))];
  lane.innerHTML='<div class="lane-mid"></div>'+units.map(({u,side})=>'<div class="lane-unit '+side+'" style="left:'+Math.max(1,Math.min(99,u.x*100))+'%" title="'+safeText(u.name)+' · HP '+Math.ceil(u.hp)+'"><span>'+u.icon+'</span><i style="width:'+Math.max(0,Math.min(100,u.hp/u.maxHp*100))+'%"></i></div>').join('');
 }
}
function stepPractice(dt){
 const p=practice;if(!p||!p.active)return;
 p.time+=dt;p.energy=Math.min(p.maxEnergy,p.energy+dt);
 if(p.time-p.lastEnemy>=7){
  p.lastEnemy=p.time;
  const hp=190+Math.floor(p.time/35)*25;
  p.enemyUnits.push({name:'상대 정찰대',icon:'♜',element:p.enemyElement,x:.94,hp,maxHp:hp,dps:36,speed:.075,baseDamage:88});
 }
 p.slowTime=Math.max(0,p.slowTime-dt);p.boostTime=Math.max(0,p.boostTime-dt);
 for(const ally of p.allyUnits){
  const enemy=p.enemyUnits.find(unit=>Math.abs(unit.x-ally.x)<.105);
  if(enemy){enemy.hp-=ally.dps*dt*(p.boostTime>0?1.25:1);ally.hp-=enemy.dps*dt;}
  else ally.x+=ally.speed*dt*(p.boostTime>0?1.2:1);
 }
 for(const enemy of p.enemyUnits){
  const engaged=p.allyUnits.some(ally=>Math.abs(ally.x-enemy.x)<.105);
  if(!engaged)enemy.x-=enemy.speed*dt*(p.slowTime>0?.42:1);
 }
 p.allyUnits=p.allyUnits.filter(u=>u.hp>0&&u.x<1.04);
 p.enemyUnits=p.enemyUnits.filter(u=>u.hp>0&&u.x>-.04);
 for(const u of p.allyUnits.filter(u=>u.x>=1)){p.enemyHp=Math.max(0,p.enemyHp-u.baseDamage);u.x=1.05;}
 for(const u of p.enemyUnits.filter(u=>u.x<=0)){
  const multiplier=getElementMultiplier(u.element,getPartner().element);
  let damage=Math.round(u.baseDamage*multiplier),blocked=Math.min(damage,p.shield);
  p.shield-=blocked;p.playerHp=Math.max(0,p.playerHp-(damage-blocked));u.x=-.05;
 }
 p.allyUnits=p.allyUnits.filter(u=>u.x<=1);p.enemyUnits=p.enemyUnits.filter(u=>u.x>=0);
}
function useCard(id){
 if(!practice||!practice.active)return;
 const c=CARDS.find(x=>x.id===id);if(!c||!state.deck.includes(id))return;
 if(practice.energy<c.cost){toast('에너지가 부족합니다.');return;}
 practice.energy-=c.cost;let msg='';
 const multiplier=getElementMultiplier(c.element,practice.enemyElement);
 if(c.effect==='summon'){
  if(practice.allyUnits.length>=6){practice.energy+=c.cost;toast('전장에 배치할 수 있는 아군 유닛은 최대 6기입니다.');return;}
  const candidate=PARTNERS.find(p=>p.element===c.element&&state.owned.includes(p.id));
  const partner=candidate||getPartner(),pr=candidate?getProgress(candidate.id):getProgress(),stats=candidate?getStats(candidate.id):getStats();
  const hp=Math.round((100+stats.체력*.55)*(c.id==='summon_earth'?1.25:1)),dps=25+stats.공격*.25;
  practice.allyUnits.push({name:candidate?partner.forms[pr.stage-1]:({fire:'화염 정령',water:'해류 정령',grass:'숲의 수호자',lightning:'뇌전 추적자',earth:'대지 골렘'}[c.element]),icon:ICONS[partner.id]||'✦',element:c.element,x:.06,hp,maxHp:hp,dps,speed:.09+stats.속도*.00035,baseDamage:c.power});
  msg=practice.allyUnits[practice.allyUnits.length-1].name+' 배치 · 적 거점으로 진격합니다.';
 }else if(c.effect==='damage'){
  const damage=Math.round(c.power*multiplier);practice.enemyHp=Math.max(0,practice.enemyHp-damage);msg=c.name+' · '+damage+' 피해 ('+multiplier.toFixed(2)+'배)';
 }else if(c.effect==='heal'){
  const before=practice.playerHp;practice.playerHp=Math.min(1000,practice.playerHp+c.power);const healed=Math.round(practice.playerHp-before);
  practice.allyUnits.forEach(u=>u.hp=Math.min(u.maxHp,u.hp+c.power*.25));msg='아군 거점 회복 +'+healed;
 }else if(c.effect==='shield'){
  practice.shield+=c.power;msg='보호막 +'+c.power+' · 누적 '+Math.round(practice.shield);
 }else if(c.effect==='slowDamage'){
  practice.slowTime=5;const damage=Math.round(c.power*multiplier);practice.enemyHp=Math.max(0,practice.enemyHp-damage);msg='적 진격 5초 둔화 · '+damage+' 피해';
 }else if(c.effect==='buff'){
  practice.boostTime=6;msg='아군 유닛 이동·공격 강화 6초';
 }
 $('#battle-log').textContent=msg;updatePracticeHud();
 if(practice.enemyHp<=0)finishPractice();
}
function finishPractice(){
 if(!practice||practice.ended)return;
 practice.ended=true;practice.active=false;if(practiceTimer){clearInterval(practiceTimer);practiceTimer=0;}
 const win=practice.enemyHp<=0;
 if(win){state.player.wins++;state.player.coins+=120;playerXp(45);levelUpPartner(state.active,35);state.items.exp++;save();updateHud();}
 modalTitle.textContent=win?'전투 승리':'전투 종료';modalDesc.textContent=win?'전략적 승리! 보상을 획득했습니다.':'거점이 무너졌습니다. 덱과 카드 순서를 다시 점검해 보세요.';
 modalBody.innerHTML='<div class="hero-art" style="min-height:130px;--glow:'+(win?'#e9c78666':'#86a5c044')+'"><span class="big-symbol">'+(win?'✦':'◇')+'</span></div><div class="notice">'+(win?'코인 +120 · 경험치 결정 +1 · 플레이어 경험치 +45 · 파트너 경험치 +35':'다음 연습에서 회복 후 다시 도전할 수 있습니다.')+'</div><div class="inline-row"><button class="btn" data-action="start-practice">다시 도전</button><button class="btn ghost" data-action="battle">배틀 메뉴</button></div>';
}
function leavePractice(){stopPractice();openBattle();}

const envProps=[],fieldMonsters=[],fieldObjects=[];
function randomFrom(seed){let x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);}
function buildEnvironment(){
 envProps.length=0;fieldMonsters.length=0;fieldObjects.length=0;
 for(let i=0;i<125;i++){
  const x=100+randomFrom(i+13)*3400,y=120+randomFrom(i+102)*2300;
  envProps.push({x,y,size:22+randomFrom(i+250)*52,kind:randomFrom(i+800)});
 }
 const names=REGION_MONSTERS[state.region]||REGION_MONSTERS.verdant;
 for(let i=0;i<13;i++){
  const x=220+randomFrom(i+17)*3260,y=170+randomFrom(i+49)*2150;
  const elite=i%6===0;
  fieldMonsters.push({x,y,homeX:x,homeY:y,name:names[i%names.length],id:state.region+'-'+i,level:elite?4:1+i%3,rank:elite?'정예':'일반',element:getRegion().element,variant:i%3,defeated:false,seed:i});
 }
 const resourceNames={
  ember:{ore:'화염 광석',herb:'불씨 약초'},aqua:{ore:'해류 수정',herb:'산호 약초'},
  verdant:{ore:'생명 광석',herb:'달빛 버섯'},storm:{ore:'뇌전 결정',herb:'폭풍 이끼'},
  terra:{ore:'대지 수정',herb:'바위꽃'}
 };
 for(let i=0;i<23;i++){
  const x=170+randomFrom(i+617)*3260,y=180+randomFrom(i+731)*2140;
  const kind=i%7===0?'chest':i%2===0?'ore':'herb';
  fieldObjects.push({id:state.region+'-node-'+i,x,y,kind,name:kind==='chest'?'고대 보물상자':kind==='ore'?resourceNames[state.region].ore:resourceNames[state.region].herb,collected:false,seed:i});
 }
}
const player={x:state.position.x||1780,y:state.position.y||1380,fx:(state.position.x||1780)-65,fy:(state.position.y||1380)+28,phase:0};
const camera={x:player.x-window.innerWidth*.5,y:player.y-window.innerHeight*.52};
buildEnvironment();
const keys={};let joy={x:0,y:0,active:false};let lastFrame=0,worldTime=0,nearMonster=null,nearObject=null;
const particles=[];
function resize(){
 const d=Math.min(window.devicePixelRatio||1,2),w=window.innerWidth,h=window.innerHeight;
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);canvas.style.width=w+'px';canvas.style.height=h+'px';
 ctx.setTransform(d,0,0,d,0,0);
}
window.addEventListener('resize',resize);resize();
function colorMix(hex,alpha){return hex+Math.round(alpha*255).toString(16).padStart(2,'0');}
function roundedRect(c,x,y,w,h,r,fill,stroke){
 c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
}
function ellipse(c,x,y,rx,ry,fill,stroke,line=1,rot=0){
 c.beginPath();c.ellipse(x,y,Math.max(0.1,rx),Math.max(0.1,ry),rot,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}
}
function poly(c,pts,fill,stroke,line=1){
 c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
}
function drawSpark(c,x,y,r,col){
 c.save();c.translate(x,y);c.strokeStyle=col;c.lineWidth=Math.max(1,r*.16);c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.restore();
}
function drawLeaf(c,x,y,scale,col,rot){
 c.save();c.translate(x,y);c.rotate(rot||0);c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(12*scale,-19*scale,25*scale,0);c.quadraticCurveTo(12*scale,17*scale,0,0);c.fill();c.strokeStyle='#e9ffbd88';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(22*scale,0);c.stroke();c.restore();
}
function drawFlame(c,x,y,size,col,inner){
 c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();c.moveTo(0,size);c.bezierCurveTo(-size*.95,size*.25,-size*.35,-size*.45,0,-size);c.bezierCurveTo(size*.25,-size*.32,size*1.02,size*.1,0,size);c.fill();if(inner){c.fillStyle=inner;c.beginPath();c.moveTo(0,size*.6);c.quadraticCurveTo(-size*.25,0,0,-size*.48);c.quadraticCurveTo(size*.48,0,0,size*.6);c.fill();}c.restore();
}
function drawCrystal(c,x,y,size,col){
 c.save();c.translate(x,y);poly(c,[[0,-size],[size*.48,-size*.25],[size*.35,size*.8],[-size*.25,size*.65],[-size*.5,-size*.15]],col,'#fff7',1);poly(c,[[0,-size],[0,size*.55],[size*.35,size*.8],[size*.48,-size*.25]],'#ffffff35');c.restore();
}
function drawPartnerOrnaments(id,stage,el,phase){
 const co=el.color,deep=el.deep;
 const hot=({fire:'#ffe6a1',water:'#dcfaff',grass:'#e2ffc5',lightning:'#f1e7ff',earth:'#f5e4bf'})[el.id]||'#ffffff';
 ctx.save();ctx.shadowColor=co;ctx.shadowBlur=10+stage*3;
 poly(ctx,[[-15,10],[-11,17],[0,22],[11,17],[15,10],[8,13],[0,16],[-8,13]],'#10253a',co,1.8);
 drawCrystal(ctx,0,14,5+stage*.55,hot);
 ctx.globalAlpha=.88;ctx.strokeStyle=hot;ctx.lineWidth=1.15;
 ctx.beginPath();ctx.moveTo(-7,8);ctx.lineTo(-3,12);ctx.lineTo(0,8);ctx.lineTo(3,12);ctx.lineTo(7,8);ctx.stroke();
 if(stage>=2){
  poly(ctx,[[-24,-1],[-33,-10],[-30,5],[-20,10]],deep,co,1.7);
  poly(ctx,[[24,-1],[33,-10],[30,5],[20,10]],deep,co,1.7);
  drawSpark(ctx,-27,-5,3,hot);drawSpark(ctx,27,-5,3,hot);
 }
 if(stage>=3){
  ctx.globalAlpha=.66;ctx.strokeStyle=hot;ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(0,-10,34+stage,Math.PI*1.12,Math.PI*1.88);ctx.stroke();
  if(el.id==='fire'){drawFlame(ctx,-34,-17,7,co,hot);drawFlame(ctx,34,-17,7,co,hot);}
  else if(el.id==='water'){ellipse(ctx,-34,-16,3,6,co,hot,1);ellipse(ctx,34,-16,3,6,co,hot,1);}
  else if(el.id==='grass'){drawLeaf(ctx,-34,-17,.5,co,-.7);drawLeaf(ctx,34,-17,.5,co,.7);}
  else if(el.id==='lightning'){drawSpark(ctx,-34,-17,6,hot);drawSpark(ctx,34,-17,6,hot);}
  else{drawCrystal(ctx,-34,-16,9,co);drawCrystal(ctx,34,-16,9,co);}
 }
 if(stage>=4){
  ctx.globalAlpha=.58;ctx.lineWidth=2;ctx.strokeStyle=hot;
  ctx.beginPath();ctx.moveTo(-18,-11);ctx.quadraticCurveTo(-48,-40,-52,-7);ctx.moveTo(18,-11);ctx.quadraticCurveTo(48,-40,52,-7);ctx.stroke();
  drawSpark(ctx,-47,-17,4,co);drawSpark(ctx,47,-17,4,co);
 }
 if(stage>=5){
  ctx.globalAlpha=.95;
  poly(ctx,[[-12,-35],[-7,-48],[0,-39],[7,-48],[12,-35],[0,-29]],deep,hot,1.8);
  drawCrystal(ctx,0,-38,7,hot);
  for(let k=0;k<5;k++){const a=phase*.4+k*Math.PI*2/5;drawSpark(ctx,Math.cos(a)*43,Math.sin(a)*31-7,3.5,hot);}
 }
 ctx.restore();
}
function renderPartnerPreviews(root=document){
 const nodes=root.querySelectorAll('canvas.partner-preview'),oldCtx=ctx;
 for(const node of nodes){
  const id=node.dataset.partner;
  if(!PARTNERS.some(p=>p.id===id))continue;
  const rect=node.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);
  const w=Math.max(1,Math.round((rect.width||Number(node.width)||140)*ratio));
  const h=Math.max(1,Math.round((rect.height||Number(node.height)||100)*ratio));
  node.width=w;node.height=h;
  const preview=node.getContext('2d');if(!preview)continue;
  try{
   ctx=preview;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w/ratio,h/ratio);
   const cw=w/ratio,ch=h/ratio,el=getElement(id);
   const glow=ctx.createRadialGradient(cw*.5,ch*.56,2,cw*.5,ch*.56,Math.max(cw,ch)*.58);
   glow.addColorStop(0,el.color+'38');glow.addColorStop(1,'#07142600');
   ctx.fillStyle=glow;ctx.fillRect(0,0,cw,ch);
   const stage=Math.max(1,Math.min(5,Number(node.dataset.stage)||state.progress[id]?.stage||1));
   drawCreature(id,stage,cw*.5,ch*.64,Math.min(1.35,Math.max(.82,ch/72)),0);
  }finally{ctx=oldCtx;}
 }
}
function drawCreature(id,stage,x,y,scale,phase){
 const p=getPartner(id),el=getElement(id),co=el.color,st=el.deep;
 ctx.save();ctx.translate(x,y+Math.sin(phase*3.2)*2);ctx.scale(scale*(1+(stage-1)*.075),scale*(1+(stage-1)*.075));
 ellipse(ctx,0,25,38,9,'#06111d55');
 ctx.globalAlpha=.32;ctx.strokeStyle=co;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,3,40+stage*3,35+stage*3,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
 const eye=(x1,y1)=>{ellipse(ctx,x1,y1,3.6,4.8,'#172034');ellipse(ctx,x1-1,y1-1.5,1.1,1.3,'#fff');};
 const glow=(x1,y1,r)=>{ctx.save();ctx.globalAlpha=.8;ctx.shadowColor=co;ctx.shadowBlur=14;ellipse(ctx,x1,y1,r,r,co);ctx.restore();};
 ctx.shadowColor=co;ctx.shadowBlur=8+stage*4;
 if(id==='ashcat'){
  ctx.strokeStyle=co;ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(22,12);ctx.bezierCurveTo(44,17,44,-6,33,-14);ctx.stroke();drawFlame(ctx,32,-23,12,co,'#ffe5a0');
  ellipse(ctx,-1,10,25,18,co,st,2);ellipse(ctx,-9,-12,20,18,co,st,2);
  poly(ctx,[[-23,-22],[-21,-44],[-7,-27]],co,st,2);poly(ctx,[[-4,-28],[11,-47],[16,-20]],co,st,2);
  ellipse(ctx,-15,-14,2.5,3,'#fff0');eye(-15,-13);eye(1,-13);ellipse(ctx,-7,-3,7,4,'#ffe3bd');ellipse(ctx,-7,-4,2,1.5,'#8a4030');
  for(let i=0;i<stage+1;i++)drawFlame(ctx,-16+i*10,-29-i%2*3,5+i,stage>2?'#ffd36b':co,'#fff0b4');
  if(stage>=3){ellipse(ctx,-1,8,30,23,'#f3a23e55',co,2);for(let i=-2;i<=2;i++)drawFlame(ctx,i*9,-19-Math.abs(i)*2,9,stage>=4?'#ffd36b':co,'#fff1bf');}
  if(stage>=5){for(let i=0;i<7;i++)drawFlame(ctx,-26+i*9,-37-(i%2)*5,8,'#ffcf68','#fff5ba');}
  for(let d of [-1,1]){roundedRect(ctx,-17+d*19,22,8,11,4,st);ellipse(ctx,-17+d*19,32,5,3,'#f6c27e');}
 }else if(id==='emberbird'||id==='thunderbird'){
  const electric=id==='thunderbird',accent=electric?'#ddd8ff':'#ffe5a1',wing=electric?'#9e86ff':'#ff9850';
  poly(ctx,[[-4,1],[-43,-22],[-34,3],[-18,17]],wing,st,2);poly(ctx,[[3,1],[42,-25],[34,5],[16,18]],wing,st,2);
  for(let i=0;i<4+stage;i++){poly(ctx,[[-30+i*7,-17-i%2*3],[-42+i*8,-34-i%3*2],[-22+i*7,-24]],accent,st,1);}
  ellipse(ctx,0,8,17,22,co,st,2);ellipse(ctx,2,-14,15,14,co,st,2);
  poly(ctx,[[12,-15],[28,-9],[12,-6]],'#ffc86c',st,1);ellipse(ctx,6,-18,3,4,'#fff');eye(6,-18);
  for(let i=0;i<stage+1;i++){poly(ctx,[[-3+i*3,-26-i*5],[3+i*3,-43-i*4],[9+i*3,-24]],accent,st,1);}
  poly(ctx,[[-8,24],[-14,37],[-2,30],[7,38],[5,23]],wing,st,1);
  if(stage>=4){ellipse(ctx,0,9,26,30,'#ffffff08',accent,3);drawSpark(ctx,0,-46,12,accent);}
 }else if(id==='magma'){
  roundedRect(ctx,-27,5,13,28,5,'#594c4a','#f5a45c');roundedRect(ctx,13,5,13,28,5,'#594c4a','#f5a45c');
  ellipse(ctx,0,5,31,22,'#554f53','#df9a60',3);ellipse(ctx,-3,-8,24,15,'#70666a','#ffb65c',2);
  for(let i=0;i<5+stage;i++)drawCrystal(ctx,-25+i*10,-15-(i%2)*9,10+stage,'#bb7460');
  ellipse(ctx,19,-8,14,12,'#78686a','#df9a60',2);ellipse(ctx,28,-4,8,5,'#d29a76');eye(23,-10);
  for(let i=0;i<stage+2;i++){ctx.strokeStyle='#ffad39';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20+i*10,2);ctx.lineTo(-17+i*10,8);ctx.stroke();}
  if(stage>=4)drawFlame(ctx,-2,-31,13,'#ff923d','#ffd66d');
 }else if(id==='droplet'){
  ellipse(ctx,-2,9,26,22,co,st,2);ellipse(ctx,17,10,9,8,co,st,1);ellipse(ctx,-13,-10,20,18,co,st,2);
  poly(ctx,[[-23,16],[-40,25],[-22,28]],co,st,2);poly(ctx,[[13,20],[30,29],[19,11]],co,st,2);
  ellipse(ctx,-21,9,8,4,'#ffffff66');eye(-19,-12);eye(-4,-12);ellipse(ctx,-11,-1,4,2,'#fff');
  for(let i=0;i<stage+1;i++){ellipse(ctx,30-i*6,-23-i%2*10,3+i*.6,5+i,'#9ceaff88','#e1fbff99',1); }
  if(stage>=4){ctx.strokeStyle='#c5f5ff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,8,37,-.2,Math.PI*1.5);ctx.stroke();}
 }else if(id==='coralserpent'){
  ctx.lineCap='round';ctx.lineWidth=12;ctx.strokeStyle=co;ctx.beginPath();ctx.moveTo(-30,18);ctx.bezierCurveTo(-46,-6,-12,-22,10,-3);ctx.bezierCurveTo(34,17,5,31,-4,15);ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='#d5fbff';ctx.beginPath();ctx.moveTo(-30,18);ctx.bezierCurveTo(-46,-6,-12,-22,10,-3);ctx.stroke();
  ellipse(ctx,15,-14,16,12,co,st,2);poly(ctx,[[9,-25],[8,-39],[18,-27]],'#ffb9c5',st,1);poly(ctx,[[22,-23],[30,-34],[30,-19]],'#ffb9c5',st,1);
  poly(ctx,[[21,-6],[37,-2],[22,2]],'#c8f7ff',st,1);eye(19,-17);
  for(let i=0;i<3+stage;i++){poly(ctx,[[-18+i*7,0],[-13+i*7,-12],[-7+i*7,1]],i%2?'#ff9eb0':'#ffcf9a',st,1);}
  if(stage>=4){drawCrystal(ctx,0,-37,12,'#a4ecff');drawCrystal(ctx,-20,8,10,'#ffb2cf');}
 }else if(id==='mistjelly'){
  ctx.save();ctx.strokeStyle=co;ctx.lineWidth=4;ctx.lineCap='round';
  for(let i=0;i<5+stage;i++){let xx=-24+i*9;ctx.beginPath();ctx.moveTo(xx,13);ctx.bezierCurveTo(xx-10,25+Math.sin(phase+i)*4,xx+12,37,xx,48);ctx.stroke();}
  ctx.restore();ctx.beginPath();ctx.moveTo(-31,3);ctx.quadraticCurveTo(-30,-30,0,-32);ctx.quadraticCurveTo(31,-30,31,3);ctx.quadraticCurveTo(0,18,-31,3);ctx.fillStyle=co;ctx.fill();ctx.strokeStyle='#d9fbff';ctx.lineWidth=2;ctx.stroke();
  ellipse(ctx,-11,-1,3,4,'#233654');ellipse(ctx,11,-1,3,4,'#233654');ellipse(ctx,-12,-2,1,1,'#fff');ellipse(ctx,10,-2,1,1,'#fff');
  for(let i=0;i<stage+1;i++)ellipse(ctx,-25+i*13,-35-(i%2)*9,3,4,'#a7efff99');
  if(stage>=4){ctx.strokeStyle='#d8fbff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-12,41,Math.PI,Math.PI*2);ctx.stroke();}
 }else if(id==='mossdeer'){
  ellipse(ctx,-2,6,27,15,'#b9a578','#5c7553',2);ellipse(ctx,15,-10,13,13,'#d6c78f','#66835d',2);
  for(let d of [-1,1]){roundedRect(ctx,-23+d*7,14,6,19,3,'#8b765b');roundedRect(ctx,12+d*8,13,6,20,3,'#8b765b');}
  poly(ctx,[[13,-19],[5,-31],[17,-27]],'#d8c28c','#5b7556',1);eye(19,-13);ellipse(ctx,25,-6,3,2,'#6e5144');
  ctx.strokeStyle='#806a46';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(11,-22);ctx.lineTo(12,-39);ctx.lineTo(2,-47);ctx.moveTo(12,-39);ctx.lineTo(21,-48);ctx.moveTo(9,-32);ctx.lineTo(-1,-38);ctx.stroke();
  for(let i=0;i<stage+1;i++)drawLeaf(ctx,2+i*3,-42-(i%2)*5,.45,'#88c77e',-.4);
  if(stage>=4){for(let i=0;i<5;i++)ellipse(ctx,-15+i*8,-6,3,3,'#f1a6c4');}
 }else if(id==='flowerowl'){
  poly(ctx,[[-18,2],[-46,-10],[-36,21],[-13,24]],'#83b77a','#325e4d',2);poly(ctx,[[18,2],[46,-10],[36,21],[13,24]],'#83b77a','#325e4d',2);
  ellipse(ctx,0,6,25,28,'#cba978','#6a6b51',2);ellipse(ctx,-11,-5,12,13,'#f2e5c5');ellipse(ctx,11,-5,12,13,'#f2e5c5');
  ellipse(ctx,-10,-5,4,5,'#24364b');ellipse(ctx,11,-5,4,5,'#24364b');poly(ctx,[[0,1],[-5,9],[5,9]],'#e7a45d','#94623d',1);
  for(let i=0;i<stage+1;i++){ellipse(ctx,-22+i*9,-25-(i%2)*5,5,7,i%2?'#8dcb82':'#efaac3');}
  for(let i=0;i<4;i++)poly(ctx,[[-22+i*12,22],[-16+i*12,37],[-7+i*12,23]],'#8ebf7c','#587653',1);
 }else if(id==='mushroom'){
  roundedRect(ctx,-15,1,30,29,9,'#c9b18c','#655b50');ellipse(ctx,0,-14,31,17,'#b45b62','#f0bd9b',2);
  for(let i=0;i<4+stage;i++)ellipse(ctx,-22+i*11,-17-(i%2)*4,3+stage*.3,4,'#f2d4b1');
  ellipse(ctx,-7,5,2.5,3,'#314154');ellipse(ctx,7,5,2.5,3,'#314154');
  for(let i=0;i<stage+2;i++){let xx=-21+i*11;drawLeaf(ctx,xx,18,.35,'#6ebc72',-.5);}
  if(stage>=3){ellipse(ctx,0,0,36,27,'#8d6c5644','#a8d48a',2);}
  if(stage>=5){drawCrystal(ctx,-20,-28,10,'#a7e4a6');drawCrystal(ctx,20,-28,10,'#a7e4a6');}
 }else if(id==='thunderwolf'){
  poly(ctx,[[-23,-2],[-39,-19],[-27,12]],'#8494db','#454275',2);poly(ctx,[[8,-9],[19,-27],[20,-2]],'#8494db','#454275',2);
  ellipse(ctx,-1,9,29,16,'#a3a5dc','#464b83',2);ellipse(ctx,15,-8,18,15,'#c6c5ee','#56518d',2);
  poly(ctx,[[22,-4],[39,1],[22,5]],'#c6c5ee','#56518d',1);
  for(let d of [-1,1]){roundedRect(ctx,-20+d*15,18,7,15,3,'#8588c8');}
  eye(12,-11);poly(ctx,[[-8,-1],[-4,-18],[1,-2]],'#d9d9ff');
  ctx.strokeStyle='#f7e77f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-25,-16);ctx.lineTo(-16,-25);ctx.lineTo(-22,-33);ctx.moveTo(3,-22);ctx.lineTo(12,-32);ctx.stroke();
  if(stage>=4){for(let i=0;i<5;i++)drawCrystal(ctx,-20+i*10,-32-(i%2)*6,9,'#b7a4ff');}
 }else if(id==='magbeetle'){
  for(let i=0;i<6;i++){ctx.strokeStyle='#4e4c81';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-16+i*7,13);ctx.lineTo(-27+i*11,31);ctx.stroke();}
  ellipse(ctx,0,5,30,23,'#514f85','#b5a5ec',2);ellipse(ctx,-3,-2,25,20,'#8276bc','#dfd4ff',2);
  ctx.strokeStyle='#d6c5ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-3,-19);ctx.lineTo(-3,25);ctx.moveTo(-24,4);ctx.lineTo(20,4);ctx.stroke();
  poly(ctx,[[-12,-15],[-21,-33],[-5,-23]],'#b7a9fa','#675a9e',1);poly(ctx,[[11,-15],[22,-33],[18,-14]],'#b7a9fa','#675a9e',1);
  ellipse(ctx,14,-3,4,4,'#fff0a8');ellipse(ctx,14,-3,2,2,'#2b3153');
  if(stage>=4){drawCrystal(ctx,0,-32,17,'#d2b5ff');}
 }else if(id==='rockboar'){
  roundedRect(ctx,-23,13,9,20,4,'#7e6855','#d1a77a');roundedRect(ctx,13,13,9,20,4,'#7e6855','#d1a77a');
  ellipse(ctx,-2,6,32,21,'#92775d','#e1b883',2);ellipse(ctx,21,0,18,15,'#ab8b6a','#e4c18b',2);
  ellipse(ctx,33,5,8,6,'#6f5247');poly(ctx,[[12,4],[5,-7],[15,-3]],'#fff1d5','#8e785f',1);poly(ctx,[[23,8],[33,16],[27,2]],'#fff1d5','#8e785f',1);
  eye(17,-5);for(let i=0;i<stage+2;i++)drawCrystal(ctx,-24+i*11,-12-(i%2)*7,8+stage,'#a99b9b');
  if(stage>=4){ellipse(ctx,-3,-8,35,25,'#ffffff08','#d7b98d',3);}
 }else if(id==='claygolem'){
  roundedRect(ctx,-31,7,17,26,6,'#8e7864','#dec49c',2);roundedRect(ctx,14,7,17,26,6,'#8e7864','#dec49c',2);
  roundedRect(ctx,-24,-21,48,48,11,'#9b846a','#ddc49b',2);ellipse(ctx,0,-2,8,8,'#f5d18a','#fff0bc',1);
  for(let i=0;i<stage+2;i++)drawCrystal(ctx,-25+i*12,-24-(i%2)*8,11+stage*1.5,'#b48de5');
  ellipse(ctx,-10,-13,3,3,'#202b3c');ellipse(ctx,10,-13,3,3,'#202b3c');
  if(stage>=4){drawCrystal(ctx,-29,-34,18,'#d2a8ff');drawCrystal(ctx,29,-34,18,'#d2a8ff');}
 }else if(id==='crystalfox'){
  for(let i=0;i<Math.min(9,stage+1);i++){
   ctx.save();ctx.translate(-2,15);ctx.rotate(-.9+i*.22);ctx.fillStyle=['#a58be9','#77cde7','#d7a6ec','#c4a3ff'][i%4];ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(42,-34,48,-5);ctx.quadraticCurveTo(23,18,0,0);ctx.fill();ctx.strokeStyle='#fff8';ctx.stroke();ctx.restore();
  }
  ellipse(ctx,0,8,26,17,'#c9b6e4','#65538b',2);ellipse(ctx,13,-12,16,14,'#e4d6f5','#78629e',2);
  poly(ctx,[[2,-20],[-7,-43],[12,-29]],'#cbb6f0','#78629e',2);poly(ctx,[[17,-22],[27,-42],[30,-16]],'#cbb6f0','#78629e',2);
  eye(9,-14);ellipse(ctx,22,-8,4,2,'#7b5d9a');
  drawCrystal(ctx,13,-30,9,'#d9c2ff');if(stage>=4){drawCrystal(ctx,-24,-18,13,'#9de4ed');drawCrystal(ctx,33,0,12,'#edb6ed');}
 }else{
  ellipse(ctx,0,0,22,20,co,st,2);eye(-7,-3);eye(7,-3);
 }
 drawPartnerOrnaments(id,stage,el,phase);
 ctx.shadowBlur=0;
 if(stage>=2){ctx.strokeStyle='#ffffff88';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,4,35+stage*2,.1,Math.PI*1.6);ctx.stroke();}
 if(stage>=5){for(let i=0;i<7;i++)drawSpark(ctx,Math.cos(i/7*Math.PI*2)*43,Math.sin(i/7*Math.PI*2)*30,3,co);}
 ctx.restore();
}
function drawAdventurer(x,y,phase){
 ctx.save();ctx.translate(x,y+Math.sin(phase*4)*1.5);
 ellipse(ctx,0,19,16,5,'#05101d88');
 poly(ctx,[[-8,-3],[-18,18],[0,13],[13,18],[7,-3]],'#a5b8ca','#243b54',1);
 ellipse(ctx,0,-6,10,12,'#d9b994','#3c4a5d',2);
 poly(ctx,[[-10,-8],[-5,-22],[8,-19],[12,-7],[2,-12]],'#31465d','#c2d2e2',1);
 roundedRect(ctx,-9,3,7,16,3,'#344d67');roundedRect(ctx,3,3,7,16,3,'#344d67');
 ctx.strokeStyle='#f1d49a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,-5);ctx.lineTo(18,10);ctx.stroke();drawSpark(ctx,18,10,3,'#f6dfac');
 ctx.restore();
}
function drawMonster(m,x,y,phase){
 const region=getRegion().id;
 const el=ELEMENTS.find(e=>e.id===m.element)||getElement();
 ctx.save();ctx.translate(x,y+Math.sin(phase*3+m.seed)*3);
 if(m.rank==='정예'){ctx.shadowColor=el.color;ctx.shadowBlur=18;}
 ellipse(ctx,0,15,22,7,'#06111c88');
 if(region==='ember'){
  if(m.variant===0){ellipse(ctx,0,1,18,17,'#8e4f45','#ffb65f',2);for(let i=0;i<4;i++)drawFlame(ctx,-13+i*9,-15,8,'#ff944e','#ffd06b');}
  else if(m.variant===1){ellipse(ctx,0,4,23,15,'#704b43','#ffc06c',2);ellipse(ctx,0,-4,18,13,'#ad5941','#ffd58a',2);for(let i=0;i<3;i++)drawFlame(ctx,-14+i*14,-18,8,'#ff9b49','#ffe08b');}
  else{ellipse(ctx,0,3,22,20,'#5b4b4d','#f2a35e',3);drawCrystal(ctx,-12,-12,13,'#c77b67');drawCrystal(ctx,10,-14,15,'#ff9c4e');}
 }else if(region==='aqua'){
  if(m.variant===0){ellipse(ctx,0,1,18,18,'#5cb8d0','#d1f7ff',2);ellipse(ctx,-7,-4,3,4,'#163755');ellipse(ctx,7,-4,3,4,'#163755');}
  else if(m.variant===1){ctx.strokeStyle='#72d9e9';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-22,12);ctx.quadraticCurveTo(0,-20,23,9);ctx.stroke();ellipse(ctx,18,-8,10,9,'#70d4e2','#e2ffff',2);for(let i=0;i<3;i++)drawLeaf(ctx,-12+i*12,1,.4,'#ffadbd',-.4);}
  else{ellipse(ctx,0,-3,20,17,'#7bcbd8','#e0ffff',2);for(let i=0;i<5;i++){ctx.strokeStyle='#a7efff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-15+i*7,9);ctx.quadraticCurveTo(-25+i*9,25,-15+i*7,33);ctx.stroke();}}
 }else if(region==='verdant'){
  if(m.variant===0){ellipse(ctx,0,1,18,17,'#6a9d65','#d0e7a9',2);for(let i=0;i<3;i++)drawLeaf(ctx,-12+i*12,-16,.45,'#a4d77d',-.5);}
  else if(m.variant===1){ellipse(ctx,0,5,22,14,'#7e9561','#d8e5a7',2);for(let i=0;i<4;i++)drawLeaf(ctx,-18+i*12,-10,.5,'#8dce79',-.7+i*.4);}
  else{roundedRect(ctx,-17,-9,34,25,8,'#7d6550','#b6d48a',2);ellipse(ctx,0,-13,20,11,'#ae6b65','#f1c2aa',2);for(let i=0;i<4;i++)ellipse(ctx,-12+i*8,-15,3,4,'#f5e3bb');}
 }else if(region==='storm'){
  if(m.variant===0){ellipse(ctx,0,1,17,18,'#786cb5','#ddd2ff',2);drawSpark(ctx,-10,-12,7,'#e3e0ff');drawSpark(ctx,12,6,5,'#e3e0ff');}
  else if(m.variant===1){poly(ctx,[[-20,9],[-9,-20],[2,-7],[15,-27],[22,12]],'#6462a3','#d8d1ff',2);drawSpark(ctx,0,-8,10,'#fff0a6');}
  else{ellipse(ctx,0,0,22,19,'#514c86','#c8baff',2);for(let i=0;i<5;i++)drawSpark(ctx,-18+i*9,-20-(i%2)*5,5,'#d4c8ff');}
 }else{
  if(m.variant===0){ellipse(ctx,0,1,19,17,'#897b6f','#f0d5aa',2);drawCrystal(ctx,0,-17,12,'#d8b2ff');}
  else if(m.variant===1){ellipse(ctx,0,5,24,15,'#8c7761','#e3c295',2);drawCrystal(ctx,-13,-15,14,'#b99ada');drawCrystal(ctx,12,-17,17,'#d9c0ff');}
  else{roundedRect(ctx,-19,-13,38,30,7,'#74675e','#e1c8a2',2);for(let i=0;i<3;i++)drawCrystal(ctx,-14+i*14,-24-(i%2)*4,13,'#c2a4e8');}
 }
 ellipse(ctx,-6,-1,2.5,3,'#1d2a41');ellipse(ctx,6,-1,2.5,3,'#1d2a41');
 ctx.shadowBlur=0;ctx.textAlign='center';ctx.font=m.rank==='정예'?'bold 10px sans-serif':'9px sans-serif';ctx.fillStyle=m.rank==='정예'?'#ffe0a0':'#eff5e9';ctx.shadowColor='#071323';ctx.shadowBlur=4;ctx.fillText((m.rank==='정예'?'◆ ':'')+m.name,0,-34);
 ctx.restore();
}
function drawFieldObject(obj,phase){
 ctx.save();ctx.translate(obj.x,obj.y+Math.sin(phase*2+obj.seed)*2);
 const pulse=.75+Math.sin(phase*3+obj.seed)*.12;
 ctx.shadowColor=obj.kind==='chest'?'#ffd98a':obj.kind==='ore'?'#b5a2ff':'#9fe3a1';ctx.shadowBlur=13*pulse;
 ellipse(ctx,0,12,21,6,'#06111c77');
 if(obj.kind==='ore'){drawCrystal(ctx,-5,-3,19,obj.seed%2?'#9e93dc':'#b2e8ed');drawCrystal(ctx,9,1,13,'#e5c5ff');}
 else if(obj.kind==='herb'){drawLeaf(ctx,-12,2,.8,'#8ccc73',-.6);drawLeaf(ctx,0,-9,.9,'#b4e88d',.3);drawLeaf(ctx,11,3,.7,'#68b878',-.4);drawSpark(ctx,0,-19,4,'#e9ffd3');}
 else{roundedRect(ctx,-18,-12,36,25,5,'#876344','#f4d391',2);roundedRect(ctx,-4,-12,8,25,2,'#d9b773','#fff0ba',1);drawSpark(ctx,0,-19,7,'#ffe7a0');}
 ctx.shadowBlur=0;ctx.textAlign='center';ctx.font='10px sans-serif';ctx.fillStyle='#fff3d4';ctx.shadowColor='#09111d';ctx.shadowBlur=5;ctx.fillText(obj.name,0,-28);
 ctx.restore();
}
function drawTree(x,y,size,region){
 ctx.save();ctx.translate(x,y);
 if(region==='verdant'||region==='ember'){
  roundedRect(ctx,-5,-size*.2,10,size*.7,4,region==='verdant'?'#604936':'#4c3838');
  for(let i=0;i<3;i++)ellipse(ctx,(i-1)*size*.28,-size*.45+(i%2)*7,size*.34,size*.32,region==='verdant'?'#2e684f':'#544348','#9fbd7666',1);
  if(region==='verdant')drawLeaf(ctx,2,-size*.68,.7,'#a8d78a',-.3);
 }else if(region==='aqua'){
  ellipse(ctx,0,0,size*.48,size*.3,'#277c85','#a4f1dc66',1);for(let i=0;i<3;i++)drawLeaf(ctx,-size*.2+i*size*.2,-size*.25,.6,'#68c8b7',-.5+i*.4);
 }else if(region==='storm'){
  poly(ctx,[[-size*.4,size*.25],[0,-size*.75],[size*.4,size*.25]],'#535278','#b7a9f5',1);drawSpark(ctx,0,-size*.5,7,'#e1d7ff');
 }else{
  for(let i=0;i<4;i++)drawCrystal(ctx,(i-1.5)*size*.22,0,size*.45,i%2?'#a18acc':'#d4b1ed');
 }
 ctx.restore();
}
function drawScenery(w,h,camX,camY,region,time){
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,region.sky[0]);sky.addColorStop(.55,region.sky[1]);sky.addColorStop(1,region.ground[0]);ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 const mountainOffset=(camX*.12)%w;
 for(let layer=0;layer<3;layer++){
  ctx.beginPath();ctx.moveTo(0,h*.56);
  for(let x=-100;x<=w+100;x+=120){
   const y=h*(.36+layer*.055)+Math.sin((x+mountainOffset+layer*80)*.008)*h*.035+randomFrom(Math.floor((x+mountainOffset)/120)+layer*100)*h*.05;
   ctx.lineTo(x,y);
  }
  ctx.lineTo(w,h*.7);ctx.lineTo(0,h*.7);ctx.closePath();ctx.fillStyle=['#111e37aa','#15273c99','#1d364d99'][layer];ctx.fill();
 }
 const ground=ctx.createLinearGradient(0,h*.54,0,h);ground.addColorStop(0,region.ground[0]);ground.addColorStop(1,region.ground[1]);ctx.fillStyle=ground;ctx.fillRect(0,h*.55,w,h*.45);
 const horizon=h*.57;
 for(let i=0;i<12;i++){
  const x=((i*177-camX*.22)% (w+260)+w+260)%(w+260)-100;
  const y=horizon+30+(i%4)*30;
  ctx.globalAlpha=.2;drawTree(x,y,50+(i%3)*15,region.id);ctx.globalAlpha=1;
 }
 ctx.save();ctx.translate(-camX,-camY);
 for(const item of envProps){
  const sx=item.x,sy=item.y;
  if(sx<camX-100||sx>camX+w+100||sy<camY-100||sy>camY+h+100)continue;
  drawTree(sx,sy,item.size,region.id);
 }
 // Landmark silhouette.
 const lx=1760,ly=420;
 ctx.globalAlpha=.45;
 if(region.id==='ember'){poly(ctx,[[lx-220,ly+180],[lx-130,ly-10],[lx-60,ly+55],[lx+5,ly-170],[lx+100,ly+70],[lx+190,ly-20],[lx+260,ly+180]],'#251d2e','#f29a63',2);drawFlame(ctx,lx+5,ly-180,55,'#ff9a4b','#ffda81');}
 else if(region.id==='aqua'){ellipse(ctx,lx,ly+20,230,90,'#24657c','#91e4f0',2);for(let i=0;i<5;i++)drawLeaf(ctx,lx-140+i*65,ly-25-i%2*20,1,'#69c2c6',-.8);}
 else if(region.id==='verdant'){roundedRect(ctx,lx-45,ly-180,90,280,30,'#285847','#8bc985',3);for(let i=0;i<8;i++)drawLeaf(ctx,lx-150+i*42,ly-165+(i%2)*24,1.2,'#8ac47c',-.6+i*.16);}
 else if(region.id==='storm'){for(let i=0;i<4;i++)drawCrystal(ctx,lx-130+i*85,ly+10,105,'#8a78c8');drawSpark(ctx,lx,ly-100,52,'#ece0ff');}
 else{for(let i=0;i<6;i++)drawCrystal(ctx,lx-185+i*72,ly+60,100,'#a58bd5');}
 ctx.globalAlpha=1;ctx.restore();
 // Atmospheric glow.
 const glow=ctx.createRadialGradient(w*.5,h*.54,10,w*.5,h*.54,Math.max(w,h)*.72);glow.addColorStop(0,'#fff3');glow.addColorStop(1,'#06132655');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 for(let i=0;i<34;i++){
  const xx=(randomFrom(i+Math.floor(time/7)*4)*w+time*(4+i%5))%(w+20),yy=(randomFrom(i+500)*h*.7+Math.sin(time*.5+i)*10);
  ctx.globalAlpha=.16+randomFrom(i+90)*.35;drawSpark(ctx,xx,yy,1+randomFrom(i+4)*2,region.id==='ember'?'#ffd39b':region.id==='aqua'?'#b3f5ff':region.id==='verdant'?'#d4ffb4':region.id==='storm'?'#d6ccff':'#ead0ff');
 }
 ctx.globalAlpha=1;
}
function nearestFieldMonster(){
 let best=null,dist=175;
 for(const m of fieldMonsters){if(m.defeated)continue;const d=Math.hypot(m.x-player.x,m.y-player.y);if(d<dist){best=m;dist=d;}}
 return best;
}
function nearestFieldObject(){
 let best=null,dist=155;
 for(const obj of fieldObjects){if(obj.collected)continue;const d=Math.hypot(obj.x-player.x,obj.y-player.y);if(d<dist){best=obj;dist=d;}}
 return best;
}
function collectFieldObject(obj){
 if(!obj||obj.collected)return;
 obj.collected=true;state.quests.gather=(state.quests.gather||0)+1;
 let reward='';
 if(obj.kind==='ore'){
  const key=getStoneKey(getRegion().element);state.items[key]=(state.items[key]||0)+1;state.player.coins+=18;reward='속성 성장석 +1 · 코인 +18';
 }else if(obj.kind==='herb'){
  const item=Math.random()<.55?'bond':'exp';state.items[item]=(state.items[item]||0)+1;reward=(ITEMS.find(v=>v.id===item)?.name||item)+' +1';
 }else{
  const coins=65+Math.floor(Math.random()*46),gems=3+Math.floor(Math.random()*5);
  state.player.coins+=coins;state.player.gems+=gems;
  if(Math.random()<.6){const key=getStoneKey(getRegion().element);state.items[key]=(state.items[key]||0)+1;reward='코인 +'+coins+' · 보석 +'+gems+' · 성장석 +1';}
  else reward='코인 +'+coins+' · 보석 +'+gems;
 }
 save();updateHud();toast(obj.name+' 획득! '+reward);
}
function drawLobbyScene(w,h,time){
 const bg=ctx.createLinearGradient(0,0,w,h);
 bg.addColorStop(0,'#102949');bg.addColorStop(.46,'#07182e');bg.addColorStop(1,'#040d1d');
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const cx=w*.5,cy=h*.485,element=getElement(),co=element.color;
 const haze=ctx.createRadialGradient(cx,cy,8,cx,cy,Math.max(w,h)*.58);
 haze.addColorStop(0,co+'28');haze.addColorStop(.45,'#286b9140');haze.addColorStop(1,'#020a1900');
 ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
 const orbitData=[[w*.31,h*.19,-.18,'#74ddff88'],[w*.38,h*.25,.23,'#a79cff77'],[w*.26,h*.15,.72,'#e7c78766']];
 orbitData.forEach((o,i)=>{
  ctx.save();ctx.translate(cx,cy);ctx.rotate(o[2]+Math.sin(time*.08+i)*.025);
  ctx.strokeStyle=o[3];ctx.lineWidth=i===1?1.2:1.6;ctx.shadowColor=o[3];ctx.shadowBlur=9;
  ctx.beginPath();ctx.ellipse(0,0,o[0],o[1],0,0,Math.PI*2);ctx.stroke();ctx.restore();
 });
 for(let i=0;i<54;i++){
  const x=(i*197+Math.sin(time*.13+i)*22)%w,y=(i*113+Math.cos(time*.17+i*1.7)*18)%(h*.78);
  ctx.globalAlpha=.22+(.5+.5*Math.sin(time*1.5+i))*.46;
  drawSpark(ctx,x,y,1.2+(i%4)*.55,i%4===0?'#fff0bf':i%3===0?'#9beaff':'#c7d9ff');
 }
 ctx.globalAlpha=1;
 const planets=[[cx+w*.31,cy-h*.19,18,'#7ee7ff'],[cx-w*.34,cy+h*.12,10,'#9feaff'],[cx+w*.22,cy+h*.25,8,'#ffd18b'],[cx-w*.23,cy-h*.24,6,co]];
 planets.forEach(p=>{
  const g=ctx.createRadialGradient(p[0]-p[2]*.35,p[1]-p[2]*.4,1,p[0],p[1],p[2]*1.9);
  g.addColorStop(0,'#ffffff');g.addColorStop(.25,p[3]);g.addColorStop(.7,p[3]+'bb');g.addColorStop(1,p[3]+'00');
  ctx.save();ctx.shadowColor=p[3];ctx.shadowBlur=18;ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],p[2]*1.9,0,Math.PI*2);ctx.fill();ctx.restore();
 });
 const floorY=h*.615;
 ctx.save();ctx.shadowColor='#68ddff';ctx.shadowBlur=22;
 const floor=ctx.createRadialGradient(cx,floorY,4,cx,floorY,Math.max(110,w*.22));
 floor.addColorStop(0,'#77e9ff44');floor.addColorStop(.6,'#3b9ecb20');floor.addColorStop(1,'#06172b00');
 ctx.fillStyle=floor;ctx.beginPath();ctx.ellipse(cx,floorY,Math.max(120,w*.23),h*.045,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#81eaff';ctx.lineWidth=2.2;ctx.beginPath();ctx.ellipse(cx,floorY,Math.max(115,w*.22),h*.038,0,0,Math.PI*2);ctx.stroke();
 ctx.restore();
 ctx.globalAlpha=.65;ctx.strokeStyle='#9ceeff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx-w*.17,floorY+h*.09);ctx.lineTo(cx+w*.17,floorY+h*.09);ctx.stroke();ctx.globalAlpha=1;
 drawCreature(state.active,state.progress[state.active]?.stage||1,cx,cy+3,Math.min(2.25,Math.max(1.15,h/400)),time);
 ctx.save();ctx.globalAlpha=.65;ctx.shadowColor=co;ctx.shadowBlur=23;ctx.fillStyle=co+'55';ctx.beginPath();ctx.ellipse(cx,floorY-7,42,8,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const vignette=ctx.createRadialGradient(cx,h*.45,Math.min(w,h)*.22,cx,h*.48,Math.max(w,h)*.72);
 vignette.addColorStop(0,'#02081500');vignette.addColorStop(1,'#020815aa');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}
function drawWorld(ms){
 const w=window.innerWidth,h=window.innerHeight,d=Math.min(window.devicePixelRatio||1,2);
 ctx.setTransform(d,0,0,d,0,0);
 const dt=Math.min(.05,(ms-lastFrame)/1000||0);lastFrame=ms;worldTime+=dt;
 if(!$('#title-screen').classList.contains('hidden')){
  drawLobbyScene(w,h,worldTime);
  requestAnimationFrame(drawWorld);
  return;
 }
 const speed=190;
 let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x;
 let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;
 const mag=Math.hypot(dx,dy);if(mag>1){dx/=mag;dy/=mag;}
 if(state.started&&$('#title-screen').classList.contains('hidden')&&modalRoot.classList.contains('hidden')&&!modalPracticeBlocked()){
  player.x=Math.max(90,Math.min(3510,player.x+dx*speed*dt));
  player.y=Math.max(90,Math.min(2310,player.y+dy*speed*dt));
  if(mag>.05){player.phase+=dt*7;state.position.x=player.x;state.position.y=player.y;}
 }
 player.fx+=(player.x-58-player.fx)*Math.min(1,dt*4.3);
 player.fy+=(player.y+27-player.fy)*Math.min(1,dt*4.3);
 camera.x+=(player.x-w*.5-camera.x)*Math.min(1,dt*4);
 camera.y+=(player.y-h*.52-camera.y)*Math.min(1,dt*4);
 drawScenery(w,h,camera.x,camera.y,getRegion(),worldTime);
 if(state.started){
  ctx.save();ctx.translate(-camera.x,-camera.y);
  // Ground paths and ambient runes.
  ctx.globalAlpha=.13;ctx.strokeStyle=getElement().color;ctx.lineWidth=18;ctx.beginPath();ctx.moveTo(350,1450);ctx.bezierCurveTo(950,1100,1220,1690,1850,1390);ctx.bezierCurveTo(2380,1080,2750,1600,3350,1200);ctx.stroke();ctx.globalAlpha=1;
  for(const m of fieldMonsters){if(m.defeated)continue;const pace=m.rank==='정예'?.2:.38,radius=m.rank==='정예'?34:62;m.x=m.homeX+Math.sin(worldTime*pace+m.seed)*radius;m.y=m.homeY+Math.cos(worldTime*pace*.73+m.seed)*radius*.58;drawMonster(m,m.x,m.y,worldTime);}
  for(const obj of fieldObjects){if(!obj.collected)drawFieldObject(obj,worldTime);}
  drawCreature(state.active,getProgress().stage,player.fx,player.fy,1.08,worldTime);
  drawAdventurer(player.x,player.y,worldTime);
  ctx.restore();
  nearMonster=nearestFieldMonster();nearObject=nearestFieldObject();
  const md=nearMonster?Math.hypot(nearMonster.x-player.x,nearMonster.y-player.y):Infinity;
  const od=nearObject?Math.hypot(nearObject.x-player.x,nearObject.y-player.y):Infinity;
  const visible=!!nearMonster||!!nearObject;
  $('#interact').style.display=visible?'block':'none';
  $('#interact').textContent=visible?(od<md?'✧ '+nearObject.name+' 채집':'⚔ '+nearMonster.name+' 도전'):'';
  if(visible)$('#interact').title=od<md?'필드 자원 채집':'필드 몬스터와 전투';
 }else{$('#interact').style.display='none';}
 // Evolution particles.
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=10*dt;
  if(p.life<=0){particles.splice(i,1);continue;}
  ctx.globalAlpha=Math.max(0,p.life);drawSpark(ctx,p.x-camera.x,p.y-camera.y,4,p.color);ctx.globalAlpha=1;
 }
 requestAnimationFrame(drawWorld);
}
function modalPracticeBlocked(){return practice&&practice.active;}
requestAnimationFrame(drawWorld);

window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 keys[k]=true;
 if(k===' '&&state.started&&!modalPracticeBlocked()&&modalRoot.classList.contains('hidden'))interactField();
});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
window.addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);joy={x:0,y:0,active:false};save();});
window.addEventListener('pagehide',save);
setInterval(()=>{if(state.started){state.position.x=player.x;state.position.y=player.y;save();}},7000);
touchZone.addEventListener('pointerdown',e=>{e.preventDefault();joy.active=true;touchZone.setPointerCapture(e.pointerId);moveJoy(e);});
touchZone.addEventListener('pointermove',e=>{if(joy.active)moveJoy(e);});
function moveJoy(e){
 const r=touchZone.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 let x=(e.clientX-cx)/43,y=(e.clientY-cy)/43,m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}
 joy.x=x;joy.y=y;touchKnob.style.transform='translate('+x*32+'px,'+y*32+'px)';
}
function stopJoy(){joy={x:0,y:0,active:false};touchKnob.style.transform='translate(0,0)';}
touchZone.addEventListener('pointerup',stopJoy);touchZone.addEventListener('pointercancel',stopJoy);
$('#interact').addEventListener('click',interactField);

function interactField(){
 if(!state.started)return;
 const m=nearMonster||nearestFieldMonster(),obj=nearObject||nearestFieldObject();
 const md=m?Math.hypot(m.x-player.x,m.y-player.y):Infinity;
 const od=obj?Math.hypot(obj.x-player.x,obj.y-player.y):Infinity;
 if(obj&&od<md){collectFieldObject(obj);return;}
 if(!m){toast('주변에 몬스터나 채집할 자원이 없습니다.');return;}
 startWildBattle(m);
}
let wildBattle=null;
function startWildBattle(m){
 const element=getElement(),enemyElement=ELEMENTS.find(e=>e.id===(m.element||getRegion().element))||ELEMENTS[0];
 wildBattle={monster:m,enemyHp:90+m.level*30+(m.rank==='정예'?90:0),playerHp:getStats().체력,enemyElement,turn:0};
 drawWildBattle('야생 몬스터가 나타났습니다.');
}
function drawWildBattle(message){
 if(!wildBattle)return;
 const m=wildBattle.monster,p=getPartner(),el=getElement(),mult=getElementMultiplier(p.element,wildBattle.enemyElement.id);
 openModal('FIELD ENCOUNTER','야생 전투',m.name+' · '+wildBattle.enemyElement.name+' 속성 · '+(m.rank||'일반')+' · 위험도 '+m.level,
 '<div class="battle-wrap"><div class="battle-side"><div class="muted">내 파트너</div><div class="hero-art" style="min-height:110px;--glow:'+el.color+'44"><canvas class="partner-preview hero-preview" data-partner="'+state.active+'" data-stage="'+getProgress().stage+'" width="400" height="280"></canvas></div><div class="list-row"><span>HP</span><strong>'+wildBattle.playerHp+' / '+getStats().체력+'</strong></div></div><div class="battle-side"><div class="muted">필드 몬스터</div><div class="hero-art" style="min-height:110px;--glow:'+wildBattle.enemyElement.color+'44"><span class="big-symbol">'+({ember:'♨',aqua:'❖',verdant:'❧',storm:'ϟ',terra:'⬡'}[state.region])+'</span></div><div class="list-row"><span>HP</span><strong>'+wildBattle.enemyHp+'</strong></div></div></div><div class="notice">속성 상성: '+(mult>1?'유리한 상성 · 피해 1.35배':mult<1?'불리한 상성 · 피해 0.75배':'일반 상성 · 피해 1.0배')+'. '+message+'</div><div class="inline-row"><button class="btn" data-action="wild-attack">일반 공격</button><button class="btn" data-action="wild-skill">속성 기술</button><button class="btn ghost" data-action="wild-run">후퇴</button></div>');
}
function wildAttack(skill){
 if(!wildBattle)return;
 const p=getPartner();
 let dmg=(skill?38:25)*(getStats().공격/65)*getElementMultiplier(p.element,wildBattle.enemyElement.id);
 wildBattle.enemyHp=Math.max(0,wildBattle.enemyHp-Math.round(dmg));wildBattle.turn++;
 if(wildBattle.enemyHp<=0){wildVictory();return;}
 let received=12+wildBattle.monster.level*3;
 received*=getElementMultiplier(wildBattle.enemyElement.id,p.element);
 received=Math.max(4,received-Math.max(0,getStats().방어-45)*.04);
 wildBattle.playerHp-=Math.round(received);
 if(wildBattle.playerHp<=0){wildBattle=null;openModal('FIELD RETREAT','전투에서 후퇴','파트너가 안전한 곳으로 물러났습니다. 체력을 회복하고 다시 도전하세요.','<div class="hero-art"><span class="big-symbol">✧</span></div><button class="btn" data-action="close">필드로 돌아가기</button>');return;}
 drawWildBattle(skill?'속성 기술을 적중시켰습니다.':'공격을 적중시켰습니다.');
}
function wildVictory(){
 const m=wildBattle.monster;
 m.defeated=true;const pr=getProgress();pr.defeats++;levelUpPartner(state.active,30+m.level*10);playerXp(25);state.player.coins+=(35+m.level*10)*(m.rank==='정예'?2:1);
 state.items.exp++;const stone=getStoneKey(getPartner().element);
 if(Math.random()<.48)state.items[stone]=(state.items[stone]||0)+1;
 state.quests.hunt++;state.totalBattles++;
 let recruited=null;
 if(Math.random()<.24){
  const candidates=PARTNERS.filter(p=>p.element===getRegion().element&&!state.owned.includes(p.id));
  if(candidates.length){recruited=candidates[Math.floor(Math.random()*candidates.length)];state.owned.push(recruited.id);getProgress(recruited.id);}
 }
 save();updateHud();wildBattle=null;
 openModal('FIELD CLEAR','전투 승리','필드 몬스터를 쓰러뜨렸습니다.',
 '<div class="hero-art" style="min-height:120px;--glow:'+getElement().color+'44"><span class="big-symbol">✦</span></div><div class="list-row"><span>파트너 경험치</span><strong>+'+(30+m.level*10)+'</strong></div><div class="list-row"><span>코인</span><strong>+'+(35+m.level*10)+'</strong></div><div class="list-row"><span>경험치 결정</span><strong>+1</strong></div><div class="list-row"><span>속성 성장석</span><strong>'+(state.items[stone]||0)+'개 보유</strong></div>'+(recruited?'<div class="notice">새로운 파트너를 발견했습니다! '+ICONS[recruited.id]+' '+recruited.species+'의 첫 단계 '+recruited.forms[0]+'가 도감에 등록되었습니다.</div>':'')+'<button class="btn" data-action="close">필드로 돌아가기</button>');
}
function wildRun(){wildBattle=null;closeModal();toast('전투에서 후퇴했습니다.');}

function claimRecruitment(id){if(!state.owned.includes(id)){state.owned.push(id);getProgress(id);save();}}

document.addEventListener('click',e=>{
 const starter=e.target.closest('[data-starter]');
 if(starter){chooseStarter(starter.dataset.starter);return;}
 const btn=e.target.closest('[data-action]');
 if(!btn)return;
 const a=btn.dataset.action,id=btn.dataset.id,kind=btn.dataset.kind;
 if(a==='continue'){enterWorld();}
 else if(a==='begin-adventure')startAdventure();
 else if(a==='partner')openPartnerMenu();
 else if(a==='partner-detail')partnerDetail(id);
 else if(a==='codex')openCodex();
 else if(a==='codex-detail')openCodexDetail(id);
 else if(a==='choose-active'){if(!state.owned.includes(id))return;state.active=id;save();updateHud();closeModal();toast(getPartner().forms[getProgress().stage-1]+'가 대표 파트너가 되었습니다.');}
 else if(a==='evolve')openEvolution();
 else if(a==='evolve-now')evolveNow();
 else if(a==='items')openItems();
 else if(a==='use-exp')useExp();
 else if(a==='use-bond')useBond();
 else if(a==='partner-train')useExp(id);
 else if(a==='partner-bond')useBond(id);
 else if(a==='equipment')openEquipment();
 else if(a==='equip')equipWeapon(id);
 else if(a==='deck')openDeck();
 else if(a==='toggle-deck')toggleDeck(id);
 else if(a==='summon')openSummon(kind);
 else if(a==='gacha-pull')pullGacha(kind,Number(btn.dataset.count)||1);
 else if(a==='map')openMap();
 else if(a==='travel')travelTo(id);
 else if(a==='missions')openMissions();
 else if(a==='claim-quest')claimQuest(id);
 else if(a==='friends')openFriends();
 else if(a==='profile')openProfile();
 else if(a==='settings')openSettings();
 else if(a==='battle')openBattle();
 else if(a==='start-practice')startPractice();
 else if(a==='use-card')useCard(id);
 else if(a==='leave-practice')leavePractice();
 else if(a==='wild-attack')wildAttack(false);
 else if(a==='wild-skill')wildAttack(true);
 else if(a==='wild-run')wildRun();
 else if(a==='close')closeModal();
 else if(a==='save-nickname'){
  const input=$('#nickname-input'),value=(input?.value||'').trim().slice(0,12);
  if(!value){toast('닉네임을 입력해 주세요.');return;}
  state.player.nickname=value;save();updateHud();openProfile();toast('닉네임을 저장했습니다.');
 }
});
if(state.started&&state.owned.length){updateHud();}
