# Full German university admissions re-check (SS27 + WS27/28)

Requested 2026-12-05. Scope agreed via question tool: all 61 rows, listed programmes **plus discovery** of missing English CS/AI/DS/SE masters; run sequentially in-session; refresh windows, route/portal, application fee and requirements.

## Order (priority)
1. 14 rows tagged `Open now` — confirm still open on 2026-12-05 or retag.
2. Big-city rows (Berlin, Munich, Hamburg, Cologne, Frankfurt, Stuttgart, Düsseldorf, Leipzig, Dortmund, Hannover, Dresden, Bremen).
3. Remaining rows, alphabetical.

## Per university
- Official programme page + central deadlines page + international/uni-assist page; DAAD detail page as cross-check (≥2 sources).
- Record: SS27 window, WS27/28 window (non-EU deadline), status on 2026-12-05, route (uni-assist full / VPD / own portal + steps), fee (uni-assist €75 first + €30, or own fee), language + academic + APS (Bangladesh: APS not required — verify) requirements.
- Discovery: university's own English-taught master list → any CS/AI/DS/SE programme not in `programs`.
- Findings go to `docs/superpowers/research/2026-12-05-german-admissions-recheck.md` (confirmed / unresolved / not attempted), then into `germany.json`.

## Data rules
- Status tags limited to the test vocabulary; `Open now` list in `src/lib/data.test.ts` updated with data.
- `lastReviewed` only for verified rows. Unresolved stays `Window unverified`.
- Validate: `npm run test && npm run cache:scores && npm run lint && npm run typecheck && npm run build`. No commit without approval.
