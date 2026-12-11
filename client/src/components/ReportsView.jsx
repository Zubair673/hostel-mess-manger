import React, { useMemo, useState, useRef } from 'react';
import { Printer, Download, Upload, Trash2, CheckCircle2, Clock, User } from 'lucide-react';
import {
  getWeekDays,
  getMonthDays,
  calculateDayUnits,
  formatMonthLabel,
  getDayName,
} from '../utils/reportHelpers';

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export default function ReportsView({
  logs = {},
  monthConfigs = {},
  userId = '',
  profile = {},
  onUpdateProfile,
  onUpdateMonthConfig,
  onDeleteMonthConfig,
  onImportData,
  onSelectDate,
}) {
  const [periodMode, setPeriodMode] = useState('weekly');
  const [refDate, setRefDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());
  const [importStatus, setImportStatus] = useState('');

  const fileInputRef = useRef(null);

  const displayName = profile.name || (userId ? userId.toUpperCase() : 'Student');
  const displayId = profile.userId || (userId ? userId.toUpperCase() : '');
  const displayHostel = profile.hostel || 'Hostel 1–6';
  const displayRoom = profile.room || '';

  const currentMonthCfg = monthConfigs[selectedMonth] || {
    rate: '',
    fixedCharges: '',
    manualUnits: '',
    isPaid: false,
  };

  const activeDays = useMemo(() => {
    if (periodMode === 'weekly') {
      return getWeekDays(refDate);
    }
    const [y, m] = selectedMonth.split('-').map(Number);
    return getMonthDays(y, m);
  }, [periodMode, refDate, selectedMonth]);

  const rows = useMemo(() => {
    return activeDays.map((dateStr) => {
      const dayName = getDayName(dateStr);
      const entry = logs[dateStr] || null;
      const calc = entry ? calculateDayUnits(entry, dayName) : { totalUnits: 0, hazriCount: 0 };
      return {
        dateStr,
        dayName,
        totalUnits: calc.totalUnits,
        hazriCount: calc.hazriCount,
        hasEntry: Boolean(entry),
      };
    });
  }, [activeDays, logs]);

  const computedUnits = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.totalUnits) || 0), 0),
    [rows]
  );

  const totalHazri = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.hazriCount) || 0), 0),
    [rows]
  );

  const effectiveUnits =
    periodMode === 'monthly' && currentMonthCfg.manualUnits !== '' && currentMonthCfg.manualUnits != null
      ? Number(currentMonthCfg.manualUnits) || 0
      : computedUnits;

  const rateNum = Number(currentMonthCfg.rate) || 0;
  const fixedNum = Number(currentMonthCfg.fixedCharges) || 0;
  const variableBill = effectiveUnits * rateNum;
  const totalBill = variableBill + fixedNum;

  const handlePrint = () => {
    window.print();
  };

  const handleExportJson = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      userId: displayId,
      profile: {
        userId: displayId,
        name: displayName,
        hostel: displayHostel,
        room: displayRoom,
      },
      logs,
      monthConfigs,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hostel-mess-${displayId || 'report'}-${selectedMonth}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const ok = onImportData?.(parsed);
        setImportStatus(ok ? 'Data imported & synced!' : 'Invalid JSON file.');
      } catch {
        setImportStatus('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const configuredMonths = Object.keys(monthConfigs).sort().reverse();

  return (
    <div className="space-y-4">
      {/* Student / Login Identity Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 print:hidden">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-slate-900">{displayName}</span>
                {displayId && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-xs font-semibold">
                    ID: {displayId}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {displayHostel}
                {displayRoom ? ` • Room/Tag: ${displayRoom}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Save PDF / Print</span>
            </button>
          </div>
        </div>

        {/* Editable Name & Room */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3.5 pt-3.5 border-t border-slate-100 print:hidden">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Student Name
            </label>
            <input
              type="text"
              value={profile.name || ''}
              onChange={(e) => onUpdateProfile?.({ name: e.target.value })}
              placeholder="Enter student name"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Hostel
            </label>
            <input
              type="text"
              value={profile.hostel || 'Hostel 1–6'}
              onChange={(e) => onUpdateProfile?.({ hostel: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Room / Note
            </label>
            <input
              type="text"
              value={profile.room || ''}
              onChange={(e) => onUpdateProfile?.({ room: e.target.value })}
              placeholder="e.g. Room 63 Seat A"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* Period Mode Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPeriodMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                periodMode === 'weekly'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Weekly Report
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                periodMode === 'monthly'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Bill
            </button>
          </div>

          {periodMode === 'weekly' ? (
            <input
              type="date"
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
            />
          )}
        </div>

        {/* Monthly Rate & Bill Config */}
        {periodMode === 'monthly' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Unit Rate (Rs)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={currentMonthCfg.rate}
                onChange={(e) => onUpdateMonthConfig?.(selectedMonth, { rate: e.target.value })}
                placeholder="0"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Fixed Charges (Rs)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={currentMonthCfg.fixedCharges}
                onChange={(e) =>
                  onUpdateMonthConfig?.(selectedMonth, { fixedCharges: e.target.value })
                }
                placeholder="0"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Override Units
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={currentMonthCfg.manualUnits}
                onChange={(e) =>
                  onUpdateMonthConfig?.(selectedMonth, { manualUnits: e.target.value })
                }
                placeholder={`${computedUnits} (auto)`}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  onUpdateMonthConfig?.(selectedMonth, { isPaid: !currentMonthCfg.isPaid })
                }
                className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  currentMonthCfg.isPaid
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                }`}
              >
                {currentMonthCfg.isPaid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Paid</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Unpaid</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            {periodMode === 'monthly' ? formatMonthLabel(selectedMonth) : 'Selected Week'}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{effectiveUnits} u</div>
          <div className="text-[11px] text-slate-500">Total Hazri: {totalHazri}</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Meal Units Cost</div>
          <div className="text-xl font-bold text-emerald-700 mt-0.5">
            Rs {variableBill.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500">Rate: Rs {rateNum || 0}/u</div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white rounded-xl border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Total Payable Bill</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            Rs {totalBill.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500">Fixed: Rs {fixedNum || 0}</div>
        </div>
      </div>

      {/* Day-by-Day Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            {periodMode === 'monthly'
              ? `${formatMonthLabel(selectedMonth)} — Daily Breakdown (${displayName}${
                  displayId ? ` • ${displayId}` : ''
                })`
              : `Weekly Breakdown — ${displayName}${displayId ? ` • ${displayId}` : ''}`}
          </h3>
          <span className="text-xs font-semibold text-emerald-700">{effectiveUnits} Units</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Day</th>
                <th className="py-2.5 px-3 font-semibold">Hazri</th>
                <th className="py-2.5 px-3 font-semibold text-right">Units</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr
                  key={r.dateStr}
                  onClick={() => onSelectDate?.(r.dateStr)}
                  className="hover:bg-emerald-50/40 cursor-pointer"
                >
                  <td className="py-2 px-3 font-mono text-slate-700">{r.dateStr}</td>
                  <td className="py-2 px-3 text-slate-700">{r.dayName}</td>
                  <td className="py-2 px-3 text-slate-600">{r.hazriCount}</td>
                  <td className="py-2 px-3 text-right font-semibold text-slate-900">
                    {r.totalUnits} u
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Saved Months List */}
      {configuredMonths.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 print:hidden">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Saved Month Configurations
          </h3>
          <div className="space-y-2">
            {configuredMonths.map((mKey) => {
              const cfg = monthConfigs[mKey] || {};
              return (
                <div
                  key={mKey}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">{formatMonthLabel(mKey)}</span>
                    <span className="text-slate-500 ml-2">
                      Rate: Rs {cfg.rate || 0} • Fixed: Rs {cfg.fixedCharges || 0} •{' '}
                      {cfg.isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPeriodMode('monthly');
                        setSelectedMonth(mKey);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMonthConfig?.(mKey)}
                      aria-label={`Delete ${mKey}`}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Backup Export / Import */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="text-xs text-slate-600">
          Backup & Restore ({displayId ? `ID: ${displayId}` : 'Current Account'})
          {importStatus && (
            <span className="ml-2 font-semibold text-emerald-700">{importStatus}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
