export const BASIC_ACTION_COOLDOWN = 7;
export const BASIC_GUARD_SECONDS = 2;
export const BASIC_ATTACK_DAMAGE = 5;

// Independent skill cooldowns: 5–10 seconds, with stronger skills taking longer.
export const SKILL_COOLDOWN_BAR_SECONDS = 10;
export const CARD_COOLDOWN_SECONDS = Object.freeze({
 summon:7,
 flare:5,
 tide:6,
 vine:5,
 storm:8,
 wall:6,
 shield:5,
 dash:7,
 summon_water:8,
 summon_grass:7,
 summon_earth:8,
 lavafield:9,
 frostwave:6,
 bloom:8,
 pollen:7,
 earthquake:10,
 electricwall:7,
 flame_rush:7,
 tidal_prison:8,
 wild_bloom:8,
 quake_breaker:10
});
export function getCardCooldownSeconds(cardOrId){
 const id=typeof cardOrId==='string'?cardOrId:cardOrId?.id;
 return CARD_COOLDOWN_SECONDS[id]??10;
}
export function cardCooldownRemaining(readyAt,now){
 const ready=Number.isFinite(readyAt)?readyAt:0;
 const current=Number.isFinite(now)?now:0;
 return Math.max(0,ready-current);
}
export function isCooldownReady(readyAt,now){return cardCooldownRemaining(readyAt,now)<=1e-6;}
export function isInsideTerritory(point,side){
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return false;
 return side==='ally'?point.y>=.53&&point.y<=.98:point.y>=.02&&point.y<=.47;
}
export function clampToTerritory(point,side){
 const rawX=Number.isFinite(point?.x)?point.x:.5;
 const safeX=Math.min(.96,Math.max(.04,rawX));
 const safeY=Number.isFinite(point?.y)?point.y:(side==='ally'?.82:.18);
 return{x:safeX,y:side==='ally'?Math.min(.96,Math.max(.53,safeY)):Math.min(.47,Math.max(.04,safeY))};
}
export function armorMultiplier(defense){
 const armor=Math.max(0,Number(defense)||0);
 return 100/(100+armor*.42);
}
export function reduceByArmor(damage,defense){
 const value=Math.max(0,Number(damage)||0);
 return Math.max(1,Math.round(value*armorMultiplier(defense)));
}
export function guardDamage(damage,guarded){
 const value=Math.max(0,Number(damage)||0);
 return Math.round(guarded?value*.25:value);
}
