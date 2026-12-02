# FuelCell × Data Center Atlas — 마스터 플랜

> 블룸에너지(NYSE: BE)·퓨얼셀에너지(NASDAQ: FCEL)의 공급망 확장과 미국 전역 데이터센터 확산을
> **검정 배경 + 인터랙티브 지도 확산 이펙트**로 보여주는 웹사이트.
> 이 문서는 "무엇을/왜" — 진행 상태는 [PROGRESS.md](PROGRESS.md)에만 기록한다.

---

## 1. 목표 & 대상

| 대상 | 원하는 것 | 사이트에서 제공 |
|---|---|---|
| 데이터센터 운영/개발 | 전력 확보 리드타임, 온사이트 발전 사례 | 지역별 DC 용량·전력 수급 지표, BTM(Behind-the-Meter) 사례 지도 |
| 엔지니어 | 기술 비교(SOFC vs MCFC), 효율·배출·kW당 면적 | 기술 비교 패널, 스펙 카드 |
| EPC | 프로젝트 파이프라인, 위치, 규모, 발주처 | 프로젝트 테이블 + 필터 + 지도 핀 |
| 투자자 (BE / FCEL) | 수주잔고, 매출, 생산능력, 주가, 계약 타임라인 | 재무 KPI 대시보드, 이벤트 타임라인 |
| 재생에너지 종사자 | 그리드 혼잡, 인터커넥션 큐, 수소/RNG 연계 | ISO/RTO별 큐·전력가격 레이어 |

**핵심 메시지:** "데이터센터 전력 수요 폭증 → 그리드 연결 대기 → 온사이트 연료전지가 메운다."

---

## 2. 페이지 구성 (Information Architecture)

1. **Hero** — 검정 배경, 미국 지도 위로 데이터센터 점들이 시간축(2015→2030)에 따라 *확산(펄스·글로우)*, 블룸/퓨얼셀 공급 아크(Arc)가 공장 → 사이트로 날아감. 스크롤로 연도 진행.
2. **Scrollytelling 챕터** (ScrollTrigger)
   - Ch1. AI 전력 수요 곡선 (DC 전력 수요 TWh, 2020→2030 전망)
   - Ch2. 그리드 병목 (ISO별 인터커넥션 큐, 대기기간)
   - Ch3. Bloom Energy 공급망 (Fremont CA, Newark DE 공장 → 고객 사이트, 생산능력 GW/yr)
   - Ch4. FuelCell Energy 공급망 (Torrington CT, Calgary 등 → 프로젝트)
   - Ch5. 주요 계약 타임라인 (예: AEP, Oracle, Equinix, Brookfield 등 — **출처 검증 후 반영**)
3. **Explorer 지도 (풀스크린 대시보드)** — 레이어 토글 / 필터 / 사이드패널
   - 레이어: 데이터센터, BE 사이트, FCEL 사이트, 공장·공급망 아크, ISO 경계, 전력가격 히트맵, 인터커넥션 큐, 천연가스 파이프라인(옵션)
   - 필터: 회사, 상태(운영/건설/발표), 규모(MW), 연도 슬라이더, 고객사
4. **Indicators 대시보드** — 카드 + 차트
   - 투자: 주가(BE, FCEL), 매출·백로그·총이익률·생산능력, 분기 추이
   - 시장: 주별 DC 용량(MW), DC 전력 수요, 산업용 전력단가, 가스가격(Henry Hub)
   - 기술: SOFC vs MCFC 효율·배출·설치기간 비교
5. **Projects Table** — 검색/정렬/CSV 다운로드 (EPC용)
6. **Methodology & Sources** — 모든 수치의 출처·기준일(asOf)

---

## 3. 기술 스택 (2026 최신 기준, 착수 시 버전 재확인)

| 영역 | 선택 | 이유 |
|---|---|---|
| 빌드 | **Vite + TypeScript** | 빠르고 정적 배포 쉬움 |
| UI 프레임워크 | **Astro** (아일랜드) 또는 순수 Vite — Phase 1에서 확정 | 콘텐츠+인터랙티브 혼합에 적합 |
| 지도 | **MapLibre GL JS** (+ globe 프로젝션) | 무료, 다크 벡터 타일 |
| 대용량 시각화 | **deck.gl 9.x** (ScatterplotLayer, ArcLayer, HexagonLayer, TripsLayer, HeatmapLayer) | 확산·아크·펄스 이펙트 GPU 처리 |
| 모션 | **GSAP 3.13+** (ScrollTrigger, SplitText, MorphSVG — 전부 무료화) | 스크롤리텔링 |
| 스무스 스크롤 | **Lenis** | GSAP와 연동 |
| 차트 | **ECharts 6** 또는 **Observable Plot** — Phase 1에서 확정 | 다크테마, 대시보드 |
| 3D/쉐이더 (옵션) | **Three.js (WebGPU renderer)** 히어로 파티클 | 최신 이펙트 |
| 페이지 전환 | **View Transitions API** | 네이티브 |
| 지도 타일 | OpenFreeMap / Protomaps(PMTiles) 다크 스타일 | 무료, 키 불필요 |
| 배포 | **GitHub Pages** (Actions) 또는 Vercel | 정적 |

**디자인 토큰:** 배경 `#000`/`#0a0a0a`, 텍스트 `#e6e6e6`, Bloom 강조 그린/시안 계열, FuelCell 강조 앰버/오렌지 계열, 데이터센터 화이트-블루 글로우. 폰트: Inter / JetBrains Mono(숫자).

---

## 4. 데이터 전략

- **원칙: 수치를 지어내지 않는다.** 모든 레코드에 `source`(URL) + `asOf`(날짜) 필수. 미검증 값은 `verified:false`로 두고 UI에 "추정" 뱃지.
- 저장 위치: `public/data/*.json` / `*.geojson` (정적). 스키마는 `src/types/data.ts`.
- 파일 목록 (예정):
  - `datacenters.geojson` — 이름, 운영사, 주, 좌표, MW, 상태, 연도
  - `bloom_sites.geojson`, `fcel_sites.geojson` — 고객, MW, 상태, 발표일
  - `factories.json` — 공장 위치, 생산능력
  - `supply_arcs.json` — from/to, 연도, MW
  - `financials.json` — 분기별 매출·백로그·마진 (10-Q/10-K 출처)
  - `market.json` — DC 전력수요, 주별 용량, 전력단가, 가스가격
  - `iso_queue.json` — ISO/RTO별 인터커넥션 큐
- 후보 출처: 회사 IR/보도자료·SEC EDGAR, EIA, LBNL "Queued Up", LBNL/DOE 데이터센터 에너지 보고서, ISO 공개자료, 공개 DC 목록. 주가는 빌드 시 스냅샷(실시간 API는 Phase 6 옵션).

---

## 5. 단계별 로드맵 (Phase)

각 Phase는 독립 커밋 단위. 끝날 때마다 PROGRESS.md 갱신.

| Phase | 내용 | 완료 기준 |
|---|---|---|
| **0** | 레포·플랜·재개 문서 | GitHub 레포 + PLAN/PROGRESS/CLAUDE.md |
| **1** | 스캐폴딩: Vite+TS, 린트, 다크 테마 토큰, 레이아웃 셸, GitHub Pages 배포 Action | 빈 검정 페이지가 Pages에 배포됨 |
| **2** | 데이터 스키마 + 1차 데이터 수집(출처 포함) — DC 상위 지역, BE/FCEL 공장·주요 사이트 | JSON 검증 스크립트 통과 |
| **3** | Explorer 지도: MapLibre 다크 + deck.gl 레이어(점·아크·헥사곤), 레이어 토글·필터·툴팁 | 지도에서 필터링 동작 |
| **4** | Hero 확산 이펙트: 연도 슬라이더/스크롤로 DC 확산 펄스, 공급 아크 애니메이션(TripsLayer) | 2015→2030 재생 애니메이션 |
| **5** | 스크롤리텔링 챕터 (GSAP ScrollTrigger + Lenis) | 5개 챕터 동작 |
| **6** | Indicators 대시보드 + 프로젝트 테이블 + CSV | 차트·테이블 동작 |
| **7** | 성능(LOD, 모바일), 접근성, SEO/OG 이미지, 출처 페이지 | Lighthouse 90+ |
| **8** (옵션) | 데이터 자동 갱신 (GitHub Actions 크론 → 주가/EIA 업데이트) | 주 1회 자동 커밋 |

---

## 6. 디렉터리 구조 (예정)

```
fuelcell-dc-atlas/
├─ CLAUDE.md            # AI 세션용 재개 규칙 (짧게)
├─ docs/PLAN.md         # 이 문서 (자주 안 바뀜)
├─ docs/PROGRESS.md     # 진행 상태·다음 할 일 (매 세션 갱신)
├─ public/data/         # 정적 데이터 (출처 포함)
├─ scripts/             # 데이터 검증/수집 스크립트
└─ src/
   ├─ main.ts
   ├─ styles/           # 토큰, 글로벌
   ├─ map/             # MapLibre + deck.gl 레이어
   ├─ sections/        # hero, chapters, indicators, table
   ├─ charts/
   └─ types/
```
