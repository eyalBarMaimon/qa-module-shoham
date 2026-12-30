const MESSAGES = {
  'auth/invalid-credential': 'סיסמה שגויה',
  'auth/wrong-password': 'סיסמה שגויה',
  'auth/too-many-requests': 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות',
  'auth/network-request-failed': 'אין חיבור לשרת. בדוק את האינטרנט ונסה שוב',
};

export function loginErrorMessage(code) {
  return MESSAGES[code] || `הכניסה נכשלה (${code || 'שגיאה לא ידועה'})`;
}
