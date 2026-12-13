# Current content — v28

The dedicated Cambridge selection in `cambridge-selection.mjs` exposes only the99 papers with PDFs in the supplied archive:84 Academic and15 early General. The legacy143-record bank remains server-only. All99 question PDFs,1,993 imported JPEGs plus87 legacy Cambridge21 page images and83 referenced MP3s are present. `import-evidence/cambridge-public-leakage-audit-v28.json` audits99 public PDFs/2,086 pages and2,080 JPEGs. The117 split-page crops contain only raster images, with no hidden source text or Form XObjects.

Source anchors associate numbered controls with exact original task context; context-only controls rely on that displayed context/page rather than a fabricated question stem. Printed rubrics corrected310 controls;33 key records were repaired against actual printed cells. Existing unavailable keys remain ungraded. Not all OCR text/keys have received human proofreading. Cambridge2 Test2 Listening remains excluded because Section4 is absent in the supplied PDF.

The following sections retain historical implementation notes.

---

# Current bank — export v25

`exam-bank.mjs` combines the unchanged four reviewed Cambridge 21 Academic tests with 139 imported source papers in `cambridge-sources.mjs` (143 total: 84 Academic, 59 General). The latter is private server content. See `cambridge-import-audit.json` and `../docs/CAMBRIDGE_IMPORT_V25_FA.md` for exact coverage, missing source material, and pending objective keys.

Imported questions are text-native or locally OCR-derived with original, key-free page references. They have NOT all been manually proofread. `keyStatus: 'unavailable'` deliberately disables scoring and model grading for that objective skill. Never fill a missing key by solving/generating answers. Review evidence against the actual source PDF before changing this status.

Keys and transcripts stay out of active public packets. Reference images and question PDFs may be public assets; any source page sharing space with an answer key/model answer must be cropped and rasterized in its public PDF to avoid hidden-text leaks. The original full source downloads are excluded from the runtime and public assets.

# Current content state (export v23)

Current state: four Cambridge 21 Academic tests; full 11-question three-part Speaking plus an optional short Part 2. All current passages/questions/tables are native text and figures use SVG. IELTS Parts 1/3 share a five-minute maximum each; Part 2 has 60s preparation + 120s response. Source audioscripts are private until a completed attempt is reviewed. See PROJECT_CONTEXT_FA.md for the current implementation and timing modules.

# Reviewed exam material

`exam-bank.mjs` is server-only. The owner supplied Cambridge IELTS 21 Academic PDF/audio URLs and explicitly declared permission to distribute them on 2026-10-25. The pack contains four actual tests with printed answer keys; no questions, source recordings or objective answers are model-generated. Other books and TOEFL tests appear only after real source material is supplied.

Each bank record needs: `id`, `exam` (one of the three supported exams), `title`, `collection`, `sourceUrl`, `permissionConfirmed:true`, and `sections`.

Each section has `id`, `skill`, `title`, `seconds`, `instructions`, `materials:[{id,title,text,image?,audio?}]`, and `questions:[{id,materialId,type,text,options?,acceptedAnswers?,minimumWords?,maxWords?}]`.

Question types: `choice`, `multi`, `text`, `matching`, `tfng`, `ynng`, `order`, `writing`, `speaking`. Objective `acceptedAnswers` is an array of alternative strings; `multi` and `order` alternatives are arrays. `explanation` may be supplied from reviewed material. Never generate an answer key and label it official. Media paths must begin `/exam-assets/` and contain no traversal. Add only assets authorized for this Site's distribution.

The fixed-form player offers server deadlines, answer navigation/flags, source text and question panes, notes, autosaved drafts and deterministic objective marking. This does not reproduce the secure ETS adaptive algorithm. Identify historic TOEFL material in the title; do not label it the 2026 format. For TOEFL 2026 use the actual source task structure, including sentence construction, email/discussion and repeat/interview tasks.

## Native paper upload in the admin panel

The owner can use **ورود آزمون تعاملی** to import an authorized JSON paper, inspect all passages/questions/keys, attach actual audio, approve the paper, and publish it. Import always creates or updates a private draft. `public/exam-template.json` is an openly reusable, original format example, not a Cambridge/ETS test. PDF upload alone does not convert a book into native questions. No Papaen books, recordings, code, logos or answer keys are scraped or bundled.

The JSON uses the bank fields above. Each section may add `parts:[{id,title,instructions,materialIds:[...],questionIds:[...]}]`. Part/question/material IDs must be unique and references complete. Each question belongs to exactly one part. Part switches share the same section deadline. Text lengths and counts are bounded.

Choice options can be strings or `{value:'A',text:'Displayed option'}` objects; the reviewed key must use option values. `acceptedAnswers` remains server-only, while public question packets contain only the display/value pair. Multi/order keys use arrays as before.

For uploaded media, `audio:'audio:1'` references the first attached audio, `audio:'audio:filename.mp3'` references an exact attached filename, and `pdf:'questions'` references the attached question PDF. Only files owned by this paper can resolve. Private key PDFs are never accepted as public material. `/exam-assets/...` remains supported for authorized static assets. A listening section cannot publish without real audio; attachment changes invalidate the review.

The full-screen player adds part tabs, independent scroll panes, mouse/keyboard resizing, small-screen passage/answer tabs, question jumps, flags, a live answer count, contrast/font controls, a review/finish confirmation and start instructions. Plain-text highlights use validated character offsets and persist with private notes and answers. PDF annotations remain in the browser's PDF viewer and are not saved by Masira. The UI remembers one-pass audio progress across renders/reloads without presenting this as a secure invigilation system. Exiting the screen does not pause the server deadline.

The primary admin path also accepts ordinary PDFs and real audio through **آزمون از PDF**. Select each skill's question pages and separate printed-key pages, process each skill, correct any missing keys, assemble the native draft, and review before publication. A JSON file is no longer required from the owner. `reading-pdf`, `listening-pdf`, and `writing-pdf` aliases resolve to that paper's selected question PDFs. `reading-key`, `listening-key`, and `writing-key` assets are private and cannot become public native material. All extraction uses actual uploaded files; it does not fetch books or manufacture missing source content.


## Cambridge IELTS 21 Academic

`cambridge21-academic.mjs` is the server-only reviewed source pack. Each of the four tests contains 40 Listening answers, 40 Reading answers, both Writing tasks, and an 11-question, three-part Speaking source interview plus optional short Part 2 practice. Listening uses the real original source clips, joined in test/part/subpart order and encoded at 64 kbps mono without changing the speech. Section timing uses the measured track length plus two minutes for answer checking. Reading and Writing have 60 minutes each. The separate short Part 2 includes a preparation minute and a two-minute response; the main source test contains all three Speaking parts.

Native controls preserve the printed choice letters, matching tasks, True/False/Not Given and Yes/No/Not Given answers, summary contexts, maps and charts. In choose-two groups, each printed answer number remains a separate slot; either order is accepted, partial credit is awarded, and duplicate letters cannot earn two marks. Source diagrams are rendered as native SVG, while original chart evidence remains private for server assessment. Actual Task 1 chart images also reach Gemini during writing assessment. The original question PDFs include only their test pages, never the answer keys, audioscripts or sample essays. Printed keys stay server-only and are omitted from active section responses.

Rebuild using `python scripts/import-cambridge21.py --input /absolute/source-directory --permission-confirmed`. The importer verifies the exact reviewed PDF/ZIP hashes and preserves clip ordering. It expects the original two filenames shown in the script. It needs PyMuPDF, pypdf, FFmpeg and ffprobe. Rebuilding is separate from the ordinary owner PDF/audio import UI; the owner does not have to prepare JSON. Existing uploaded sources, attempts and student accounts are preserved.
