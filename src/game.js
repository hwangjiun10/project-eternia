import { extractPartner } from './reference-sheet.js';
import { ELEMENTS, PARTNERS, ADVANTAGE, ITEMS, CARDS, getElementMultiplier } from './catalog.js';
import { getEvolutionRequirement, evolvePartner, stageStatMultiplier } from './evolution.js';
import { BASIC_ACTION_COOLDOWN, BASIC_GUARD_SECONDS, BASIC_ATTACK_DAMAGE, SKILL_COOLDOWN_BAR_SECONDS, getCardCooldownSeconds, cardCooldownRemaining, isCooldownReady, isInsideTerritory, clampToTerritory, guardDamage, reduceByArmor, armorMultiplier } from './battle-rules.js';
import { normalizeBattleDeck, MATCH_COUNTDOWN, remainingMatchSeconds } from './game-rules.js';
import { WEAPON_POOL, WEAPON_RARITY_WEIGHTS, getWeaponGachaPool } from './weapons.js';

const $ = (q) => document.querySelector(q);
const canvas = $('#world');
let ctx = canvas.getContext('2d', { alpha: false });
const modalRoot = $('#modal-root');
const modalTitle = $('#modal-title');
const modalEyebrow = $('#modal-eyebrow');
const modalDesc = $('#modal-desc');
const modalBody = $('#modal-body');
const toastNode = $('#toast');
const runtimeErrorNode = $('#runtime-error');
function reportRuntimeIssue(message){
 if(!runtimeErrorNode)return;
 const detail=runtimeErrorNode.querySelector('[data-error-detail]');
 if(detail)detail.textContent=String(message||'알 수 없는 실행 오류').slice(0,180);
 runtimeErrorNode.classList.remove('hidden');
}
window.addEventListener('error',event=>reportRuntimeIssue(event.message||'게임 스크립트를 불러오지 못했습니다.'));
window.addEventListener('unhandledrejection',event=>reportRuntimeIssue(event.reason?.message||event.reason||'비동기 처리 중 문제가 발생했습니다.'));
const touchZone = $('#touch-zone');
const touchKnob = $('#touch-knob');
let joy={x:0,y:0,active:false};
if ((navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window) document.body.classList.add('touch-device');

const STARTERS = ['ashcat','droplet','mossdeer','rockboar'];
const PARTNER_ART = Object.create(null);
let partnerSheetReady=false;
let partnerSheetFailed=false;
const ICONS = {
 ashcat:'🐈',emberbird:'🐦',magma:'🌋',droplet:'🦭',coralserpent:'🐉',mistjelly:'🪼',
 mossdeer:'🦌',flowerowl:'🦉',mushroom:'🍄',rockboar:'🐗',claygolem:'🗿',crystalfox:'🦊'
};

const FIRST_BY_ELEMENT = Object.fromEntries(ELEMENTS.map((el,i)=>[el.id,STARTERS[i]]));
const DEFAULT_DECK = ['summon','flare','tide','vine','storm','wall','shield','dash'];
const ADMIN_ACCESS_CODE='0126';
const ELEMENT_COLORS=Object.fromEntries(ELEMENTS.map(element=>[element.id,element.color]));

function freshState(){
 return {
  version:2,started:false,
  player:{nickname:'방랑자',level:1,xp:0,gems:120,coins:350,wins:0},
  settings:{volume:70},
  active:'ashcat',owned:[],progress:{},
  items:{exp:2,skill:1,bond:1,firestone:0,waterstone:0,grassstone:0,earthstone:0},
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
   const el=ELEMENTS[Math.max(0,Math.min(3,Number(old.type)||0))];
   const id=FIRST_BY_ELEMENT[el.id];
   base.started=true;base.active=id;base.owned=[id];
   base.player.xp=Math.max(0,Number(old.xp)||0);
   base.player.wins=Math.max(0,Number(old.wins)||0);
   base.progress[id]={stage:Math.max(1,Math.min(5,Number(old.stage)||1)),level:1,xp:0,bond:0};
  }
 }catch(e){}
 return base;
}
function normalizeState(s){
 const b=freshState();
 s.player=Object.assign(b.player,s.player||{});
 s.settings=Object.assign(b.settings,s.settings||{});
 s.settings.volume=Math.max(0,Math.min(100,Number(s.settings.volume)||0));
 s.items=Object.assign(b.items,s.items||{});
 s.quests=Object.assign(b.quests,s.quests||{});
 s.progress=s.progress||{};s.owned=Array.isArray(s.owned)?s.owned.filter(id=>PARTNERS.some(p=>p.id===id)):[];
 s.weapons=Array.isArray(s.weapons)?s.weapons:[];
 s.equipped=Object.assign({},b.equipped,s.equipped||{});
 s.cards=Array.isArray(s.cards)?s.cards.filter(id=>CARDS.some(card=>card.id===id)):DEFAULT_DECK.slice();
 s.deck=normalizeBattleDeck(s.deck,CARDS.map(card=>card.id),DEFAULT_DECK);
 s.claimed=Array.isArray(s.claimed)?s.claimed:[];
 if(!PARTNERS.some(p=>p.id===s.active))s.active=s.owned[0]||'ashcat';
 if(s.started&&!s.owned.length){s.owned=[s.active];}
 delete s.items.lightningstone;
 s.weapons=s.weapons.filter(w=>!['stormblade','stormbow'].includes(typeof w==='string'?w:w?.id));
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
function getStoneKey(element){return element+'stone';}
function getStats(id=state.active){
 const p=getPartner(id),pr=getProgress(id),base={공격:50,방어:45,체력:100,속도:50};
 p.stats.forEach((k,i)=>base[k]=(base[k]||50)+([12,10,18,8][i]||0));
 const weapon=WEAPON_POOL.find(item=>item.name===state.equipped?.[id]);
 const bonus=weapon?.bonus||{};
 for(const key of ['공격','방어','체력','속도'])base[key]+=Number(bonus[key])||0;
 const mult=stageStatMultiplier(pr.stage)+(pr.level-1)*.035;
 return {공격:Math.round(base.공격*mult),방어:Math.round(base.방어*mult),체력:Math.round(base.체력*mult),속도:Math.round(base.속도*mult),skillPower:1+(bonus.skillPower||0),weapon:weapon?.name||null};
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
  const partner=getPartner(id),el=getElement(id),selected=state.active===id,stage=state.progress[id]?.stage||1;
  return '<button class="starter '+(selected?'selected':'')+'" style="--el:'+el.color+'" data-starter="'+id+'" aria-pressed="'+selected+'"><canvas class="partner-preview starter-preview" data-partner="'+id+'" data-stage="'+stage+'" width="120" height="80"></canvas><b>'+partner.forms[stage-1]+'</b><small>'+el.name+'</small></button>';
 }).join('');
 const active=getPartner(),progress=getProgress(),element=getElement();
 const hero=$('#lobby-main-partner');
 if(hero){hero.dataset.partner=active.id;hero.dataset.stage=progress.stage;}
 const label=$('#lobby-partner-name'),sub=$('#lobby-partner-element');
 if(label)label.textContent=active.forms[progress.stage-1];
 if(sub)sub.textContent=element.name+' 속성 · '+progress.stage+'단계';
 $('#title-message').innerHTML='<div class="mode-grid"><button class="mode-card cpu-mode" data-action="cpu-match"><span class="mode-symbol">⚔</span><b>CPU 대전</b><small>3분 · 로컬 AI 상대</small><em>전투 시작</em></button><button class="mode-card online-mode" data-action="online-match"><span class="mode-symbol">◇</span><b>온라인 대전</b><small>실시간 대전 연결 메뉴</small><em>대전 메뉴 열기</em></button></div><div class="lobby-save-note">8장 덱을 구성하고 대표 파트너를 선택해 전투에 입장하세요.</div>';
 document.body.classList.add('lobby-open');
 $('#ui').classList.add('lobby-mode');
 $('#ui').classList.remove('in-battle');
 $('#battle-screen').classList.add('hidden');
 requestAnimationFrame(()=>{renderPartnerPreviews(grid);renderPartnerPreviews($('#lobby-main-partner').parentElement);});
}
function enterWorld(mode='cpu'){
 state.deck=normalizeBattleDeck(state.deck,CARDS.map(card=>card.id),DEFAULT_DECK);
 if(state.deck.length!==8){
  toast('전투 덱을 복구하지 못했습니다. 카드 덱을 다시 확인해 주세요.');
  return;
 }
 save();
 $('#title-screen').classList.add('hidden');
 modalRoot.classList.add('hidden');
 document.body.classList.remove('lobby-open');
 $('#ui').classList.remove('lobby-mode');
 $('#ui').classList.add('in-battle');
 updateHud();
 const started=startPractice(mode);
 if(!started){
  $('#title-screen').classList.remove('hidden');
  document.body.classList.add('lobby-open');
  $('#battle-screen').classList.add('hidden');
  $('#ui').classList.remove('in-battle');
 }
}
function chooseStarter(id){
 const allowed=state.started?state.owned:STARTERS;
 if(!allowed.includes(id))return;
 state.active=id;
 document.querySelectorAll('.starter').forEach(node=>{
  const selected=node.dataset.starter===id;
  node.classList.toggle('selected',selected);
  node.setAttribute('aria-pressed',String(selected));
 });
 const p=getPartner(),pr=getProgress(),el=getElement(),hero=$('#lobby-main-partner');
 if(hero){hero.dataset.partner=id;hero.dataset.stage=pr.stage;}
 const label=$('#lobby-partner-name'),sub=$('#lobby-partner-element');
 if(label)label.textContent=p.forms[pr.stage-1];
 if(sub)sub.textContent=el.name+' 속성 · '+pr.stage+'단계';
 renderPartnerPreviews($('#starter-grid'));renderPartnerPreviews($('#lobby-main-partner').parentElement);
}
function beginCpuMatch(){
 if(!state.started||!state.owned.length){
  state.started=true;
  state.owned=[state.active];
  state.progress[state.active]={stage:1,level:1,xp:0,bond:0,defeats:0};
  save();
 }
 enterWorld('cpu');
}
function openOnlineLobby(){
 openModal('ONLINE ARENA · NETWORK GATEWAY','온라인 대전','온라인 대전 메뉴입니다. 현재 프로젝트에는 실시간 매칭 서버가 아직 연결되지 않았습니다.',
 '<div class="online-portal"><div class="online-portal-emblem">◇</div><div class="online-state"><i></i><b>ARENA SERVER OFFLINE</b><span>서버 연결 대기</span></div><div class="online-mode-options"><div class="list-row"><span>빠른 매칭</span><strong>서버 준비 중</strong></div><div class="list-row"><span>친구 초대 / 방 코드</span><strong>서버 준비 중</strong></div><div class="list-row"><span>실시간 PvP 동기화</span><strong>미연결</strong></div></div><div class="notice">이 화면은 온라인 대전 진입 UI입니다. 서로 다른 기기의 실제 대전은 계정·매칭·전투 동기화 서버가 연결된 뒤 활성화됩니다. 현재 CPU 대전은 정상적으로 플레이할 수 있습니다.</div><button class="btn" data-action="close">로비로 돌아가기</button></div>');
}
function startAdventure(){beginCpuMatch();}
setupTitle();

function updateHud(){
 const fields=[
  ['#nickname',state.player.nickname],
  ['#player-level','Lv.'+state.player.level],
  ['#gems',state.player.gems],
  ['#coins',state.player.coins]
 ];
 fields.forEach(([selector,value])=>{const node=$(selector);if(node)node.textContent=value;});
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
 '<div class="inline-row" style="justify-content:space-between;margin-bottom:14px"><span class="muted">보유 파트너 '+state.owned.length+' / 12</span><button class="btn ghost" data-action="codex">전체 도감 보기</button></div><div class="grid">'+(cards||'<div class="notice">아직 파트너가 없습니다. 첫 파트너를 선택해 주세요.</div>')+'</div>');
}
function openCodex(){
 const tiles=PARTNERS.map(p=>{
  const owned=state.owned.includes(p.id),pr=owned?getProgress(p.id):null,el=getElement(p.id);
  return '<button class="partner-tile" data-action="codex-detail" data-id="'+p.id+'"><div class="tile-top"><span>'+el.icon+' '+el.name+'</span><span>'+(owned?'보유 · '+pr.stage+'/5':'미발견')+'</span></div><div class="tile-art"><canvas class="partner-preview '+(owned?'':'locked')+'" data-partner="'+p.id+'" data-stage="'+(owned?pr.stage:1)+'" width="140" height="100"></canvas></div><div class="tile-name">'+(owned?p.forms[pr.stage-1]:'미확인 파트너')+'</div><div class="tile-sub">'+p.species+' · '+p.role+'</div></button>';
 }).join('');
 openModal('BESTIARY · 12 SPECIES','파트너 도감','네 속성, 열두 종족의 다섯 단계 진화 경로를 확인합니다. 잠긴 파트너의 정보도 미리 볼 수 있습니다.',
 '<div class="inline-row" style="justify-content:space-between;margin-bottom:13px"><span class="muted">수집 '+state.owned.length+' / 12 종족 · 전체 진화 형태 60종</span><span class="muted">미발견은 실루엣으로 표시</span></div><div class="grid">'+tiles+'</div>');
}
function openCodexDetail(id){
 const p=getPartner(id),owned=state.owned.includes(id),pr=owned?getProgress(id):{stage:0,level:0,xp:0,bond:0},el=getElement(id);
 const stageRows=p.forms.map((name,i)=>'<div class="evo-step '+(owned&&i+1===pr.stage?'current':'')+'"><div class="evo-num">STAGE '+(i+1)+'</div><div class="evo-name">'+name+'</div><div class="muted" style="margin-top:6px">'+p.looks[i]+'</div></div>').join('');
 openModal('BESTIARY ENTRY · '+el.name,p.species,el.name+' 속성 · '+p.rarity+' · '+p.role,
 '<div class="detail-layout"><div><div class="hero-art" style="--glow:'+el.color+'55"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="'+(owned?pr.stage:1)+'" width="400" height="280"></canvas></div><div class="notice">'+p.lore+'</div><div class="muted">'+(owned?'보유 중 · Lv.'+pr.level+' · 현재 '+pr.stage+'단계':'아직 발견하지 못한 종족입니다. 해당 속성 파트너 카드를 획득해 보세요.')+'</div></div><div><div class="muted" style="margin-bottom:10px">5단계 진화 도감</div><div class="evo-row">'+stageRows+'</div><div class="skill-list" style="margin-top:14px"><div class="skill"><b>전투 역할</b><p>'+p.role+'</p></div><div class="skill"><b>고유 무기</b><p>'+p.weapon+'</p></div><div class="skill"><b>패시브</b><p>'+p.passive+'</p></div><div class="skill"><b>일반 공격</b><p>'+p.basicAttack+'</p></div><div class="skill"><b>액티브 스킬</b><p>'+p.activeSkill+'</p></div><div class="skill"><b>궁극기</b><p>'+p.ultimate+'</p></div></div><div class="inline-row" style="margin-top:14px"><button class="btn ghost" data-action="codex">도감으로</button>'+(owned?'<button class="btn" data-action="partner-detail" data-id="'+id+'">파트너 카드</button>':'')+'</div></div></div>');
}
function openEvolution(){
 const id=state.active,p=getPartner(),pr=getProgress(),el=getElement();
 if(pr.stage>=5){
  openModal('AWAKENING COMPLETE','궁극 진화 완료','이 파트너는 다섯 번째 진화를 마쳤습니다.','<div class="hero-art" style="--glow:'+el.color+'66"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="5" width="400" height="280"></canvas></div><div class="notice">'+p.forms[4]+' · '+p.ultimate+'</div>');
  return;
 }
 const requirement=getEvolutionRequirement(pr.stage,p.element);
 const levelReq=requirement.requiredLevel,stoneReq=requirement.stoneCount,bondReq=requirement.bondCount;
 const stone=requirement.stoneKey,have=state.items[stone]||0,ok=pr.level>=levelReq&&have>=stoneReq&&pr.bond>=bondReq;
 const stepCards=p.forms.map((n,i)=>'<div class="evo-step '+(i+1===pr.stage?'current':'')+'"><div class="evo-num">STAGE '+(i+1)+'</div><div class="evo-name">'+n+'</div><div class="muted">'+(i+1<=pr.stage?'확인':'잠김')+'</div><canvas class="partner-preview evo-preview" data-partner="'+id+'" data-stage="'+(i+1)+'" width="110" height="74"></canvas></div>').join('');
 openModal('EVOLUTION ALTAR','진화의 제단',p.species+' · '+p.forms[pr.stage-1]+'에서 '+p.forms[requirement.nextStage-1]+'로 성장합니다.',
 '<div class="evo-row">'+stepCards+'</div><div class="detail-layout" style="margin-top:20px"><div class="hero-art" style="--glow:'+el.color+'55"><canvas class="partner-preview hero-preview" data-partner="'+id+'" data-stage="'+pr.stage+'" width="400" height="280"></canvas></div><div><h3 style="color:#f5dfb6;margin:0 0 10px">'+p.forms[pr.stage-1]+' → '+p.forms[requirement.nextStage-1]+'</h3><div class="notice">'+p.looks[requirement.nextStage-1]+'</div><div class="list-row"><span>파트너 레벨</span><strong>'+pr.level+' / '+levelReq+' '+(pr.level>=levelReq?'✓':'· 부족')+'</strong></div><div class="list-row"><span>'+ITEMS.find(x=>x.id===stone)?.name+'</span><strong>'+have+' / '+stoneReq+' '+(have>=stoneReq?'✓':'· 부족')+'</strong></div><div class="list-row"><span>친밀도</span><strong>'+pr.bond+' / '+bondReq+' '+(pr.bond>=bondReq?'✓':'· 부족')+'</strong></div><div class="list-row"><span>아레나 전투 경험</span><strong>'+pr.defeats+'회</strong></div><button class="btn" data-action="evolve-now" '+(ok?'':'disabled')+' style="margin-top:15px">진화 연출 시작</button><p class="muted" style="margin-top:8px">'+(ok?'진화 시 성장석을 소모하고 고유 진화 연출과 외형 강화가 진행됩니다.':'레벨·성장석·친밀도를 모두 충족해야 합니다. 친밀도 열매를 사용하고 아레나에서 경험치를 쌓으세요.')+'</p></div></div>');
}
function playEvolutionCinematic(partnerId,stage){
 const overlay=$('#evolution-cinematic'),image=$('#evolution-cinematic-image'),name=$('#evolution-cinematic-name'),stageLabel=$('#evolution-cinematic-stage');
 const partner=getPartner(partnerId),element=ELEMENTS.find(item=>item.id===partner.element)||ELEMENTS[0];
 if(!overlay||!image){openEvolution();return;}
 image.dataset.partner=partnerId;image.dataset.stage=String(stage);image.style.setProperty('--evolution-color',element.color);
 name.textContent=partner.forms[stage-1];stageLabel.textContent='STAGE '+stage+' · AWAKENING';
 renderPartnerPreviews(overlay);
 overlay.classList.remove('hidden','evolution-burst');void overlay.offsetWidth;overlay.classList.add('evolution-burst');
 playSfx('evolve');
 setTimeout(()=>{overlay.classList.add('hidden');overlay.classList.remove('evolution-burst');openEvolution();},2350);
}
function evolveNow(){
 const p=getPartner(),pr=getProgress(),result=evolvePartner(pr,state.items,p.element);
 if(!result.ok){
  toast(result.reason==='max-stage'?'이미 최종 진화 형태입니다.':result.reason==='bond'?'파트너 친밀도가 부족합니다.':'진화 조건이 아직 충족되지 않았습니다.');
  return;
 }
 state.progress[state.active]=result.progress;state.items=result.items;state.player.gems+=10;
 save();updateHud();
 playEvolutionCinematic(state.active,result.progress.stage);
}

function openItems(){
 const rows=ITEMS.map(item=>'<div class="list-row"><div class="inline-row"><span style="font-size:20px;color:#e9d39e">'+item.icon+'</span><div><b>'+item.name+'</b><div class="muted">'+item.desc+'</div></div></div><strong>× '+(state.items[item.id]||0)+'</strong></div>').join('');
 openModal('INVENTORY','아이템 보관함','전투와 소환에서 얻은 파트너 육성 재료입니다.','<div class="inline-row" style="justify-content:space-between;margin-bottom:8px"><span class="muted">보유 아이템</span><button class="btn ghost" data-action="summon">재료 소환</button></div>'+rows+'<div class="notice">경험치 결정은 현재 대표 파트너에게 사용됩니다. 성장석은 진화 단계에 따라 필요한 수량이 달라집니다.</div><div class="inline-row"><button class="btn" data-action="use-exp">경험치 결정 사용</button><button class="btn ghost" data-action="use-bond">친밀도 열매 사용</button></div>');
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
 const id=state.active,p=getPartner(id),owned=state.weapons,activeWeapon=WEAPON_POOL.find(w=>w.name===state.equipped[id]);
 const list=WEAPON_POOL.map(w=>{
  const has=owned.includes(w.id),equipped=state.equipped[id]===w.name;
  return '<div class="game-card"><span class="cost">'+w.icon+'</span><div class="muted">'+w.rarity+' · '+w.type+'</div><h4>'+w.name+'</h4><p>'+w.effect+'</p><button class="btn '+(has?'':'ghost')+'" data-action="equip" data-id="'+w.id+'" '+(has?'':'disabled')+'>'+(equipped?'장착 중':has?'장착하기':'미보유')+'</button></div>';
 }).join('');
 const bonus=activeWeapon?.effect||'무기 효과 없음',stats=getStats(id);
 openModal('EQUIPMENT','전용 무기','장착한 무기는 공격·방어·체력·속도와 스킬 위력을 실제 전투에 반영합니다.',
 '<div class="notice">현재 파트너: '+p.forms[getProgress(id).stage-1]+' · 장착: '+(activeWeapon?.name||'없음')+'<br>'+bonus+'<br>현재 능력치 · 공격 '+stats.공격+' / 방어 '+stats.방어+' / 체력 '+stats.체력+' / 속도 '+stats.속도+'</div><div class="card-grid">'+list+'</div><div class="inline-row" style="margin-top:14px"><button class="btn" data-action="summon" data-kind="equipment">전용 무기 소환</button></div>');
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
 if(state.player.gems<cost){toast('보석이 부족합니다. 전투 승리와 중복 카드 보상으로 모을 수 있습니다.');return;}
 state.player.gems-=cost;
 const results=[];
 const rarities=WEAPON_RARITY_WEIGHTS.map(item=>item.rarity),weights=WEAPON_RARITY_WEIGHTS.map(item=>item.weight);
 for(let i=0;i<count;i++){
  let roll=Math.random()*100,rarity='일반';
  for(let j=0;j<weights.length;j++){if(roll<weights[j]){rarity=rarities[j];break;}roll-=weights[j];}
  if(kind==='materials'){
   const pools={일반:['exp','bond'],고급:['skill','bond'],희귀:[getStoneKey(getPartner().element),'exp'],영웅:[getStoneKey(getPartner().element),'skill'],전설:['skill',getStoneKey(getPartner().element)]};
   const pool=pools[rarity],item=pool[Math.floor(Math.random()*pool.length)];
   state.items[item]=(state.items[item]||0)+1;results.push((ITEMS.find(x=>x.id===item)?.name||item)+' ['+rarity+']');
  }else if(kind==='equipment'){
   const pool=getWeaponGachaPool(rarity),w=pool[Math.floor(Math.random()*pool.length)];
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
function openFriends(){
 openModal('SOCIAL GUILD','친구와 함께','계정·친구·초대 코드는 서버 인증과 실시간 동기화가 연결된 뒤 사용할 수 있습니다.',
 '<div class="hero-art" style="min-height:140px;--glow:#8bcfff44"><span class="big-symbol">♙</span></div><div class="notice"><b>온라인 기능 상태: 서버 연결 전</b><br>현재 버전은 브라우저 로컬 저장 기반입니다. 회원 가입, 친구 검색, 방 코드, 협동 전투, 실시간 PvP를 완료했다고 표시하지 않습니다. 이 기능을 열려면 인증·데이터베이스·실시간 통신 서버와 서버 측 전투 검증이 추가되어야 합니다.</div><div class="list-row"><span>로컬 플레이 기록</span><strong>사용 가능</strong></div><div class="list-row"><span>친구 검색 / 초대</span><strong>서버 필요</strong></div><div class="list-row"><span>실시간 PvP</span><strong>서버 필요</strong></div><button class="btn" data-action="battle">연습 전투 해보기</button>');
}
function openProfile(){
 openModal('TRAVELER PROFILE','모험가 정보','이 기기에 저장되는 로컬 프로필입니다.',
 '<div class="detail-layout"><div class="hero-art"><span class="big-symbol">✦</span></div><div><div class="list-row"><span>닉네임</span><strong>'+safeText(state.player.nickname)+'</strong></div><label class="muted" for="nickname-input">닉네임 변경</label><input id="nickname-input" maxlength="12" value="'+safeText(state.player.nickname)+'" style="display:block;width:100%;padding:10px;margin:8px 0;background:#ffffff0a;color:white;border:1px solid #ffffff33;border-radius:9px"><button class="btn" data-action="save-nickname">변경 저장</button><div class="list-row"><span>플레이어 레벨</span><strong>'+state.player.level+'</strong></div><div class="list-row"><span>승리 횟수</span><strong>'+state.player.wins+'</strong></div><div class="list-row"><span>보유 파트너</span><strong>'+state.owned.length+' / 12</strong></div></div></div>');
}
function openElementGuide(){
 const rows=ELEMENTS.map(element=>{
  const counter=ADVANTAGE[element.id];
  const weak=ELEMENTS.find(candidate=>ADVANTAGE[candidate.id]===element.id);
  return '<div class="element-guide-row"><span class="element-guide-icon" style="--el:'+element.color+'">'+element.icon+'</span><div><b>'+element.name+' 속성</b><small>우위: '+(ELEMENTS.find(item=>item.id===counter)?.name||'-')+' 속성 · '+(weak?.name||'-')+' 속성에 불리</small></div><strong>1.35×</strong></div>';
 }).join('');
 openModal('ELEMENT MATCHUP','속성 상성 안내','속성 우위는 피해량 1.35배, 불리한 상성은 0.75배로 적용됩니다.',
 '<div class="element-guide-list">'+rows+'</div><div class="element-cycle-note">불 → 풀 → 물 → 땅 → 불</div><div class="notice">같은 속성끼리는 기본 피해량 1.0배입니다. 카드와 파트너의 속성을 확인한 뒤 상대 진영에 배치하세요.</div>');
}
function openEvolutionGuide(){
 const p=getPartner(),pr=getProgress();
 const rows=p.forms.map((name,index)=>{
  const stage=index+1;
  const req=stage<5?getEvolutionRequirement(stage,p.element):null;
  return '<div class="evolution-guide-row '+(stage===pr.stage?'current':'')+'"><div class="evolution-guide-stage">STAGE '+stage+'</div><b>'+name+'</b><small>'+(req?'레벨 '+req.requiredLevel+' · '+req.stoneCount+'개 성장석 · 친밀도 '+req.bondCount:'최종 진화')+'</small></div>';
 }).join('');
 openModal('EVOLUTION SYSTEM','진화 안내','현재 대표 파트너 '+p.species+'의 다섯 단계 성장 경로입니다.',
 '<div class="evolution-guide-hero"><canvas class="partner-preview" data-partner="'+p.id+'" data-stage="'+pr.stage+'" width="220" height="140"></canvas><div><b>'+p.forms[pr.stage-1]+'</b><small>현재 '+pr.stage+' / 5단계 · Lv.'+pr.level+'</small></div></div><div class="evolution-guide-list">'+rows+'</div><div class="notice">진화는 레벨 조건과 해당 속성 성장석을 모두 충족해야 합니다. 조건 충족 후 파트너 메뉴의 진화 제단에서 진행할 수 있습니다.</div>');
}
let practice=null,practiceTimer=0,matchCountdownTimers=[];
const heldKeys=new Set();
let cardPointerState=null,suppressCardClickUntil=0;
let masterAudioContext=null;
function playSfx(kind='tap'){
 const volume=Math.max(0,Math.min(1,(state.settings?.volume??70)/100));
 if(!volume)return;
 try{
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)return;
  masterAudioContext=masterAudioContext||new AudioCtor();
  if(masterAudioContext.state==='suspended')masterAudioContext.resume();
  const ctxAudio=masterAudioContext,osc=ctxAudio.createOscillator(),gain=ctxAudio.createGain();
  const presets={tap:[420,520,.07,'sine'],attack:[190,95,.13,'triangle'],guard:[260,520,.2,'sine'],fire:[310,95,.22,'sawtooth'],water:[520,240,.28,'sine'],grass:[360,640,.24,'triangle'],earth:[130,70,.3,'triangle'],evolve:[170,920,.85,'sawtooth']};
  const [start,end,duration,wave]=presets[kind]||presets.tap;
  const now=ctxAudio.currentTime;
  osc.type=wave;osc.frequency.setValueAtTime(start,now);osc.frequency.exponentialRampToValueAtTime(Math.max(35,end),now+duration);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*.1),now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  osc.connect(gain);gain.connect(ctxAudio.destination);osc.start(now);osc.stop(now+duration+.02);
 }catch(error){console.warn('Audio unavailable',error);}
}
function setMasterVolume(value){
 state.settings.volume=Math.max(0,Math.min(100,Number(value)||0));save();
 const label=$('#volume-value');if(label)label.textContent=state.settings.volume+'%';
}
const ETERNIA_SESSION_ID=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():'session-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const localSessions=new Map();
let adminUnlocked=false;
let presenceChannel=null;
try{if('BroadcastChannel' in window){presenceChannel=new BroadcastChannel('eternia-local-presence-v1');presenceChannel.onmessage=event=>{const data=event.data;if(!data||!data.id||data.id===ETERNIA_SESSION_ID)return;if(data.type==='bye')localSessions.delete(data.id);else{localSessions.set(data.id,{...data,seen:Date.now()});if(data.type==='hello')sendLocalPresence();if(adminUnlocked&&$('#modal-title')?.textContent==='관리자 실험실')refreshAdminPresence();}};}}catch(error){console.warn('Local session channel unavailable',error);}
function getLocalSession(){
 return{id:ETERNIA_SESSION_ID,nickname:state.player.nickname||'방랑자',mode:practice?.active?'전투':'로비',type:practice?.mode||'lobby'};
}
function sendLocalPresence(){
 const data=getLocalSession();data.type='heartbeat';data.seen=Date.now();localSessions.set(ETERNIA_SESSION_ID,data);
 try{presenceChannel?.postMessage(data);}catch(error){}
}
function refreshAdminPresence(){
 const root=$('#admin-session-list');if(!root)return;
 const now=Date.now();for(const [id,session] of localSessions)if(id!==ETERNIA_SESSION_ID&&now-(session.seen||0)>8500)localSessions.delete(id);
 const sessions=[...localSessions.values()].sort((a,b)=>a.id===ETERNIA_SESSION_ID?-1:b.id===ETERNIA_SESSION_ID?1:0);
 root.innerHTML=sessions.map(session=>'<div class="admin-session-row"><span class="admin-session-dot"></span><b>'+safeText(session.nickname||'방랑자')+'</b><small>'+(session.id===ETERNIA_SESSION_ID?'이 탭':'같은 브라우저의 다른 탭')+' · '+safeText(session.mode||'로비')+'</small></div>').join('')||'<div class="notice">현재 확인된 탭이 없습니다.</div>';
}
sendLocalPresence();
setInterval(sendLocalPresence,3000);
window.addEventListener('pagehide',()=>{try{presenceChannel?.postMessage({type:'bye',id:ETERNIA_SESSION_ID});}catch(error){}});
function adminPartnerFormsHtml(){
 return PARTNERS.map(partner=>{
  const element=ELEMENTS.find(item=>item.id===partner.element)||ELEMENTS[0];
  return partner.forms.map((form,index)=>'<article class="admin-form-card" style="--admin-element:'+element.color+'"><div class="admin-form-art"><canvas class="partner-preview admin-stage-preview" data-partner="'+partner.id+'" data-stage="'+(index+1)+'" width="150" height="110"></canvas><span>STAGE '+(index+1)+'</span></div><b>'+safeText(form)+'</b><small>'+element.name+' · '+safeText(partner.species)+'</small><button class="admin-test-btn" data-action="admin-test" data-id="'+partner.id+'" data-stage="'+(index+1)+'">이 형태로 시험 전투</button></article>').join('');
 }).join('');
}
function openAdminRoom(){
 if(!adminUnlocked){openSettings();toast('관리자 비밀번호를 입력해 주세요.');return;}
 sendLocalPresence();
 openModal('ADMIN LAB · LOCAL TEST MODE','관리자 실험실','60개 진화 형태를 저장 데이터에 영향을 주지 않고 시험할 수 있습니다.',
 '<div class="admin-warning">관리자 전용 테스트 화면 · 시험 전투의 보상과 진화 상태는 저장되지 않습니다.</div><div class="admin-section-head"><b>접속 현황</b><small>같은 브라우저에서 열린 ETERNIA 탭만 확인합니다.</small></div><div id="admin-session-list" class="admin-session-list"></div><div class="admin-section-head"><b>전체 진화 캐릭터 · 60종</b><small>원하는 단계의 캐릭터를 눌러 해당 외형과 전투 모션을 시험하세요.</small></div><div class="admin-form-grid">'+adminPartnerFormsHtml()+'</div><div class="notice">실제 전 세계 플레이어의 접속 현황은 온라인 서버가 연결된 뒤에만 볼 수 있습니다. 이 관리자실은 브라우저 내부 테스트 세션을 표시합니다.</div>');
 refreshAdminPresence();
}
function openSettings(){
 const volume=state.settings?.volume??70;
 openModal('SYSTEM SETTINGS','설정','간단한 게임 설정과 관리자 테스트실 접속을 관리합니다.',
 '<div class="settings-row"><label for="master-volume">효과음 크기</label><b id="volume-value">'+volume+'%</b></div><input class="volume-slider" type="range" id="master-volume" min="0" max="100" value="'+volume+'"><div class="list-row"><span>저장 방식</span><strong>이 기기 브라우저</strong></div><div class="list-row"><span>전투 조작</span><strong>조이스틱 이동 · 카드 드래그</strong></div><div class="settings-spacer"></div><div class="admin-gate"><div class="admin-gate-title">ADMIN ACCESS</div><h3>관리자실 접속</h3><p>아래 비밀번호를 입력하면 모든 진화 캐릭터를 시험할 수 있습니다.</p><input id="admin-password" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="관리자 비밀번호"><button class="btn" data-action="admin-login">관리자실 입장</button><small>관리자 테스트용 클라이언트 화면입니다. 실제 계정·서버 보안은 별도 구현이 필요합니다.</small></div>');
}

function clearMatchCountdown(){
 matchCountdownTimers.forEach(timer=>clearTimeout(timer));
 matchCountdownTimers=[];
 const node=$('#match-countdown');
 if(node)node.classList.add('hidden');
}
function stopPractice(){
 if(practiceTimer){clearInterval(practiceTimer);practiceTimer=0;}
 clearMatchCountdown();
 if(practice){practice.active=false;practice.countdown=false;}
}
function openBattle(){modalRoot.classList.add('hidden');startPractice();}
function createBattleFighter(partnerId,stage,side,x,y){
 const partner=getPartner(partnerId),element=ELEMENTS.find(item=>item.id===partner.element)||ELEMENTS[0];
 const stats=state.owned.includes(partnerId)?getStats(partnerId):{체력:100*stageStatMultiplier(stage),공격:65*stageStatMultiplier(stage),방어:55*stageStatMultiplier(stage),속도:60*stageStatMultiplier(stage)};
 const maxHp=Math.round(245+stats.체력*.72+(stage-1)*42);
 return{partnerId,stage,name:partner.forms[stage-1],element:element.id,side,x,y,hp:maxHp,maxHp,
  speed:.24+stats.속도*.0008,attackDamage:Math.round((14+stats.공격*.16)*(stats.skillPower||1)),attackCooldown:Math.max(.98,1.55-stats.속도*.004),defense:stats.방어||0,skillPower:stats.skillPower||1,
  attackReadyAt:0,attackFlash:0,hitFlash:0,guardUntil:0,guardReadyAt:0,rootUntil:0,shield:0,walkPhase:Math.random()*6,skillPose:0};
}
function addCombatEffect(type,x,y,element,radius=.14,life=.7){
 if(!practice)return;
 if(practice.effects.length>=28)practice.effects.shift();
 practice.effects.push({type,x,y,element,radius,life,maxLife:life,seed:Math.random()*10});
}
function launchBattleProjectile(from,to,element,damage,side,speed=.78,kind='shot'){
 if(!practice)return;
 if(practice.projectiles.length>=24)practice.projectiles.shift();
 practice.projectiles.push({x:from.x,y:from.y,targetX:to.x,targetY:to.y,element,damage,side,speed,kind,life:0,maxLife:Math.max(.18,Math.abs(to.y-from.y)/speed),seed:Math.random()*10});
}
function applyHit(target,damage,sourceElement){
 if(!target||target.hp<=0)return 0;
 const advantage=getElementMultiplier(sourceElement,target.element);
 const amount=reduceByArmor(Math.round(damage*advantage),target.defense);
 const guarded=target.guardUntil>practice.time;
 const mitigated=guardDamage(amount,guarded);
 const absorbed=Math.min(target.shield||0,mitigated);target.shield=Math.max(0,(target.shield||0)-absorbed);
 const taken=Math.max(0,mitigated-absorbed);
 target.hp=Math.max(0,target.hp-taken);
 target.hitFlash=.28;
 addCombatEffect(guarded?'guard-hit':'hit',target.x,target.y,sourceElement,.09,.42);
 return taken;
}
function applyBasicHit(target,damage,sourceElement){
 if(!target||target.hp<=0)return 0;
 const guarded=target.guardUntil>practice.time;
 const reduced=guarded?damage*.25:damage;
 const absorbed=Math.min(target.shield||0,reduced);
 target.shield=Math.max(0,(target.shield||0)-absorbed);
 const taken=Math.max(0,reduced-absorbed);
 target.hp=Math.max(0,target.hp-taken);target.hitFlash=.28;
 addCombatEffect(guarded?'guard-hit':'hit',target.x,target.y,sourceElement,.085,.38);
 return taken;
}
function fireFighterAttack(attacker,target,side){
 if(!attacker||!target||attacker.attackReadyAt>practice.time)return;
 if(Math.abs(attacker.x-target.x)>.34)return;
 attacker.attackReadyAt=practice.time+attacker.attackCooldown;
 attacker.attackFlash=.38;attacker.skillPose=.32;
 launchBattleProjectile(attacker,{x:target.x,y:target.y},attacker.element,attacker.attackDamage,side,side==='ally'?1.05:1.0,'partner');
 playSfx(attacker.element==='fire'?'fire':attacker.element==='water'?'water':attacker.element==='grass'?'grass':'earth');
}
function beginTimedMatch(){
 if(!practice||practice.ended)return;
 practice.countdown=false;practice.active=true;
 simulationAccumulator=0;lastHudPaint=0;lastFrame=0;
 const overlay=$('#match-countdown');if(overlay)overlay.classList.add('hidden');
 syncArenaDropBounds();updatePracticeHud();
}
function runMatchCountdown(){
 const overlay=$('#match-countdown'),number=$('#countdown-number');
 if(!overlay||!number){beginTimedMatch();return;}
 const sequence=MATCH_COUNTDOWN;overlay.classList.remove('hidden','start-word','pulse');
 const display=value=>{
  if(!practice||!practice.countdown)return;
  number.textContent=value;overlay.classList.toggle('start-word',value==='START');
  overlay.classList.remove('pulse');void overlay.offsetWidth;overlay.classList.add('pulse');
  if(value==='START')playSfx('evolve');
 };
 sequence.forEach((value,index)=>matchCountdownTimers.push(setTimeout(()=>display(value),index*850)));
 matchCountdownTimers.push(setTimeout(()=>{matchCountdownTimers=[];beginTimedMatch();},3400));
}
function startAdminTrial(partnerId,stage){
 if(!adminUnlocked||!PARTNERS.some(item=>item.id===partnerId))return;
 const safeStage=Math.max(1,Math.min(5,Math.floor(stage)||1));
 $('#modal-root').classList.add('hidden');$('#title-screen').classList.add('hidden');
 document.body.classList.remove('lobby-open');$('#ui').classList.remove('lobby-mode');$('#ui').classList.add('in-battle');
 startPractice('admin',{partnerId,stage:safeStage});
}
function startPractice(mode='cpu',override=null){
 if(practice&&(practice.active||practice.countdown))return false;
 state.deck=normalizeBattleDeck(state.deck,CARDS.map(card=>card.id),DEFAULT_DECK);
 if(state.deck.length!==8){toast('전투에는 유효한 카드 8장이 필요합니다.');return false;}
 if(mode!=='admin'&&(!state.started||!state.owned.length)){
  state.started=true;state.owned=[state.active];
  if(!state.progress[state.active])state.progress[state.active]={stage:1,level:1,xp:0,bond:0,defeats:0};
 }
 if(mode!=='admin')save();
 const partnerId=mode==='admin'&&override?.partnerId?override.partnerId:state.active;
 const partner=getPartner(partnerId);
 const heroStage=mode==='admin'?Math.max(1,Math.min(5,override?.stage||1)):getProgress(partnerId).stage;
 const enemyElement=ADVANTAGE[partner.element]||'grass';
 const enemyPartner=PARTNERS.find(item=>item.element===enemyElement)||PARTNERS[0];
 const enemyStage=1;
 const deck=state.deck.slice(0,8);
 practice={
  active:false,countdown:true,mode,playerHp:1000,enemyHp:1000,energy:5,maxEnergy:10,time:0,duration:180,lastEnemy:0,
  shield:0,slowTime:0,boostTime:0,regenZones:[],damageZones:[],allyUnits:[],enemyUnits:[],effects:[],projectiles:[],
  enemyElement,enemyPartnerId:enemyPartner.id,ended:false,selectedLane:0,deployOffset:.04,
  deck,hand:deck.slice(0,4),deckCursor:4,cardReadyAt:{},selectedCard:null,
  basicAttackReadyAt:0,guardReadyAt:0,hero:createBattleFighter(partnerId,heroStage,'ally',.5,.82),
  enemyHero:createBattleFighter(enemyPartner.id,enemyStage,'enemy',.5,.18)
 };
 renderPractice();runMatchCountdown();sendLocalPresence();return true;
}
function renderBattleHand(){
 if(!practice)return;
 const handNode=$('#card-hand');if(!handNode)return;
 handNode.innerHTML=practice.hand.map(id=>{
  const card=CARDS.find(item=>item.id===id);if(!card)return '';
  const el=ELEMENTS.find(item=>item.id===card.element)||ELEMENTS[0];
  const remaining=cardCooldownRemaining(practice.cardReadyAt[id],practice.time);
  const cooling=remaining>0,lowEnergy=practice.energy<card.cost;
  return '<button class="arena-card '+(practice.selectedCard===id?'selected':'')+'" style="--card-color:'+el.color+'" data-action="use-card" data-id="'+card.id+'" '+(cooling||lowEnergy?'disabled':'')+'><span class="card-cost">'+card.cost+'</span><span class="card-type">'+card.type+' · '+el.name+'</span><strong>'+card.name+'</strong><small>'+card.desc+'</small><span class="card-cooldown" style="--cooldown-fill:'+(Math.min(1,remaining/SKILL_COOLDOWN_BAR_SECONDS)*100)+'%">'+(cooling?Math.ceil(remaining)+'초':lowEnergy?'에너지 부족':'READY · '+getCardCooldownSeconds(card)+'초')+'</span></button>';
 }).join('');
 const next=CARDS.find(item=>item.id===practice.deck[practice.deckCursor%practice.deck.length]);
 const nextNode=$('#next-card');if(nextNode)nextNode.textContent='다음 · '+(next?next.name:'-');
}
function renderPractice(){
 const ui=$('#battle-ui-content');$('#battle-screen').classList.remove('hidden');$('#ui').classList.add('in-battle');
 const adminLabel=practice.mode==='admin'?'ADMIN CHARACTER TEST':'CPU 대전 · LOCAL AI';
 ui.innerHTML='<header class="battle-topline"><div class="battle-title-lockup"><b>ETERNIA ARENA</b><small>'+adminLabel+'</small></div><div class="battle-core-group"><div class="battle-core enemy"><div class="battle-core-head"><span>상대 거점</span><b><span id="e-hp">1000</span></b></div><div class="progress"><i id="e-bar" style="width:100%"></i></div></div><div class="battle-clock" id="battle-time">03:00</div><div class="battle-core ally"><div class="battle-core-head"><span>내 거점</span><b><span id="p-hp">1000</span></b></div><div class="progress"><i id="p-bar" style="width:100%"></i></div></div></div><button class="battle-exit" data-action="leave-practice">전투 종료</button></header><div class="battle-logline" id="battle-log">내 파트너는 아래 진영에서 이동합니다. 카드를 원하는 진영에 드래그하세요.</div><section class="battle-bottom-panel"><div class="battle-card-hand" id="card-hand"></div><div class="battle-energy-panel"><div class="battle-energy-value"><span id="energy-label">5.0</span><small> / 10</small></div><div class="battle-energy-track"><i id="energy-bar" style="width:50%"></i></div><div class="battle-next-card" id="next-card">다음 카드</div></div></section><div class="battle-action-buttons"><button id="basic-attack-button" class="basic-action attack" data-action="basic-attack"><b>기본 공격</b><small>5 피해 · 7초</small></button><button id="basic-guard-button" class="basic-action guard" data-action="basic-guard"><b>2초 수비</b><small>피해 75% 감소 · 7초</small></button></div><div class="match-countdown" id="match-countdown"><div class="countdown-rings"></div><small>ARENA BATTLE</small><strong id="countdown-number">3</strong><span>PREPARE YOUR PARTNER</span></div><div class="battle-result-shade hidden" id="battle-result"></div>';
 renderBattleHand();updatePracticeHud();syncArenaDropBounds();
}
function syncArenaDropBounds(){
 const target=$('#arena-drop-target');if(!target)return;
 const h=window.innerHeight,top=Math.max(112,Math.round(h*.145)),height=Math.max(250,h-top-160);
 target.style.left='12px';target.style.top=top+'px';target.style.width=Math.max(120,window.innerWidth-24)+'px';target.style.height=height+'px';
}
function updatePracticeHud(){
 if(!practice)return;
 const p=practice,set=(id,value)=>{const node=$(id);if(node)node.textContent=value;};
 const bar=(id,value,max)=>{const node=$(id);if(node)node.style.width=Math.max(0,value/max*100)+'%';};
 set('#p-hp',Math.ceil(p.playerHp));set('#e-hp',Math.ceil(p.enemyHp));
 const remaining=remainingMatchSeconds(p.time),minutes=Math.floor(remaining/60),seconds=remaining%60;
 set('#battle-time',String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0'));
 set('#energy-label',p.energy.toFixed(1));bar('#p-bar',p.playerHp,1000);bar('#e-bar',p.enemyHp,1000);bar('#energy-bar',p.energy,10);
 const attackLeft=cardCooldownRemaining(p.basicAttackReadyAt,p.time),guardLeft=cardCooldownRemaining(p.guardReadyAt,p.time);
 const attackButton=$('#basic-attack-button'),guardButton=$('#basic-guard-button');
 if(attackButton){attackButton.disabled=attackLeft>0;attackButton.querySelector('small').textContent=attackLeft>0?Math.ceil(attackLeft)+'초 후 사용':'5 피해 · READY';}
 if(guardButton){guardButton.disabled=guardLeft>0;guardButton.querySelector('small').textContent=guardLeft>0?Math.ceil(guardLeft)+'초 후 사용':'2초 수비 · READY';}
 const hero=p.hero;
 const info=$('#battle-log');if(info&&hero)info.textContent=hero.name+' · '+(practice.selectedCard?'선택 카드: '+(CARDS.find(card=>card.id===practice.selectedCard)?.name||'')+' · ':'')+'내 진영 '+Math.round(hero.hp/hero.maxHp*100)+'% · 카드 드래그 또는 터치';
 if($('#card-hand'))$('#card-hand').querySelectorAll('.arena-card').forEach(node=>{
  const card=CARDS.find(item=>item.id===node.dataset.id);if(!card)return;
  const left=cardCooldownRemaining(p.cardReadyAt[card.id],p.time);
  const lowEnergy=p.energy<card.cost;
  node.disabled=lowEnergy||left>0;
  node.classList.toggle('selected',p.selectedCard===card.id);
  const label=node.querySelector('.card-cooldown');
  if(label){label.textContent=left>0?Math.ceil(left)+'초 남음':lowEnergy?'에너지 부족':'READY · '+getCardCooldownSeconds(card)+'초';label.style.setProperty('--cooldown-fill',(Math.min(1,left/SKILL_COOLDOWN_BAR_SECONDS)*100)+'%');}
 });
}
function rotatePracticeHand(id){
 const p=practice,index=p.hand.indexOf(id);if(index<0)return;
 p.hand.splice(index,1);const next=p.deck[p.deckCursor%p.deck.length];p.deckCursor++;p.hand.push(next);
 if(p.selectedCard===id)p.selectedCard=null;
}
function stepPractice(dt){
 const p=practice;if(!p||!p.active)return;
 p.time+=dt;p.energy=Math.min(p.maxEnergy,p.energy+dt*.9);
 const hero=p.hero,enemyHero=p.enemyHero;
 if(joy.active){
  hero.x+=joy.x*hero.speed*dt*1.45*(p.boostTime>0?1.25:1);hero.y+=joy.y*hero.speed*dt*1.45*(p.boostTime>0?1.25:1);
 }else{
  let dx=0,dy=0;if(heldKeys.has('a')||heldKeys.has('arrowleft'))dx--;if(heldKeys.has('d')||heldKeys.has('arrowright'))dx++;
  if(heldKeys.has('w')||heldKeys.has('arrowup'))dy--;if(heldKeys.has('s')||heldKeys.has('arrowdown'))dy++;
  const mag=Math.hypot(dx,dy)||1;hero.x+=(dx/mag)*hero.speed*dt*(p.boostTime>0?1.25:1);hero.y+=(dy/mag)*hero.speed*dt*(p.boostTime>0?1.25:1);
 }
 const safe=clampToTerritory(hero,'ally');hero.x=safe.x;hero.y=safe.y;
 // Enemy partner tracks the player's horizontal position but remains in its own territory.
 const enemyTargetX=Math.min(.94,Math.max(.06,hero.x+Math.sin(p.time*1.7)*.075));
 if((enemyHero.rootUntil||0)<=p.time){
  enemyHero.x+=Math.sign(enemyTargetX-enemyHero.x)*Math.min(Math.abs(enemyTargetX-enemyHero.x),enemyHero.speed*dt*.66);
  enemyHero.y=Math.min(.40,Math.max(.12,.19+Math.sin(p.time*1.05)*.055));
 }
 hero.walkPhase+=dt*10;enemyHero.walkPhase+=dt*8;hero.attackFlash=Math.max(0,hero.attackFlash-dt);hero.hitFlash=Math.max(0,hero.hitFlash-dt);hero.skillPose=Math.max(0,hero.skillPose-dt);
 enemyHero.attackFlash=Math.max(0,enemyHero.attackFlash-dt);enemyHero.hitFlash=Math.max(0,enemyHero.hitFlash-dt);enemyHero.skillPose=Math.max(0,enemyHero.skillPose-dt);
 if(Math.abs(hero.x-enemyHero.x)<.34){
  fireFighterAttack(hero,enemyHero,'ally');fireFighterAttack(enemyHero,hero,'enemy');
 }
 p.slowTime=Math.max(0,p.slowTime-dt);p.boostTime=Math.max(0,p.boostTime-dt);
 for(const zone of p.regenZones||[]){
  zone.remaining-=dt;
  if(Math.hypot(hero.x-zone.x,hero.y-zone.y)<zone.radius)hero.hp=Math.min(hero.maxHp,hero.hp+zone.perSecond*dt);
  for(const unit of p.allyUnits)if(Math.hypot(unit.x-zone.x,unit.y-zone.y)<zone.radius)unit.hp=Math.min(unit.maxHp,unit.hp+zone.perSecond*dt);
 }
 p.regenZones=(p.regenZones||[]).filter(zone=>zone.remaining>0);
 for(const zone of p.damageZones||[]){
  zone.remaining-=dt;zone.tick-=dt;
  if(zone.tick<=0){
   const damage=zone.perTick*getElementMultiplier(zone.element,p.enemyElement);
   for(const unit of p.enemyUnits)if(Math.hypot(unit.x-zone.x,unit.y-zone.y)<zone.radius)unit.hp=Math.max(0,unit.hp-damage);
   if(Math.hypot(p.enemyHero.x-zone.x,p.enemyHero.y-zone.y)<zone.radius)applyHit(p.enemyHero,zone.perTick,zone.element);
   if(zone.y<.085)p.enemyHp=Math.max(0,p.enemyHp-zone.perTick*.45);
   zone.tick=.7;
  }
 }
 p.damageZones=(p.damageZones||[]).filter(zone=>zone.remaining>0);
 if(p.time-p.lastEnemy>=7.5&&p.enemyUnits.length<5){
  p.lastEnemy=p.time;
  const enemy=getPartner(p.enemyPartnerId),stage=Math.min(5,1+Math.floor(p.time/55));
  const maxHp=150+stage*25;
  p.enemyUnits.push({name:enemy.forms[stage-1],partnerId:enemy.id,stage,icon:ICONS[enemy.id],element:enemy.element,
   x:Math.random()<.5?.34:.66,y:.08,hp:maxHp,maxHp,dps:20+stage*5,speed:.13,baseDamage:45+stage*10,walkPhase:Math.random()*6,attackFlash:0,rootUntil:0,side:'enemy'});
 }
 for(const unit of p.allyUnits.concat(p.enemyUnits)){
  const opposing=unit.side==='ally'?p.enemyUnits:p.allyUnits;
  const dir=unit.side==='ally'?-1:1,baseY=unit.side==='ally'?.045:.955;
  unit.walkPhase+=dt*8;unit.attackFlash=Math.max(0,(unit.attackFlash||0)-dt);
  let target=opposing.reduce((best,candidate)=>Math.hypot(candidate.x-unit.x,candidate.y-unit.y)<(best?best.distance:.14)?{unit:candidate,distance:Math.hypot(candidate.x-unit.x,candidate.y-unit.y)}:best,null);
  const heroTarget=unit.side==='ally'?enemyHero:hero;
  const heroDist=Math.hypot(heroTarget.x-unit.x,heroTarget.y-unit.y);
  if(heroDist<.12&&(!target||heroDist<target.distance))target={unit:heroTarget,distance:heroDist};
  if(target&&target.distance<.13){
   const baseDamage=unit.dps*dt*getElementMultiplier(unit.element,target.unit.element);
   const armorFactor=100/(100+Math.max(0,Number(target.unit.defense)||0)*.42);
   const guarded=target.unit.guardUntil>p.time;
   const reduced=baseDamage*armorMultiplier(target.unit.defense)*(guarded?.25:1);
   const absorbed=Math.min(target.unit.shield||0,reduced);
   target.unit.shield=Math.max(0,(target.unit.shield||0)-absorbed);
   target.unit.hp=Math.max(0,target.unit.hp-reduced+absorbed);
   target.unit.hitFlash=Math.max(target.unit.hitFlash||0,.08);
   unit.attackFlash=.12;unit.skillPose=.15;
  }else if((unit.rootUntil||0)<=p.time){
   const targetX=target?target.unit.x:unit.x;
   unit.x+=Math.sign(targetX-unit.x)*Math.min(Math.abs(targetX-unit.x),unit.speed*dt*.55);
   const slowFactor=unit.side==='enemy'&&p.slowTime>0?.48:1;
   const boostFactor=unit.side==='ally'&&p.boostTime>0?1.25:1;
   if(!target)unit.y+=dir*unit.speed*dt*slowFactor*boostFactor;
   else unit.y+=dir*unit.speed*dt*.35*slowFactor*boostFactor;
  }
  unit.x=Math.min(.95,Math.max(.05,unit.x));unit.y=Math.min(.97,Math.max(.03,unit.y));
 }
 p.allyUnits=p.allyUnits.filter(unit=>unit.hp>0&&unit.y>.02);
 p.enemyUnits=p.enemyUnits.filter(unit=>unit.hp>0&&unit.y<.98);
 for(const unit of p.allyUnits.filter(unit=>unit.y<=.045)){p.enemyHp=Math.max(0,p.enemyHp-unit.baseDamage);unit.hp=0;addCombatEffect('impact',unit.x,.05,unit.element,.16,.6);}
 for(const unit of p.enemyUnits.filter(unit=>unit.y>=.955)){const blocked=Math.min(p.shield,unit.baseDamage);p.shield-=blocked;p.playerHp=Math.max(0,p.playerHp-(unit.baseDamage-blocked));unit.hp=0;addCombatEffect('impact',unit.x,.95,unit.element,.16,.6);}
 p.allyUnits=p.allyUnits.filter(unit=>unit.hp>0);p.enemyUnits=p.enemyUnits.filter(unit=>unit.hp>0);
 // Projectiles keep their original aim point so moving within your half can dodge them.
 for(const bolt of p.projectiles){
  const distance=Math.hypot(bolt.targetX-bolt.x,bolt.targetY-bolt.y),step=bolt.speed*dt;
  if(distance>0){bolt.x+=(bolt.targetX-bolt.x)*Math.min(1,step/distance);bolt.y+=(bolt.targetY-bolt.y)*Math.min(1,step/distance);}
  bolt.life+=dt;
  if(distance<=step+.004){
   const target=bolt.side==='ally'?p.enemyHero:p.hero;
   if(Math.hypot(target.x-bolt.targetX,target.y-bolt.targetY)<.105){
    const dealt=bolt.kind==='basic'?applyBasicHit(target,bolt.damage,bolt.element):applyHit(target,bolt.damage,bolt.element);
    if(bolt.side==='ally'&&bolt.kind!=='basic'&&dealt>0)addCombatEffect('hit',target.x,target.y,bolt.element,.1,.4);
   }else{
    addCombatEffect('miss',bolt.targetX,bolt.targetY,bolt.element,.075,.25);
   }
   bolt.life=bolt.maxLife+1;
  }
 }
 p.projectiles=p.projectiles.filter(bolt=>bolt.life<=bolt.maxLife);
 p.effects.forEach(effect=>effect.life-=dt);p.effects=p.effects.filter(effect=>effect.life>0);
 p.hero.hp=Math.max(0,p.hero.hp);p.enemyHero.hp=Math.max(0,p.enemyHero.hp);
 if(p.hero.hp<=0){p.playerHp=Math.max(0,p.playerHp-90);p.hero.hp=p.hero.maxHp;addCombatEffect('revive',hero.x,hero.y,hero.element,.22,.9);}
 if(p.enemyHero.hp<=0){p.enemyHp=Math.max(0,p.enemyHp-90);p.enemyHero.hp=p.enemyHero.maxHp;addCombatEffect('revive',enemyHero.x,enemyHero.y,enemyHero.element,.22,.9);}
}
function selectBattleCard(id){
 const p=practice;if(!p||!p.active)return;
 const card=CARDS.find(item=>item.id===id);if(!card||!p.hand.includes(id))return;
 const remaining=cardCooldownRemaining(p.cardReadyAt[id],p.time);
 if(!isCooldownReady(p.cardReadyAt[id],p.time)){toast('스킬 쿨타임 '+Math.ceil(remaining)+'초 남았습니다.');return;}
 if(p.energy<card.cost){toast('에너지가 부족합니다.');return;}
 p.selectedCard=id;renderBattleHand();playSfx('tap');toast(card.name+' 선택 · 원하는 진영에 드래그하거나 터치하세요.');
}
function basicAction(kind){
 const p=practice;if(!p||!p.active)return;
 if(kind==='attack'){
  if(!isCooldownReady(p.basicAttackReadyAt,p.time)){toast('기본 공격 쿨타임 '+Math.ceil(p.basicAttackReadyAt-p.time)+'초');return;}
  p.basicAttackReadyAt=p.time+BASIC_ACTION_COOLDOWN;p.hero.attackFlash=.4;p.hero.skillPose=.4;
  launchBattleProjectile(p.hero,{x:p.enemyHero.x,y:p.enemyHero.y},p.hero.element,BASIC_ATTACK_DAMAGE,'ally',1.8,'basic');
  addCombatEffect('slash',p.hero.x,p.hero.y,p.hero.element,.11,.36);playSfx('attack');
 }else{
  if(!isCooldownReady(p.guardReadyAt,p.time)){toast('수비 쿨타임 '+Math.ceil(p.guardReadyAt-p.time)+'초');return;}
  p.guardReadyAt=p.time+BASIC_ACTION_COOLDOWN;p.hero.guardUntil=p.time+BASIC_GUARD_SECONDS;
  addCombatEffect('guard',p.hero.x,p.hero.y,p.hero.element,.17,BASIC_GUARD_SECONDS);playSfx('guard');
 }
 updatePracticeHud();
}
function useCard(id,aim=null){
 const p=practice;if(!p||!p.active)return false;
 const card=CARDS.find(item=>item.id===id);if(!card||!p.hand.includes(id))return false;
 const remaining=cardCooldownRemaining(p.cardReadyAt[id],p.time);
 if(!isCooldownReady(p.cardReadyAt[id],p.time)){toast('스킬 쿨타임 '+Math.ceil(remaining)+'초 남았습니다.');return false;}
 if(p.energy<card.cost){toast('에너지가 부족합니다.');return false;}
 const allyEffects=new Set(['summon','heal','shield','buff','dashStrike','regen']);
 const side=allyEffects.has(card.effect)?'ally':'enemy';
 const target=clampToTerritory(aim||{x:.5,y:side==='ally'?.82:.18},side);
 if(aim&&!isInsideTerritory(aim,side)){toast(side==='ally'?'아군 카드이므로 아래쪽 내 진영에 배치하세요.':'공격 스킬은 위쪽 상대 진영을 지정하세요.');return false;}
 if(card.effect==='summon'&&p.allyUnits.length>=5){toast('추가 파트너는 최대 5기까지 배치할 수 있습니다.');return false;}
 p.energy-=card.cost;
 let message='';
 const radius=['damage','slowDamage','rootDamage','knockback'].includes(card.effect)?.16:.14;
 const multiplier=getElementMultiplier(card.element,p.enemyElement);
 const skillScale=p.hero.skillPower||1;
 if(card.effect==='summon'){
  const partner=card.id==='summon'?getPartner(p.hero.partnerId):(PARTNERS.find(item=>item.element===card.element)||getPartner(p.hero.partnerId));
  const stage=card.id==='summon'?p.hero.stage:(state.progress[partner.id]?.stage||1);
  const stats=state.owned.includes(partner.id)?getStats(partner.id):{체력:100,공격:65,속도:60,skillPower:1};
  const maxHp=Math.round(125+stats.체력*.45+stage*20);
  p.allyUnits.push({name:partner.forms[stage-1],partnerId:partner.id,stage,icon:ICONS[partner.id]||'✦',
   element:partner.element,x:target.x,y:target.y,hp:maxHp,maxHp,dps:18+stats.공격*.13,speed:.13+stats.속도*.0004,
   baseDamage:card.power*(stats.skillPower||1),dps:(18+stats.공격*.13)*(stats.skillPower||1),walkPhase:Math.random()*6,attackFlash:0,rootUntil:0,side:'ally'});
  addCombatEffect('summon',target.x,target.y,partner.element,.17,.8);message=partner.forms[stage-1]+' 배치 완료';
 }else if(['damage','slowDamage','rootDamage','knockback'].includes(card.effect)){
  const targets=p.enemyUnits.filter(unit=>Math.hypot(unit.x-target.x,unit.y-target.y)<radius);
  targets.forEach(unit=>{
   unit.hp=Math.max(0,unit.hp-Math.round(card.power*.72*multiplier*skillScale));
   if(card.effect==='rootDamage')unit.rootUntil=Math.max(unit.rootUntil||0,p.time+2.4);
   if(card.effect==='knockback'){
    unit.y=Math.max(.045,unit.y-.105);
    unit.x=Math.min(.95,Math.max(.05,unit.x+(unit.x-target.x)*.12));
   }
  });
  if(Math.hypot(p.enemyHero.x-target.x,p.enemyHero.y-target.y)<radius+.04){
   applyHit(p.enemyHero,card.power*.62*skillScale,card.element);
   if(card.effect==='rootDamage')p.enemyHero.rootUntil=Math.max(p.enemyHero.rootUntil||0,p.time+1.4);
   if(card.effect==='knockback')p.enemyHero.y=Math.max(.12,p.enemyHero.y-.07);
  }
  if(target.y<.085)p.enemyHp=Math.max(0,p.enemyHp-Math.round(card.power*.5*multiplier*skillScale));
  if(card.id==='lavafield')p.damageZones.push({x:target.x,y:target.y,radius:.2,remaining:4.2,tick:0,perTick:card.power*.105,element:card.element});
  if(card.effect==='slowDamage')p.slowTime=Math.max(p.slowTime,5);
  addCombatEffect(card.effect==='rootDamage'?'root':card.effect==='knockback'?'knockback':'spell',target.x,target.y,card.element,radius,.9);
  message=card.effect==='rootDamage'?'해류 감옥 · 적 이동 봉쇄':card.effect==='knockback'?'단층 붕괴 · 적을 밀어냄':card.name+' · 상대 진영 타격';
 }else if(card.effect==='heal'){
  const targets=p.allyUnits.filter(unit=>Math.hypot(unit.x-target.x,unit.y-target.y)<radius+.04);
  targets.forEach(unit=>unit.hp=Math.min(unit.maxHp,unit.hp+card.power*.45));
  if(Math.hypot(p.hero.x-target.x,p.hero.y-target.y)<radius+.1)p.hero.hp=Math.min(p.hero.maxHp,p.hero.hp+card.power*.55);
  p.playerHp=Math.min(1000,p.playerHp+card.power*.18);
  addCombatEffect('heal',target.x,target.y,card.element,radius,.85);message='회복 파동 · 아군 회복';
 }else if(card.effect==='regen'){
  p.regenZones.push({x:target.x,y:target.y,radius:.2,remaining:6,perSecond:card.power*.045,element:card.element});
  const near=p.allyUnits.filter(unit=>Math.hypot(unit.x-target.x,unit.y-target.y)<.22);
  near.forEach(unit=>unit.hp=Math.min(unit.maxHp,unit.hp+card.power*.12));
  if(Math.hypot(p.hero.x-target.x,p.hero.y-target.y)<.24)p.hero.hp=Math.min(p.hero.maxHp,p.hero.hp+card.power*.15);
  addCombatEffect('heal',target.x,target.y,card.element,.2,1.1);message='생명의 개화 · 6초 지속 회복';
 }else if(card.effect==='shield'){
  p.shield+=card.power*.3;p.hero.shield+=card.power*.25;p.hero.guardUntil=Math.max(p.hero.guardUntil,p.time+1.5);
  p.allyUnits.filter(unit=>Math.hypot(unit.x-target.x,unit.y-target.y)<radius+.04).forEach(unit=>unit.shield=(unit.shield||0)+card.power*.25);
  addCombatEffect('guard',target.x,target.y,card.element,radius,.85);message='속성 방벽 · 아군 보호';
 }else if(card.effect==='buff'){
  p.boostTime=6;
  addCombatEffect('buff',target.x,target.y,card.element,radius,1);message='아군 강화 · 6초 이동·공격 속도 상승';
 }else if(card.effect==='dashStrike'){
  p.hero.x=target.x;p.hero.y=Math.min(.94,Math.max(.53,target.y-.035));
  p.boostTime=Math.max(p.boostTime,3);p.hero.attackFlash=.65;p.hero.skillPose=.7;
  launchBattleProjectile(p.hero,{x:p.enemyHero.x,y:p.enemyHero.y},card.element,card.power*skillScale,'ally',1.22,'skill');
  addCombatEffect('slash',target.x,target.y,card.element,.16,.65);message='홍염 질주 · 돌진 후 화염 공격';
 }
 p.cardReadyAt[id]=p.time+getCardCooldownSeconds(card);rotatePracticeHand(id);p.selectedCard=null;
 const log=$('#battle-log');if(log)log.textContent=message;
 playSfx(card.element==='fire'?'fire':card.element==='water'?'water':card.element==='grass'?'grass':'earth');
 renderBattleHand();updatePracticeHud();if(p.enemyHp<=0)finishPractice();return true;
}
function finishPractice(){
 if(!practice||practice.ended)return;
 practice.ended=true;practice.active=false;
 if(practiceTimer){clearInterval(practiceTimer);practiceTimer=0;}
 const outcome=practice.enemyHp<=0?'win':practice.playerHp<=0?'loss':practice.enemyHp<practice.playerHp?'win':practice.enemyHp>practice.playerHp?'loss':'draw';
 const win=outcome==='win',adminMode=practice.mode==='admin';
 if(win&&!adminMode){
  state.player.wins++;state.player.coins+=120;playerXp(45);levelUpPartner(state.active,35);
  state.items.exp++;const used=practice.hero?.partnerId||state.active;
  if(state.progress[used])state.progress[used].defeats=(state.progress[used].defeats||0)+1;
  save();updateHud();
 }
 const root=$('#battle-result');
 if(root){
  root.innerHTML='<div class="battle-result-panel"><div class="modal-eyebrow">'+(adminMode?'ADMIN TEST RESULT':'ARENA RESULT · 03:00')+'</div><h2>'+(win?'승리!':outcome==='draw'?'무승부':'패배')+'</h2><p>'+(adminMode?'관리자 시험 전투가 종료되었습니다. 플레이어 데이터와 진화 상태에는 반영되지 않았습니다.':win?'아레나 전투에서 승리했습니다. 코인 120개와 성장 보상을 획득했습니다.':outcome==='draw'?'3분 종료 · 두 거점의 체력이 같아 무승부입니다.':'상대에게 거점 체력 우위를 내주었습니다. 이동과 카드 배치를 바꾸어 다시 도전해 보세요.')+'</p><div class="result-actions"><button class="btn" data-action="start-practice">다시 도전</button><button class="btn ghost" data-action="return-lobby">로비로</button>'+(adminMode?'<button class="btn ghost" data-action="admin-room">관리자실</button>':'')+'</div></div>';
  root.classList.remove('hidden');
 }
}

function returnToLobby(){
 stopPractice();practice=null;heldKeys.clear();cardPointerState=null;sendLocalPresence();
 document.body.classList.add('lobby-open');
 $('#battle-screen').classList.add('hidden');
 $('#ui').classList.remove('in-battle');$('#ui').classList.add('lobby-mode');
 $('#title-screen').classList.remove('hidden');
 setupTitle();updateHud();
}
function leavePractice(){returnToLobby();}
let lastFrame=0,worldTime=0,lastRender=0,lastHudPaint=0,simulationAccumulator=0;
const TARGET_FRAME_MS=1000/30,FIXED_STEP=1/30;
function resize(){
 const d=Math.min(window.devicePixelRatio||1,window.innerWidth<1100?1.25:1.4),w=window.innerWidth,h=window.innerHeight;
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.setTransform(d,0,0,d,0,0);
}
window.addEventListener('resize',()=>{resize();syncArenaDropBounds();});resize();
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
 const hot=({fire:'#ffe6a1',water:'#dcfaff',grass:'#e2ffc5',earth:'#f5e4bf'})[el.id]||'#ffffff';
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
 const ratio=Math.min(window.devicePixelRatio||1,1.5);
 for(const node of nodes){
  const id=node.dataset.partner;
  if(!PARTNERS.some(p=>p.id===id))continue;
  const rect=node.getBoundingClientRect();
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
   const spriteScale=Math.min(1.0,Math.max(.30,Math.min(cw/180,ch/195)*.92));
   drawCreature(id,stage,cw*.5,ch*.58,spriteScale,0);
  }finally{ctx=oldCtx;}
 }
}
function drawEvolutionSilhouette(id,stage,el,phase,front=false){
 if(stage<2)return;
 const color=el.color,deep=el.deep,hot=({fire:'#fff0b8',water:'#d8fbff',grass:'#e3ffc2',earth:'#ffe8bd'})[el.id]||'#fff';
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor=color;ctx.shadowBlur=stage>=4?18:10;
 if(!front){
  ctx.globalAlpha=.62+Math.sin(phase*2)*.06;
  if(stage>=2){
   poly(ctx,[[-42,4],[-61,-18],[-58,13],[-39,24]],deep,color,2);
   poly(ctx,[[42,4],[61,-18],[58,13],[39,24]],deep,color,2);
  }
  if(stage>=3){
   if(el.id==='fire'){
    poly(ctx,[[-38,-13],[-76,-42],[-68,-6],[-91,18],[-43,15]],'#d84c32',hot,2);
    poly(ctx,[[38,-13],[76,-42],[68,-6],[91,18],[43,15]],'#d84c32',hot,2);
    drawFlame(ctx,-65,-21,12,color,hot);drawFlame(ctx,65,-21,12,color,hot);
   }else if(el.id==='water'){
    poly(ctx,[[-37,-8],[-77,-36],[-67,-4],[-89,18],[-41,16]],'#2b86bc',hot,2);
    poly(ctx,[[37,-8],[77,-36],[67,-4],[89,18],[41,16]],'#2b86bc',hot,2);
    ctx.strokeStyle=hot;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-58,-14);ctx.quadraticCurveTo(-80,-47,-96,-15);ctx.moveTo(58,-14);ctx.quadraticCurveTo(80,-47,96,-15);ctx.stroke();
   }else if(el.id==='grass'){
    drawLeaf(ctx,-62,-20,1.2,color,-1.15);drawLeaf(ctx,-78,-2,.95,hot,-.65);
    drawLeaf(ctx,62,-20,1.2,color,1.15);drawLeaf(ctx,78,-2,.95,hot,.65);
    ctx.strokeStyle=deep;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-39,10);ctx.quadraticCurveTo(-65,-29,-84,-31);ctx.moveTo(39,10);ctx.quadraticCurveTo(65,-29,84,-31);ctx.stroke();
   }else if(el.id==='lightning'){
    poly(ctx,[[-38,-9],[-72,-34],[-67,-7],[-94,8],[-45,17]],'#6956ae',hot,2);
    poly(ctx,[[38,-9],[72,-34],[67,-7],[94,8],[45,17]],'#6956ae',hot,2);
    ctx.strokeStyle=hot;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-70,-28);ctx.lineTo(-55,-8);ctx.lineTo(-72,3);ctx.lineTo(-47,16);ctx.moveTo(70,-28);ctx.lineTo(55,-8);ctx.lineTo(72,3);ctx.lineTo(47,16);ctx.stroke();
   }else{
    drawCrystal(ctx,-65,-16,16,color);drawCrystal(ctx,-82,6,11,hot);
    drawCrystal(ctx,65,-16,16,color);drawCrystal(ctx,82,6,11,hot);
   }
  }
  if(stage>=4){
   ctx.globalAlpha=.56;ctx.strokeStyle=hot;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,-4,61,57,0,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
  }
 }else{
  ctx.globalAlpha=.86;
  if(stage>=4){
   if(el.id==='fire'){drawFlame(ctx,-32,-37,9,color,hot);drawFlame(ctx,32,-37,9,color,hot);}
   else if(el.id==='water'){drawCrystal(ctx,-33,-36,10,hot);drawCrystal(ctx,33,-36,10,color);}
   else if(el.id==='grass'){drawLeaf(ctx,-34,-40,.75,hot,-.5);drawLeaf(ctx,34,-40,.75,color,.5);}
   else if(el.id==='lightning'){drawSpark(ctx,-34,-38,8,hot);drawSpark(ctx,34,-38,8,hot);}
   else{drawCrystal(ctx,-34,-38,12,color);drawCrystal(ctx,34,-38,12,hot);}
  }
  if(stage>=5){
   // A clear final-form crown and three-part elemental crest.
   poly(ctx,[[-24,-51],[-16,-69],[-4,-53],[0,-76],[9,-53],[20,-69],[26,-48],[0,-39]],deep,hot,2);
   drawCrystal(ctx,0,-57,9,hot);
   ctx.strokeStyle=hot;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,-4,76,66,0,Math.PI*1.13,Math.PI*1.87);ctx.stroke();
   if(el.id==='fire'){drawFlame(ctx,-87,-2,11,color,hot);drawFlame(ctx,87,-2,11,color,hot);}
   else if(el.id==='water'){drawCrystal(ctx,-86,2,12,hot);drawCrystal(ctx,86,2,12,color);}
   else if(el.id==='grass'){drawLeaf(ctx,-83,-4,1,hot,-.4);drawLeaf(ctx,83,-4,1,color,.4);}
   else if(el.id==='lightning'){drawSpark(ctx,-83,-1,9,hot);drawSpark(ctx,83,-1,9,hot);}
   else{drawCrystal(ctx,-86,-1,14,color);drawCrystal(ctx,86,-1,14,hot);}
  }
 }
 ctx.restore();
}
function drawCreature(id,stage,x,y,scale,phase,walking=false){
 const p=getPartner(id),el=getElement(id),co=el.color,st=el.deep;
 ctx.save();ctx.translate(x,y+Math.sin(phase*(walking?9:3.2))*(walking?1.5:2));ctx.scale(scale*(1+(stage-1)*.075),scale*(1+(stage-1)*.075));
 const sprite=PARTNER_ART[id+'-'+stage]||PARTNER_ART[id+'-1']||PARTNER_ART[id];
 if(sprite&&(sprite.getContext||(sprite.complete&&sprite.naturalWidth>0))){
  if(walking)ctx.rotate(Math.sin(phase*1.5)*.035);
  ellipse(ctx,0,55,40,8,'#06111d55');
  ctx.shadowColor=co;ctx.shadowBlur=stage>=4?8:4;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(sprite.getContext){
   const maturity=.82+(Math.max(1,Math.min(5,stage))-1)*.045;
   const ratio=Math.min(152/sprite.width,150/sprite.height)*maturity;
   const w=sprite.width*ratio,h=sprite.height*ratio;
   ctx.drawImage(sprite,-w/2,55-h,w,h);
  }else ctx.drawImage(sprite,-76,-86,152,172);
  ctx.shadowBlur=0;ctx.filter='none';
  if(stage>=4){
   ctx.save();ctx.globalAlpha=.12+Math.sin(phase*2)*.04;ctx.strokeStyle=co;ctx.lineWidth=1.8;
   ctx.beginPath();ctx.ellipse(0,0,57,67,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  ctx.restore();return;
 }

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
 if(walking){
  const stride=Math.sin(phase*1.5)*5;
  ctx.lineCap='round';ctx.lineWidth=4.2;ctx.strokeStyle=st;
  ctx.beginPath();ctx.moveTo(-12,19);ctx.lineTo(-12+stride,31);ctx.moveTo(12,19);ctx.lineTo(12-stride,31);ctx.stroke();
  ctx.strokeStyle=co;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-12+stride,31);ctx.lineTo(-17+stride,32);ctx.moveTo(12-stride,31);ctx.lineTo(17-stride,32);ctx.stroke();
 }
 drawPartnerOrnaments(id,stage,el,phase);
 ctx.shadowBlur=0;
 if(stage>=2){ctx.strokeStyle='#ffffff88';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,4,35+stage*2,.1,Math.PI*1.6);ctx.stroke();}
 if(stage>=5){for(let i=0;i<7;i++)drawSpark(ctx,Math.cos(i/7*Math.PI*2)*43,Math.sin(i/7*Math.PI*2)*30,3,co);}
 ctx.restore();
}
function drawLobbyScene(w,h,time){
 const co=getElement().color;
 const bg=ctx.createLinearGradient(0,0,0,h);
 bg.addColorStop(0,'#071525');bg.addColorStop(.52,'#0c2635');bg.addColorStop(1,'#050f1e');
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const cx=w*.5,cy=h*.555;
 const aura=ctx.createRadialGradient(cx,cy-20,8,cx,cy,Math.max(w,h)*.55);
 aura.addColorStop(0,co+'38');aura.addColorStop(.4,'#28647a26');aura.addColorStop(1,'#02091400');
 ctx.fillStyle=aura;ctx.fillRect(0,0,w,h);
 // An ancient battle gate frames the partner; no orbital planets or science-arena rings.
 ctx.save();ctx.globalAlpha=.72;
 const tower=(x,scale,flip)=>{
  ctx.save();ctx.translate(x,h*.49);ctx.scale(scale*(flip?-1:1),scale);
  roundedRect(ctx,-34,-160,68,240,9,'#091522','#52778a',2);
  poly(ctx,[[-48,-145],[-34,-188],[-12,-164],[0,-205],[14,-164],[34,-188],[48,-145]],'#12283a','#91c4d2',2);
  for(let k=0;k<3;k++)roundedRect(ctx,-23,-122+k*63,46,37,5,'#10273a','#36576b',1);
  ctx.strokeStyle=co;ctx.globalAlpha=.55;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-170);ctx.lineTo(0,45);ctx.stroke();
  ctx.restore();
 };
 tower(w*.12,.85,false);tower(w*.88,.85,true);
 ctx.restore();
 ctx.save();ctx.strokeStyle='#83b9cb77';ctx.lineWidth=Math.max(5,w*.006);ctx.shadowColor=co;ctx.shadowBlur=14;
 ctx.beginPath();ctx.moveTo(cx-w*.22,h*.68);ctx.lineTo(cx-w*.22,h*.37);
 ctx.quadraticCurveTo(cx-w*.2,h*.12,cx,h*.12);ctx.quadraticCurveTo(cx+w*.2,h*.12,cx+w*.22,h*.37);
 ctx.lineTo(cx+w*.22,h*.68);ctx.stroke();ctx.restore();
 const portal=ctx.createRadialGradient(cx,cy-12,8,cx,cy-12,Math.min(w,h)*.34);
 portal.addColorStop(0,co+'32');portal.addColorStop(.55,co+'12');portal.addColorStop(1,'#07132300');
 ctx.fillStyle=portal;ctx.fillRect(cx-w*.27,cy-h*.37,w*.54,h*.7);
 for(let side of [-1,1])for(let i=0;i<5;i++){
  const x=cx+side*(w*.19+i%2*7),y=h*.25+i*h*.085;
  ctx.globalAlpha=.18+.12*Math.sin(time*1.5+i);drawSpark(ctx,x,y,3+(i%2)*2,co);
 }
 ctx.globalAlpha=1;
 const floorY=h*.735,ground=ctx.createRadialGradient(cx,floorY,4,cx,floorY,Math.max(120,w*.28));
 ground.addColorStop(0,co+'42');ground.addColorStop(.45,'#26647b33');ground.addColorStop(1,'#06132300');
 ctx.fillStyle=ground;ctx.beginPath();ctx.ellipse(cx,floorY,Math.max(120,w*.26),h*.07,0,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.shadowColor=co;ctx.shadowBlur=24;ctx.strokeStyle='#8eeaff';ctx.lineWidth=2.2;
 ctx.beginPath();ctx.ellipse(cx,floorY,w*.225,h*.037,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 ctx.globalAlpha=.32;ctx.strokeStyle='#8ab8c8';ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(cx-w*.31,floorY+h*.085);ctx.lineTo(cx+w*.31,floorY+h*.085);ctx.stroke();
 for(let i=0;i<42;i++){
  const x=(i*193+Math.sin(time*.18+i)*17)%w,y=(i*71+Math.cos(time*.21+i*1.9)*17)%(h*.74);
  ctx.globalAlpha=.14+(.5+.5*Math.sin(time*1.7+i))*.42;
  drawSpark(ctx,x,y,1.2+(i%3)*.5,i%5===0?'#fff0c8':co);
 }
 ctx.globalAlpha=1;
 drawCreature(state.active,state.progress[state.active]?.stage||1,cx,cy+3,Math.min(2.35,Math.max(1.35,h/300)),time);
 ctx.save();ctx.globalAlpha=.62;ctx.shadowColor=co;ctx.shadowBlur=24;ctx.fillStyle=co+'55';
 ctx.beginPath();ctx.ellipse(cx,floorY-8,46,9,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const vignette=ctx.createRadialGradient(cx,h*.48,Math.min(w,h)*.2,cx,h*.5,Math.max(w,h)*.72);
 vignette.addColorStop(0,'#02081500');vignette.addColorStop(1,'#020815aa');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}
function drawBattleScene(w,h,time,p){
 const left=12,top=Math.max(112,Math.round(h*.145)),arenaW=w-24,arenaH=Math.max(250,h-top-160),bottom=top+arenaH,cx=left+arenaW*.5,mid=top+arenaH*.5;
 const own=ELEMENTS.find(item=>item.id===p.hero.element)||ELEMENTS[0];
 const foe=ELEMENTS.find(item=>item.id===p.enemyHero.element)||ELEMENTS[0];
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#081526');bg.addColorStop(.48,'#142d43');bg.addColorStop(1,'#060d1c');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.shadowColor='#000b';ctx.shadowBlur=26;
 roundedRect(ctx,left,top,arenaW,arenaH,22,'#102b3d','#e7d6b3cc',2);ctx.shadowBlur=0;
 const upper=ctx.createLinearGradient(0,top,0,mid);upper.addColorStop(0,foe.deep);upper.addColorStop(1,'#172f43');
 roundedRect(ctx,left+4,top+4,arenaW-8,arenaH*.5,17,upper);
 const lower=ctx.createLinearGradient(0,mid,0,bottom);lower.addColorStop(0,'#17374a');lower.addColorStop(1,own.deep);
 roundedRect(ctx,left+4,mid,arenaW-8,arenaH*.5-4,17,lower);
 ctx.save();ctx.globalAlpha=.14;ctx.fillStyle=foe.color;ctx.fillRect(left+5,top+5,arenaW-10,arenaH*.5-5);ctx.fillStyle=own.color;ctx.fillRect(left+5,mid,arenaW-10,arenaH*.5-5);ctx.restore();
 // Subtle formation guides: the whole half is walkable, not lane-locked.
 for(let i=1;i<5;i++){
  const x=left+arenaW*i/5;ctx.strokeStyle='#e9f8ff10';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top+9);ctx.lineTo(x,bottom-9);ctx.stroke();
 }
 for(let i=1;i<7;i++){
  const y=top+arenaH*i/8;ctx.strokeStyle='#e9f8ff0a';ctx.beginPath();ctx.moveTo(left+8,y);ctx.lineTo(left+arenaW-8,y);ctx.stroke();
 }
 ctx.setLineDash([8,8]);ctx.strokeStyle='#ffffff66';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(left+8,mid);ctx.lineTo(left+arenaW-8,mid);ctx.stroke();ctx.setLineDash([]);
 const river=ctx.createLinearGradient(0,mid-15,0,mid+15);river.addColorStop(0,'#3b93b4');river.addColorStop(.5,'#a0e7e5');river.addColorStop(1,'#28647f');
 roundedRect(ctx,left+5,mid-11,arenaW-10,22,8,river,'#d0f7ff88',1);
 for(let i=0;i<3;i++){ctx.globalAlpha=.25;ctx.strokeStyle='#e3ffff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(left+arenaW*(.12+i*.3),mid-4);ctx.quadraticCurveTo(left+arenaW*(.2+i*.3),mid+5,left+arenaW*(.28+i*.3),mid-3);ctx.stroke();}ctx.globalAlpha=1;
 const tower=(x,y,enemy,scale=1,core=false)=>{
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  const element=enemy?foe:own,main=enemy?'#603f59':'#24586b',light=enemy?'#f2b1b3':'#b4f3e2';
  const metal=ctx.createLinearGradient(-18,-26,19,25);metal.addColorStop(0,element.color);metal.addColorStop(.38,main);metal.addColorStop(1,'#0a1a2b');
  ctx.shadowColor=element.color;ctx.shadowBlur=core?20:12;
  roundedRect(ctx,-16,-22,32,44,8,metal,light);
  poly(ctx,[[-20,-16],[-15,-31],[-7,-23],[0,-39],[7,-23],[15,-31],[20,-16]],main,light,2);
  roundedRect(ctx,-7,-11,14,20,4,'#0c1e31',light,1);
  drawCrystal(ctx,0,-5,core?8:5,light);
  ctx.shadowBlur=0;ctx.strokeStyle='#ffffff66';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,22);ctx.lineTo(20,22);ctx.stroke();
  ctx.restore();
 };
 tower(cx,top+31,true,1.1,true);tower(cx,bottom-31,false,1.1,true);
 tower(left+arenaW*.18,top+35,true,.56);tower(left+arenaW*.82,top+35,true,.56);
 tower(left+arenaW*.18,bottom-35,false,.56);tower(left+arenaW*.82,bottom-35,false,.56);
 const drawUnit=(unit,side,index)=>{
  const px=left+unit.x*arenaW,py=top+unit.y*arenaH,el=ELEMENTS.find(item=>item.id===unit.element)||ELEMENTS[0];
  ctx.save();ctx.globalAlpha=.42;ctx.fillStyle='#020b13';ctx.beginPath();ctx.ellipse(px,py+23,19,7,0,0,Math.PI*2);ctx.fill();ctx.restore();
  if((unit.rootUntil||0)>p.time){ctx.save();ctx.globalAlpha=.8;ctx.strokeStyle=el.color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,23,0,Math.PI*2);ctx.stroke();drawSpark(ctx,px,py-25,5,el.color);ctx.restore();}
  if(unit.attackFlash>0||unit.hitFlash>0){ctx.save();ctx.globalAlpha=Math.min(1,(unit.attackFlash||unit.hitFlash)*5);ctx.shadowColor=el.color;ctx.shadowBlur=18;drawSpark(ctx,px,py-8,8,el.color);ctx.restore();}
  ctx.save();ctx.translate(px,py);if(side==='enemy')ctx.scale(-1,1);
  drawCreature(unit.partnerId,unit.stage||1,0,0,.38,unit.walkPhase||time,true);
  const equipped=side==='ally'?WEAPON_POOL.find(item=>item.name===state.equipped?.[unit.partnerId]):null;
  if(equipped){ctx.save();ctx.scale(side==='enemy'?-1:1,1);ctx.fillStyle='#061323dd';ctx.strokeStyle=el.color;ctx.lineWidth=1;ctx.beginPath();ctx.arc(18,-24,7,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font='9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(equipped.icon,18,-24);ctx.restore();}
  ctx.restore();
  const bw=43,bx=px-bw/2,by=py+28;roundedRect(ctx,bx,by,bw,4,3,'#06121ddd');roundedRect(ctx,bx,by,bw*Math.max(0,unit.hp/unit.maxHp),4,3,side==='ally'?'#9cf2d0':'#ff9d9d');
 };
 const drawHero=(fighter,side)=>{
  const px=left+fighter.x*arenaW,py=top+fighter.y*arenaH,el=ELEMENTS.find(item=>item.id===fighter.element)||ELEMENTS[0];
  ctx.save();ctx.globalAlpha=.24;ctx.fillStyle=el.color;ctx.shadowColor=el.color;ctx.shadowBlur=22;ctx.beginPath();ctx.ellipse(px,py+25,38,10,0,0,Math.PI*2);ctx.fill();ctx.restore();
  if((fighter.rootUntil||0)>p.time){ctx.save();ctx.strokeStyle=el.color;ctx.lineWidth=3;ctx.globalAlpha=.75;ctx.beginPath();ctx.arc(px,py,49,0,Math.PI*2);ctx.stroke();ctx.restore();}
  if(fighter.guardUntil>p.time){
   ctx.save();ctx.globalAlpha=.72;ctx.strokeStyle='#e7fbff';ctx.lineWidth=3;ctx.shadowColor=el.color;ctx.shadowBlur=18;ctx.beginPath();ctx.arc(px,py,48+Math.sin(time*9)*3,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(fighter.hitFlash>0){ctx.save();ctx.globalAlpha=Math.min(.7,fighter.hitFlash*2);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(px,py,43,0,Math.PI*2);ctx.fill();ctx.restore();}
  ctx.save();ctx.translate(px,py);
  if(side==='enemy')ctx.scale(-1,1);
  if(fighter.attackFlash>0){ctx.save();ctx.strokeStyle=el.color;ctx.lineWidth=4;ctx.shadowColor=el.color;ctx.shadowBlur=16;ctx.globalAlpha=Math.min(1,fighter.attackFlash*3);ctx.beginPath();ctx.arc(0,0,59,-.9,.75);ctx.stroke();ctx.restore();}
  drawCreature(fighter.partnerId,fighter.stage,0,0,.62,fighter.walkPhase||time,Math.abs(joy.x)+Math.abs(joy.y)>.08&&side==='ally');
  const equipped=side==='ally'?WEAPON_POOL.find(item=>item.name===state.equipped?.[fighter.partnerId]):null;
  if(equipped){
   ctx.save();ctx.scale(side==='enemy'?-1:1,1);ctx.fillStyle='#061323dd';ctx.strokeStyle=el.color;ctx.lineWidth=1;
   ctx.beginPath();ctx.arc(34,-34,11,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.font='12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(equipped.icon,34,-34);ctx.restore();
  }
  ctx.restore();
  const bw=70,bx=px-bw/2,by=py+51;
  roundedRect(ctx,bx,by,bw,7,4,'#071420ed','#ffffff55',1);roundedRect(ctx,bx+1,by+1,(bw-2)*Math.max(0,fighter.hp/fighter.maxHp),5,3,side==='ally'?el.color:el.color);
  ctx.save();ctx.font='900 9px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.shadowColor='#020812';ctx.shadowBlur=6;ctx.fillText(fighter.name,px,by+18);ctx.font='800 7px system-ui';ctx.fillStyle=el.color;ctx.fillText(side==='ally'?'MY PARTNER':'RIVAL PARTNER',px,by+28);ctx.restore();
 };
 // Team side emblems keep each element visible from its own battle perspective.
 ctx.save();ctx.globalAlpha=.8;ctx.font='900 10px system-ui';ctx.textAlign='left';ctx.fillStyle=foe.color;ctx.fillText(foe.icon+' '+foe.name+' FIELD',left+14,top+19);ctx.textAlign='right';ctx.fillStyle=own.color;ctx.fillText(own.icon+' '+own.name+' FIELD',left+arenaW-14,bottom-12);ctx.restore();
 p.enemyUnits.forEach((unit,index)=>drawUnit(unit,'enemy',index));
 p.allyUnits.forEach((unit,index)=>drawUnit(unit,'ally',index));
 drawHero(p.enemyHero,'enemy');drawHero(p.hero,'ally');
 // Element-coded projectile trails.
 for(const bolt of p.projectiles){
  const px=left+bolt.x*arenaW,py=top+bolt.y*arenaH,ex=left+bolt.targetX*arenaW,ey=top+bolt.targetY*arenaH;
  const color=ELEMENT_COLORS[bolt.element]||'#fff';
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=bolt.kind==='basic'?3:5;ctx.shadowColor=color;ctx.shadowBlur=18;ctx.globalAlpha=.88;
  ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+(ex-px)*.55,py+(ey-py)*.55);ctx.stroke();
  ellipse(ctx,px,py,bolt.kind==='basic'?4:6,bolt.kind==='basic'?4:6,'#fff',color,2);ctx.restore();
 }
 for(const zone of p.damageZones||[]){
  const px=left+zone.x*arenaW,py=top+zone.y*arenaH,rad=zone.radius*Math.min(arenaW,arenaH);
  ctx.save();ctx.globalAlpha=.2+.08*Math.sin(time*7);ctx.fillStyle='#ff703b';ctx.shadowColor='#ff6237';ctx.shadowBlur=12;
  ctx.beginPath();ctx.ellipse(px,py,rad,rad*.42,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffc16e';ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
 }
 for(const zone of p.regenZones||[]){
  const px=left+zone.x*arenaW,py=top+zone.y*arenaH,rad=zone.radius*Math.min(arenaW,arenaH);
  ctx.save();ctx.globalAlpha=.22+.07*Math.sin(time*5);ctx.strokeStyle='#a9f58d';ctx.shadowColor='#8af58f';ctx.shadowBlur=10;ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(px,py,rad,rad*.45,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 for(const effect of p.effects){
  const ratio=Math.max(0,effect.life/effect.maxLife),px=left+effect.x*arenaW,py=top+effect.y*arenaH,color=ELEMENT_COLORS[effect.element]||'#fff';
  ctx.save();ctx.globalAlpha=ratio;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=18;ctx.lineWidth=3;
  const radius=(1-ratio)*effect.radius*Math.min(arenaW,arenaH)+8;
  ctx.beginPath();ctx.arc(px,py,radius,0,Math.PI*2);ctx.stroke();
  if(effect.type==='guard'||effect.type==='heal'){ctx.beginPath();ctx.arc(px,py,radius*.58,0,Math.PI*2);ctx.stroke();}
  if(effect.type==='root'){
   ctx.strokeStyle=effect.element==='water'?'#c5f4ff':'#b8f08d';ctx.lineWidth=3;
   for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(px,py,radius*(.48+k*.17),time*.7+k*1.4,time*.7+k*1.4+1.2);ctx.stroke();}
   for(let k=0;k<4;k++)drawSpark(ctx,px+Math.cos(k*1.57+time)*radius*.72,py+Math.sin(k*1.57+time)*radius*.72,4,color);
  }
  if(effect.type==='knockback'){
   ctx.strokeStyle='#ffe2ac';ctx.lineWidth=3;ctx.beginPath();
   for(let k=-1;k<=1;k++){ctx.moveTo(px+k*radius*.4,py-radius*.65);ctx.lineTo(px+k*radius*.15,py-radius*.1);ctx.lineTo(px+k*radius*.5,py+radius*.55);}ctx.stroke();
  }
  if(effect.type==='slash'){
   ctx.strokeStyle='#fff1c5';ctx.lineWidth=5;ctx.shadowBlur=16;ctx.beginPath();ctx.moveTo(px-radius*.65,py+radius*.6);ctx.lineTo(px+radius*.65,py-radius*.6);ctx.stroke();
   ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px-radius*.45,py+radius*.65);ctx.lineTo(px+radius*.8,py-radius*.45);ctx.stroke();
  }
  if(effect.type==='spell'||effect.type==='impact'||effect.type==='hit'){for(let k=0;k<5;k++)drawSpark(ctx,px+Math.cos(k*1.256+time*3)*radius,py+Math.sin(k*1.256+time*3)*radius,4,color);}
  if(effect.element==='fire'){drawFlame(ctx,px-radius*.55,py-radius*.25,8,color,'#fff0b8');drawFlame(ctx,px+radius*.52,py+radius*.18,7,color,'#fff0b8');}
  else if(effect.element==='water'){ctx.strokeStyle='#d8fbff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(px,py,radius*.7,radius*.33,time*2,0,Math.PI*2);ctx.stroke();}
  else if(effect.element==='grass'){drawLeaf(ctx,px-radius*.45,py-radius*.3,.65,color,-.8);drawLeaf(ctx,px+radius*.45,py+radius*.25,.65,'#e3ffc2',.8);}
  else if(effect.element==='lightning'){ctx.strokeStyle='#f4eaff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px-radius*.35,py-radius*.45);ctx.lineTo(px+radius*.05,py-radius*.08);ctx.lineTo(px-radius*.12,py+radius*.08);ctx.lineTo(px+radius*.38,py+radius*.45);ctx.stroke();}
  else if(effect.element==='earth'){drawCrystal(ctx,px-radius*.42,py+radius*.12,8,color);drawCrystal(ctx,px+radius*.4,py-radius*.15,9,'#ffe8bd');}
  ctx.restore();
 }
 const gloss=ctx.createLinearGradient(left,top,left,bottom);gloss.addColorStop(0,'#ffffff15');gloss.addColorStop(.2,'#ffffff04');gloss.addColorStop(.52,'#ffffff00');gloss.addColorStop(1,'#01090f35');
 roundedRect(ctx,left+4,top+4,arenaW-8,arenaH-8,16,gloss);ctx.strokeStyle='#f8e5bf66';ctx.lineWidth=1;roundedRect(ctx,left+5,top+5,arenaW-10,arenaH-10,15,null,'#f8e5bf55');
 const vignette=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.2,w*.5,h*.48,Math.max(w,h)*.7);vignette.addColorStop(0,'#03101900');vignette.addColorStop(1,'#02081355');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
 ctx.restore();
}
function drawWorld(ms){
 if(document.hidden){lastFrame=ms;lastRender=ms;requestAnimationFrame(drawWorld);return;}
 if(lastRender&&ms-lastRender<TARGET_FRAME_MS-1){requestAnimationFrame(drawWorld);return;}
 const w=window.innerWidth,h=window.innerHeight;
 const d=Math.min(window.devicePixelRatio||1,w<1100?1.25:1.4);
 const dt=lastFrame?Math.min(.05,Math.max(0,(ms-lastFrame)/1000)):FIXED_STEP;
 lastFrame=ms;lastRender=ms;worldTime+=dt;
 // One 30fps simulation tick per rendered frame avoids the old 10fps movement stutter.
 if(practice&&practice.active){
  simulationAccumulator=Math.min(simulationAccumulator+dt,.1);
  while(simulationAccumulator>=FIXED_STEP){
   stepPractice(FIXED_STEP);simulationAccumulator-=FIXED_STEP;
  }
  if(practice&&(practice.enemyHp<=0||practice.playerHp<=0||practice.time>=180)){
   finishPractice();
  }
  if(practice&&ms-lastHudPaint>=120){lastHudPaint=ms;updatePracticeHud();}
 }
 const intro=$('#intro-screen');
 if(!intro||intro.classList.contains('hidden')){
  ctx.setTransform(d,0,0,d,0,0);
  if(!$('#title-screen').classList.contains('hidden'))drawLobbyScene(w,h,worldTime);
  else if(practice)drawBattleScene(w,h,worldTime,practice);
  else{ctx.fillStyle='#081323';ctx.fillRect(0,0,w,h);}
 }
 requestAnimationFrame(drawWorld);
}
function modalPracticeBlocked(){return practice&&practice.active;}
requestAnimationFrame(drawWorld);

window.addEventListener('keydown',e=>{
 const key=e.key.toLowerCase();
 if(!practice||!practice.active)return;
 if(['arrowup','arrowdown','arrowleft','arrowright',' ','w','a','s','d'].includes(key))e.preventDefault();
 if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key))heldKeys.add(key);
 if(['1','2','3','4'].includes(key)){const card=practice.hand[Number(key)-1];if(card)selectBattleCard(card);}
 else if(key===' '||key==='j')basicAction('attack');
 else if(key==='q')basicAction('guard');
 else if(key==='escape')returnToLobby();
});
window.addEventListener('keyup',e=>heldKeys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{joy={x:0,y:0,active:false};heldKeys.clear();cardPointerState=null;if(touchKnob)touchKnob.style.transform='translate(0,0)';save();});
window.addEventListener('pagehide',save);
touchZone.addEventListener('pointerdown',e=>{e.preventDefault();joy.active=true;touchZone.setPointerCapture(e.pointerId);moveJoy(e);});
touchZone.addEventListener('pointermove',e=>{if(joy.active)moveJoy(e);});
function moveJoy(e){
 const rect=touchZone.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
 let x=(e.clientX-cx)/36,y=(e.clientY-cy)/36,mag=Math.hypot(x,y);
 if(mag>1){x/=mag;y/=mag;}
 joy.x=x;joy.y=y;touchKnob.style.transform='translate('+x*25+'px,'+y*25+'px)';
 if(practice&&practice.active)updatePracticeHud();
}
function stopJoy(){joy={x:0,y:0,active:false};touchKnob.style.transform='translate(0,0)';}
touchZone.addEventListener('pointerup',stopJoy);touchZone.addEventListener('pointercancel',stopJoy);

document.addEventListener('input',e=>{if(e.target?.id==='master-volume'){setMasterVolume(e.target.value);}});
const arenaDropTarget=$('#arena-drop-target');
if(arenaDropTarget){
 arenaDropTarget.addEventListener('click',e=>{
  if(!practice||!practice.active||!practice.selectedCard)return;
  const rect=arenaDropTarget.getBoundingClientRect();
  useCard(practice.selectedCard,{x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height});
 });
}
document.addEventListener('pointerdown',e=>{
 const cardNode=e.target.closest('.arena-card');
 if(!cardNode||cardNode.disabled||!practice||!practice.active)return;
 cardPointerState={id:cardNode.dataset.id,startX:e.clientX,startY:e.clientY,dragging:false};
 practice.selectedCard=cardPointerState.id;document.querySelectorAll('.arena-card').forEach(node=>node.classList.toggle('selected',node.dataset.id===practice.selectedCard));
});
document.addEventListener('pointermove',e=>{
 if(!cardPointerState)return;
 if(!cardPointerState.dragging&&Math.hypot(e.clientX-cardPointerState.startX,e.clientY-cardPointerState.startY)>9)cardPointerState.dragging=true;
 const ghost=$('#battle-drag-ghost');
 if(ghost&&cardPointerState.dragging){ghost.textContent=CARDS.find(card=>card.id===cardPointerState.id)?.name||'SKILL';ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';ghost.classList.add('visible');}
});
document.addEventListener('pointercancel',()=>{cardPointerState=null;const ghost=$('#battle-drag-ghost');if(ghost)ghost.classList.remove('visible');});
document.addEventListener('pointerup',e=>{
 if(!cardPointerState)return;
 const dragged=cardPointerState.dragging,id=cardPointerState.id;cardPointerState=null;
 const ghost=$('#battle-drag-ghost');if(ghost)ghost.classList.remove('visible');
 if(!dragged)return;
 suppressCardClickUntil=Date.now()+450;
 const target=$('#arena-drop-target'),rect=target?.getBoundingClientRect();
 if(rect&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){
  useCard(id,{x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height});
 }else toast('카드를 전장 안에 드롭해야 발동합니다.');
});
document.addEventListener('click',e=>{
 const starter=e.target.closest('[data-starter]');
 if(starter){chooseStarter(starter.dataset.starter);return;}
 const btn=e.target.closest('[data-action]');
 if(!btn)return;
 const a=btn.dataset.action,id=btn.dataset.id,kind=btn.dataset.kind;
 if(a==='continue'){enterWorld();}
 else if(a==='return-lobby')returnToLobby();
 else if(a==='select-lane'){if(practice){practice.selectedLane=Number(btn.dataset.lane)||0;updatePracticeHud();}}
 else if(a==='begin-adventure')startAdventure();
 else if(a==='cpu-match')beginCpuMatch();
 else if(a==='online-match')openOnlineLobby();
 else if(a==='element-guide')openElementGuide();
 else if(a==='evolution-guide')openEvolutionGuide();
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
 else if(a==='friends')openFriends();
 else if(a==='profile')openProfile();
 else if(a==='settings')openSettings();
 else if(a==='admin-login'){const input=$('#admin-password');if(input?.value===ADMIN_ACCESS_CODE){adminUnlocked=true;openAdminRoom();playSfx('tap');}else{if(input)input.value='';toast('관리자 비밀번호가 올바르지 않습니다.');}}
 else if(a==='admin-test')startAdminTrial(id,Number(btn.dataset.stage)||1);
 else if(a==='battle')openBattle();
 else if(a==='start-practice')startPractice();
 else if(a==='use-card'){if(Date.now()<suppressCardClickUntil)return;selectBattleCard(id);}
 else if(a==='basic-attack')basicAction('attack');
 else if(a==='basic-guard')basicAction('guard');
 else if(a==='admin-room')openAdminRoom();
 else if(a==='leave-practice')returnToLobby();
 else if(a==='close')closeModal();
 else if(a==='reload-game')window.location.reload();
 else if(a==='save-nickname'){
  const input=$('#nickname-input'),value=(input?.value||'').trim().slice(0,12);
  if(!value){toast('닉네임을 입력해 주세요.');return;}
  state.player.nickname=value;save();updateHud();openProfile();toast('닉네임을 저장했습니다.');
 }
});
if(state.started&&state.owned.length){updateHud();}


let partnerArtRefreshQueued=false;
function queuePartnerArtRefresh(){
 if(partnerArtRefreshQueued)return;
 partnerArtRefreshQueued=true;
 requestAnimationFrame(()=>{partnerArtRefreshQueued=false;renderPartnerPreviews(document);});
}
function preloadReferenceSheet(){
 const sheet=new Image();
 sheet.decoding='async';
 sheet.onload=()=>{
  const jobs=PARTNERS.flatMap(partner=>Array.from({length:5},(_,index)=>({id:partner.id,stage:index+1})));
  let cursor=0;
  const processBatch=()=>{
   try{
    const stop=Math.min(cursor+3,jobs.length);
    for(;cursor<stop;cursor++){
     const job=jobs[cursor],sprite=extractPartner(sheet,job.id,job.stage);
     if(sprite)PARTNER_ART[job.id+'-'+job.stage]=sprite;
    }
    if(cursor<jobs.length){setTimeout(processBatch,0);return;}
    const extracted=Object.keys(PARTNER_ART).filter(key=>/-(1|2|3|4|5)$/.test(key)).length;
    if(extracted!==PARTNERS.length*5)throw new Error('캐릭터 이미지 '+extracted+'/'+(PARTNERS.length*5)+'개만 준비되었습니다.');
    partnerSheetReady=true;queuePartnerArtRefresh();
   }catch(error){
    partnerSheetFailed=true;reportRuntimeIssue(error?.message||'캐릭터 이미지를 준비하지 못했습니다.');
   }
  };
  setTimeout(processBatch,0);
 };
 sheet.onerror=()=>{partnerSheetFailed=true;reportRuntimeIssue('새 도감 이미지 파일을 불러오지 못했습니다. 네트워크를 확인하고 새로고침해 주세요.');};
 sheet.src=new URL('../assets/partners/reference-sheet.png?art=major-refresh',import.meta.url).href;
}
function preloadPartnerArt(){
 PARTNERS.forEach(partner=>{
  for(let stage=1;stage<=5;stage++){
   const image=new Image();image.decoding='async';
   image.onload=()=>{if(!PARTNER_ART[partner.id+'-'+stage]?.getContext){PARTNER_ART[partner.id+'-'+stage]=image;queuePartnerArtRefresh();}};
   image.onerror=()=>console.warn('Partner evolution illustration failed:',partner.id,stage);
   image.src=new URL('../assets/partners/evolutions/'+partner.id+'-stage-'+stage+'.svg?art=owl2',import.meta.url).href;
   if(!PARTNER_ART[partner.id+'-'+stage])PARTNER_ART[partner.id+'-'+stage]=image;
  }
 });
}
function initializeIntro(){
 const screen=$('#intro-screen'),button=$('#intro-start'),fill=$('#intro-progress-fill'),percent=$('#intro-percent');
 if(!screen||!button)return;
 document.body.classList.add('intro-open','lobby-open');
 const began=Date.now(),duration=3500;
 let finished=false;
 const refresh=()=>{
  const ratio=Math.min(1,(Date.now()-began)/duration);
  if(fill)fill.style.width=(ratio*100)+'%';
  if(percent)percent.textContent=Math.round(ratio*100)+'%';
  if(ratio>=.84)screen.classList.add('impact');
  if(ratio>=1){
   screen.classList.add('ready');
   button.style.opacity='1';button.style.pointerEvents='auto';
   button.disabled=!partnerSheetReady;
   button.textContent=partnerSheetReady?'START':partnerSheetFailed?'다시 불러오기':'이미지 로딩 중…';
   if(partnerSheetFailed){button.disabled=false;if(percent)percent.textContent='ART ERROR';}
   if(partnerSheetReady||partnerSheetFailed){clearInterval(timer);finished=true;}
  }
 };
 const timer=setInterval(refresh,100);
 refresh();
 // Do not let preview drawing prevent the start control from being wired.
 // Keep the opening screen lightweight: no full-size evolved partner canvases here.
 button.addEventListener('click',()=>{
  if(partnerSheetFailed){location.reload();return;}
  if(button.disabled||!partnerSheetReady)return;
  screen.classList.add('leaving');
  setTimeout(()=>{
   screen.classList.add('hidden');
   document.body.classList.remove('intro-open');
   document.body.classList.add('lobby-open');
   setupTitle();
  },520);
 });
}
preloadReferenceSheet();
initializeIntro();
