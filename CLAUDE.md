# CLAUDE.md — 세션 규칙 (토큰 절약용)

## 재개 절차
1. `docs/PROGRESS.md`만 먼저 읽는다 (현재 Phase, 다음 할 일).
2. `docs/PLAN.md`는 지금 Phase에 필요한 섹션만 읽는다. 전체 재독 금지.
3. 코드는 작업할 폴더만 연다. 전체 탐색 금지.

## 작업 규칙
- Phase 단위로 작업하고, 끝날 때마다 커밋 + PROGRESS.md 갱신 (체크박스, 마지막 세션, 다음 할 일).
- 결정이 생기면 PROGRESS.md "확정된 결정"에 한 줄 추가.
- 데이터 수치는 지어내지 않는다: 모든 레코드에 `source` + `asOf`, 미검증은 `verified:false`.
- UI 텍스트는 한국어 기본, 고유명사/지표명은 영문 병기.
- 검정 배경 디자인 토큰은 `src/styles/tokens.css` 한 곳에서만 정의.
