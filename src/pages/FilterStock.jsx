import { useEffect, useState, useMemo } from 'react';
import DocHeader from '../components/DocHeader';
import SortableHeader from '../components/SortableHeader';
import { useCollection as useSheets } from '../hooks/useCollection';
import { calcStockStatus } from '../hooks/useStatus';
import { useSortable } from '../hooks/useSortable';
import { exportTablePDF } from '../utils/exportPDF';
import { latestUpdate } from '../utils/dateUtils';

const STOCK_STATUS_LABELS = { red: 'מתחת למינימום', amber: 'מתקרב למינימום', green: 'תקין', gray: '—' };

// ── Add filter to stock dialog ────────────────────────────────────────────────
function AddStockDialog({ onClose, onSave }) {
  const [form, setForm] = useState({
    'סוג פילטר':    '',
    'שם':           '',
    'מק"ט':         '',
    'כמות מלאי':    '',
    'כמות מינימום': '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function handleSave() {
    if (!form['שם'].trim()) return;
    setSaving(true);
    await onSave({
      ...form,
      'כמות מלאי':    Number(form['כמות מלאי']) || 0,
      'כמות מינימום': Number(form['כמות מינימום']) || 0,
    });
    setSaving(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-xl w-full max-w-md" dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200">
          <div className="font-bold text-base">הוספת פילטר למלאי</div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">סוג פילטר</label>
            <input value={form['סוג פילטר']} onChange={e => setForm(f => ({ ...f, 'סוג פילטר': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">מק"ט</label>
            <input value={form['מק"ט']} onChange={e => setForm(f => ({ ...f, 'מק"ט': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" />
          </div>
          <div className="col-span-2">
            <label className="text-xs text-gray-500 block mb-1">שם *</label>
            <input value={form['שם']} onChange={e => setForm(f => ({ ...f, 'שם': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">כמות מלאי</label>
            <input type="number" value={form['כמות מלאי']} onChange={e => setForm(f => ({ ...f, 'כמות מלאי': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" dir="ltr" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">כמות מינימום</label>
            <input type="number" value={form['כמות מינימום']} onChange={e => setForm(f => ({ ...f, 'כמות מינימום': e.target.value }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-full" dir="ltr" />
          </div>
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded">ביטול</button>
          <button onClick={handleSave} disabled={saving || !form['שם'].trim()}
            className="bg-green-600 text-white px-4 py-1.5 rounded text-sm hover:bg-green-700 disabled:opacity-50">
            {saving ? 'שומר...' : 'הוסף'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit filter stock details dialog ─────────────────────────────────────────
function EditStockDialog({ item, stockCol, onClose }) {
  const [form, setForm] = useState({
    'סוג פילטר':    item['סוג פילטר']    || '',
    'שם':           item['שם']           || '',
    'מק"ט':         item['מק"ט']         || '',
    'כמות מינימום': item['כמות מינימום'] ?? '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function handleSave() {
    setSaving(true);
    const payload = { ...form, 'כמות מינימום': Number(form['כמות מינימום']) || 0 };
    await stockCol.updateRow(item._id, payload);
    stockCol.setData(prev => prev.map(r => r._id === item._id ? { ...r, ...payload } : r));
    setSaving(false);
    onClose(payload);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-xl w-full max-w-md" dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200">
          <div className="font-bold text-base">עריכת פרטי פילטר</div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 flex flex-col gap-3">
          {[['סוג פילטר', 'סוג פילטר'], ['שם', 'שם'], ['מק"ט', 'מק"ט'], ['כמות מינימום', 'כמות מינימום']].map(([field, label]) => (
            <div key={field}>
              <label className="text-xs text-gray-500 block mb-1">{label}</label>
              <input
                type={field === 'כמות מינימום' ? 'number' : 'text'}
                dir={field === 'כמות מינימום' ? 'ltr' : undefined}
                value={form[field]}
                onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm w-full focus:outline-none focus:border-blue-400"
              />
            </div>
          ))}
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

// ── Quantity update + history dialog ─────────────────────────────────────────
function StockDialog({ item, onClose, historyCol, stockCol }) {
  const [deletingId, setDeletingId] = useState(null);

  const history = useMemo(() => {
    const records = [...historyCol.data]
      .filter(r => r.item_id === item._id)
      .sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));

    if (records.length === 0 && item['כמות מלאי'] !== undefined && item['כמות מלאי'] !== '') {
      return [{
        _baseline: true,
        'כמות קודמת': '—',
        'כמות חדשה':  item['כמות מלאי'],
        'עודכן על ידי': '—',
        recordedAt: '',
      }];
    }
    return records;
  }, [historyCol.data, item]);

  const [form, setForm] = useState({
    כמות_חדשה:    item['כמות מלאי'] ?? '',
    עודכן_על_ידי: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function handleSave() {
    setSaving(true);

    const realRecords = historyCol.data.filter(r => r.item_id === item._id);
    if (realRecords.length === 0 && item['כמות מלאי'] !== undefined && item['כמות מלאי'] !== '') {
      await historyCol.appendRow({
        item_id:        item._id,
        'מק"ט':         item['מק"ט'],
        'כמות קודמת':   '—',
        'כמות חדשה':    item['כמות מלאי'],
        'עודכן על ידי': '—',
        recordedAt:     '2000-01-01T00:00:00.000Z',
      });
    }

    const newQty = Number(form.כמות_חדשה) || 0;
    await historyCol.appendRow({
      item_id:        item._id,
      'מק"ט':         item['מק"ט'],
      'כמות קודמת':   item['כמות מלאי'] ?? '—',
      'כמות חדשה':    newQty,
      'עודכן על ידי': form.עודכן_על_ידי || '—',
      recordedAt:     new Date().toISOString(),
    });

    await stockCol.updateRow(item._id, { 'כמות מלאי': newQty });
    stockCol.setData(prev => prev.map(r =>
      r._id === item._id ? { ...r, 'כמות מלאי': newQty } : r
    ));
    await historyCol.fetchSheet();
    setSaving(false);
    setForm({ כמות_חדשה: newQty, עודכן_על_ידי: '' });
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
            <div className="font-bold text-base">{item['שם']}</div>
            <div className="text-xs text-gray-500">
              {item['סוג פילטר']} · מק"ט {item['מק"ט']} · מינימום: {item['כמות מינימום']}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
          <div className="font-semibold text-sm mb-3">עדכון כמות במלאי</div>
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <label className="text-xs text-gray-500 block mb-1">כמות חדשה</label>
              <input type="number" value={form.כמות_חדשה}
                onChange={e => setForm(f => ({ ...f, כמות_חדשה: e.target.value }))}
                className="border border-gray-300 rounded px-2 py-1 text-sm w-28 focus:outline-none focus:border-blue-400" dir="ltr" />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">עודכן על ידי</label>
              <input value={form.עודכן_על_ידי}
                onChange={e => setForm(f => ({ ...f, עודכן_על_ידי: e.target.value }))}
                placeholder="שם המבצע"
                className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-400 w-40" />
            </div>
          </div>
          <button onClick={handleSave} disabled={saving || form.כמות_חדשה === ''}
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
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">כמות קודמת</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">כמות חדשה</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">עודכן על ידי</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold">נרשם בתאריך</th>
                  <th className="border border-gray-200 px-2 py-1.5 font-semibold w-8"></th>
                </tr>
              </thead>
              <tbody>
                {history.map((r, i) => (
                  <tr key={r._id || i} className={r._baseline ? 'bg-yellow-50' : i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="border border-gray-200 px-3 py-1.5">
                      {r['כמות קודמת']}
                      {r._baseline && <span className="mr-2 text-xs text-yellow-700">(נתון קיים)</span>}
                    </td>
                    <td className="border border-gray-200 px-3 py-1.5">{r['כמות חדשה']}</td>
                    <td className="border border-gray-200 px-3 py-1.5">{r['עודכן על ידי']}</td>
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
                        >×</button>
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
export default function FilterStock({ autoOpen, onAutoOpened }) {
  const stockCol   = useSheets('FilterStock');
  const historyCol = useSheets('FilterStockHistory');
  const [activeItem, setActiveItem] = useState(null);
  const [editItem, setEditItem]     = useState(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    stockCol.fetchSheet();
    historyCol.fetchSheet();
  }, []);

  useEffect(() => {
    if (!autoOpen || stockCol.data.length === 0) return;
    const match = stockCol.data.find(r => r['שם'] === autoOpen || r['מק"ט'] === autoOpen);
    if (match) setActiveItem(match);
    onAutoOpened?.();
  }, [autoOpen, stockCol.data]);

  const lastUpdate = useMemo(() => latestUpdate(historyCol.data), [historyCol.data]);

  async function handleAddItem(data) {
    await stockCol.appendRow(data);
    await stockCol.fetchSheet();
  }

  async function handleDeleteItem(row) {
    if (!window.confirm(`למחוק את "${row['שם']}" ממלאי הפילטרים?\nכל ההיסטוריה שלו תימחק גם כן.`)) return;
    const historyIds = historyCol.data.filter(r => r.item_id === row._id).map(r => r._id);
    await stockCol.deleteRow(row._id);
    await Promise.all(historyIds.map(id => historyCol.deleteRow(id)));
    stockCol.setData(prev => prev.filter(r => r._id !== row._id));
    historyCol.setData(prev => prev.filter(r => r.item_id !== row._id));
  }

  const filtered = useMemo(() => {
    const withStatus = stockCol.data.map(r => ({
      ...r,
      _status: calcStockStatus(r['כמות מלאי'], r['כמות מינימום']),
    }));
    if (filterStatus === 'all') return withStatus;
    return withStatus.filter(r => r._status === filterStatus);
  }, [stockCol.data, filterStatus]);

  const { sorted: rows, sort, toggleSort } = useSortable(filtered);

  const cols = ['סוג פילטר', 'שם', 'מק"ט', 'כמות מלאי', 'כמות מינימום', 'סטטוס'];

  return (
    <div>
      <DocHeader tab="filterStock" lastUpdate={lastUpdate} />
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none"
        >
          <option value="all">כל הסטטוסים</option>
          <option value="red">מתחת למינימום</option>
          <option value="amber">מתקרב למינימום</option>
          <option value="green">תקין</option>
        </select>
        <button
          onClick={() => setShowAddDialog(true)}
          className="bg-green-600 text-white px-4 py-1.5 rounded text-sm hover:bg-green-700"
        >
          + הוסף פילטר
        </button>
        <button
          onClick={() => exportTablePDF('filterStock', cols, rows.map(r =>
            cols.map(c => c === 'סטטוס' ? STOCK_STATUS_LABELS[r._status] ?? r._status : (r[c] ?? ''))
          ))}
          className="mr-auto bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700"
        >
          ייצוא PDF
        </button>
      </div>
      {stockCol.loading && <div className="text-center text-gray-400 py-4">טוען...</div>}
      {stockCol.error && <div className="text-red-500 text-sm mb-3">{stockCol.error}</div>}
      <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm border-collapse">
        <thead>
          <tr className="bg-[#D9D9D9] text-right">
            <SortableHeader col="סוג פילטר"    label="סוג פילטר"    sort={sort} onSort={toggleSort} />
            <SortableHeader col="שם"            label="שם"            sort={sort} onSort={toggleSort} />
            <SortableHeader col={'מק"ט'}       label='מק"ט'          sort={sort} onSort={toggleSort} />
            <SortableHeader col="כמות מלאי"     label="כמות מלאי"     sort={sort} onSort={toggleSort} />
            <SortableHeader col="כמות מינימום"  label="כמות מינימום"  sort={sort} onSort={toggleSort} />
            <SortableHeader col="_status"       label="סטטוס"         sort={sort} onSort={toggleSort} />
            <th className="border border-[#999] px-2 py-2 font-bold">פעולות</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r._id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFA]'}>
              <td className="border border-[#999] px-3 py-1.5">{r['סוג פילטר']}</td>
              <td className="border border-[#999] px-3 py-1.5">{r['שם']}</td>
              <td className="border border-[#999] px-3 py-1.5" dir="ltr">{r['מק"ט']}</td>
              <td className="border border-[#999] px-3 py-1.5 text-center" dir="ltr">{r['כמות מלאי']}</td>
              <td className="border border-[#999] px-3 py-1.5 text-center" dir="ltr">{r['כמות מינימום']}</td>
              <td className="border border-[#999] px-3 py-1.5">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                  r._status === 'red'   ? 'bg-[#FECDD3] text-[#991B1B] border border-[#FCA5A5]' :
                  r._status === 'amber' ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]' :
                  r._status === 'green' ? 'bg-[#D1FAE5] text-[#065F46] border border-[#6EE7B7]' :
                                           'bg-[#F3F4F6] text-[#6B7280] border border-[#D1D5DB]'
                }`}>
                  {STOCK_STATUS_LABELS[r._status] ?? r._status}
                </span>
              </td>
              <td className="border border-[#999] px-2 py-1.5 text-center whitespace-nowrap">
                <div className="flex items-center justify-center gap-2">
                  <button onClick={() => setActiveItem(r)} className="text-blue-600 text-xs hover:underline whitespace-nowrap">
                    עדכן כמות / היסטוריה
                  </button>
                  <button onClick={() => setEditItem(r)} title="עריכה"
                    className="text-gray-400 hover:text-blue-600 leading-none" style={{fontSize: '11px'}}>
                    ✏️
                  </button>
                  <button onClick={() => handleDeleteItem(r)} title="מחק שורה"
                    className="text-gray-300 hover:text-red-500 text-base leading-none">
                    ×
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 && !stockCol.loading && (
            <tr><td colSpan={7} className="text-center py-4 text-gray-400">אין תוצאות</td></tr>
          )}
        </tbody>
      </table>
      </div>

      {activeItem && (
        <StockDialog
          item={activeItem}
          onClose={() => setActiveItem(null)}
          historyCol={historyCol}
          stockCol={stockCol}
        />
      )}

      {editItem && (
        <EditStockDialog
          item={editItem}
          stockCol={stockCol}
          onClose={updatedForm => {
            if (updatedForm && activeItem?._id === editItem._id) {
              setActiveItem(prev => prev ? { ...prev, ...updatedForm } : prev);
            }
            setEditItem(null);
          }}
        />
      )}

      {showAddDialog && (
        <AddStockDialog
          onClose={() => setShowAddDialog(false)}
          onSave={handleAddItem}
        />
      )}
    </div>
  );
}
