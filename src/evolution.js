export const EVOLUTION_LEVEL_REQUIREMENTS=Object.freeze([0,8,20,35,55]);
export const EVOLUTION_STONE_REQUIREMENTS=Object.freeze([0,2,5,8,12]);
export const EVOLUTION_BOND_REQUIREMENTS=Object.freeze([0,3,10,18,30]);
export function getEvolutionRequirement(currentStage,element){
 if(!Number.isInteger(currentStage)||currentStage<1||currentStage>=5)return null;
 const nextStage=currentStage+1;
 return{nextStage,requiredLevel:EVOLUTION_LEVEL_REQUIREMENTS[nextStage-1],stoneCount:EVOLUTION_STONE_REQUIREMENTS[nextStage-1],bondCount:EVOLUTION_BOND_REQUIREMENTS[nextStage-1],stoneKey:`${element}stone`};
}
export function evolvePartner(progress,items,element){
 const requirement=getEvolutionRequirement(progress?.stage,element);
 if(!requirement)return{ok:false,reason:'max-stage'};
 if((progress.level||0)<requirement.requiredLevel)return{ok:false,reason:'level',requirement};
 if((items?.[requirement.stoneKey]||0)<requirement.stoneCount)return{ok:false,reason:'stones',requirement};
 if((progress?.bond||0)<requirement.bondCount)return{ok:false,reason:'bond',requirement};
 return{ok:true,requirement,progress:{...progress,stage:requirement.nextStage},items:{...items,[requirement.stoneKey]:(items[requirement.stoneKey]||0)-requirement.stoneCount}};
}
export function stageStatMultiplier(stage){const safeStage=Math.max(1,Math.min(5,Number(stage)||1));return 1+(safeStage-1)*.24;}
