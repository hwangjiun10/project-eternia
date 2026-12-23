export const ELEMENTS = [
  {id:'fire',name:'불',color:'#ff7846',deep:'#9f351f',icon:'✦',adv:'풀',weak:'땅',region:'ember'},
  {id:'water',name:'물',color:'#66c9ff',deep:'#1b639c',icon:'◈',adv:'땅',weak:'풀',region:'aqua'},
  {id:'grass',name:'풀',color:'#83df8b',deep:'#246c49',icon:'❧',adv:'물',weak:'불',region:'verdant'},
  {id:'earth',name:'땅',color:'#e3b879',deep:'#76543c',icon:'⬡',adv:'불',weak:'물',region:'terra'}
];

export const REGIONS = [
  {id:'ember',name:'엠버 크라운',element:'fire',subtitle:'잠들지 않는 화산의 왕관',desc:'검은 현무암 능선과 용암 호수, 불씨가 떠도는 화산 분지.',sky:['#311d35','#a64c36'],ground:['#3a292d','#704035'],landmark:'화산 심장',music:'ember'},
  {id:'aqua',name:'아쿠아리아',element:'water',subtitle:'푸른 심해와 산호의 낙원',desc:'폭포와 얕은 호수, 빛을 머금은 산호 정원.',sky:['#102d55','#2a8394'],ground:['#17465a','#287f7b'],landmark:'해류의 신전',music:'aqua'},
  {id:'verdant',name:'베르단티아',element:'grass',subtitle:'세계수가 숨 쉬는 고대 숲',desc:'거대한 나무뿌리와 꽃밭, 반딧불 포자가 흐르는 숲.',sky:['#183b3a','#619b66'],ground:['#244c3a','#49734d'],landmark:'세계수의 정원',music:'verdant'},
  {id:'terra',name:'테라노바',element:'earth',subtitle:'수정이 자라는 거대한 산맥',desc:'깊은 협곡과 결정 광맥, 고대 암석 구조물의 땅.',sky:['#332a36','#9b795b'],ground:['#51433b','#8c7456'],landmark:'대지의 심장',music:'terra'}
];

const p = (id,element,species,role,forms,looks,weapon,stats,passive,skill,ultimate,lore) => ({
  id,element,species,role,forms,looks,weapon,stats,passive,skill,ultimate,lore
});

export const PARTNERS = [
 p('ashcat','fire','잿냥이 계열','근접 공격형',['잿냥이','화염냥','홍염표','솔라레오','인페르노 군주'],['호박색 눈과 작은 불꽃 귀, 꼬리 끝의 불씨','길어진 꼬리와 화염 갈기, 붉은 발톱','사자와 고양이가 섞인 체형, 가슴의 홍염 문양','전신을 감싸는 황금 갈기와 두 갈래 불꽃 꼬리','태양처럼 빛나는 갈기와 금빛 문양의 거대 화염 사자'],'홍염 발톱',['공격','속도','체력','방어'], '연속 공격을 적중시키면 다음 타격의 화염 피해가 증가한다.','불꽃 발톱으로 빠르게 두 번 베어낸다.','태양의 포효: 전방에 거대한 태양 화염을 방출한다.','작은 불씨를 쫓아다니는 장난꾸러기. 힘보다 파트너와의 호흡을 먼저 배운다.'),
 p('emberbird','fire','화관조 계열','원거리 공격형',['불씨새','화염깃새','홍련매','태양화조','천공의 불사조'],['머리 위 불꽃 깃 하나를 지닌 작은 병아리','길어진 날개와 여러 갈래의 붉은 불꽃 깃','날렵한 매의 체형과 불꽃이 번지는 날개 끝','겹겹이 펼쳐지는 황금빛 화염 깃털','태양 문양의 날개를 지닌 거대한 불사조'],'태양 깃창',['공격','속도','체력','방어'], '거리를 유지할수록 원거리 공격의 명중 보너스가 쌓인다.','불씨 깃털을 직선으로 발사한다.','태양우: 하늘에서 빛나는 화염 깃털을 연속 낙하시킨다.','하늘을 동경하는 호기심 많은 새. 높은 곳에서 길을 찾는 데 능하다.'),
 p('magma','fire','용암갑수 계열','방어형',['용암알','용암갑수','화산수호자','칼데라 거수','화산왕'],['작은 암석 몸과 노란 용암 무늬','등과 어깨에 솟는 화산암 갑각','전신을 감싼 암석 갑옷과 굵은 팔다리','등의 분화구 구조와 갑각 틈의 용암','거대한 화산 골렘, 머리와 등에 솟은 용암 결정'],'칼데라 해머',['체력','방어','공격','속도'], '피격할 때마다 암석 보호층이 조금씩 회복된다.','무거운 앞발로 지면을 내려친다.','화산 지대: 전장에 용암 균열을 일으켜 적을 밀어낸다.','말수가 적지만 동료를 지키는 일에는 누구보다 먼저 나선다.'),
 p('droplet','water','물방울물범 계열','회복형',['물방울물범','물결물범','파도수달','심해수호자','해양군주'],['둥근 몸과 푸른 눈, 짧은 지느러미와 물방울 꼬리','길어진 꼬리와 투명한 물결 장식','푸른 물결 무늬와 갈라지는 큰 꼬리','반투명 물 결정과 파도처럼 휘어진 꼬리','푸른 물결이 흐르는 바다 정령, 주위에 떠다니는 물방울'],'해류 지팡이',['체력','방어','지원','속도'], '전투 중 주기적으로 가장 약한 아군을 회복한다.','물방울 탄환을 튕겨 보낸다.','회복의 파도: 넓은 범위의 아군을 치유하고 보호막을 부여한다.','작은 물고기와 놀기를 좋아하며 친구가 지치면 곁을 지킨다.'),
 p('coralserpent','water','산호뱀 계열','공격형',['산호새끼','산호꼬리','파도비늘뱀','심해산호룡','해룡'],['작은 물고기와 뱀을 닮은 몸, 산호색 지느러미','길어진 몸과 꼬리 주변의 분홍 산호','유연한 긴 몸과 투명 지느러미, 푸른 비늘','두 산호 뿔과 전신 발광 무늬','산호와 수정이 자라난 거대한 바다 용'],'산호 관통창',['공격','속도','체력','방어'], '같은 적을 연속 공격할수록 관통력이 증가한다.','물살을 가르는 비늘 파동을 발사한다.','심해 파동: 직선 경로의 적을 관통하는 거대한 해류를 만든다.','낯선 곳을 탐험하는 것을 즐기는 길잡이. 숨겨진 해저 길을 잘 찾는다.'),
 p('mistjelly','water','안개해파리 계열','지원형',['안개방울','물안개령','비구름해파리','폭우정령','천공의 해파리'],['투명한 구형 몸체와 짧은 촉수','길어진 촉수와 주위에 떠다니는 물방울','커진 반투명 몸체와 여러 갈래 촉수','구름 장식과 촉수에서 떨어지는 빗방울','내부에 푸른 빛이 흐르는 거대한 해파리 정령'],'안개 종',['지원','체력','속도','공격'],'주변 아군에게 약한 보호막을 주기적으로 부여한다.','촉수에서 부드러운 물안개 파동을 보낸다.','푸른 장막: 아군을 감싸 피해를 줄이고 상태 이상을 완화한다.','조용하고 느긋하지만 위험을 감지하는 감각이 뛰어나다.'),
 p('mossdeer','grass','이끼사슴 계열','방어형',['이끼새끼','숲사슴','덩굴뿔사슴','고대녹림수호자','세계수의 사슴'],['머리 위 두 개의 작은 새싹','자라난 뿔과 몸의 이끼, 작은 꽃','나뭇가지와 덩굴 뿔, 어깨의 잎 장식','거대한 나무뿔과 이끼 갑옷, 떠다니는 잎','꽃과 가지로 가득한 뿔을 지닌 세계수 정령'],'고목 방패',['체력','방어','지원','속도'], '움직이지 않고 있을 때 방어력이 서서히 상승한다.','뿔로 밀어내며 덩굴 가시를 일으킨다.','세계수의 숨결: 아군을 회복하고 넓은 뿌리 방벽을 생성한다.','숲의 작은 생명들을 돌보는 온화한 수호자.'),
 p('flowerowl','grass','꽃부엉이 계열','원거리 및 지원형',['꽃씨부엉이','새싹부엉이','화원부엉이','숲의 예언자','꽃의 수호신'],['둥근 몸과 꽃잎 모양의 작은 날개','넓어진 날개와 머리 위 작은 꽃','세 갈래 날개와 꽃잎 무늬','잎사귀 무늬, 꽃 왕관과 긴 깃털','날개를 펼치면 꽃잎과 빛나는 씨앗이 흩어지는 거대 부엉이'],'꽃가루 활',['지원','공격','속도','체력'], '아군의 회복 효과를 강화하고 원거리 명중을 돕는다.','빛나는 씨앗을 세 방향으로 날린다.','개화의 노래: 꽃잎 폭풍으로 아군을 회복하고 적의 시야를 흐린다.','별빛과 꽃의 변화를 기록하는 지혜로운 관찰자.'),
 p('mushroom','grass','버섯수호자 계열','소환 및 방어형',['포자정령','이끼버섯','균사수호자','고대균사왕','숲의 균사군주'],['작은 버섯 몸과 동그란 눈','커진 갓과 초록 이끼','나무껍질 몸과 등에 자란 작은 버섯','거대한 버섯 갑옷과 뿌리 다리','빛나는 균사망을 지닌 거대한 버섯 골렘'],'균사 지팡이',['체력','방어','지원','공격'], '소환된 포자 정령이 사라질 때 작은 회복 구름을 남긴다.','포자 구슬을 던져 적의 속도를 낮춘다.','포자 군락: 작은 균사 정령을 소환해 전선을 보조한다.','혼자 있는 것을 싫어해 주변에 작은 포자 친구들을 만든다.'),
 p('rockboar','earth','바위멧돼지 계열','근접 방어형',['돌멧돼지','암석멧돼지','화강암수','산맥의 파괴자','대지의 황제'],['둥근 몸과 이마의 작은 바위뿔','커진 몸과 등에 생긴 돌 갑각','양쪽 어깨와 이마의 큰 암석 뿔','거대한 몸과 등에 형성된 암석 능선','산맥을 닮은 거대한 멧돼지 군주'],'산맥 도끼',['체력','방어','공격','속도'], '돌진이 끝난 뒤 짧은 시간 피해 감소를 얻는다.','바위뿔로 전방을 들이받는다.','산맥의 일격: 지면을 강타해 넓은 바위 장벽을 일으킨다.','느긋하지만 약속한 자리를 끝까지 지키는 듬직한 파트너.'),
 p('claygolem','earth','점토골렘 계열','방어 및 소환형',['작은점토','흙골렘','암석골렘','수정거상','대지의 거상'],['둥근 점토 몸과 짧은 팔다리','굵어진 팔다리와 몸에 붙은 암석 조각','바위 갑옷과 가슴의 핵','어깨와 등에 크게 자란 수정 결정','빛나는 대지의 핵을 품은 거대한 골렘'],'대지의 방패',['체력','방어','지원','공격'], '방어막이 깨질 때 주변 아군에게 작은 보호막을 나눠준다.','점토 덩이를 던져 적을 밀어낸다.','대지의 요새: 방어막과 바위 구조물을 소환한다.','오래된 유적의 기억을 간직한 느긋한 수호자.'),
 p('crystalfox','earth','수정여우 계열','마법 및 지원형',['수정여우','보석여우','수정구미호','프리즘 여우','대지의 구미호'],['작은 여우와 이마의 수정 하나','두 갈래 꼬리와 귀의 수정 장식','세 갈래 꼬리와 보라색 결정 무늬','다섯 갈래 꼬리와 여러 색의 수정','아홉 갈래 수정 꼬리에서 빛의 파동을 방출하는 전설의 여우'],'프리즘 부적',['지원','공격','속도','체력'], '아군의 속성 기술 피해를 소폭 보정한다.','수정 파편을 곡선으로 발사한다.','프리즘 공명: 아군을 강화하고 적에게 다중 빛 파동을 방출한다.','반짝이는 광물을 모으지만 가장 아끼는 보물은 함께한 추억이다.')
];

export const PARTNER_RARITY = {
 ashcat:'희귀',emberbird:'영웅',magma:'희귀',
 droplet:'희귀',coralserpent:'영웅',mistjelly:'고급',
 mossdeer:'희귀',flowerowl:'영웅',mushroom:'고급',
 rockboar:'희귀',claygolem:'고급',crystalfox:'전설'
};
const PARTNER_ACTIVE_SKILLS = {
 ashcat:'화염 도약: 전방으로 뛰어들어 연속 화염 피해를 준다.',
 emberbird:'태양 깃털: 높은 곳에서 세 갈래 불꽃 깃털을 발사한다.',
 magma:'용암 분출: 갑각의 틈을 열어 주변 적을 밀어내고 불태운다.',
 droplet:'잔잔한 해류: 체력이 낮은 아군을 찾아 회복의 물방울을 보낸다.',
 coralserpent:'산호 관통: 산호창 형태의 물살을 직선으로 발사한다.',
 mistjelly:'안개 장막: 촉수에서 안개를 퍼뜨려 아군을 보호하고 적을 둔화한다.',
 mossdeer:'뿌리 방벽: 땅에서 뿌리를 솟게 해 아군 전선을 지킨다.',
 flowerowl:'꽃잎 유성: 빛나는 씨앗을 여러 방향으로 흩뿌린다.',
 mushroom:'포자 분신: 작은 포자 정령을 소환해 짧은 시간 전선을 돕는다.',
 rockboar:'산맥 돌진: 단단한 암석 뿔로 전방을 밀어붙인다.',
 claygolem:'수정 방패벽: 대지의 핵으로 아군 앞에 보호 구조물을 만든다.',
 crystalfox:'프리즘 공명: 수정 꼬리에서 빛의 파동을 방출해 아군을 강화한다.'
};
PARTNERS.forEach(partner => {
 partner.rarity = PARTNER_RARITY[partner.id] || '고급';
 partner.basicAttack = partner.skill;
 partner.activeSkill = PARTNER_ACTIVE_SKILLS[partner.id];
});

export const ADVANTAGE = {fire:'grass',grass:'water',water:'earth',earth:'fire'};
export function getElementMultiplier(attacker, defender) {
 if (ADVANTAGE[attacker] === defender) return 1.35;
 if (ADVANTAGE[defender] === attacker) return 0.75;
 return 1.0;
}
export const ITEMS = [
 {id:'exp',name:'경험치 결정',grade:'일반',desc:'파트너 경험치를 40 올린다.',icon:'✧'},
 {id:'firestone',name:'화염 성장석',grade:'희귀',desc:'불 속성 진화에 필요한 성장 재료.',icon:'◆'},
 {id:'waterstone',name:'해류 성장석',grade:'희귀',desc:'물 속성 진화에 필요한 성장 재료.',icon:'◆'},
 {id:'grassstone',name:'생명 성장석',grade:'희귀',desc:'풀 속성 진화에 필요한 성장 재료.',icon:'◆'},
 {id:'earthstone',name:'대지 성장석',grade:'희귀',desc:'땅 속성 진화에 필요한 성장 재료.',icon:'◆'},
 {id:'skill',name:'스킬 강화석',grade:'고급',desc:'고유 기술 강화에 사용한다.',icon:'◇'},
 {id:'bond',name:'친밀도 열매',grade:'고급',desc:'파트너와의 친밀도를 높인다.',icon:'❀'}
];

export const CARDS = [
 {id:'summon',name:'파트너 소환',type:'소환',cost:3,element:'fire',rarity:'고급',effect:'summon',power:110,desc:'대표 파트너가 전장에 합류해 적 거점으로 진격한다.'},
 {id:'flare',name:'화염 폭발',type:'범위 공격',cost:3,element:'fire',rarity:'희귀',effect:'damage',power:145,desc:'불꽃 폭발로 적 거점과 적 유닛에 피해를 준다.'},
 {id:'tide',name:'회복의 물결',type:'회복',cost:3,element:'water',rarity:'희귀',effect:'heal',power:150,desc:'아군 거점과 아군 유닛을 회복한다.'},
 {id:'vine',name:'덩굴 속박',type:'방해',cost:2,element:'grass',rarity:'고급',effect:'slowDamage',power:65,desc:'덩굴이 적의 전진을 늦추고 작은 피해를 준다.'},
 {id:'storm',name:'암석 파동',type:'연쇄 공격',cost:4,element:'earth',rarity:'영웅',effect:'damage',power:180,desc:'암석 파동이 적 전장에 큰 피해를 전달한다.'},
 {id:'wall',name:'암석 장벽',type:'방어',cost:3,element:'earth',rarity:'희귀',effect:'shield',power:160,desc:'아군 거점 앞에 단단한 방어막을 세운다.'},
 {id:'shield',name:'수정 방패',type:'보호막',cost:2,element:'earth',rarity:'고급',effect:'shield',power:125,desc:'아군 거점과 유닛에 수정 보호막을 부여한다.'},
 {id:'dash',name:'질풍 도약',type:'전술',cost:2,element:'earth',rarity:'일반',effect:'buff',power:1.25,desc:'아군 유닛의 이동과 공격 속도를 잠시 높인다.'},
 {id:'summon_water',name:'해류 정령 소환',type:'소환',cost:4,element:'water',rarity:'영웅',effect:'summon',power:135,desc:'물 속성 파트너 또는 해류 정령을 소환한다.'},
 {id:'summon_grass',name:'숲의 수호자 소환',type:'소환',cost:3,element:'grass',rarity:'희귀',effect:'summon',power:125,desc:'풀 속성 파트너 또는 숲의 수호자를 소환한다.'},
 {id:'summon_earth',name:'대지 골렘 소환',type:'소환',cost:4,element:'earth',rarity:'희귀',effect:'summon',power:175,desc:'땅 속성 파트너 또는 대지 골렘을 소환한다.'},
 {id:'lavafield',name:'용암 지대',type:'지형 생성',cost:5,element:'fire',rarity:'전설',effect:'damage',power:175,desc:'전장에 용암 균열을 만들어 4초 동안 주기적인 피해를 준다.'},
 {id:'frostwave',name:'빙결 파동',type:'방해',cost:3,element:'water',rarity:'고급',effect:'slowDamage',power:95,desc:'차가운 해류가 적의 이동을 늦추고 피해를 준다.'},
 {id:'bloom',name:'자연 회복',type:'회복',cost:4,element:'grass',rarity:'희귀',effect:'heal',power:235,desc:'자연의 힘으로 아군 거점을 크게 회복한다.'},
 {id:'pollen',name:'꽃가루 폭풍',type:'범위 공격',cost:3,element:'grass',rarity:'영웅',effect:'slowDamage',power:105,desc:'꽃가루 폭풍이 적에게 피해를 주고 이동을 방해한다.'},
 {id:'earthquake',name:'대지진',type:'광역 공격',cost:5,element:'earth',rarity:'전설',effect:'damage',power:195,desc:'넓은 범위에 지진을 일으켜 적 유닛과 거점을 강타한다.'},
 {id:'electricwall',name:'수정 장벽',type:'방어',cost:3,element:'earth',rarity:'희귀',effect:'shield',power:150,desc:'푸른 수정 장벽이 아군 유닛을 보호한다.'},
 {id:'flame_rush',name:'홍염 질주',type:'돌진 공격',cost:3,element:'fire',rarity:'영웅',effect:'dashStrike',power:150,desc:'내 진영 안에서 목표 지점으로 돌진한 뒤 화염탄을 날린다.'},
 {id:'tidal_prison',name:'해류 감옥',type:'속박',cost:4,element:'water',rarity:'영웅',effect:'rootDamage',power:118,desc:'해류의 고리로 범위 안의 적 유닛을 잠시 묶는다.'},
 {id:'wild_bloom',name:'생명의 개화',type:'지속 회복',cost:4,element:'grass',rarity:'희귀',effect:'regen',power:160,desc:'풀 속성 회복 구역을 만들어 아군을 6초 동안 회복한다.'},
 {id:'quake_breaker',name:'단층 붕괴',type:'넉백 공격',cost:5,element:'earth',rarity:'전설',effect:'knockback',power:165,desc:'지면을 갈라 적 유닛을 밀어내고 강한 피해를 준다.'}
];
