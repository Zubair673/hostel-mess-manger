import React, { useState, useMemo } from 'react';
import {
  Copy,
  Check,
  CheckCircle2,
  Clock,
  Calendar,
  Download,
  Upload,
  ExternalLink,
  User,
  Plus,
  Trash2,
  Printer,
  FileText,
} from 'lucide-react';
import { buildMonthlyReport } from '../utils/reportHelpers';

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const buildBillText = ({ profile, report }) => {
  const studentId = profile?.userId || '';
  const lines = [
    '========================================',
    `${profile?.hostel || 'Hostel 1-6'} — MESS BILL RECEIPT`,
    '========================================',
    `Month         : ${report.monthKey}`,
    profile?.name ? `Student Name  : ${profile.name}` : null,
    studentId ? `Student ID    : ${studentId}` : null,
    profile?.room ? `Room / Seat   : ${profile.room}` : null,
    `Units Basis   : ${report.isManualUnits ? 'Manual / Lump Sum' : 'Daily Logs'}`,
    `Total Units   : ${report.totalUnits} Units`,
    `Per Unit Rate : Rs. ${report.rate || 0}`,
    report.fixedCharges ? `Fixed Charges : Rs. ${report.fixedCharges}` : null,
    '----------------------------------------',
    `TOTAL BILL    : Rs. ${report.totalBill.toLocaleString()}`,
    `Payment Status: ${report.isPaid ? 'PAID' : 'UNPAID'}`,
    '========================================',
  ];
  return lines.filter(Boolean).join('\n');
};

export default function ReportsView({
  logs,
  monthConfigs,
  userId = '',
  profile,
  onUpdateProfile,
  onUpdateMonthConfig,
  onDeleteMonthConfig,
  onImportData,
  onSelectDate,
}) {
  const currentMonth = getCurrentMonthKey();

  const resolvedId = (profile?.userId || userId || '').toUpperCase();
  const resolvedName = profile?.name || resolvedId || 'Student';
  const resolvedHostel = profile?.hostel || 'Hostel 1–6';
  const resolvedRoom = profile?.room || '';

  const availableMonths = useMemo(() => {
    const set = new Set([
      currentMonth,
      ...Object.keys(logs || {}).map((d) => d.slice(0, 7)),
      ...Object.keys(monthConfigs || {}),
    ]);
    return Array.from(set).sort().reverse();
  }, [logs, monthConfigs, currentMonth]);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [newMonthInput, setNewMonthInput] = useState('');
  const [selectedDayEntry, setSelectedDayEntry] = useState(null);
  const [copied, setCopied] = useState(false);

  const activeMonth = availableMonths.includes(selectedMonth)
    ? selectedMonth
    : currentMonth;

  const config = monthConfigs?.[activeMonth] || {
    rate: '',
    fixedCharges: '',
    manualUnits: '',
    isPaid: false,
  };

  const report = useMemo(
    () => buildMonthlyReport(activeMonth, logs || {}, config),
    [activeMonth, logs, config]
  );

  const previousMonthsSummary = useMemo(() => {
    return availableMonths
      .filter((m) => m !== activeMonth)
      .map((m) =>
        buildMonthlyReport(
          m,
          logs || {},
          monthConfigs?.[m] || { rate: 0, fixedCharges: 0, isPaid: false }
        )
      );
  }, [availableMonths, activeMonth, logs, monthConfigs]);

  const handleAddMonth = (e) => {
    e.preventDefault();
    const trimmed = newMonthInput.trim();
    if (!/^\d{4}-\d{2}$/.test(trimmed)) return;

    if (!monthConfigs?.[trimmed]) {
      onUpdateMonthConfig(trimmed, {
        rate: '',
        fixedCharges: '',
        manualUnits: '',
        isPaid: false,
      });
    }
    setSelectedMonth(trimmed);
    setSelectedDayEntry(null);
    setNewMonthInput('');
  };

  const handleDeleteMonth = (monthKey) => {
    if (monthKey === currentMonth) return;
    const hasLogs = Object.keys(logs || {}).some((d) => d.startsWith(monthKey));
    const msg = hasLogs
      ? `Remove ${monthKey} bill config from archive? (Daily logs for ${monthKey} will remain intact.)`
      : `Remove ${monthKey} from archive?`;
    if (!window.confirm(msg)) return;

    onDeleteMonthConfig?.(monthKey);
    if (selectedMonth === monthKey) {
      setSelectedMonth(currentMonth);
      setSelectedDayEntry(null);
    }
  };

  const handleCopyBill = async () => {
    const billText = buildBillText({
      profile: { ...profile, userId: resolvedId, name: resolvedName, hostel: resolvedHostel, room: resolvedRoom },
      report,
    });
    try {
      await navigator.clipboard.writeText(billText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadBillTxt = () => {
    const billText = buildBillText({
      profile: { ...profile, userId: resolvedId, name: resolvedName, hostel: resolvedHostel, room: resolvedRoom },
      report,
    });
    const blob = new Blob([billText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mess-bill-${resolvedId || 'student'}-${report.monthKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintBill = () => {
    window.print();
  };

  const handleExportJson = () => {
    const backupData = {
      app: 'hostel-mess-pwa',
      exportedAt: new Date().toISOString(),
      userId: resolvedId,
      profile: {
        userId: resolvedId,
        name: resolvedName,
        hostel: resolvedHostel,
        room: resolvedRoom,
      },
      logs,
      monthConfigs,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mess-backup-${resolvedId || 'student'}-${activeMonth}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const ok = onImportData?.(parsed);
        alert(ok ? 'Backup successfully restored!' : 'Invalid backup file.');
      } catch {
        alert('Could not read JSON backup file.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const formulaText = `${report.totalUnits}u × Rs. ${report.rate || 0}${
    report.fixedCharges ? ` + Rs. ${report.fixedCharges}` : ''
  } = Rs. ${report.totalBill.toLocaleString()}`;

  return (
    <div className="space-y-4">
      {/* Hostel / Room Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <User className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Student & Room Label
            </h3>
            {resolvedId && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px] font-semibold">
                ID: {resolvedId}
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-slate-700">
            {resolvedName}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            placeholder="Student Name"
            value={profile?.name || ''}
            onChange={(e) => onUpdateProfile?.({ name: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="Hostel (e.g. Hostel 1–6)"
            value={profile?.hostel || ''}
            onChange={(e) => onUpdateProfile?.({ hostel: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="Room / Seat (e.g. Room 63-A)"
            value={profile?.room || ''}
            onChange={(e) => onUpdateProfile?.({ room: e.target.value })}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
          />
        </div>
      </div>

      {/* Month Switcher, Add Month & Bill Calculator */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">
                Select Month (Archive)
              </label>
              <div className="mt-1 flex items-center gap-1.5">
                <select
                  value={activeMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setSelectedDayEntry(null);
                  }}
                  className="border border-slate-200 rounded-xl px-3 py-1.5 text-sm font-bold text-slate-800 bg-slate-50"
                >
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {m} {m === currentMonth ? '(Current)' : ''}
                    </option>
                  ))}
                </select>

                {activeMonth !== currentMonth && monthConfigs?.[activeMonth] && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMonth(activeMonth)}
                    className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title={`Remove ${activeMonth}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleAddMonth} className="flex items-end gap-1.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase">
                  Add Month
                </label>
                <input
                  type="month"
                  value={newMonthInput}
                  onChange={(e) => setNewMonthInput(e.target.value)}
                  className="mt-1 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateMonthConfig(activeMonth, { isPaid: !report.isPaid })
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              report.isPaid
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
          >
            {report.isPaid ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Bill Paid</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4" />
                <span>Unpaid</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-600">
                Total Units (Lump Sum)
              </label>
              {report.isManualUnits && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMonthConfig(activeMonth, { manualUnits: '' })
                  }
                  className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Auto ({report.dailyTotalUnits}u)
                </button>
              )}
            </div>
            <input
              type="number"
              min="0"
              placeholder={`Auto (${report.dailyTotalUnits}u)`}
              value={config.manualUnits ?? ''}
              onChange={(e) =>
                onUpdateMonthConfig(activeMonth, { manualUnits: e.target.value })
              }
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Per Unit Price (Rs.)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g. 2.5"
              value={config.rate}
              onChange={(e) =>
                onUpdateMonthConfig(activeMonth, { rate: e.target.value })
              }
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Extra / Fixed Charges (Rs. - Optional)
            </label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={config.fixedCharges}
              onChange={(e) =>
                onUpdateMonthConfig(activeMonth, { fixedCharges: e.target.value })
              }
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        {/* Bill Summary Slip */}
        <div className="bg-emerald-700 text-white rounded-2xl p-4 space-y-2 print:bg-white print:text-slate-900 print:border print:border-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100 print:text-slate-600">
            <span>
              {resolvedHostel}
              {resolvedName ? ` • ${resolvedName}` : ''}
              {resolvedId ? ` • ID: ${resolvedId}` : ''}
              {resolvedRoom ? ` • ${resolvedRoom}` : ''}
            </span>
            <span>
              {activeMonth} • {report.isPaid ? 'PAID' : 'UNPAID'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-xs text-emerald-100 print:text-slate-500">
                Total Units ({report.isManualUnits ? 'Manual' : 'Daily Sum'})
              </p>
              <p className="text-2xl font-bold">{report.totalUnits} Units</p>
            </div>

            <div className="text-right">
              <p className="text-xs text-emerald-100 print:text-slate-500">
                Calculated Bill
              </p>
              <p className="text-2xl font-bold">
                Rs. {report.totalBill.toLocaleString()}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-emerald-100/90 border-t border-emerald-600/70 pt-2 print:text-slate-600 print:border-slate-200">
            Calculation: {formulaText}
          </p>
        </div>

        {/* Readable Bill Export Actions */}
        <div className="space-y-2 print:hidden">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Export Readable Bill
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopyBill}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Bill Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Bill</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadBillTxt}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-emerald-700" />
              <span>Download .txt</span>
            </button>

            <button
              type="button"
              onClick={handlePrintBill}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-700" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Separate Raw JSON Backup / Restore */}
        <div className="pt-2 border-t border-slate-100 space-y-2 print:hidden">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Data Backup & Restore (Raw JSON)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup JSON</span>
            </button>

            <label className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Restore JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Previous Months Overview */}
      {previousMonthsSummary.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5 print:hidden">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Other Recorded Months (Click to Open)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {previousMonthsSummary.map((mItem) => (
              <div
                key={mItem.monthKey}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMonth(mItem.monthKey);
                    setSelectedDayEntry(null);
                  }}
                  className="flex-1 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      {mItem.monthKey}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {mItem.isPaid ? 'Paid' : 'Unpaid'}
                      {mItem.isManualUnits ? ' • Manual' : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 block">
                      {mItem.totalUnits} u
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      Rs. {mItem.totalBill.toLocaleString()}
                    </span>
                  </div>
                </button>

                {mItem.monthKey !== currentMonth && monthConfigs?.[mItem.monthKey] && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMonth(mItem.monthKey)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title={`Remove ${mItem.monthKey}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Day Breakdown Card */}
      {selectedDayEntry && (
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 space-y-2.5 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-800">
                {selectedDayEntry.date} ({selectedDayEntry.day})
              </h4>
              <p className="text-xs text-slate-500">
                Total:{' '}
                <b className="text-emerald-800">{selectedDayEntry.units} Units</b>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectDate(selectedDayEntry.date)}
              className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-800 transition cursor-pointer"
            >
              <span>Edit Day</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <span className="text-slate-500 block">Breakfast</span>
              <span className="font-bold text-slate-800">
                {selectedDayEntry.breakdown?.breakfast ?? 0} u
              </span>
            </div>
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <span className="text-slate-500 block">Lunch</span>
              <span className="font-bold text-slate-800">
                {selectedDayEntry.breakdown?.lunch ?? 0} u
              </span>
            </div>
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <span className="text-slate-500 block">Dinner</span>
              <span className="font-bold text-slate-800">
                {selectedDayEntry.breakdown?.dinner ?? 0} u
              </span>
            </div>
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <span className="text-slate-500 block">Extras</span>
              <span className="font-bold text-slate-800">
                {selectedDayEntry.breakdown?.extras ?? 0} u
              </span>
            </div>
          </div>

          {selectedDayEntry.detail?.note && (
            <p className="text-xs text-slate-600 bg-white/80 rounded-lg px-3 py-1.5 border border-emerald-100">
              <b>Note:</b> {selectedDayEntry.detail.note}
            </p>
          )}
        </div>
      )}

      {/* Weekly Breakdown */}
      <div className="space-y-3 print:hidden">
        <h3 className="text-sm font-bold text-slate-700 px-1">
          Weekly Breakdown ({activeMonth})
        </h3>

        {Object.entries(report.weeks || {}).map(([weekTitle, weekData]) => (
          <div
            key={weekTitle}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-800">{weekTitle}</h4>
                <p className="text-xs text-slate-500">
                  {weekData.days} active day{weekData.days === 1 ? '' : 's'}
                </p>
              </div>
              <span className="text-base font-bold text-emerald-700">
                {weekData.units} Units
              </span>
            </div>

            {weekData.entries?.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                {weekData.entries.map((item) => {
                  const isSelected = selectedDayEntry?.date === item.date;
                  return (
                    <button
                      key={item.date}
                      type="button"
                      onClick={() =>
                        setSelectedDayEntry(isSelected ? null : item)
                      }
                      className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg transition cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-700 text-white font-semibold'
                          : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                      title="Click to see meal-wise breakdown"
                    >
                      <Calendar className="w-3 h-3 opacity-70" />
                      <span className="font-medium">{item.date.slice(8)}:</span>
                      <span className="font-bold">{item.units}u</span>
                    </button>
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
