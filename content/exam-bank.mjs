// Server-only source packs and reviewed printed answer keys.
// The Site owner explicitly declared distribution permission for Cambridge 21.
import cambridge21 from './cambridge21-academic.mjs';
import suppliedCambridge from './cambridge-sources.mjs';
import {applyCambridgePictureRepairs} from './cambridge-picture-repairs.mjs';
import {applyCambridgeReviewedListeningKeys} from './cambridge-reviewed-listening-keys.mjs';
import {reviewCambridgeOne} from './cambridge-1-review.mjs';
import {reviewCambridgeTwo} from './cambridge-2-review.mjs';
import reviewRepairs from './cambridge-source-review-repairs.json' with {type:'json'};
const withPictures=applyCambridgePictureRepairs([...cambridge21,...suppliedCambridge]);
const imported=applyCambridgeReviewedListeningKeys(applyCambridgePictureRepairs(withPictures,reviewRepairs));
// Preserve the original scoring contract of attempts saved before this edition was reviewed.
export const LEGACY_CAMBRIDGE_ONE=imported.filter(p=>p.id.startsWith('cambridge-1-'));
export const LEGACY_CAMBRIDGE_TWO=imported.filter(p=>p.id.startsWith('cambridge-2-'));
export const EXAM_BANK=reviewCambridgeTwo(reviewCambridgeOne(imported));
