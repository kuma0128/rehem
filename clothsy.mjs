// Server module. The public gallery uses only the returned pictures.
import { setTimeout as pause } from 'node:timers/promises';

const API = 'https://api.clothsyai.fabricvton.com';
const ROUTE = API + '/api/v1';
const maxBytes = 4_000_000;
const resultsLimit = 12_000_000;
const pngStart = Buffer.from([137,80,78,71,13,10,26,10]);

export class FittingError extends Error {
  constructor(code, temporary = false) {
    super(code);
    this.code = code;
    this.temporary = temporary;
  }
}
export function inspectPicture(bytes, max = maxBytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 32 || bytes.length > max) throw new FittingError('image_size');
  if (bytes.subarray(0,8).equals(pngStart)) return 'png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg';
  throw new FittingError('image_type');
}

export function clothsy(apiKey, { request = fetch, wait = pause } = {}) {
  if (!apiKey) throw new FittingError('missing_key');
  async function call(route, options = {}) {
    const headers = { ...options.headers, Authorization: 'Bearer ' + apiKey };
    let res;
    try {
      res = await request(ROUTE + route, { ...options, headers, redirect:'error', signal: AbortSignal.timeout(35_000) });
    } catch {
      throw new FittingError('connection', true);
    }
    if (!res.ok) {
      const code = { 400:'invalid', 401:'key', 402:'balance', 403:'denied', 404:'expired', 413:'image_size',
                     415:'image_type', 422:'declined', 429:'rate_limit' }[res.status];
      throw new FittingError(code || 'unavailable', res.status === 429 || res.status >= 500);
    }
    try { return await res.json(); } catch { throw new FittingError('unexpected_response'); }
  }
  async function retry(fn) {
    for (let attempt=0;;attempt++) {
      try { return await fn(); }
      catch (error) {
        if (!error.temporary || attempt>=2) throw error;
        await wait(2000 * (attempt+1));
      }
    }
  }
  async function credits() {
    const obj = await call('/account');
    if (!Number.isSafeInteger(obj.credits) || obj.credits < 0) throw new FittingError('unexpected_response');
    return obj.credits;
  }
  async function upload(bytes) {
    const ext = inspectPicture(bytes);
    const data = new FormData();
    data.append('file', new Blob([bytes], {type:ext === 'png' ? 'image/png' : 'image/jpeg'}), 'image.' + ext);
    const asset = await retry(()=>call('/images',{ method:'POST', body:data }));
    if (typeof asset.id !== 'string' || !asset.id.startsWith('img_')) throw new FittingError('upload');
    return asset.id;
  }
  async function result(url) {
    let dest;
    try { dest = new URL(url); } catch { throw new FittingError('invalid_result'); }
    if (dest.origin !== API || dest.username || dest.password || !dest.pathname.startsWith('/i/')) {
      throw new FittingError('invalid_result');
    }
    // Result addresses are short-lived capabilities. Never log or return them.
    let img;
    try { img = await request(dest.href, { redirect:'error', signal: AbortSignal.timeout(32_000) }); }
    catch { throw new FittingError('download', true); }
    if (!img.ok || !img.body) throw new FittingError('download', img.status >= 500);
    const chunks = [];
    let total = 0;
    for await (const buf of img.body) {
      total += buf.length;
      if (total > resultsLimit) throw new FittingError('image_size');
      chunks.push(buf);
    }
    const bytes = Buffer.concat(chunks);
    return {bytes, ext:inspectPicture(bytes,resultsLimit)};
  }
  async function run({person, garment, title, consent, transaction, onStep=()=>{}}) {
    if (consent !== true) throw new FittingError('consent');
    if (typeof title !== 'string' || title.length === 0 || title.length > 120 ||
        typeof transaction !== 'string' || !/^[a-zA-Z0-9_-]{8,128}$/.test(transaction)) throw new FittingError('invalid');
    // Both pictures are checked before either one leaves the computer.
    inspectPicture(person);
    inspectPicture(garment);
    onStep('uploading');
    const [personImageId,garmentImageId] = await Promise.all([upload(person),upload(garment)]);
    const body = JSON.stringify({personImageId,garmentImageId,title,consent});
    onStep('rendering');
    let job = await retry(()=>call('/tryons',{
      method:'POST',headers:{'Idempotency-Key':transaction,'Content-Type':'application/json'},body
    }));
    const id = job.id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{5,128}$/.test(id)) throw new FittingError('unexpected_response');
    for (let i=0;i<48;i++) {
      if (job.status === 'failed') throw new FittingError('declined');
      // Replaying a completed POST can yield 202 + success with only a poll
      // address. The GET for that id carries the actual image address.
      if (job.status === 'success' && job.resultUrl) {
        onStep('retrieving');
        return retry(()=>result(job.resultUrl));
      }
      if (job.status === 'success' && i>0) throw new FittingError('invalid_result');
      if (job.status !== 'success') await wait(2500);
      job = await retry(()=>call('/tryons/'+id));
      if (job.id !== id) throw new FittingError('unexpected_response');
    }
    throw new FittingError('still_pending');
  }
  return {credits,run};
}
