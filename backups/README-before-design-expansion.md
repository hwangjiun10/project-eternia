# PROJECT: ETERNIA

파트너 수집·육성·진화·필드 탐험·카드 전략 전투를 중심으로 하는 2D 판타지 RPG 프로토타입입니다.

## 실행
- GitHub Pages: https://hwangjiun10.github.io/project-eternia/
- 저장소: https://github.com/hwangjiun10/project-eternia
- 모바일은 가로 화면을 기준으로 조작합니다.
- PC: WASD / 방향키 이동, Space 상호작용
- 모바일: 왼쪽 가상 조이스틱, 오른쪽 상호작용 버튼

## 현재 구현 범위
- 5개 속성 지역의 시각적 필드와 카메라 추적 이동
- 15종 파트너의 5단계 진화 데이터(총 75단계 형태 설명)
- 파트너 도감·정보 카드·레벨·경험치·진화 재료
- 필드 몬스터와 속성 상성 전투, 지역별 파트너 영입
- 인벤토리, 재료·무기·카드 소환, 무기 장착, 8장 덱
- 로컬 AI 상대 카드 연습전
- 지도, 의뢰, 프로필, 기기 로컬 저장

## 아직 구현되지 않은 서버 기능
회원 인증, 서버 데이터베이스, 친구 검색/초대, 방 코드, 협동 탐험, 실시간 PvP, 서버 권위 전투 검증은 아직 연결되지 않았습니다. 이 기능은 실제 서버와 동기화 계층을 추가한 뒤 구현해야 합니다.

## 파일
- `index.html`: 게임 진입 화면
- `styles.css`: 가로형 게임 UI
- `src/catalog.js`: 속성·지역·파트너 15종·카드·아이템 데이터
- `src/game.js`: 필드, 조작, 성장, 전투, UI 및 로컬 저장
- `backups/index-before-full-design.html`: 개편 전 원본 백업
- `docs/PROJECT_DESIGN.md`: 종합 설계 및 구현 기준
- `docs/IMPLEMENTATION_STATUS.md`: 구현 단계와 검증 상태
