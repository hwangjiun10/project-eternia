export const BASIC_ACTION_COOLDOWN = 7;
export const BASIC_GUARD_SECONDS = 2;
export const BASIC_ATTACK_DAMAGE = 5;

// One independent timer per card. Stronger area skills keep a longer recovery time.
export const CARD_COOLDOWN_SECONDS = Object.freeze({
 summon:13,
 flare:9,
 tide:11,
 vine:8,
 storm:14,
 wall:10,
 shield:8,
 dash:12,
 summon_water:15,
 summon_grass:13,
 summon_earth:14,
 lavafield:18,
 frostwave:11,
 bloom:15,
 pollen:12,
 earthquake:19,
 electricwall:12,
 flame_rush:13,
 tidal_prison:16,
 wild_bloom:15,
 quake_breaker:20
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
