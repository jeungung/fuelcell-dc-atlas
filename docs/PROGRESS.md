# PROGRESS — 재개용 상태 파일

> 새 세션은 **이 파일만 먼저** 읽는다. PLAN.md는 필요한 섹션만 참조.
> 세션 종료 전 반드시: ① 체크박스 갱신 ② "마지막 세션" 덮어쓰기 ③ "다음 할 일" 3줄 이내.

## 현재 Phase: 0 → 1 대기

## 체크리스트
- [x] Phase 0 — 플랜/재개 문서 작성, 로컬 git init
- [x] Phase 0 — GitHub 레포 생성 (https://github.com/jeungung/fuelcell-dc-atlas), origin 연결
- [ ] Phase 0 — 첫 push (macOS 키체인이 다른 계정 Limjungung 자격증명 사용 → 403)
- [ ] Phase 1 — 스캐폴딩 (Vite+TS, 다크 토큰, Pages 배포)
- [ ] Phase 2 — 데이터 스키마 + 1차 수집
- [ ] Phase 3 — Explorer 지도
- [ ] Phase 4 — Hero 확산 이펙트
- [ ] Phase 5 — 스크롤리텔링
- [ ] Phase 6 — 지표 대시보드 + 테이블
- [ ] Phase 7 — 성능/접근성/SEO
- [ ] Phase 8 — (옵션) 데이터 자동 갱신

## 확정된 결정 (Decisions)
- 배경 검정, Bloom=그린/시안, FuelCell=앰버/오렌지 강조
- 지도: MapLibre + deck.gl / 모션: GSAP + Lenis
- 수치는 출처·asOf 필수, 미검증은 "추정" 표시

## 미정 (Phase 1에서 결정)
- Astro vs 순수 Vite
- ECharts vs Observable Plot
- 배포: GitHub Pages vs Vercel

## 마지막 세션 (2026-12-02)
- 플랜(PLAN.md), 재개 파일(PROGRESS.md), CLAUDE.md 작성. 로컬 git 초기 커밋.
- GitHub CLI 미로그인 → 원격 레포 생성 보류.

## 다음 할 일
1. jeungung 계정으로 git 인증 후 `git push -u origin main`
2. Phase 1 착수: 미정 3개 결정 → 스캐폴딩
