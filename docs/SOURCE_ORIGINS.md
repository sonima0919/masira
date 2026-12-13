# Source inputs and reproducibility

The owner supplied the following Cambridge IELTS 21 Academic source URLs and explicitly declared distribution permission in the project conversation. Ready-to-run question packs, reviewed keys and the four joined MP3s are bundled. The large original rebuild inputs are not duplicated in this ZIP.

Original PDF URL:
`https://dl5.languagecentre.ir/cambridge-ielts21/Cambridge-IELTS-21-Academic_[www.languagecentre.ir].pdf`

Original audio ZIP URL:
`https://dl5.languagecentre.ir//cambridge-ielts21/Cambridge-IELTS-21-Academic-Audio[www.languagecentre.ir].zip`

Expected local input filenames:
- `Cambridge-IELTS-21-Academic.pdf`
- `Cambridge-IELTS-21-Academic-Audio.zip`

Reviewed SHA-256:
- PDF: `b326f23607ef7745e79dfff65522c11e37422c5a46a353da04fac75f282fd24b`
- Audio ZIP: `ad1c47edac5b9129db6f3b9fe52a6e7dadb740b240ad9ecd327ee21eef5f6c8a`

Rebuilding the source pack needs Python, PyMuPDF, pypdf, FFmpeg and ffprobe:

```sh
python scripts/import-cambridge21.py --input /absolute/input-folder --permission-confirmed
```

The importer calls `native-cambridge21.mjs` for reviewed native tables/figures and full speaking prompts, and `cambridge21-transcripts.py` for server-only source audioscripts. Ordinary admin PDF/audio imports are a separate supported route and do not require this compiler or prepared JSON.

Reference UI: the owner requested inspection of Cambridge 10 on Testinno. This project contains its own implementation; it does not contain Testinno source code, authentication data, proprietary API credentials or a copied Testinno database. Current bundled exam content is Cambridge 21 only.
