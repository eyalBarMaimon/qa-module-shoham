import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { loginErrorMessage } from '../utils/authErrors';
import { APP_USER_EMAIL } from '../utils/constants';

describe('loginErrorMessage', () => {
  it('explains a wrong password', () => expect(loginErrorMessage('auth/invalid-credential')).toBe('סיסמה שגויה'));
  it('keeps unknown codes visible', () => expect(loginErrorMessage('auth/x')).toContain('auth/x'));
});

describe('firestore.rules', () => {
  const rules = readFileSync('firestore.rules', 'utf8');
  it('allows only the app user', () => expect(rules).toContain(`request.auth.token.email == '${APP_USER_EMAIL}'`));
  it('is not open to everyone', () => expect(rules).not.toMatch(/if\s+true/));
});

describe('client code', () => {
  it('has no built-in password', () => {
    for (const f of ['src/App.jsx', 'src/utils/constants.js', '.env.example']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/APP_PASSWORD/);
    }
  });
});
