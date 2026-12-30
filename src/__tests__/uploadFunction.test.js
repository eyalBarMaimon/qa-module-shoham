import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost } from '../../functions/api/upload.js';

const env = { GITHUB_UPLOAD_TOKEN: 'server-token', UPLOAD_PASSWORD: 'correct' };

function post(overrides = {}, environment = env) {
  const fields = {
    password: 'correct', category: 'tools', folder: 'מד_לחץ', name: '20260101_1',
    file: new File(['hello'], 'scan.pdf'), ...overrides,
  };
  const body = new FormData();
  Object.entries(fields).forEach(([k, v]) => body.append(k, v));
  return onRequestPost({ request: new Request('https://x.test/api/upload', { method: 'POST', body }), env: environment });
}

const reply = (status, body = {}) => new Response(JSON.stringify(body), { status });

beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('upload function', () => {
  it('saves a new file and returns its URL', async () => {
    fetch.mockResolvedValueOnce(reply(404)).mockResolvedValueOnce(reply(201));
    const res = await post();
    expect(res.status).toBe(200);
    expect((await res.json()).url).toMatch(/\/main\/Scanned_Doc\/tools\/מד_לחץ\/20260101_1\.pdf$/);
    const body = JSON.parse(fetch.mock.calls[1][1].body);
    expect(atob(body.content)).toBe('hello');
    expect(body.sha).toBeUndefined();
  });

  it('sends the SHA when overwriting', async () => {
    fetch.mockResolvedValueOnce(reply(200, { sha: 'abc' })).mockResolvedValueOnce(reply(200));
    await post();
    expect(JSON.parse(fetch.mock.calls[1][1].body).sha).toBe('abc');
  });

  it.each([
    ['wrong password', { password: 'nope' }, 401],
    ['empty password', { password: '' }, 401],
    ['unknown category', { category: '../.github/workflows' }, 400],
    ['inherited category', { category: 'constructor' }, 400],
    ['path traversal in folder', { folder: '../..' }, 400],
    ['path traversal in name', { name: '../x' }, 400],
    ['unsupported type', { file: new File(['x'], 'evil.html') }, 400],
    ['oversized file', { file: new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a.pdf') }, 413],
  ])('rejects %s without calling GitHub', async (_, fields, status) => {
    expect((await post(fields)).status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fails closed when secrets are missing', async () => {
    expect((await post({}, {})).status).toBe(503);
  });

  it('does not leak the token or GitHub details on failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockResolvedValueOnce(reply(401, { message: 'Bad credentials' }));
    const res = await post();
    expect(res.status).toBe(502);
    expect(await res.text()).not.toMatch(/server-token|credentials/);
  });
});

it('client code never reads a token from a public VITE_ variable', () => {
  const sources = readdirSync('src', { recursive: true })
    .filter(f => /\.jsx?$/.test(f) && !f.includes('__tests__'))
    .map(f => readFileSync(join('src', f), 'utf8'));
  expect(sources.join('\n')).not.toMatch(/VITE_\w*(TOKEN|SECRET)/);
});
