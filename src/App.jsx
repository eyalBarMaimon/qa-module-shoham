import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { installTableClipboard } from './utils/tableClipboard';
import { loginErrorMessage } from './utils/authErrors';
import { APP_USER_EMAIL } from './utils/constants';
import TabNav from './components/TabNav';
import DocFooter from './components/DocFooter';
import logo from './assets/logo.jpeg';
import Dashboard from './pages/Dashboard';
import Tools from './pages/Tools';
import Machines from './pages/Machines';
import Filters from './pages/Filters';
import Lamps from './pages/Lamps';
import Suppliers from './pages/Suppliers';
import Training from './pages/Training';
import EyeExams from './pages/EyeExams';
import FilterStock from './pages/FilterStock';
import './index.css';

const PAGES = {
  dashboard: Dashboard,
  tools: Tools,
  machines: Machines,
  filters: Filters,
  lamps: Lamps,
  suppliers: Suppliers,
  training: Training,
  eyeExams: EyeExams,
  filterStock: FilterStock,
};

function Login() {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await signInWithEmailAndPassword(auth, APP_USER_EMAIL, pw);
    } catch (error) {
      setErr(loginErrorMessage(error.code));
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded shadow w-80 text-center">
        <img src={logo} alt="M. Shoham" className="h-24 object-contain mx-auto mb-4" />
        <div className="text-sm text-gray-500 mb-6">Quality Assurance</div>
        <input
          type="password"
          value={pw}
          onChange={e => { setPw(e.target.value); setErr(''); }}
          placeholder="סיסמה"
          className="w-full border border-gray-300 rounded px-3 py-2 mb-3 text-center focus:outline-none focus:border-blue-400"
          autoFocus
        />
        {err && <div className="text-red-500 text-sm mb-3">{err}</div>}
        <button type="submit" disabled={busy || !pw} className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 font-medium disabled:opacity-50">
          כניסה
        </button>
      </form>
    </div>
  );
}

export default function App() {
  const [user, setUser]     = useState(undefined); // undefined = still checking
  const [tab, setTab]       = useState('dashboard');
  const [autoOpen, setAutoOpen] = useState(null);

  useEffect(() => installTableClipboard(), []);
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return <div className="min-h-screen bg-gray-100" />;
  if (!user) return <Login />;

  const Page = PAGES[tab] || Dashboard;

  function handleNavigate(newTab, deviceName = null) {
    setTab(newTab);
    setAutoOpen(deviceName || null);
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto p-2 sm:p-4">
        <div className="flex justify-end items-center mb-3">
          <button
            onClick={() => signOut(auth)}
            className="text-xs text-gray-400 hover:text-gray-600"
          >
            יציאה
          </button>
        </div>
        <TabNav active={tab} onChange={newTab => { setTab(newTab); setAutoOpen(null); }} />
        <div className="bg-white rounded shadow p-2 sm:p-4">
          <Page onNavigate={handleNavigate} autoOpen={autoOpen} onAutoOpened={() => setAutoOpen(null)} />
        </div>
        <DocFooter />
      </div>
    </div>
  );
}
