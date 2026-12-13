import {AppError} from './workspace.mjs';
import {EXAMS} from '../public/exams.mjs';
import {readMediaUpload} from './media-upload.mjs';

const clip = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const skills = ['all', 'reading', 'listening', 'writing', 'speaking'];
export const resourceFileUrl = id => '/api/resources/files/' + id;
const validId = id => typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id);
const conflict = () => new AppError(409, 'منبع در صفحه دیگری تغییر کرده؛ دوباره بازش کن.', 'revision_conflict');

export function cleanResourceDraft(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  let sourceUrl = '';
  try { const u = new URL(input.sourceUrl); if (u.protocol === 'https:' && !u.username && !u.password) sourceUrl = u.href.slice(0, 2000); } catch {}
  return {
    title: clip(input.title, 180),
    exams: EXAMS.filter(exam => Array.isArray(input.exams) && input.exams.includes(exam)),
    skill: skills.includes(input.skill) ? input.skill : 'all',
    publisher: clip(input.publisher, 120), description: clip(input.description, 5000), sourceUrl,
    pageCount: Math.max(0, Math.min(10000, Math.round(Number(input.pageCount) || 0))),
    minutesPerPage: Math.max(5, Math.min(120, Math.round((Number(input.minutesPerPage) || 10) / 5) * 5))
  };
}
export async function resourceEntry(db, id) {
  if (!validId(id)) throw new AppError(400, 'شناسه منبع معتبر نیست.');
  const row = await db.prepare('SELECT * FROM resource_library WHERE id=?').bind(id).first();
  if (!row) throw new AppError(404, 'منبع پیدا نشد.');
  return {...row, draft: cleanResourceDraft(JSON.parse(row.draft_json))};
}
export async function resourceAssets(db, id) {
  const rows = await db.prepare('SELECT id,kind,filename,mime_type,size,created_at FROM resource_assets WHERE resource_id=? AND active=1 ORDER BY created_at').bind(id).all();
  return rows.results.map(row => ({...row, url: resourceFileUrl(row.id)}));
}
export async function resourceDetail(db, id) {
  const row = await resourceEntry(db, id);
  return {id: row.id, draft: row.draft, status: row.status, revision: row.revision, hasPublished: !!row.published_json, updatedAt: row.updated_at, assets: await resourceAssets(db, id)};
}
export async function listResources(db) {
  const rows = await db.prepare('SELECT id,draft_json,status,revision,published_json,updated_at FROM resource_library ORDER BY updated_at DESC LIMIT 200').all();
  return rows.results.map(row => ({id: row.id, ...cleanResourceDraft(JSON.parse(row.draft_json)), status: row.status, revision: row.revision, hasPublished: !!row.published_json, updatedAt: row.updated_at}));
}
export async function createResource(db, input) {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await db.prepare("INSERT INTO resource_library (id,draft_json,status,revision,created_at,updated_at) VALUES (?,?,'draft',1,?,?)").bind(id, JSON.stringify(cleanResourceDraft(input)), now, now).run();
  return resourceDetail(db, id);
}
export async function saveResource(db, id, revision, input) {
  await resourceEntry(db, id);
  const row = await db.prepare('UPDATE resource_library SET draft_json=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? RETURNING revision').bind(JSON.stringify(cleanResourceDraft(input)), new Date().toISOString(), id, revision).first();
  if (!row) throw conflict();
  return resourceDetail(db, id);
}
export async function publishResource(db, id, revision) {
  const entry = await resourceEntry(db, id), draft = entry.draft, assets = await resourceAssets(db, id);
  if (!draft.title) throw new AppError(400, 'عنوان منبع را بنویس.');
  if (!draft.exams.length) throw new AppError(400, 'حداقل یک آزمون برای این منبع انتخاب کن.', 'resource_exam_required');
  if (!assets.length && !draft.sourceUrl) throw new AppError(400, 'فایل منبع یا لینک معتبر آن را اضافه کن.', 'resource_content_required');
  const published = {...draft, id, assets};
  const row = await db.prepare("UPDATE resource_library SET published_json=?,status='published',revision=revision+1,updated_at=? WHERE id=? AND revision=? RETURNING revision").bind(JSON.stringify(published), new Date().toISOString(), id, revision).first();
  if (!row) throw conflict();
  return resourceDetail(db, id);
}
export async function archiveResource(db, id, revision) {
  await resourceEntry(db, id);
  const row = await db.prepare("UPDATE resource_library SET status='archived',revision=revision+1,updated_at=? WHERE id=? AND revision=? RETURNING revision").bind(new Date().toISOString(), id, revision).first();
  if (!row) throw conflict();
  return resourceDetail(db, id);
}
export async function publishedResources(db, exam) {
  if (!EXAMS.includes(exam)) return [];
  const rows = await db.prepare("SELECT published_json FROM resource_library WHERE status='published' AND published_json IS NOT NULL ORDER BY updated_at DESC LIMIT 200").all();
  return rows.results.map(row => JSON.parse(row.published_json)).filter(resource => resource.exams.includes(exam));
}
export async function readResourceUpload(request, kind) {
  const limits = {pdf: 25 * 1048576, audio: 35 * 1048576, text: 2 * 1048576};
  if (!Object.hasOwn(limits, kind)) throw new AppError(400, 'نوع فایل منبع معتبر نیست.');
  return readMediaUpload(request, kind, limits[kind]);
}
export async function saveResourceAsset(db, bucket, id, revision, kind, file) {
  if (!bucket) throw new AppError(503, 'ذخیره فایل آماده نیست.');
  if (!['pdf', 'audio', 'text'].includes(kind)) throw new AppError(400, 'نوع فایل منبع معتبر نیست.');
  const entry = await resourceEntry(db, id);
  if (entry.revision !== revision) throw conflict();
  if ((await resourceAssets(db, id)).length >= 24) throw new AppError(400, 'برای هر منبع حداکثر ۲۴ فایل مجاز است.');
  const assetId = crypto.randomUUID(), key = `resources/${id}/${assetId}`, now = new Date().toISOString();
  await bucket.put(key, file.bytes, {httpMetadata: {contentType: file.mime}});
  try {
    await db.batch([
      db.prepare('INSERT INTO resource_assets (id,resource_id,kind,object_key,filename,mime_type,size,active,created_at) SELECT ?,?,?,?,?,?,?,1,? WHERE EXISTS (SELECT 1 FROM resource_library WHERE id=? AND revision=?)').bind(assetId, id, kind, key, file.filename, file.mime, file.bytes.length, now, id, revision),
      db.prepare('UPDATE resource_library SET revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(now, id, revision)
    ]);
    if (!await db.prepare('SELECT id FROM resource_assets WHERE id=?').bind(assetId).first()) throw conflict();
  } catch (error) { await bucket.delete(key); throw error; }
  return resourceDetail(db, id);
}
export async function removeResourceAsset(db, id, revision, assetId) {
  const entry = await resourceEntry(db, id);
  if (entry.revision !== revision) throw conflict();
  const asset = await db.prepare('SELECT id FROM resource_assets WHERE id=? AND resource_id=? AND active=1').bind(assetId, id).first();
  if (!asset) throw new AppError(404, 'فایل پیدا نشد.');
  await db.batch([
    db.prepare('UPDATE resource_assets SET active=0 WHERE id=? AND resource_id=? AND EXISTS (SELECT 1 FROM resource_library WHERE id=? AND revision=?)').bind(assetId, id, id, revision),
    db.prepare('UPDATE resource_library SET revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(new Date().toISOString(), id, revision)
  ]);
  if (await db.prepare('SELECT id FROM resource_assets WHERE id=? AND active=1').bind(assetId).first()) throw conflict();
  return resourceDetail(db, id);
}
export async function resourceAssetFor(db, id, {admin = false, userId = null, exam = ''} = {}) {
  if (!validId(id)) throw new AppError(404, 'فایل پیدا نشد.');
  const row = await db.prepare('SELECT * FROM resource_assets WHERE id=?').bind(id).first();
  if (!row) throw new AppError(404, 'فایل پیدا نشد.');
  if (admin) return row;
  if (!userId || !EXAMS.includes(exam)) throw new AppError(403, 'دسترسی به این منبع مجاز نیست.');
  const entry = await db.prepare("SELECT published_json FROM resource_library WHERE id=? AND status='published'").bind(row.resource_id).first();
  const published = entry?.published_json ? JSON.parse(entry.published_json) : null;
  if (!published?.exams.includes(exam) || !published.assets.some(file => file.id === id)) throw new AppError(403, 'این فایل برای مسیر تو منتشر نشده است.');
  return row;
}
