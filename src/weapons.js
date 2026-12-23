export const WEAPON_POOL = [
 {id:'emberblade',name:'홍염의 검',type:'불',effect:'공격 +8 · 속도 +3',icon:'⚔',rarity:'희귀',bonus:{공격:8,속도:3}},
 {id:'lavahammer',name:'용암 망치',type:'불·땅',effect:'공격 +14 · 체력 +5',icon:'🔨',rarity:'영웅',bonus:{공격:14,체력:5}},
 {id:'tidewand',name:'해류 지팡이',type:'물',effect:'체력 +10 · 스킬 위력 +5%',icon:'杖',rarity:'고급',bonus:{체력:10,skillPower:.05}},
 {id:'coral_spear',name:'산호창',type:'물',effect:'공격 +10 · 속도 +6',icon:'🔱',rarity:'영웅',bonus:{공격:10,속도:6}},
 {id:'vinebow',name:'덩굴 활',type:'풀',effect:'공격 +4 · 속도 +8',icon:'🏹',rarity:'고급',bonus:{공격:4,속도:8}},
 {id:'nature_staff',name:'자연의 지팡이',type:'풀',effect:'체력 +8 · 스킬 위력 +8%',icon:'❧',rarity:'희귀',bonus:{체력:8,skillPower:.08}},
 {id:'crystalshield',name:'수정 방패',type:'땅',effect:'방어 +10 · 체력 +14',icon:'⬡',rarity:'희귀',bonus:{방어:10,체력:14}},
 {id:'earthaxe',name:'대지의 도끼',type:'땅',effect:'공격 +8 · 방어 +4',icon:'🪓',rarity:'일반',bonus:{공격:8,방어:4}},
 {id:'cinder_dagger',name:'불씨 단검',type:'불',effect:'공격 +5 · 속도 +5',icon:'🗡',rarity:'일반',bonus:{공격:5,속도:5}},
 {id:'shell_buckler',name:'조개 버클러',type:'물',effect:'방어 +6 · 체력 +8',icon:'🛡',rarity:'일반',bonus:{방어:6,체력:8}},
 {id:'moss_charm',name:'이끼 부적',type:'풀',effect:'체력 +5 · 스킬 위력 +3%',icon:'🍀',rarity:'일반',bonus:{체력:5,skillPower:.03}},
 {id:'pebble_sling',name:'자갈 투석구',type:'땅',effect:'공격 +4 · 속도 +5',icon:'🪨',rarity:'일반',bonus:{공격:4,속도:5}},
 {id:'volcanic_core',name:'화산 심장',type:'불',effect:'공격 +16 · 체력 +12 · 스킬 위력 +10%',icon:'🔥',rarity:'전설',bonus:{공격:16,체력:12,skillPower:.10}},
 {id:'abyss_trident',name:'심해 삼지창',type:'물',effect:'공격 +12 · 방어 +8 · 스킬 위력 +10%',icon:'🔱',rarity:'전설',bonus:{공격:12,방어:8,skillPower:.10}},
 {id:'worldtree_bow',name:'세계수의 활',type:'풀',effect:'공격 +8 · 속도 +8 · 스킬 위력 +10%',icon:'🌿',rarity:'전설',bonus:{공격:8,속도:8,skillPower:.10}},
 {id:'titan_core',name:'거신의 심장',type:'땅',effect:'방어 +12 · 체력 +24 · 스킬 위력 +6%',icon:'💎',rarity:'전설',bonus:{방어:12,체력:24,skillPower:.06}}
];

export const WEAPON_RARITY_WEIGHTS = Object.freeze([
 {rarity:'일반',weight:50},
 {rarity:'고급',weight:30},
 {rarity:'희귀',weight:15},
 {rarity:'영웅',weight:4},
 {rarity:'전설',weight:1}
]);
export function getWeaponGachaPool(rarity){
 const pool=WEAPON_POOL.filter(weapon=>weapon.rarity===rarity);
 return pool.length?pool:WEAPON_POOL;
}
