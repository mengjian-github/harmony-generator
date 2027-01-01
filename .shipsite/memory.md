# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-26 · Restore the harmony tool's first-screen hierarchy, the alignment of its two track upload entries, and its navigation menu, as a layout-only fix within the current project's source code. — owner's words: "恢复和声工具的首屏层级、双音轨对齐及菜单" — examples, not rules: 仅按当前项目正式源代码做下述小范围修复; 仅做布局样式，不动音频逻辑和付费功能; 不要改部署及后台配置 — why: A broad base-reset change broke the title sizing, container layouts, dual-upload alignment and navigation visibility on the Harmony Generator homepage. (from owner)

## Never do
_(none yet)_

## Product decisions
- 2027-01-01 · Homepage "Listen to the chord change" step now links to /methodology/ with anchor "pitch shifted vocals" (daily growth pick strat-2027-01-01-67866d5f). — why: Daily growth pick strat-2027-01-01-67866d5f: in-context homepage link to /methodology with desired anchor text. (from run_d19ca177-5dd)

## Open issues
- 2026-12-28 · trial_task production measurement cannot be settled: the harmony tool runs entirely in the browser (backend-contract forbids metered routes), so the Worker never sees a logical job — no server evidence, so no trial_task  — why: Task prj_5b51996c-6b9 trial_task settlement; SERVER_ONLY_EVENTS in backend/api.mjs now includes trial_task; no completion-reporting endpoint with reliable server evidence exists. (from run_2b729dc5-c47)
- 2026-12-27 · QA keeps finding: commerce:site-payment-redirect: the buyer stayed on the pricing page instead of reaching Stripe's hosted checkout (HTTP 200) — Trace the selected buy control, its sign-in return and the response that ke — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_c4b086cb-c92-infra-qa)
- 2026-12-27 · QA keeps finding: commerce:google-sign-in: the Google sign-in control is on the page but never visible to a visitor — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_c4b086cb-c92-infra-qa)
- 2026-12-25 · Live payments still blocked (re-confirmed this run): shared relay owner-payments-f85d35b0.xjtumj.workers.dev has no route for prj_5b51996c-6b9 — /probe returns 404 because the deployed gateway's routes map and service bi — why: Task requires stopping before any writes (catalog, secrets, webhook) until relay provisioning verified; gateway is control-plane provisioned and we may not edit it. Same blocker as run_2ae81891-280. (from run_95418474-0c1)
- 2026-12-25 · Live payments blocked: shared relay owner-payments-f85d35b0.xjtumj.workers.dev has no route for prj_5b51996c-6b9 — POST /probe/prj_5b51996c-6b9?host=harmonygenerator.com returns 404 (provisioned projects pass the route c — why: Gateway entry/registry read via Cloudflare API shows routes only for other projects; task forbids any writes (catalog, secrets, webhook) before relay verification passes, and the shared gateway is control-plane provisioned. (from run_2ae81891-280)
- 2026-12-25 · QA keeps finding: site-outcome:payment-webhook: POST /api/pay/webhook answered 503 to a checkout.session.completed event with a wrong signature: that is the route failing, not a refusal (the provider would retry it). Che — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_74176e0f-f9d-infra-qa)

## Lessons
_(none yet)_
