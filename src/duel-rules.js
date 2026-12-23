export const DUEL_COOLDOWNS = Object.freeze({
 basic:7,
 skill:5,
 active:7,
 ultimate:10,
 guard:7
});
export const DUEL_BAR_SECONDS=10;

function moveTitle(value,fallback){
 const text=String(value||'').trim();
 if(!text)return fallback;
 const title=text.split(':')[0].trim();
 if(!text.includes(':')&&title.length>16)return fallback;
 return title.slice(0,20)||fallback;
}
export function getDuelMoves(partner){
 return [
  {id:'basic',label:'기본 공격',detail:'안정적인 단일 타격 · 5 피해',kind:'damage',power:5,cooldown:DUEL_COOLDOWNS.basic},
  {id:'skill',label:moveTitle(partner?.skill,'고유 공격'),detail:String(partner?.skill||'파트너의 고유 기술').split(':').slice(1).join(':').trim()||'파트너의 대표 기술',kind:'damage',power:42,cooldown:DUEL_COOLDOWNS.skill},
  {id:'active',label:moveTitle(partner?.activeSkill,'속성 기술'),detail:String(partner?.activeSkill||'속성의 힘을 집중한다.').split(':').slice(1).join(':').trim()||'속성의 힘을 집중한다.',kind:'active',power:64,cooldown:DUEL_COOLDOWNS.active},
  {id:'ultimate',label:moveTitle(partner?.ultimate,'궁극기'),detail:String(partner?.ultimate||'궁극의 힘을 방출한다.').split(':').slice(1).join(':').trim()||'궁극의 힘을 방출한다.',kind:'ultimate',power:100,cooldown:DUEL_COOLDOWNS.ultimate},
  {id:'guard',label:'방어 자세',detail:'다음 피격 피해 65% 감소 · 2초',kind:'guard',power:0,cooldown:DUEL_COOLDOWNS.guard}
 ];
}
export function duelDamage(power,elementMultiplier=1,defense=0,guarded=false){
 const armor=Math.max(0,Number(defense)||0);
 const armourFactor=100/(100+armor*.42);
 const guardFactor=guarded?.35:1;
 return Math.max(1,Math.round(Math.max(0,Number(power)||0)*Math.max(.5,Number(elementMultiplier)||1)*armourFactor*guardFactor));
}
export function chooseCpuDuelMove(readyMoves,playerHpRatio,enemyHpRatio){
 const ready=new Set(readyMoves);
 if(ready.has('ultimate')&&(playerHpRatio<.75||enemyHpRatio<.55))return 'ultimate';
 if(ready.has('skill'))return 'skill';
 if(ready.has('active'))return 'active';
 if(ready.has('ultimate'))return 'ultimate';
 if(ready.has('guard')&&playerHpRatio<.25)return 'guard';
 return 'basic';
}
export function getCooldownRemaining(readyAt,now){
 return Math.max(0,(Number.isFinite(readyAt)?readyAt:0)-(Number.isFinite(now)?now:0));
}
