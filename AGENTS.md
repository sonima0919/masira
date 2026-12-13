# Masira independent source export

Read START_HERE_FA.md, PROJECT_CONTEXT_FA.md and docs/SETUP_FA.md before changing this project. The current handoff documents supersede docs/HISTORICAL_README.md.

- This ZIP is for a NEW independent project. The previous hosting project_id was intentionally removed. Create/register a new Site for new hosting; never recover or borrow the previous Site identity from the reference URL.
- Use new D1/R2 resources with binding names DB and BUCKET. Production user data, accounts, uploaded CVs and secrets are not part of the export.
- Preserve real user/password authentication, separate owner administration, same-origin checks, ownership and revision guards.
- The user selected OpenAI as the default provider in v27. Explicit local trial reports are fixed, labelled and never persisted as real assessments. Gemini remains an optional provider. Set secrets only on the server; never put credentials in public files or client forms. Do not substitute generated demo reports or pretend that a missing provider call succeeded.
- The built-in bank contains 143 real source papers: 84 Academic and 59 General Training. Read docs/CAMBRIDGE_IMPORT_V25_FA.md and content/cambridge-import-audit.json. Cambridge 4/6 General and Cambridge 2 Test 2 Listening are absent from supplied question PDFs. Unreviewed objective keys must remain ungraded; never invent them. TOEFL has no built-in source bank.
- Keep keys, audioscripts and assessment-only evidence server-only. Public reference images contain question pages only; PDFs cropped above private content must rasterize that crop so hidden XObject text cannot leak keys. Preserve text-native passages/questions/tables, selectable text, notes, highlights, actual audio and native source diagrams.
- For the user's named preset «مسیرا برای نیما», read docs/MASIRA_FOR_NIMA_FA.md. Use Cambridge IELTS 21 Academic Test 3 as the reference, and reuse the shared player for any other supplied Cambridge paper.
- IELTS Parts 1/3 have a shared maximum of five minutes each. Part 2 uses a separate 60-second preparation then up-to-120-second response, controlled by persisted server clocks. Switching questions or re-recording must not reset time.
- Keep bootstrap(); as the last statement in public/app.mjs; UI tests rely on removing that final invocation.
- Run relevant regression checks for substantive changes. The normal commands are pnpm test, pnpm typecheck and pnpm build. Do not claim live microphone/provider verification from fixture tests.

- Local full backend: node scripts/local-server.mjs; read BACKEND_SETUP_FA.md. It runs the same API routes with persistent SQLite and private file storage.
