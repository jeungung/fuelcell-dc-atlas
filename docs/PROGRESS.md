# PROGRESS — 재개용 상태 파일

> 새 세션은 **이 파일만 먼저** 읽는다. PLAN.md는 필요한 섹션만 참조.
> 세션 종료 전 반드시: ① 체크박스 갱신 ② "마지막 세션" 덮어쓰기 ③ "다음 할 일" 3줄 이내.

## 현재 Phase: 1–7 1차 구현 완료 → 데이터 검증·고도화 단계

## 체크리스트
- [x] Phase 0 — 플랜/재개 문서, GitHub 레포 (https://github.com/jeungung/fuelcell-dc-atlas)
- [x] Phase 1 — Vite 8 + TS, 다크 토큰, Pages 배포 워크플로 (`.github/workflows/deploy.yml`)
- [x] Phase 2 — 데이터 스키마(`src/types/data.ts`) + 1차 데이터(`src/data/*.json`) + 검증(`npm test`)
- [x] Phase 3 — Explorer 지도 (MapLibre + deck.gl: Hexagon 3D / Heatmap / Arc / Scatter, 필터, 클릭 상세)
- [x] Phase 4 — Hero 확산 이펙트 (2010→2030 자동재생, 신규 용량 플래시, 공급 경로 드로잉 + 파티클, 펄스 링)
- [x] Phase 5 — 스크롤리텔링 5챕터 (sticky ECharts + ScrollTrigger)
- [x] Phase 6 — KPI 카운트업, 차트 5종, 기술 비교 레이더, 딜 타임라인(가로 핀 스크롤), 프로젝트 테이블 + CSV
- [~] Phase 7 — 모바일 반응형·reduced-motion·OG 메타 완료 / Lighthouse 측정, OG 이미지 미완
- [ ] 데이터 검증 — `verified:false` 32건 1차 출처 대조 (아래 "다음 할 일")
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
| 베이스맵 | `src/map/basemap.ts` (CARTO dark-matter, 실패 시 검정 폴백) |

## 확정된 결정 (Decisions)
- 배경 검정, Bloom=#34f5c5(민트), FuelCell=#ff9f43(앰버), DC=#8cbeff
- 순수 Vite(멀티 프레임워크 X) / 차트 ECharts 6(모듈 임포트) / 배포 GitHub Pages(Actions)
- 지도: MapLibre 6 + deck.gl 9.4 (`@deck.gl/geo-layers`는 취약 의존성 때문에 제외, 파티클은 직접 구현)
- 모션: GSAP 3.15(ScrollTrigger·SplitText) + Lenis, CSS scroll-driven `.reveal`, View Transitions(상세 패널)
- 데이터는 `src/data/*.json`에 번들(정적). 모든 레코드 `sources`+`asOf`+`verified`
- DC 점구름 = 시장별 추정 MW를 25 MW/점으로 분산한 시각화(실제 시설 아님) — UI에 명시
- MapLibre v6 워커는 `?url`로 명시 지정 (`basemap.ts`) — 안 하면 Vite에서 워커 로드 실패

## 알려진 이슈 / 메모
- 메인 번들 ~2 MB(gzip 590 KB): maplibre+deck이 히어로에 필요해 eager. 개선하려면 히어로를 idle 시 로드.
- 시장별 MW(`markets.json`)는 편집 추정치. 실제 보고서 수치로 교체 권장.
- `company-announcements` 출처는 포괄 링크 — 캠퍼스별 개별 URL로 교체 필요.

## 마지막 세션 (2026-12-02)
- Phase 1–6 일괄 구현, 브라우저(데스크톱·모바일·프로덕션 빌드)에서 검증. 콘솔 에러 0.
- 수정한 버그: MapLibre 워커 경로, MapLibre CSS가 컨테이너 position 덮어씀, 타임라인 정렬, 핀 섹션 이후 nav 하이라이트 오차, 테이블 셀 줄바꿈.
- GitHub Pages 활성화 + 첫 배포.

## 다음 할 일
1. `verified:false` 레코드를 IR/10-Q 원문과 대조해 수치·날짜·URL 확정 (특히 timeline 2024-11~2025-10, FCEL 360 MW JV)
2. `markets.json`을 공개 보고서 수치로 교체 + 출처 URL 개별화
3. Lighthouse 측정 후 번들 분할·OG 이미지 (Phase 7 마무리)
