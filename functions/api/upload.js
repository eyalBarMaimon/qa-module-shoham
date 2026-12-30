/**
 * Cloudflare Pages Function: POST /api/upload
 *
 * Saves a scanned document to GitHub. The GitHub token stays on the server and
 * must never be exposed through a VITE_* variable (those are public in the bundle).
 *
 * Secrets (Cloudflare Pages > Settings > Variables and secrets):
 *   GITHUB_UPLOAD_TOKEN  fine-grained token: this repo only, Contents read/write
 *   UPLOAD_PASSWORD      long random password, different from the app password
 */
const OWNER = 'eyalBarMaimon';
const REPO = 'qa-module-shoham';
const BRANCH = 'main';
const MAX_BYTES = 10 * 1024 * 1024;

const DOC_EXTS = ['pdf', 'jpg', 'jpeg'];
const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const CATEGORIES = {
  tools: DOC_EXTS,
  machines: DOC_EXTS,
  'tools/images': IMAGE_EXTS,
  'machines/images': IMAGE_EXTS,
};
const SAFE_NAME = /^[a-zA-Z0-9א-ת_-]{1,150}$/;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = (await Promise.all(
    [a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(s)))
  )).map(buf => new Uint8Array(buf));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export async function onRequestPost({ request, env }) {
  if (!env.GITHUB_UPLOAD_TOKEN || !env.UPLOAD_PASSWORD) {
    return json(503, { error: 'העלאת קבצים אינה מוגדרת בשרת' });
  }
  if (Number(request.headers.get('Content-Length')) > MAX_BYTES + 64 * 1024) {
    return json(413, { error: 'הקובץ גדול מדי (עד 10MB)' });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: 'בקשה לא תקינה' });
  }

  if (!(await sameSecret(String(form.get('password') ?? ''), env.UPLOAD_PASSWORD))) {
    return json(401, { error: 'סיסמת ההעלאה שגויה' });
  }

  const file = form.get('file');
  const category = String(form.get('category') ?? '');
  const folder = String(form.get('folder') ?? '');
  const name = String(form.get('name') ?? '');
  if (!file || typeof file === 'string') return json(400, { error: 'לא צורף קובץ' });
  if (file.size > MAX_BYTES) return json(413, { error: 'הקובץ גדול מדי (עד 10MB)' });
  if (!Object.hasOwn(CATEGORIES, category) || !SAFE_NAME.test(folder) || !SAFE_NAME.test(name)) {
    return json(400, { error: 'שם או קטגוריה לא תקינים' });
  }
  const ext = file.name.split('.').pop().toLowerCase();
  if (!CATEGORIES[category].includes(ext)) return json(400, { error: 'סוג קובץ לא נתמך' });

  const path = `Scanned_Doc/${category}/${folder}/${name}.${ext}`;
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  const headers = {
    Authorization: `Bearer ${env.GITHUB_UPLOAD_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'qa-module-upload',
  };

  try {
    // Overwriting an existing file requires its SHA.
    const existing = await fetch(`${url}?ref=${BRANCH}`, { headers });
    if (!existing.ok && existing.status !== 404) throw new Error(`lookup ${existing.status}`);
    const sha = existing.ok ? (await existing.json()).sha : undefined;

    const saved = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: `Add scaned doc: ${path}`,
        content: toBase64(new Uint8Array(await file.arrayBuffer())),
        branch: BRANCH,
        ...(sha && { sha }),
      }),
    });
    if (!saved.ok) throw new Error(`save ${saved.status}`);
  } catch (err) {
    console.error('GitHub upload failed:', err.message);
    return json(502, { error: 'שמירת הקובץ ב-GitHub נכשלה' });
  }

  return json(200, { url: `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${path}` });
}
