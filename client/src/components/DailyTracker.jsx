import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus, Minus, Users, Flame, UtensilsCrossed } from 'lucide-react';
import { WEEKLY_MENU, EXTRA_ITEMS } from '../data/messMenu';
import { calcDayTotal, calcMealUnits, getDayName } from '../utils/reportHelpers';

const MEALS = [
  { key: 'breakfast', label: 'Breakfast (ناشتہ)' },
  { key: 'lunch', label: 'Lunch (دوپہر کا کھانا)' },
  { key: 'dinner', label: 'Dinner (رات کا کھانا)' },
];

const shiftDate = (dateStr, delta) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const getCarryover = (mealKey, menu, yMenu, entry, yEntry) => {
  const prevD = Number(yEntry?.dinner?.units || 0) || Number(yMenu?.dinner?.defaultUnits || 80);
  const prevL = Number(yEntry?.lunch?.units || 0) || Number(yMenu?.lunch?.defaultUnits || 120);
  const curL = Number(entry?.lunch?.units || 0) || Number(menu?.lunch?.defaultUnits || 120);
  const curB = Number(entry?.breakfast?.units || 0) || Number(menu?.breakfast?.defaultUnits || 60);

  if (mealKey === 'breakfast') {
    return [
      { label: `Kal Raat Ka Bacha (${yMenu?.dinner?.name || 'Dinner'})`, units: prevD },
      { label: `Kal Dopehr Ka Bacha (${yMenu?.lunch?.name || 'Lunch'})`, units: prevL },
    ];
  }
  if (mealKey === 'lunch') {
    return [
      ...(curB > 0 ? [{ label: `Subah Ka Bacha (${menu?.breakfast?.name || 'Breakfast'})`, units: curB }] : []),
      { label: `Kal Raat Ka Bacha (${yMenu?.dinner?.name || 'Dinner'})`, units: prevD },
    ];
  }
  return [
    { label: `Dopehr Ka Bacha (${menu?.lunch?.name || 'Lunch'})`, units: curL },
    ...(curB > 0 ? [{ label: `Subah Ka Bacha (${menu?.breakfast?.name || 'Breakfast'})`, units: curB }] : []),
  ];
};

export default function DailyTracker({ selectedDate, onDateChange, dayName, entry, logs = {}, onChangeEntry }) {
  const menuForDay = WEEKLY_MENU[dayName] || WEEKLY_MENU.Monday;
  const yesterdayStr = shiftDate(selectedDate, -1);
  const yesterdayMenu = WEEKLY_MENU[getDayName(yesterdayStr)] || WEEKLY_MENU.Sunday;
  const yesterdayEntry = logs[yesterdayStr];

  const totalUnits = calcDayTotal(entry);
  const yesterdayUnits = calcDayTotal(yesterdayEntry);

  const monthAvgUnits = useMemo(() => {
    const prefix = selectedDate.slice(0, 7);
    const active = Object.keys(logs).filter((d) => d.startsWith(prefix) && calcDayTotal(logs[d]) > 0);
    if (!active.length) return 0;
    return (active.reduce((sum, d) => sum + calcDayTotal(logs[d]), 0) / active.length).toFixed(1);
  }, [logs, selectedDate]);

  const updateMeal = (key, updater) => {
    onChangeEntry((prev) => {
      const cur = prev[key] || {};
      const next = typeof updater === 'function' ? updater(cur) : { ...cur, ...updater };
      return { ...prev, [key]: next };
    });
  };

  const adjustExtra = (unitVal, delta) => {
    onChangeEntry((prev) => {
      const nextQty = Math.max(0, (prev.extras?.[unitVal] || 0) + delta);
      const extras = { ...(prev.extras || {}) };
      if (nextQty === 0) delete extras[unitVal];
      else extras[unitVal] = nextQty;
      return { ...prev, extras };
    });
  };

  return (
    <div className="space-y-4">
      {/* Date & Totals Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onDateChange(shiftDate(selectedDate, -1))} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" aria-label="Previous day">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div>
            <input type="date" value={selectedDate} onChange={(e) => e.target.value && onDateChange(e.target.value)} className="text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg px-2.5 py-1" />
            <p className="text-xs text-slate-500 mt-0.5">{dayName} • <span className="font-medium">{menuForDay.ur}</span></p>
          </div>
          <button type="button" onClick={() => onDateChange(shiftDate(selectedDate, 1))} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" aria-label="Next day">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Yesterday ({yesterdayStr.slice(5)})</p>
            <p className="text-sm font-bold text-slate-700">{yesterdayUnits} u</p>
            <p className="text-[11px] font-semibold text-emerald-700">Combined: {totalUnits + yesterdayUnits} u • Avg: {monthAvgUnits}u/d</p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-right">
            <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Day Total</p>
            <p className="text-xl font-bold text-emerald-800">{totalUnits} Units</p>
          </div>
        </div>
      </div>

      {/* 3 Meals */}
      <div className="space-y-3">
        {MEALS.map(({ key, label }) => {
          const mealMenu = menuForDay[key];
          const m = entry[key] || {};
          const hazri = Math.min(3, Math.max(1, Number(m.hazri || 1)));
          const persons = Math.max(1, Number(m.persons || 1));
          const baseUnits = Number(m.units || 0);
          const carryover = getCarryover(key, menuForDay, yesterdayMenu, entry, yesterdayEntry);
          const hazriText = hazri === 1 ? '1st Hazri' : hazri === 2 ? '2nd Hazri (+10u)' : '3rd Hazri (+20u)';

          return (
            <div key={key} className={`bg-white rounded-2xl border p-4 transition ${m.enabled ? 'border-emerald-300 shadow-xs' : 'border-slate-200'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-emerald-700 uppercase">{label}</span>
                  <h3 className="text-base font-bold text-slate-800 mt-0.5">{m.variant || mealMenu.name}</h3>
                  {mealMenu.isOff && <span className="inline-block mt-1 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-medium">Naagha (Off) — Default 0</span>}
                  {mealMenu.isSurprise && <span className="inline-block mt-1 text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md font-medium">Surprise — Units enter karein</span>}
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Meal Total</span>
                  <span className="text-base font-bold text-slate-900">{calcMealUnits(m)} u</span>
                  {m.enabled && (
                    <span className="block text-[10px] text-slate-500">
                      {hazri === 1 ? `${baseUnits}u × ${persons}p` : `(${baseUnits}u × ${persons}p × ${hazri}) + ${(hazri - 1) * 10}u`}
                    </span>
                  )}
                </div>
              </div>

              {mealMenu.variants && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {mealMenu.variants.map((v) => (
                    <button key={v.label} type="button" onClick={() => updateMeal(key, { enabled: true, variant: v.label, units: v.units })} className={`text-xs px-2.5 py-1 rounded-full border transition cursor-pointer ${m.variant === v.label ? 'bg-emerald-600 text-white border-emerald-600 font-medium' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}>
                      {v.label} ({v.units})
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-0.5">
                  <UtensilsCrossed className="w-3 h-3 text-emerald-700" /><span>Bacha Khana:</span>
                </span>
                {carryover.map((opt) => (
                  <button key={opt.label} type="button" onClick={() => updateMeal(key, { enabled: true, variant: opt.label, units: opt.units })} className={`text-[11px] px-2 py-0.5 rounded-full border transition cursor-pointer ${m.variant === opt.label ? 'bg-sky-700 text-white border-sky-700 font-medium' : 'bg-sky-50/70 text-sky-800 border-sky-200 hover:bg-sky-100'}`}>
                    {opt.label} ({opt.units}u)
                  </button>
                ))}
                {m.variant && (
                  <button type="button" onClick={() => updateMeal(key, { variant: '', units: mealMenu.defaultUnits })} className="text-[11px] text-slate-400 hover:text-slate-600 px-1.5 cursor-pointer">
                    Reset Menu
                  </button>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button type="button" onClick={() => updateMeal(key, (cur) => ({ ...cur, enabled: !cur.enabled, persons: cur.persons || 1, hazri: cur.hazri || 1, units: !cur.enabled && Number(cur.units || 0) === 0 ? mealMenu.defaultUnits : Number(cur.units || 0) }))} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${m.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                  {m.enabled ? 'Included ✓' : 'Add Meal'}
                </button>

                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => updateMeal(key, (cur) => { const u = Math.max(0, Number(cur.units || 0) - 5); return { ...cur, enabled: u > 0 ? true : cur.enabled, units: u }; })} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" title="-5 Units">
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input type="number" min="0" value={m.units ?? 0} onChange={(e) => { const u = Math.max(0, Number(e.target.value) || 0); updateMeal(key, { enabled: u > 0, units: u }); }} className="w-16 text-center text-sm font-semibold border border-slate-200 rounded-lg py-1" />
                  <button type="button" onClick={() => updateMeal(key, (cur) => ({ ...cur, enabled: true, units: Math.max(0, Number(cur.units || 0) + 5) }))} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" title="+5 Units">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold ${persons > 1 ? 'bg-indigo-50 text-indigo-800 border-indigo-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`} title="Ek ID se kitne logon ka khana">
                  <button type="button" onClick={() => updateMeal(key, (cur) => ({ ...cur, persons: Math.max(1, Number(cur.persons || 1) - 1) }))} className="p-0.5 rounded hover:bg-white cursor-pointer"><Minus className="w-3 h-3" /></button>
                  <span className="px-1">{persons}x Log</span>
                  <button type="button" onClick={() => updateMeal(key, (cur) => ({ ...cur, enabled: true, units: Number(cur.units || 0) || mealMenu.defaultUnits, persons: Math.min(6, Number(cur.persons || 1) + 1) }))} className="p-0.5 rounded hover:bg-white cursor-pointer"><Plus className="w-3 h-3" /></button>
                </div>

                <button type="button" onClick={() => updateMeal(key, (cur) => { const nextH = (Math.min(3, Math.max(1, Number(cur.hazri || 1))) % 3) + 1; return { ...cur, enabled: true, units: Number(cur.units || 0) || mealMenu.defaultUnits, hazri: nextH }; })} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${hazri === 3 ? 'bg-rose-600 text-white border-rose-600' : hazri === 2 ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  <Users className="w-3.5 h-3.5" /><span>{hazriText}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Extras & Note */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-bold text-slate-800">Extra Items (Menu Rules)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EXTRA_ITEMS.map((item) => {
            const qty = entry.extras?.[item.units] || 0;
            return (
              <div key={item.id} className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-100 bg-slate-50/70">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{item.name}</p>
                  <p className="text-[11px] text-slate-500">+{item.units} units</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => adjustExtra(item.units, -1)} className="p-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"><Minus className="w-3 h-3" /></button>
                  <span className="w-6 text-center text-xs font-bold">{qty}</span>
                  <button type="button" onClick={() => adjustExtra(item.units, 1)} className="p-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"><Plus className="w-3 h-3" /></button>
                </div>
              </div>
            );
          })}
        </div>
        <input type="text" placeholder="Optional note (e.g. 2 roommates lunch, leftover dinner...)" value={entry.note || ''} onChange={(e) => onChangeEntry((prev) => ({ ...prev, note: e.target.value }))} className="mt-3 w-full text-xs border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500" />
      </div>
    </div>
  );
}
