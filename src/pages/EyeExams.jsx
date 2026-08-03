import { useEffect, useState, useMemo, useRef } from 'react';
import DocHeader from '../components/DocHeader';
import StatusBadge from '../components/StatusBadge';
import SortableHeader from '../components/SortableHeader';
import { useCollection as useSheets } from '../hooks/useCollection';
import { calcStatus } from '../hooks/useStatus';
import { useSortable } from '../hooks/useSortable';
import { exportTablePDF } from '../utils/exportPDF';
import { parseDate, formatDate, latestUpdate } from '../utils/dateUtils';

const DEFAULT_TEST_TYPE = 'Jaeger';
const EXAM_VALIDITY_MONTHS = 24;

function toISO(ddmmyyyy) {
  if (!ddmmyyyy) return '';
  const parts = ddmmyyyy.split('/');
  if (parts.length !== 3) return '';
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function toDisplay(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function calcNextDate(performedStr) {
  if (!performedStr) return '';
  const d = parseDate(performedStr);
  if (!d) return '';
  const next = new Date(d);
  next.setMonth(next.getMonth() + EXAM_VALIDITY_MONTHS);
  return formatDate(next);
}

// ── Employee name field: free text + pick from existing list ─────────────────
function NameField({ value, onChange, employees }) {
  const [showList, setShowList] = useState(false);
  const dropRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (e.button !== 0) return;
      if (dropRef.current && !dropRef.current.contains(e.target)) setShowList(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={dropRef} className="relative">
      <div className="flex gap-1">
        <input value={value} onChange={e => onChange(e.target.value)}
          className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" />
        {employees.length > 0 && (
          <button type="button" onClick={() => setShowList(s => !s)}
            className="border border-gray-300 rounded px-2 text-gray-500 hover:text-blue-600 text-xs">▼</button>
        )}
      </div>
      {showList && (
        <div className="absolute top-full right-0 mt-1 bg-white border border-gray-200 rounded shadow-lg z-10 min-w-[150px] max-h-48 overflow-y-auto py-1">
          {employees.map(e => (
            <button key={e} type="button" onClick={() => { onChange(e); setShowList(false); }}
              className="block w-full text-right px-3 py-1.5 text-sm hover:bg-blue-50">{e}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Add employee dialog ───────────────────────────────────────────────────────
function AddExamDialog({ onClose, onSave, employees }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    'שם עובד':          '',
    'סוג בדיקה':        DEFAULT_TEST_TYPE,
    תאריך_ביצוע:        today,
    תאריך_הבא:          toISO(calcNextDate(toDisplay(today))),
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  function handlePerformedChange(iso) {
    setForm(f => ({
      ...f,
      תאריך_ביצוע: iso,
      תאריך_הבא: toISO(calcNextDate(toDisplay(iso))),
    }));
  }

  async function handleSave() {
    if (!form['שם עובד'].trim()) return;
    setSaving(true);
    await onSave({
      'שם עובד':      form['שם עובד'].trim(),
      'סוג בדיקה':    form['סוג בדיקה'].trim() || DEFAULT_TEST_TYPE,
      'תאריך ביצוע':  toDisplay(form.תאריך_ביצוע),
      'תאריך הבא':    toDisplay(form.תאריך_הבא),
    });
    setSaving(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-xl w-full max-w-md" dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200">
          <div className="font-bold text-base">הוספת עובד לבדיקת עיניים</div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs text-gray-500 block mb-1">שם עובד *</label>
            <NameField
              value={form['שם עובד']}
              onChange={v => setForm(f => ({ ...f, 'שם עובד': v }))}
              employees={employees}
            />
          </div>
          <div className="col-span-2">
            <label className="text-xs text-gray-500 block mb-1">סוג בדיקה</label>
            <input value={form['סוג בדיקה']} onChange={e => setForm(f => ({ ...f, 'סוג בדיקה': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">תאריך ביצוע</label>
            <input type="date" value={form.תאריך_ביצוע} onChange={e => handlePerformedChange(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" dir="ltr" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">תאריך לבדיקה הבאה</label>
            <input type="date" value={form.תאריך_הבא} onChange={e => setForm(f => ({ ...f, תאריך_הבא: e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" dir="ltr" />
          </div>
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded">ביטול</button>
          <button onClick={handleSave} disabled={saving || !form['שם עובד'].trim()}
            className="bg-green-600 text-white px-4 py-1.5 rounded text-sm hover:bg-green-700 disabled:opacity-50">
            {saving ? 'שומר...' : 'הוסף'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit employee/test-type dialog ────────────────────────────────────────────
function EditExamDialog({ exam, examsCol, onClose, employees }) {
  const [form, setForm] = useState({
    'שם עובד':   exam['שם עובד']   || '',
    'סוג בדיקה': exam['סוג בדיקה'] || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function handleSave() {
    setSaving(true);
    await examsCol.updateRow(exam._id, form);
    examsCol.setData(prev => prev.map(r => r._id === exam._id ? { ...r, ...form } : r));
    setSaving(false);
    onClose(form);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-xl w-full max-w-md" dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200">
          <div className="font-bold text-base">עריכת פרטי עובד</div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 flex flex-col gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">שם עובד</label>
            <NameField
              value={form['שם עובד']}
              onChange={v => setForm(f => ({ ...f, 'שם עובד': v }))}
              employees={employees}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">סוג בדיקה</label>
            <input
              value={form['סוג בדיקה']}
              onChange={e => setForm(f => ({ ...f, 'סוג בדיקה': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm w-full focus:outline-none focus:border-blue-400"
            />
          </div>
        </div>
        <div className="px-5 pb-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-1.5 rounded text-sm border border-gray-300 hover:bg-gray-50">ביטול</button>
          <button onClick={handleSave} disabled={saving}
            className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'שומר...' : 'שמור'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Exam update + history dialog ──────────────────────────────────────────────
function ExamDialog({ exam, onClose, historyCol, examsCol }) {
  const [deletingId, setDeletingId] = useState(null);

  const history = useMemo(() => {
    const records = [...historyCol.data]
      .filter(r => r.exam_id === exam._id)
      .sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));

    if (records.length === 0 && exam['תאריך ביצוע']) {
      return [{
        _baseline: true,
        'תאריך ביצוע': exam['תאריך ביצוע'],
        'תאריך הבא':   exam['תאריך הבא'] || '—',
        recordedAt: '',
      }];
    }
    return records;
  }, [historyCol.data, exam]);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    תאריך_ביצוע: toISO(exam['תאריך ביצוע']) || today,
    תאריך_הבא:   toISO(exam['תאריך הבא']) || toISO(calcNextDate(toDisplay(toISO(exam['תאריך ביצוע']) || today))),
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  function handlePerformedChange(iso) {
    setForm({
      תאריך_ביצוע: iso,
      תאריך_הבא: toISO(calcNextDate(toDisplay(iso))),
    });
  }

  async function handleSave() {
    setSaving(true);

    const realRecords = historyCol.data.filter(r => r.exam_id === exam._id);
    if (realRecords.length === 0 && exam['תאריך ביצוע']) {
      await historyCol.appendRow({
        exam_id:       exam._id,
        'שם עובד':     exam['שם עובד'],
        'תאריך ביצוע': exam['תאריך ביצוע'],
        'תאריך הבא':   exam['תאריך הבא'] || '—',
        recordedAt:    '2000-01-01T00:00:00.000Z',
      });
    }

    const performedDisplay = toDisplay(form.תאריך_ביצוע);
    const nextDisplay      = toDisplay(form.תאריך_הבא);
    await historyCol.appendRow({
      exam_id:       exam._id,
      'שם עובד':     exam['שם עובד'],
      'תאריך ביצוע': performedDisplay,
      'תאריך הבא':   nextDisplay,
      recordedAt:    new Date().toISOString(),
    });

    await examsCol.updateRow(exam._id, { 'תאריך ביצוע': performedDisplay, 'תאריך הבא': nextDisplay });
    examsCol.setData(prev => prev.map(r =>
      r._id === exam._id
        ? { ...r, 'תאריך ביצוע': performedDisplay, 'תאריך הבא': nextDisplay }
        : r
    ));
    await historyCol.fetchSheet();
    setSaving(false);
  }

  async function handleDeleteHistory(record) {
    if (!record._id || record._baseline) return;
    if (!window.confirm('למחוק שורה זו מההיסטוריה?')) return;
    setDeletingId(record._id);
    await historyCol.deleteRow(record._id);
    historyCol.setData(prev => prev.filter(r => r._id !== record._id));
    setDeletingId(null);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col" dir="rtl" onClick={e => e.stopPropagation()}>

        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200">
          <div>
            <div className="font-bold text-base">{exam['שם עובד']}</div>
            <div className="text-xs text-gray-500">סוג בדיקה: {exam['סוג בדיקה'] || '—'}</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
          <div className="font-semibold text-sm mb-3">רישום ביצוע בדיקה</div>
          <div className="flex flex-wrap gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">תאריך ביצוע</label>
              <input type="date" value={form.תאריך_ביצוע}
                onChange={e => handlePerformedChange(e.target.value)}
                className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400" dir="ltr" />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">תאריך לבדיקה הבאה</label>
              <input type="date" value={form.תאריך_הבא}
                onChange={e => setForm(f => ({ ...f, תאריך_הבא: e.target.value }))}
                className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400" dir="ltr" />
            </div>
          </div>
          <button onClick={handleSave} disabled={saving || !form.תאריך_ביצוע}
            className="mt-3 bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'שומר...' : 'שמור'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          <div className="font-semibold text-sm mb-2">היסטוריה</div>
          {historyCol.loading && <div className="text-gray-400 text-sm">טוען...</div>}
          {!historyCol.loading && history.length === 0 && (
            <div className="text-gray-400 text-sm">אין רשומות קודמות</div>
          )}
          {history.length > 0 && (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-right">
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">תאריך ביצוע</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">תאריך לבדיקה הבאה</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">נרשם בתאריך</th>
                  <th className="border border-gray-200 px-2 py-1.5 font-semibold w-8"></th>
                </tr>
              </thead>
              <tbody>
                {history.map((r, i) => (
                  <tr key={r._id || i} className={r._baseline ? 'bg-yellow-50' : i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="border border-gray-200 px-3 py-1.5">
                      {r['תאריך ביצוע']}
                      {r._baseline && <span className="mr-2 text-xs text-yellow-700">(נתון קיים)</span>}
                    </td>
                    <td className="border border-gray-200 px-3 py-1.5">{r['תאריך הבא']}</td>
                    <td className="border border-gray-200 px-3 py-1.5 text-gray-400 text-xs" dir="ltr">
                      {r.recordedAt && r.recordedAt !== '2000-01-01T00:00:00.000Z'
                        ? new Date(r.recordedAt).toLocaleDateString('he-IL')
                        : '—'}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">
                      {!r._baseline && (
                        <button
                          onClick={() => handleDeleteHistory(r)}
                          disabled={deletingId === r._id}
                          title="מחק שורה"
                          className="text-red-400 hover:text-red-600 text-base leading-none disabled:opacity-40"
                        >
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function EyeExams({ autoOpen, onAutoOpened }) {
  const examsCol = useSheets('EyeExams');
  const historyCol = useSheets('EyeExamsHistory');
  const empCol = useSheets('Employees');
  const [activeExam, setActiveExam] = useState(null);
  const [editExam, setEditExam] = useState(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    examsCol.fetchSheet();
    historyCol.fetchSheet();
    empCol.fetchSheet();
  }, []);

  const employees = useMemo(() =>
    empCol.data.map(r => r['שם'] || Object.values(r).find(v => v && v !== r._id)).filter(Boolean),
    [empCol.data]);

  useEffect(() => {
    if (!autoOpen || examsCol.data.length === 0) return;
    const match = examsCol.data.find(r => r['שם עובד'] === autoOpen);
    if (match) setActiveExam(match);
    onAutoOpened?.();
  }, [autoOpen, examsCol.data]);

  const lastUpdate = useMemo(() => latestUpdate(historyCol.data), [historyCol.data]);

  async function handleAddExam(data) {
    await examsCol.appendRow(data);
    await examsCol.fetchSheet();
  }

  async function handleDeleteExam(row) {
    if (!window.confirm(`למחוק את "${row['שם עובד']}" מרשימת בדיקות העיניים?\nכל ההיסטוריה תימחק גם כן.`)) return;
    const historyIds = historyCol.data.filter(r => r.exam_id === row._id).map(r => r._id);
    await examsCol.deleteRow(row._id);
    await Promise.all(historyIds.map(id => historyCol.deleteRow(id)));
    examsCol.setData(prev => prev.filter(r => r._id !== row._id));
    historyCol.setData(prev => prev.filter(r => r.exam_id !== row._id));
  }

  const filtered = useMemo(() => {
    const withStatus = examsCol.data.map(r => ({
      ...r,
      _status: calcStatus(r['תאריך הבא'], 'eyeExams'),
    }));
    if (filterStatus === 'all') return withStatus;
    return withStatus.filter(r => r._status === filterStatus);
  }, [examsCol.data, filterStatus]);

  const { sorted: rows, sort, toggleSort } = useSortable(filtered);

  const cols = ['שם עובד', 'סוג בדיקה', 'תאריך ביצוע', 'תאריך הבא', 'סטטוס'];

  return (
    <div>
      <DocHeader tab="eyeExams" lastUpdate={lastUpdate} />
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none"
        >
          <option value="all">כל הסטטוסים</option>
          <option value="red">פג תוקף</option>
          <option value="amber">בקרוב</option>
          <option value="green">תקין</option>
          <option value="gray">לא פעיל</option>
        </select>
        <button
          onClick={() => setShowAddDialog(true)}
          className="bg-green-600 text-white px-4 py-1.5 rounded text-sm hover:bg-green-700"
        >
          + הוסף עובד
        </button>
        <button
          onClick={() => exportTablePDF('eyeExams', cols, rows.map(r => cols.map(c => c === 'סטטוס' ? r._status : (r[c] ?? ''))))}
          className="mr-auto bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700"
        >
          ייצוא PDF
        </button>
      </div>
      {examsCol.loading && <div className="text-center text-gray-400 py-4">טוען...</div>}
      {examsCol.error && <div className="text-red-500 text-sm mb-3">{examsCol.error}</div>}
      <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm border-collapse">
        <thead>
          <tr className="bg-[#D9D9D9] text-right">
            <SortableHeader col="שם עובד"     label="שם עובד"          sort={sort} onSort={toggleSort} />
            <SortableHeader col="סוג בדיקה"   label="סוג בדיקה"        sort={sort} onSort={toggleSort} />
            <SortableHeader col="תאריך ביצוע" label="תאריך ביצוע"      sort={sort} onSort={toggleSort} />
            <SortableHeader col="תאריך הבא"   label="תאריך לבדיקה הבאה" sort={sort} onSort={toggleSort} />
            <SortableHeader col="_status"     label="סטטוס"            sort={sort} onSort={toggleSort} />
            <th className="border border-[#999] px-2 py-2 font-bold">פעולות</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r._id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFA]'}>
              <td className="border border-[#999] px-3 py-1.5">{r['שם עובד']}</td>
              <td className="border border-[#999] px-3 py-1.5">{r['סוג בדיקה']}</td>
              <td className="border border-[#999] px-3 py-1.5">{r['תאריך ביצוע']}</td>
              <td className="border border-[#999] px-3 py-1.5">{r['תאריך הבא']}</td>
              <td className="border border-[#999] px-3 py-1.5"><StatusBadge status={r._status} /></td>
              <td className="border border-[#999] px-2 py-1.5 text-center whitespace-nowrap">
                <div className="flex items-center justify-center gap-2">
                  <button onClick={() => setActiveExam(r)} className="text-blue-600 text-xs hover:underline whitespace-nowrap">
                    עדכן / היסטוריה
                  </button>
                  <button onClick={() => setEditExam(r)} title="עריכה"
                    className="text-gray-400 hover:text-blue-600 leading-none" style={{fontSize: '11px'}}>
                    ✏️
                  </button>
                  <button onClick={() => handleDeleteExam(r)} title="מחק שורה"
                    className="text-gray-300 hover:text-red-500 text-base leading-none">
                    ×
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 && !examsCol.loading && (
            <tr><td colSpan={6} className="text-center py-4 text-gray-400">אין תוצאות</td></tr>
          )}
        </tbody>
      </table>
      </div>

      {activeExam && (
        <ExamDialog
          exam={activeExam}
          onClose={() => setActiveExam(null)}
          historyCol={historyCol}
          examsCol={examsCol}
        />
      )}

      {editExam && (
        <EditExamDialog
          exam={editExam}
          examsCol={examsCol}
          employees={employees}
          onClose={updatedForm => {
            if (updatedForm && activeExam?._id === editExam._id) {
              setActiveExam(prev => prev ? { ...prev, ...updatedForm } : prev);
            }
            setEditExam(null);
          }}
        />
      )}

      {showAddDialog && (
        <AddExamDialog
          onClose={() => setShowAddDialog(false)}
          onSave={handleAddExam}
          employees={employees}
        />
      )}
    </div>
  );
}
