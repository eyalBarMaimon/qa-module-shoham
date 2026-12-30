const UPLOAD_TIMEOUT_MS = 30000;
const PASSWORD_KEY = 'qa_upload_password';

// Builds filename: YYYYMMDD_serialnumber
export function buildFileName(dateISO, identifier) {
  const [y, m, d] = (dateISO || '').split('-');
  const dateStr = (y && m && d) ? `${y}${m}${d}` : 'NA';
  const cleanId = String(identifier || '').replace(/[^a-zA-Z0-9]/g, '');
  return `${dateStr}_${cleanId}`;
}

function withTimeout(promise, ms) {
  const timer = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('העלאה נכשלה — timeout. בדוק שהתחברת לאינטרנט.')), ms)
  );
  return Promise.race([promise, timer]);
}

function getUploadPassword() {
  const saved = sessionStorage.getItem(PASSWORD_KEY);
  if (saved) return saved;
  const entered = window.prompt('הזן סיסמת העלאת קבצים');
  if (!entered) throw new Error('ההעלאה בוטלה — לא הוזנה סיסמת העלאה');
  return entered;
}

// Uploads through the server function (functions/api/upload.js), which holds the
// GitHub token. Never put a token in a VITE_* variable: it is public in the bundle.
// Returns a raw.githubusercontent.com URL (permanently public)
export async function uploadScanedDoc(file, category, folderName, fileName) {
  const password = getUploadPassword();

  const cleanFolder = String(folderName || '')
    .replace(/[^a-zA-Z0-9א-ת_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  const form = new FormData();
  form.append('password', password);
  form.append('category', category);
  form.append('folder', cleanFolder);
  form.append('name', fileName);
  form.append('file', file, file.name);

  const uploadPromise = (async () => {
    const res = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) sessionStorage.removeItem(PASSWORD_KEY);
    if (!res.ok || !data.url) throw new Error(data.error || `העלאה נכשלה (${res.status})`);
    sessionStorage.setItem(PASSWORD_KEY, password);
    return data.url;
  })();

  return withTimeout(uploadPromise, UPLOAD_TIMEOUT_MS);
}
