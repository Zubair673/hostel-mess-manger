import React, { useState, useMemo, useEffect } from 'react';
import { Copy, Check, CheckCircle2, Clock, Calendar, ExternalLink, User, Plus, Trash2, Printer, FileText, X, RotateCcw } from 'lucide-react';
import { buildMonthlyReport } from '../utils/reportHelpers';

const SECOND_MEMBER_EXTRA_UNITS = 10;

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const buildBillText = ({ profile, report, billLabel, extraUnitsApplied = 0 }) =>
  [
    '========================================',
    profile?.hostel ? `${profile.hostel} — MESS BILL RECEIPT` : 'MESS BILL RECEIPT',
    '========================================',
    `Month         : ${report.monthKey}`,
    billLabel ? `Bill Type     : ${billLabel}` : null,
    profile?.name ? `Student Name  : ${profile.name}` : null,
    profile?.userId ? `Student ID    : ${profile.userId}` : null,
    profile?.hostel ? `Hostel        : ${profile.hostel}` : null,
    profile?.room ? `Room / Seat   : ${profile.room}` : null,
    `Units Basis   : ${report.isManualUnits ? 'Manual / Lump Sum' : 'Daily Logs'}`,
    `Total Units   : ${report.totalUnits} Units`,
    extraUnitsApplied ? `2nd Mem Bonus : +${extraUnitsApplied} Units` : null,
    `Per Unit Rate : Rs. ${report.rate || 0}`,
    report.fixedCharges ? `Fixed Charges : Rs. ${report.fixedCharges}` : null,
    '----------------------------------------',
    `TOTAL BILL    : Rs. ${report.totalBill.toLocaleString()}`,
    `Payment Status: ${report.isPaid ? 'PAID' : 'UNPAID'}`,
    '========================================',
  ].filter(Boolean).join('\n');

const getMonthExtraUnits = (monthKey, logs = {}, mode = 'combined') => {
  if (mode === 'm2') return 0;
  return Object.entries(logs).reduce((sum, [dateStr, dayLog]) => {
    if (!dateStr.startsWith(`${monthKey}-`)) return sum;
    return sum + (dayLog?.includeSecondMember ? SECOND_MEMBER_EXTRA_UNITS : 0);
  }, 0);
};

const applyExtraToReport = (baseReport, extraUnits, rateNum, fixedNum, allowManualOverride = true) => {
  if (!extraUnits || (allowManualOverride && baseReport.isManualUnits)) {
    return { ...baseReport, extraUnitsApplied: 0 };
  }
  const totalUnits = Number(baseReport.totalUnits || 0) + extraUnits;
  const totalBill = Math.round(totalUnits * rateNum + fixedNum);
  return {
    ...baseReport,
    totalUnits,
    totalBill,
    extraUnitsApplied: extraUnits,
  };
};

export default function ReportsView({
  logs,
  monthConfigs,
  userId = '',
  profile,
  activeMember = 'm1',
  onMemberChange,
  onUpdateProfile,
  onUpdateMonthConfig,
  onDeleteMonthConfig,
  onDeleteLog,
  onSelectDate,
}) {
  const currentMonth = getCurrentMonthKey();
  const normalizedUid = (userId || 'guest').trim().toLowerCase();
  const resolvedId = (profile?.userId || userId || '').toUpperCase();
  const resolvedName = profile?.name || '';
  const member2Name = profile?.member2Name || '';

  const dismissedKey = `hostel_mess_dismissed_gaps_v1_${normalizedUid}`;
  const [dismissedDates, setDismissedDates] = useState([]);
  const [member2Enabled, setMember2Enabled] = useState(false);

  const hasMember2 =
    member2Enabled ||
    activeMember === 'm2' ||
    Boolean(
      member2Name.trim() ||
        profile?.member2Hostel?.trim() ||
        profile?.member2Room?.trim()
    );

  const [billMode, setBillMode] = useState(() => (activeMember === 'm2' ? 'm2' : 'combined'));

  useEffect(() => {
    setBillMode(activeMember === 'm2' ? 'm2' : 'combined');
  }, [activeMember]);

  useEffect(() => {
    setSelectedDayEntry(null);
    setMember2Enabled(false);
    try {
      const parsed = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
      setDismissedDates(Array.isArray(parsed) ? parsed : []);
    } catch {
      setDismissedDates([]);
    }
  }, [dismissedKey]);

  const persistDismissed = (next) => {
    setDismissedDates(next);
    try {
      localStorage.setItem(dismissedKey, JSON.stringify(next));
    } catch {}
  };

  const activeMode = hasMember2 ? billMode : 'combined';
  const isM2View = activeMode === 'm2';

  const activeName = isM2View ? (profile?.member2Name || '') : (profile?.name || '');
  const activeHostel = isM2View ? (profile?.member2Hostel || '') : (profile?.hostel || '');
  const activeRoom = isM2View ? (profile?.member2Room || '') : (profile?.room || '');

  const billHeader = [activeHostel, activeName, resolvedId ? `ID: ${resolvedId}` : '', activeRoom].filter(Boolean).join(' • ');

  const availableMonths = useMemo(() => {
    const set = new Set([currentMonth, ...Object.keys(logs || {}).map((d) => d.slice(0, 7)), ...Object.keys(monthConfigs || {})]);
    return Array.from(set).sort().reverse();
  }, [logs, monthConfigs, currentMonth]);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [newMonthInput, setNewMonthInput] = useState('');
  const [selectedDayEntry, setSelectedDayEntry] = useState(null);
  const [copied, setCopied] = useState(false);

  const activeMonth = availableMonths.includes(selectedMonth) ? selectedMonth : currentMonth;
  const config = monthConfigs?.[activeMonth] || { rate: '', fixedCharges: '', manualUnits: '', isPaid: false };
  const rateNum = Number(config.rate || 0);
  const fixedNum = Number(config.fixedCharges || 0);

  const report = useMemo(() => {
    const base = buildMonthlyReport(activeMonth, logs || {}, config, activeMode, dismissedDates);
    const extra = getMonthExtraUnits(activeMonth, logs || {}, activeMode);
    return applyExtraToReport(base, extra, rateNum, fixedNum, true);
  }, [activeMonth, logs, config, activeMode, dismissedDates, rateNum, fixedNum]);

  const m1Report = useMemo(() => {
    const base = buildMonthlyReport(activeMonth, logs || {}, config, 'm1', dismissedDates);
    const extra = getMonthExtraUnits(activeMonth, logs || {}, 'm1');
    return applyExtraToReport(base, extra, rateNum, fixedNum, false);
  }, [activeMonth, logs, config, dismissedDates, rateNum, fixedNum]);

  const m2Report = useMemo(
    () => buildMonthlyReport(activeMonth, logs || {}, config, 'm2', dismissedDates),
    [activeMonth, logs, config, dismissedDates]
  );

  const otherMonths = useMemo(
    () =>
      availableMonths
        .filter((m) => m !== activeMonth)
        .map((m) => {
          const mCfg = monthConfigs?.[m] || {};
          const base = buildMonthlyReport(m, logs || {}, mCfg, activeMode, dismissedDates);
          const extra = getMonthExtraUnits(m, logs || {}, activeMode);
          return applyExtraToReport(base, extra, Number(mCfg.rate || 0), Number(mCfg.fixedCharges || 0), true);
        }),
    [availableMonths, activeMonth, logs, monthConfigs, activeMode, dismissedDates]
  );

  const monthDismissedCount = useMemo(() => dismissedDates.filter((d) => d.startsWith(`${activeMonth}-`)).length, [dismissedDates, activeMonth]);

  const handleSelectBillMode = (mode) => {
    setBillMode(mode);
    setSelectedDayEntry(null);
    if (mode === 'm1' || mode === 'm2') {
      onMemberChange?.(mode);
    }
  };

  const handleAddMonth = (e) => {
    e.preventDefault();
    const trimmed = newMonthInput.trim();
    if (!/^\d{4}-\d{2}$/.test(trimmed)) return;
    if (!monthConfigs?.[trimmed]) onUpdateMonthConfig(trimmed, { rate: '', fixedCharges: '', manualUnits: '', isPaid: false });
    setSelectedMonth(trimmed);
    setSelectedDayEntry(null);
    setNewMonthInput('');
  };

  const handleDeleteMonth = (monthKey) => {
    if (monthKey === currentMonth) return;
    const hasLogs = Object.keys(logs || {}).some((d) => d.startsWith(monthKey));
    const msg = hasLogs ? `Remove ${monthKey} bill config from archive? (Daily logs remain intact.)` : `Remove ${monthKey} from archive?`;
    if (!window.confirm(msg)) return;
    onDeleteMonthConfig?.(monthKey);
    if (selectedMonth === monthKey) {
      setSelectedMonth(currentMonth);
      setSelectedDayEntry(null);
    }
  };

  const handleDeleteGapDay = (e, dateStr) => {
    e.stopPropagation();
    persistDismissed(Array.from(new Set([...dismissedDates, dateStr])));
    onDeleteLog?.(dateStr);
    if (selectedDayEntry?.date === dateStr) setSelectedDayEntry(null);
  };

  const handleRestoreMonthGaps = () => {
    persistDismissed(dismissedDates.filter((d) => !d.startsWith(`${activeMonth}-`)));
  };

  const billLabel =
    activeMode === 'm1'
      ? `${resolvedName || 'Member 1'} Bill`
      : activeMode === 'm2'
      ? `${member2Name || 'Member 2'} Bill`
      : hasMember2
      ? 'Combined Bill'
      : '';

  const receiptProfile = {
    userId: resolvedId,
    name: activeName,
    hostel: activeHostel,
    room: activeRoom,
  };

  const handleCopyBill = async () => {
    try {
      await navigator.clipboard.writeText(
        buildBillText({ profile: receiptProfile, report, billLabel, extraUnitsApplied: report.extraUnitsApplied || 0 })
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadBillTxt = () => {
    const blob = new Blob(
      [buildBillText({ profile: receiptProfile, report, billLabel, extraUnitsApplied: report.extraUnitsApplied || 0 })],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mess-bill-${resolvedId || 'student'}-${activeMode}-${report.monthKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formulaText = `${report.totalUnits}u × Rs. ${report.rate || 0}${report.fixedCharges ? ` + Rs. ${report.fixedCharges}` : ''} = Rs. ${report.totalBill.toLocaleString()}`;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {isM2View ? `${member2Name || 'Member 2'} Label` : 'Student & Room Label'}
            </h3>
          </div>
          {!hasMember2 && (
            <button
              type="button"
              onClick={() => {
                setMember2Enabled(true);
                onUpdateProfile?.({ member2Name: 'Member 2', member2Hostel: '', member2Room: '' });
                handleSelectBillMode('m2');
              }}
              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              + Add Member
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            placeholder={isM2View ? 'Member 2 Name' : 'Member 1 Name'}
            value={isM2View ? (profile?.member2Name || '') : (profile?.name || '')}
            onChange={(e) => onUpdateProfile?.(isM2View ? { member2Name: e.target.value } : { name: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="text"
            placeholder={isM2View ? 'Member 2 Hostel' : 'Hostel Name / No'}
            value={isM2View ? (profile?.member2Hostel || '') : (profile?.hostel || '')}
            onChange={(e) => onUpdateProfile?.(isM2View ? { member2Hostel: e.target.value } : { hostel: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="text"
            placeholder={isM2View ? 'Member 2 Room / Seat' : 'Room / Seat (e.g. Room 63-A)'}
            value={isM2View ? (profile?.member2Room || '') : (profile?.room || '')}
            onChange={(e) => onUpdateProfile?.(isM2View ? { member2Room: e.target.value } : { room: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Select Month (Archive)</label>
              <div className="mt-1 flex items-center gap-1.5">
                <select value={activeMonth} onChange={(e) => { setSelectedMonth(e.target.value); setSelectedDayEntry(null); }} className="border border-slate-200 rounded-xl px-3 py-1.5 text-sm font-bold text-slate-800 bg-slate-50">
                  {availableMonths.map((m) => <option key={m} value={m}>{m} {m === currentMonth ? '(Current)' : ''}</option>)}
                </select>
                {activeMonth !== currentMonth && monthConfigs?.[activeMonth] && (
                  <button type="button" onClick={() => handleDeleteMonth(activeMonth)} className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer" title={`Remove ${activeMonth}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleAddMonth} className="flex items-end gap-1.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase">Add Month</label>
                <input type="month" value={newMonthInput} onChange={(e) => setNewMonthInput(e.target.value)} className="mt-1 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800" />
              </div>
              <button type="submit" className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer">
                <Plus className="w-3.5 h-3.5" /><span>Add</span>
              </button>
            </form>
          </div>

          <button type="button" onClick={() => onUpdateMonthConfig(activeMonth, { isPaid: !report.isPaid })} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${report.isPaid ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-300'}`}>
            {report.isPaid ? <><CheckCircle2 className="w-4 h-4" /><span>Bill Paid</span></> : <><Clock className="w-4 h-4" /><span>Unpaid</span></>}
          </button>
        </div>

        {hasMember2 && (
          <div className="grid grid-cols-3 gap-2 print:hidden">
            {[
              { id: 'combined', title: 'Combined Bill', sub: `Rs. ${(m1Report.totalBill + m2Report.totalBill).toLocaleString()}` },
              { id: 'm1', title: `${resolvedName || 'Member 1'} Bill`, sub: `${m1Report.totalUnits}u • Rs. ${m1Report.totalBill.toLocaleString()}` },
              { id: 'm2', title: `${member2Name || 'Member 2'} Bill`, sub: `${m2Report.totalUnits}u • Rs. ${m2Report.totalBill.toLocaleString()}` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectBillMode(item.id)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  activeMode === item.id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs font-bold truncate">{item.title}</span>
                <span className={`block text-[11px] font-semibold mt-0.5 ${activeMode === item.id ? 'text-emerald-100' : 'text-emerald-700'}`}>{item.sub}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-600">Total Units (Lump Sum)</label>
              {report.isManualUnits && (
                <button type="button" onClick={() => onUpdateMonthConfig(activeMonth, { manualUnits: '' })} className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer">
                  Auto ({report.dailyTotalUnits}u)
                </button>
              )}
            </div>
            <input type="number" min="0" disabled={activeMode !== 'combined'} placeholder={`Auto (${report.dailyTotalUnits}u)`} value={activeMode === 'combined' ? (config.manualUnits ?? '') : ''} onChange={(e) => onUpdateMonthConfig(activeMonth, { manualUnits: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold disabled:bg-slate-50 disabled:text-slate-400" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Per Unit Price (Rs.)</label>
            <input type="number" step="0.01" min="0" placeholder="e.g. 2.5" value={config.rate ?? ''} onChange={(e) => onUpdateMonthConfig(activeMonth, { rate: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Extra / Fixed Charges (Rs.)</label>
            <input type="number" min="0" placeholder="0" value={config.fixedCharges ?? ''} onChange={(e) => onUpdateMonthConfig(activeMonth, { fixedCharges: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold" />
          </div>
        </div>

        <div className="bg-emerald-700 text-white rounded-2xl p-4 space-y-2 print:bg-white print:text-slate-900 print:border print:border-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100 print:text-slate-600">
            <span>{billHeader}{billLabel ? ` • ${billLabel}` : ''}</span>
            <span>{activeMonth} • {report.isPaid ? 'PAID' : 'UNPAID'}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-xs text-emerald-100 print:text-slate-500">Total Units ({report.isManualUnits ? 'Manual' : 'Daily Sum'})</p>
              <p className="text-2xl font-bold">{report.totalUnits} Units</p>
              {report.extraUnitsApplied > 0 && (
                <p className="text-[11px] text-emerald-100 print:text-slate-600">Includes +{report.extraUnitsApplied}u (2nd member)</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs text-emerald-100 print:text-slate-500">Calculated Bill</p>
              <p className="text-2xl font-bold">Rs. {report.totalBill.toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[11px] text-emerald-100/90 border-t border-emerald-600/70 pt-2 print:text-slate-600 print:border-slate-200">
            Calculation: {formulaText}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 print:hidden">
          <button type="button" onClick={handleCopyBill} className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer">
            {copied ? <><Check className="w-4 h-4 text-emerald-600" /><span className="text-emerald-700">Bill Copied!</span></> : <><Copy className="w-4 h-4" /><span>Copy Bill</span></>}
          </button>
          <button type="button" onClick={handleDownloadBillTxt} className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer">
            <FileText className="w-4 h-4 text-emerald-700" /><span>Download .txt</span>
          </button>
          <button type="button" onClick={() => window.print()} className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer">
            <Printer className="w-4 h-4 text-slate-700" /><span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {otherMonths.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5 print:hidden">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Other Recorded Months (Click to Open)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {otherMonths.map((mItem) => (
              <div key={mItem.monthKey} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition">
                <button type="button" onClick={() => { setSelectedMonth(mItem.monthKey); setSelectedDayEntry(null); }} className="flex-1 flex items-center justify-between text-left cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">{mItem.monthKey}</span>
                    <span className="text-[11px] text-slate-500">{mItem.isPaid ? 'Paid' : 'Unpaid'}{mItem.isManualUnits ? ' • Manual' : ''}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 block">{mItem.totalUnits} u</span>
                    <span className="text-[11px] font-semibold text-slate-600">Rs. {mItem.totalBill.toLocaleString()}</span>
                  </div>
                </button>
                {mItem.monthKey !== currentMonth && monthConfigs?.[mItem.monthKey] && (
                  <button type="button" onClick={() => handleDeleteMonth(mItem.monthKey)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer" title={`Remove ${mItem.monthKey}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedDayEntry && (
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 space-y-2.5 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-800">{selectedDayEntry.date} ({selectedDayEntry.day})</h4>
              <p className="text-xs text-slate-500">Total: <b className="text-emerald-800">{selectedDayEntry.units} Units</b></p>
            </div>
            <button type="button" onClick={() => onSelectDate(selectedDayEntry.date)} className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-800 transition cursor-pointer">
              <span>Edit Day</span><ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {['breakfast', 'lunch', 'dinner', 'extras'].map((k) => (
              <div key={k} className="bg-white rounded-xl p-2.5 border border-emerald-100">
                <span className="text-slate-500 block capitalize">{k}</span>
                <span className="font-bold text-slate-800">{selectedDayEntry.breakdown?.[k] ?? 0} u</span>
              </div>
            ))}
          </div>
          {selectedDayEntry.detail?.note && (
            <p className="text-xs text-slate-600 bg-white/80 rounded-lg px-3 py-1.5 border border-emerald-100">
              <b>Note:</b> {selectedDayEntry.detail.note}
            </p>
          )}
        </div>
      )}

      <div className="space-y-3 print:hidden">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-slate-700">Weekly Breakdown ({activeMonth})</h3>
          {monthDismissedCount > 0 && (
            <button type="button" onClick={handleRestoreMonthGaps} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore {monthDismissedCount} hidden gap{monthDismissedCount === 1 ? '' : 's'}</span>
            </button>
          )}
        </div>
        {Object.entries(report.weeks || {}).map(([weekTitle, weekData]) => (
          <div key={weekTitle} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-800">{weekTitle}</h4>
                <p className="text-xs text-slate-500">{weekData.days} active day{weekData.days === 1 ? '' : 's'}</p>
              </div>
              <span className="text-base font-bold text-emerald-700">{weekData.units} Units</span>
            </div>
            {weekData.entries?.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                {weekData.entries.map((item) => {
                  const active = selectedDayEntry?.date === item.date;
                  const isGap = item.units === 0;
                  return (
                    <div
                      key={item.date}
                      className={`inline-flex items-center gap-1 text-xs rounded-lg border transition ${
                        active ? 'bg-emerald-700 text-white border-emerald-700 font-semibold' : isGap ? 'bg-amber-50/70 text-slate-700 border-amber-200 hover:bg-amber-50' : 'bg-slate-100 text-slate-800 border-transparent hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                    >
                      <button type="button" onClick={() => setSelectedDayEntry(active ? null : item)} className="inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer">
                        <Calendar className="w-3 h-3 opacity-70" />
                        <span className="font-medium">{item.date.slice(8)}:</span>
                        <span className="font-bold">{item.units}u</span>
                        {isGap && <span className="ml-0.5 text-[10px] font-semibold px-1 py-0.5 rounded bg-amber-100 text-amber-800">Gap</span>}
                      </button>
                      {isGap && onDeleteLog && (
                        <button type="button" onClick={(e) => handleDeleteGapDay(e, item.date)} className="pr-1.5 py-1 text-amber-700 hover:text-rose-600 cursor-pointer" title={`Delete ${item.date} gap`} aria-label={`Delete ${item.date} gap`}>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
