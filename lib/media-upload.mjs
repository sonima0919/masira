import {AppError} from './workspace.mjs';

// Only these types can be uploaded. Extensions and the browser's MIME are not trusted.
export async function readMediaUpload(request, type, max) {
  if (!['pdf', 'audio', 'text'].includes(type)) throw new AppError(400, 'نوع فایل معتبر نیست.');
  if (Number(request.headers.get('content-length')) > max) throw new AppError(413, 'حجم فایل از حد مجاز بیشتر است.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError(400, 'فایل خالی است.');
  let size = 0;
  const parts = [];
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    size += result.value.length;
    if (size > max) { await reader.cancel(); throw new AppError(413, 'حجم فایل از حد مجاز بیشتر است.'); }
    parts.push(result.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  if (!size || (type !== 'text' && size < 20)) throw new AppError(400, 'فایل خالی یا نامعتبر است.');
  const ascii = new TextDecoder('latin1').decode(bytes.slice(0, 16));
  let mime;
  if (type === 'pdf') {
    if (!ascii.startsWith('%PDF-') || !new TextDecoder().decode(bytes.slice(-2048)).includes('%%EOF')) throw new AppError(415, 'فایل PDF معتبر انتخاب کن.');
    mime = 'application/pdf';
  } else if (type === 'text') {
    let text;
    try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
    catch { throw new AppError(415, 'فایل TXT با کدگذاری UTF-8 انتخاب کن.'); }
    if (!text.trim() || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) throw new AppError(415, 'فایل متنی معتبر انتخاب کن.');
    mime = 'text/plain; charset=utf-8';
  } else {
    mime = ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE' ? 'audio/wav'
      : ascii.startsWith('OggS') ? 'audio/ogg'
      : ascii.startsWith('ID3') || bytes[0] === 255 && (bytes[1] & 224) === 224 ? 'audio/mpeg'
      : ascii.slice(4, 8) === 'ftyp' ? 'audio/mp4'
      : bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163 ? 'audio/webm'
      : ascii.startsWith('fLaC') ? 'audio/flac' : '';
    if (!mime) throw new AppError(415, 'فایل صوتی معتبر MP3، WAV، M4A، OGG، FLAC یا WebM انتخاب کن.');
  }
  let filename = 'file';
  try { filename = decodeURIComponent(request.headers.get('x-file-name') || 'file'); } catch {}
  filename = filename.replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 150);
  return {bytes, mime, filename};
}
