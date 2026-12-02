# PROGRESS — 재개용 상태 파일

> 새 세션은 **이 파일만 먼저** 읽는다. PLAN.md는 필요한 섹션만 참조.
> 세션 종료 전 반드시: ① 체크박스 갱신 ② "마지막 세션" 덮어쓰기 ③ "다음 할 일" 3줄 이내.

## 현재 Phase: v2 (데이터 재검증 + 상세 지도 + 주별 현황) 완료 → 잔여 미검증 정리

## 체크리스트
- [x] Phase 0 — 플랜/재개 문서, GitHub 레포 (https://github.com/jeungung/fuelcell-dc-atlas)
- [x] Phase 1 — Vite 8 + TS, 다크 토큰, Pages 배포 워크플로 (`.github/workflows/deploy.yml`)
- [x] Phase 2 — 데이터 스키마(`src/types/data.ts`) + 1차 데이터(`src/data/*.json`) + 검증(`npm test`)
- [x] Phase 3 — Explorer 지도 (MapLibre + deck.gl: Hexagon 3D / Heatmap / Arc / Scatter, 필터, 클릭 상세)
- [x] Phase 4 — Hero 확산 이펙트 (2010→2030 자동재생, 신규 용량 플래시, 공급 경로 드로잉 + 파티클, 펄스 링)
- [x] Phase 5 — 스크롤리텔링 5챕터 (sticky ECharts + ScrollTrigger)
- [x] Phase 6 — KPI 카운트업, 차트 5종, 기술 비교 레이더, 딜 타임라인(가로 핀 스크롤), 프로젝트 테이블 + CSV
- [~] Phase 7 — 모바일 반응형·reduced-motion·OG 메타 완료 / Lighthouse 측정, OG 이미지 미완
- [x] 데이터 검증 v2 — 재무·딜·LBNL·EIA·CBRE·주요 캠퍼스 1차 출처 대조 (asOf 2026-12-02). 잔여 미검증 23/68
- [x] 상세 지도 — 베이스맵 4종(다크/일반/위성/미니멀), 한글 주 라벨, 주 이동 select, 사이트 이름, 줌 18, 정확/근사/비공개 위치 구분
- [x] 주별 현황 섹션(`#states`) + 기업 프로필 카드(`#companies`) + 테이블→지도 이동 링크
- [ ] Phase 8 — (옵션) 데이터 자동 갱신 (주가/EIA 크론)

## 파일 지도 (필요한 것만 열 것)
| 할 일 | 파일 |
|---|---|
| 수치/사이트 추가·수정 | `src/data/*.json` → `npm test` |
| 히어로 애니메이션 | `src/sections/hero.ts`, 점구름 생성 `src/lib/geo.ts` |
| 지도 레이어/필터 | `src/sections/explorer.ts` (+ `index.html` #explorer 칩) |
| 스토리 챕터 차트 | `src/sections/story.ts` (+ `index.html` .step 텍스트) |
| 지표/KPI | `src/sections/indicators.ts` |
| 딜 타임라인 | `src/data/timeline.json`, `src/sections/deals.ts` |
| 테이블/출처 | `src/sections/projects.ts` |
| 색/폰트 | `src/styles/tokens.css` (+ `src/lib/format.ts` RGB 동기화) |
| 베이스맵·주 라벨 | `src/map/basemap.ts` (CARTO 벡터 + Esri 위성/라벨, 실패 시 검정 폴백) |
| 주별 카드 | `src/sections/states.ts`, 주 메타 `src/data/states.json` |

## 확정된 결정 (Decisions)
- 배경 검정, Bloom=#34f5c5(민트), FuelCell=#ff9f43(앰버), DC=#8cbeff
- 순수 Vite(멀티 프레임워크 X) / 차트 ECharts 6(모듈 임포트) / 배포 GitHub Pages(Actions)
- 지도: MapLibre 6 + deck.gl 9.4 (`@deck.gl/geo-layers`는 취약 의존성 때문에 제외, 파티클은 직접 구현)
- 모션: GSAP 3.15(ScrollTrigger·SplitText) + Lenis, CSS scroll-driven `.reveal`, View Transitions(상세 패널)
- 데이터는 `src/data/*.json`에 번들(정적). 모든 레코드 `sources`+`asOf`+`verified`
- DC 점구름 = 시장별 추정 MW를 25 MW/점으로 분산한 시각화(실제 시설 아님) — UI에 명시
- MapLibre v6 워커는 `?url`로 명시 지정 (`basemap.ts`) — 안 하면 Vite에서 워커 로드 실패
- 한글 지명은 베이스맵 글리프에 없음 → 주 라벨은 deck.gl TextLayer(`characterSet:'auto'`)로 그림
- 위성 = Esri World_Imagery + Esri Reference 라벨 (CARTO raster 라벨은 "API KEY REQUIRED" 워터마크)
- Site.location: exact/approx/undisclosed — undisclosed는 좌표 null, 지도 제외·통계엔 포함
- 시장 추정치는 CBRE H1'26 재고에 맞춰 보정(`cbre` 필드 병기)
- 헥사곤 레이어는 z5.5–7.2에서 페이드아웃(근접 시 화면 덮음)
- CSS 커스텀 속성 이름 충돌 주의: `--dc`는 색 토큰. 인라인 폭은 `--w-dc`/`--w-fc`

## 알려진 이슈 / 메모
- 메인 번들 ~2 MB(gzip 590 KB): maplibre+deck이 히어로에 필요해 eager. 개선하려면 히어로를 idle 시 로드.
- 시장별 MW(`markets.json`) 연도 키프레임은 추정치(CBRE 1차 시장 7곳만 실측 병기).
- `company-announcements` 출처는 포괄 링크 — 캠퍼스별 개별 URL로 교체 필요.

## 마지막 세션 (2026-12-02, v2)
- 사용자 보고 "수치 없음" 원인: `.kpi span` 선택자가 숫자 span까지 12px로 축소 → `.kpi > span`.
- 전 수치 웹 재검증(Bloom Q3'26·FY25, FCEL FY25·Q3 FY26, 딜 날짜, LBNL 2025/2026, CBRE, EIA). 날짜 오류 다수 수정.
- 지도 상세화 + 주별 현황 + 기업 카드 추가. dev/프로덕션 빌드·모바일 검증, 콘솔 에러 0.

## 다음 할 일
1. 잔여 `verified:false` 23건(구 사이트, Fit Energy 위치, Colossus 2 등) 원문 대조
2. 비-CBRE 시장 MW 키프레임을 공개 보고서로 교체
3. Lighthouse 측정 후 번들 분할·OG 이미지 (Phase 7 마무리)
