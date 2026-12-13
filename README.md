> نسخهٔ ۲۷: بک‌اند واقعی و OpenAI آزمایشی. ابتدا [BACKEND_SETUP_FA.md](BACKEND_SETUP_FA.md) را ببین.

> آخرین تغییر: بازطراحی رابط برای همهٔ دستگاه‌ها. ابتدا [UIUX_UPDATE_FA.md](UIUX_UPDATE_FA.md) را ببین.

# Masira source export v25

Read [START_HERE_FA.md](START_HERE_FA.md) and [docs/CAMBRIDGE_IMPORT_V25_FA.md](docs/CAMBRIDGE_IMPORT_V25_FA.md) first.

143 source tests (84 Academic, 59 General), with explicitly ungraded skills where printed keys need review. This is not an assertion that all OCR text or keys have been fully manually proofread.

# Masira — complete project export, version 24

Persian RTL web application for language exam preparation and academic migration.

**Start with [START_HERE_FA.md](START_HERE_FA.md), then [PROJECT_CONTEXT_FA.md](PROJECT_CONTEXT_FA.md).**

This archive contains the complete tracked application source, exam assets, database schema/migrations, tests, dependency lockfile and a handoff guide. It is an independent source export. The original Site identity has been removed from `.openai/hosting.json` so that a new project does not overwrite the original deployment.

## Source update 24

This is a local source update, not a new production deployment. See [docs/EXAM_REFERENCE_AUDIT_FA.md](docs/EXAM_REFERENCE_AUDIT_FA.md) for the observed reference flow, implemented changes and unverified paid AI screens.

- Book-grouped test catalogue, progress by skill, and Test / Statistics / Result pages.
- Explicit identity, sound and instructions flow before creating a timed attempt.
- Private per-user attempt summaries without snapshots, responses, transcripts or keys.
- Per-skill result review, part and question-type rows, answer-key reveal controls, question drilldown and printable complete results.
- Practice-only audio pause, seek and speed controls. Existing exam restrictions and IELTS speaking server clocks remain intact.
- 179 automated tests passed, including the new catalogue, preflight and result checks. Typecheck and production build passed. Browser checks used the explicitly authored preview; live Gemini and real microphone assessment were not verified.

## Current implementation

- Login/signup, three service paths, separate customer accounts and administrator panel.
- Gemini-backed migration preparation before portal entry, sourced reports and resource-based study planning.
- Four actual Cambridge IELTS 21 Academic tests, native selectable passages/questions/tables and SVG figures, original audio, reviewed private keys, all four skills.
- Timed/practice modes, autosave, highlight/notes, review flags, dictionary links, Leitner vocabulary and printable reports.
- Full 11-question Speaking source interviews; Parts 1/3 have a shared five-minute maximum each. Part 2 has 60 seconds of preparation followed by at most 120 seconds of response. New short Part 2 sessions last 180 seconds including preparation.
- Server-controlled part clocks, pause/resume and protection against resetting the timer by switching questions or re-recording.

## Technology

Vinext, React, TypeScript, browser ES modules, Cloudflare Workers, D1 (`DB`) and R2 (`BUCKET`). AI routes use server-only `GEMINI_API_KEY`; the optional `GEMINI_MODEL` defaults to the model configured in source. There is no active OpenAI fallback.

## Installation and checks

Node.js 22.13 or newer and the exact pnpm version specified in `package.json` are required.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm test
corepack pnpm typecheck
corepack pnpm build
```

For local D1 initialization and environment setup, follow `docs/SETUP_FA.md`. A plain static HTML host is insufficient: the account, database, file and model routes require the Worker runtime.

## Export contents and limits

No production user database, uploaded customer CVs, private admin credentials, API secrets, dependency installation directory, build cache or Git remote is included. Dependencies are reproducible from `pnpm-lock.yaml`. The built-in Cambridge media and source pack are included and do not require re-downloading to run.

`EXPORT_METADATA.json` identifies the source snapshot. `FILE_MANIFEST_SHA256.json` records checksums for the exported files. `docs/HISTORICAL_README.md` retains older implementation details; use the current handoff documents for current state.
