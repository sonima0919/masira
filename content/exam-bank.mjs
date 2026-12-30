// Server-only source packs and reviewed printed answer keys.
// The Site owner explicitly declared distribution permission for Cambridge 21.
import cambridge21 from './cambridge21-academic.mjs';
import suppliedCambridge from './cambridge-sources.mjs';
import {applyCambridgePictureRepairs} from './cambridge-picture-repairs.mjs';
import {applyCambridgeReviewedListeningKeys} from './cambridge-reviewed-listening-keys.mjs';
import reviewRepairs from './cambridge-source-review-repairs.json' with {type:'json'};
import {applyCambridge1to21Repairs} from './cambridge-1-21-repairs.mjs';
import {applyCambridgeTranscripts} from './cambridge-1-21-transcripts.mjs';
import {applyCambridgeReadingRepairs} from './cambridge-1-21-reading-repairs.mjs';
const withPictures=applyCambridgePictureRepairs([...cambridge21,...suppliedCambridge]);
export const EXAM_BANK=applyCambridgeReadingRepairs(applyCambridgeTranscripts(applyCambridge1to21Repairs(applyCambridgeReviewedListeningKeys(applyCambridgePictureRepairs(withPictures,reviewRepairs)))));
