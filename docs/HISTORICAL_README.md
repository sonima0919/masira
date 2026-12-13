# Historical implementation notes

Superseded by README.md and PROJECT_CONTEXT_FA.md. Older statements about an empty Cambridge bank, page images or short-only speaking are obsolete.

# مسیرا | Masira

Persian RTL language preparation and academic migration workspace on Sites, Vinext/React, Cloudflare Workers, D1 (`DB`) and R2 (`BUCKET`). The existing public Site ID and account system are preserved.

## Customer experience

The initial page offers login and signup. Signup uses compact non-scrolling panels and three initially unselected goals: language, migration, or both. Only matching panels appear. Supported exams are IELTS Academic, IELTS General Training, and TOEFL iBT. Tuition capacity and embassy funds are separate, country selection is searchable, and migration requires a PDF or TXT resume. Logout is visible in the sidebar and profile.

The visual system is inspired by the publicly visible Testinno pages: white surfaces, teal actions, lavender selection states, rounded cards and an illustrated study setting. Masira retains its own brand and original artwork (`public/assets/study-room-v1.png`). Login and signup remain within the viewport; dashboards can scroll. Testinno's signed-in dashboard could not be inspected because it requires its own account.

## Gemini processing

All active model routes use Google Gemini with the existing server-only `GEMINI_API_KEY` Sites secret. `GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`; only explicitly supported models are accepted. No OpenAI fallback, billing activation, automatic provider retry, browser API key field, developer test section or fictional-CV customer report remains. The legacy OpenAI adapter in `lib/ai.mjs` remains for historical tests and shared report schema; no active route calls it.

- `/api/preparation`: a durable four-stage job (actual CV analysis, official-page candidates, URL-context evidence, comprehensive dossier). Signup and authenticated migration bootstrap show a dedicated waiting screen **before the portal**. Only a complete stored dossier opens the portal. Reloads resume checkpoints; provider failures preserve progress and offer a retry on the waiting screen, honoring provider Retry-After. Concurrent tabs share one lease. A profile/CV fingerprint invalidates stale dossiers; completed reports are kept. University, program, requirements, fees, curriculum, tuition capacity, embassy capacity, scholarship and relevant professor/contact findings are grouped and unknowns remain explicit.
- `/api/ai`: on-demand real CV, program, professor and funding reports. PDF ownership is enforced through the user's R2 metadata. Reports store verified sources and are printable with name/date/Masira branding.
- Research uses candidate official university URLs followed by Gemini's URL context retrieval, then a structured evidence-based report. Candidate URLs are hypotheses and never shown until successfully retrieved. Only successful `urlContextMetadata` sources can support cards or contact emails. This is bounded review of identified official pages, not an exhaustive internet search. Google Search grounding is not silently substituted or purchased.
- `/api/study-plan`: Gemini prioritizes skills and study methods using selected resources and actual assessment reports. The deterministic scheduler allocates exact minutes/pages inside selected ranges. A plan requires selected sources.

## Language assessment

`/api/language` creates an original exam-aware four-skill diagnostic: 12 reading questions, 12 listening questions, two writing tasks and speaking prompts. Answer keys remain in the server-only `language_attempts` table. Reading/listening are marked against those keys, then explained by Gemini. Writing is evaluated from the user's actual text. Speaking accepts a real microphone recording or audio file, validated by file signature and size; actual audio reaches Gemini. Unassessable output receives no score or CEFR label. Raw audio is not retained by Masira; private reports/transcripts are stored per user. Draft writing/objective answers can resume after reload.

IELTS estimates use the four published writing/speaking criteria and 0–9 practice bands. TOEFL uses task-level 0–5 quality feedback without relabeling it as the official 1–6 or 0–120 section scale. A four-skill summary is produced only after all four skills are assessed. All scores/CEFR descriptions are formative and uncalibrated, not official certificates or guaranteed exam predictions.

Listening currently uses English browser speech synthesis for the generated script. It is not a Cambridge recording. Cambridge exams, official audio and answer keys have not been supplied; none are fabricated or labelled as supplied content. This original diagnostic is not a complete official IELTS/TOEFL mock.

## Privacy, access and cost bounds

Every record/model route requires server-side authentication and ownership checks. Writes require same-origin requests. D1 limits permit 60 successful model stages per user/day and 600 per Site/day. There is no shared two-minute cooldown. Failed provider calls refund their reservation; simultaneous duplicate operations are rejected while unrelated skills can proceed. The migration dossier has four checkpoints, each at most one model call. Existing legacy counters do not block the updated workflow. Provider quota failures stay visible; no paid/provider fallback is performed. Hosted secrets never enter static assets, browser state or reports.

Text CV contacts/account name are redacted where possible. Uploaded PDFs and submitted audio can still contain personal information. Google unpaid-service terms prohibit personal/confidential information and can allow use of prompts/responses for product improvement. Production handling of customer personal records requires an appropriate Google service/data arrangement and eligible region; the code does not enable billing or assert the project's billing tier. Product data-transfer notices tell customers what is processed. Do not submit sensitive identifiers under an unsuitable Google plan.

## Validation and deployment

Use `npm test`, `npm run typecheck` and the Sites build/source packaging helpers. Drizzle migrations include private language attempts, `0004_tough_sway.sql` for preparation checkpoints and `0005_foamy_mephistopheles.sql` for practice attempts; Sites applies migrations before deployment. Workspace deletion removes language attempts, reports and user data and revokes local sessions.

Live checks on 2026-10-24 verified Gemini original question generation (12/12 questions and both writing tasks), actual writing evaluation and one source-backed university report using the configured key. URL context succeeds for this project; Gemini 2.5 access is unavailable. Browser preview infrastructure refused connections. Public entry visuals were verified previously; authenticated preparation and exam flows have automated regression coverage but have not been visually verified in a live signed-in browser.

The no-account walkthrough remains available only with `/?demo=1` for UI inspection. It makes no model/account calls and is not the normal customer experience.

## Source-based exam practice

The practice centre is separate from the generated placement diagnostic. The server-only `content/exam-bank.mjs` accepts reviewed, authorized Cambridge/ETS source packs; it is currently empty because no books, recordings, keys or distribution permission have been supplied. No generated or sample fixture questions appear as Cambridge tests. The customer library currently includes verified official IELTS/ETS free-practice links. External-provider results are not automatically imported.

The implemented fixed-form player supports full/section attempts, server-controlled deadlines, split source/question panes, multiple choice/multiple answers, text/gap/matching/true-false/order answers, writing, actual audio, notes, temporary highlighting, flags, text sizing, fullscreen, autosaved private drafts, answer-key review, and printable results. Objective answers are checked against reviewed alternatives without a model; submitted writing/audio can be evaluated by Gemini. It does not replicate ETS adaptive selection/calibrated scoring or claim an official test certificate. Source ingestion details are in `content/README.md`. Account deletion also removes preparation/practice records.

Current regression checks cover the pre-portal gate, checkpoint resume, provider-quota refund/retry timing, duplicate-tab leases, profile invalidation, source filtering, objective keys/alternatives, private answer keys and the separate practice library.

## Admin content management

`/admin` has a separate owner login and a server-authorized content workflow. It does not grant administration to the first student or infer authority from a user-editable profile. The one-time activation code is random, 256 bits; only its SHA-256 digest is configured as the server secret `ADMIN_SETUP_TOKEN_SHA256`. The code is delivered privately to the Site owner and consumed by the first successful owner setup. No administrator password is hard-coded or returned in API output. Passwords use PBKDF2, sessions are stored as hashes, the eight-hour cookie is HttpOnly/Secure/SameSite=Strict, and sign-in attempts have a durable rate limit. The owner chooses their own username/password at activation. Password changes revoke prior admin sessions. A currently authenticated administrator also sees the admin link in their regular portal sidebar.

The owner can create draft exercises, choose IELTS Academic/General or TOEFL and a skill, set duration/question count, upload question PDFs (12 MiB), private answer-key PDFs (10 MiB) and up to eight real audio files (35 MiB each), preview attachments, edit/review the textual answer key, publish changes and withdraw exercises. Optional Gemini extraction reads explicitly printed keys from the uploaded PDF; it never publishes or approves its proposal automatically. Reading/listening publication requires a complete reviewed key; listening also requires audio.

Uploaded exercises are file-based: the PDF is displayed beside a numbered response form. Uploading a complete book does not automatically split all its tests into native interactive questions. Upload only the question pages for the particular exercise; upload the answer PDF separately. Writing/speaking grading receives the real question PDF (up to 10 MiB) and the user's actual submission. Structured source packs in `content/exam-bank.mjs` remain supported for fully native questions.

Drafts and private key PDFs cannot be fetched by students. Public practice catalogue responses contain metadata only; active sections omit answer keys. Immutable exam snapshots preserve in-progress attempts across later revisions or withdrawal. Files needed by an existing attempt remain accessible only to that attempt's owner after withdrawal. Removing a draft attachment is reversible at storage level and does not break earlier snapshots.

Tables added by `0006_amusing_jocasta.sql`: `admin_credentials`, `admin_sessions`, `practice_library`, `practice_assets`, and `practice_attempts.exam_snapshot`. All owner mutation endpoints enforce server authentication, same-origin requests, bounded bodies, validated file signatures and revision checks. Runtime secrets/activation codes are never included in the source ZIP.

For a fresh self-hosted instance, run `node scripts/create-admin-activation.mjs <private-output-file> <https-admin-url>`; it writes the plaintext code only into the private output file (mode 0600), prints the digest, and refuses to overwrite an existing file. Configure only that digest as `ADMIN_SETUP_TOKEN_SHA256`. The published Masira instance already has its own separately configured code; do not replace it merely to read this source.

## Exam study resources

The admin landing section is now **منابع آزمون‌ها**, separate from timed exercises. A study resource accepts a title, publisher, description, one or more of the three supported exams, a skill (or all skills), optional page count, suggested time per page, an HTTPS source link and up to 24 attachments: PDFs (25 MiB each), real audio (35 MiB each), and UTF-8 TXT (2 MiB each). A resource needs a file or link to publish; question counts and answer keys are not required. Draft edits and uploads stay private until explicit publication. Withdrawal hides the resource and revokes student file access; old objects are retained privately so draft edits cannot break a still-published snapshot.

`/api/admin/resources` and `/api/admin/resource-files` require the existing owner session and same-origin writes. `/api/resources` derives the customer's exact exam from their saved profile. `/api/resources/files/[id]` checks the current published snapshot, language-path enrollment and exam before streaming; the owner can preview drafts. Uploaded files have signature/encoding checks and bounded reads. `0007_opposite_morlun.sql` adds `resource_library` and `resource_assets` without changing practice data.

In the customer resource library, published books/files appear beside the existing publisher links. Customers can read PDFs, listen to audio, open/download attachments, bookmark sources, and select a skill/page range/time estimate for their study plan. Selected library references survive workspace backup/restore. The existing Gemini study-plan route and bounded scheduler use those selections; uploading a source by itself does not trigger automatic AI calls or create test questions. The owner activation code and credentials are unchanged.

## Immersive exam player

The practice catalogue groups actual published tests by collection; it never invents Cambridge book/test entries. Native source papers can be imported through the owner-only `/api/admin/papers` workflow. Import and attachment changes require a fresh explicit paper review before publication. Source snapshots keep prior attempts immutable. See `content/README.md` for the JSON/part/media format.

The player supports individual Parts within a timed skill, side-by-side passage/questions with a draggable and keyboard-accessible divider, independent pane scroll, mobile passage/answer tabs, all-question navigation, flags, an answer counter, font/contrast controls, persistent plain-text highlighting and notes, audio-progress resume, writing word counts, start instructions and a review confirmation before ending a section. Hidden-part answers are merged rather than cleared when the visible form is saved. Only the backend sets deadlines and releases objective keys after section submission. Browser-local audio controls do not claim to enforce secure exam conditions.

The existing `/?demo=1` walkthrough has an explicit original-content interface preview with no account/model calls and no claimed Cambridge questions or results. It is separate from the real customer catalogue. Papaen's public catalogue was inspected; its exam-start interaction did not open a running test in this browser, so no claim of pixel-identical replication is made. No copyrighted Cambridge/ETS content was imported from Papaen.

## PDF and audio exam import

The primary owner workflow is now **آزمون از PDF**; a prepared JSON file is optional. The owner creates a test, selects the required Listening/Reading/Writing/Speaking sections and their actual counts/timing, selects source PDFs and separate private key PDFs, and attaches the real audio. The browser uses the locally served MIT-licensed `pdf-lib` to select pages from books up to 80 MiB; only the chosen pages are uploaded. PDF page numbers, Persian ranges/lists and previews help the owner choose the correct test. Each selected question PDF is capped at 12 MiB, a key PDF at 10 MiB, and each extraction's combined PDFs at 12 MiB.

`/api/admin/pdf-papers` uses the existing owner authentication, same-origin checks and durable Gemini quota/operation leases. Each section sends its actual private R2 PDFs to Gemini with a transcription-only schema and no browsing tools. Successful extraction checkpoints are stored in the private draft; failed provider calls do not replace them or fabricate content. Source replacement invalidates that section; stale model results cannot overwrite newer files. Printed keys are extracted only as printed, never solved. Missing/unclear keys remain empty and can be entered manually. Unreadable content, source-count mismatches and printed keys detected in question PDFs block assembly. Assembly also requires actual listening audio and creates an unreviewed native paper. The owner can edit passages, question text, options and keys without editing JSON, review against the originals and explicitly publish.

The new `*-key` file kinds remain admin-only even if a URL is guessed. Only question PDFs and the paper's own real audio can resolve as native material. Native papers can cite their uploaded question PDF instead of requiring an external source URL. Existing customer sessions, published snapshots and resource uploads are preserved; this feature adds no database tables or paid-provider fallback. Scanned PDFs and complex layout conversion remain subject to Gemini quality/availability and mandatory owner review. Automated tests use original PDF fixtures and verify real PDF bytes reach the provider boundary; no real customer PDF or live Gemini extraction was available in this checkout for end-to-end verification.


## Short speaking from a source PDF

The PDF workflow also accepts speaking pages without answer keys. For IELTS, the default is one exact Part 2 cue card and a two-minute short practice; extraction is instructed to retain the supplied wording and bullet points without inventing prompts. Longer source interviews remain configurable by the owner. This is a short practice mode, not a full 11–14-minute IELTS Speaking test or a live conversational examiner.

The player can read the source question using the browser's English speech synthesis, record actual microphone audio until the server section deadline, finalize the recorder's last chunk, and automatically send that recording to Gemini when the test finishes. Writing similarly receives automatic corrections, feedback and an estimated score from the original response; IELTS Task 2 is instructed to carry twice the weight of Task 1 when both tasks are present. Raw recordings remain local and can be downloaded; after reload a recording must be reselected to retry a failed grade. A provider failure never creates a score. Reports retain the existing branded print/PDF flow. Automated fixtures cover final-chunk ordering, cancellation, source PDF import and the provider audio boundary; live microphone capture and live Gemini grading were not verified with a customer recording in this checkout.


## Cambridge 21 source release

The source catalogue now includes the four Cambridge IELTS 21 Academic tests supplied by the owner, who explicitly declared distribution permission. The 320 Reading/Listening answer slots are checked against the printed key pages; all eight Writing prompts retain their original chart/diagram context. Four requested two-minute Part 2 Speaking tasks use the source cue cards. Recordings are joined in their original test/part/subpart order. Customer responses still use the existing deterministic objective marking and real Gemini writing/speaking assessment. Choose-two answers accept either order and reject duplicate credit. Keys, audioscripts and model writing answers are not published as static assets.
