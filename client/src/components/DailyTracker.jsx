import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus, Minus, Users, Flame } from 'lucide-react';
import { WEEKLY_MENU, EXTRA_ITEMS } from '../data/messMenu';
import { calcDayTotal } from '../utils/reportHelpers';

const MEAL_META = [
  { key: 'breakfast', label: 'Breakfast (ناشتہ)' },
  { key: 'lunch', label: 'Lunch (دوپہر کا کھانا)' },
  { key: 'dinner', label: 'Dinner (رات کا کھانا)' },
];

const shiftDate = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

export default function DailyTracker({
  selectedDate,
  onDateChange,
  dayName,
  entry,
  logs = {},
  onChangeEntry,
}) {
  const menuForDay = WEEKLY_MENU[dayName] || WEEKLY_MENU.Monday;
  const totalUnits = calcDayTotal(entry);
  const yesterdayStr = shiftDate(selectedDate, -1);
  const yesterdayUnits = calcDayTotal(logs[yesterdayStr]);
  const combinedUnits = totalUnits + yesterdayUnits;

  const monthAvgUnits = useMemo(() => {
    const monthPrefix = selectedDate.slice(0, 7);
    const activeDates = Object.keys(logs).filter(
      (d) => d.startsWith(monthPrefix) && calcDayTotal(logs[d]) > 0
    );
    if (activeDates.length === 0) return 0;
    const sum = activeDates.reduce((acc, d) => acc + calcDayTotal(logs[d]), 0);
    return (sum / activeDates.length).toFixed(1);
  }, [logs, selectedDate]);

  const handleMealToggle = (mealKey, defaultUnits) => {
    onChangeEntry((prev) => {
      const meal = prev[mealKey];
      const nextEnabled = !meal.enabled;
      return {
        ...prev,
        [mealKey]: {
          ...meal,
          enabled: nextEnabled,
          units: nextEnabled && meal.units === 0 ? defaultUnits : meal.units,
        },
      };
    });
  };

  const adjustMealUnits = (mealKey, delta) => {
    onChangeEntry((prev) => {
      const meal = prev[mealKey];
      const nextUnits = Math.max(0, Number(meal.units || 0) + delta);
      return {
        ...prev,
        [mealKey]: {
          ...meal,
          enabled: nextUnits > 0 ? true : meal.enabled,
          units: nextUnits,
        },
      };
    });
  };

  const setDirectMealUnits = (mealKey, rawVal) => {
    const parsed = Math.max(0, Number(rawVal) || 0);
    onChangeEntry((prev) => ({
      ...prev,
      [mealKey]: {
        ...prev[mealKey],
        enabled: parsed > 0,
        units: parsed,
      },
    }));
  };

  const selectVariant = (mealKey, variant) => {
    onChangeEntry((prev) => ({
      ...prev,
      [mealKey]: {
        ...prev[mealKey],
        enabled: true,
        variant: variant.label,
        units: variant.units,
      },
    }));
  };

  const toggleHazri = (mealKey, defaultUnits = 0) => {
    onChangeEntry((prev) => {
      const meal = prev[mealKey];
      const nextHazri = meal.hazri === 2 ? 1 : 2;
      const baseUnits =
        Number(meal.units || 0) === 0 && nextHazri === 2
          ? Number(defaultUnits || 0)
          : Number(meal.units || 0);
      return {
        ...prev,
        [mealKey]: {
          ...meal,
          enabled: true,
          units: baseUnits,
          hazri: nextHazri,
        },
      };
    });
  };

  const adjustExtra = (unitVal, delta) => {
    onChangeEntry((prev) => {
      const currentQty = prev.extras?.[unitVal] || 0;
      const nextQty = Math.max(0, currentQty + delta);
      const nextExtras = { ...(prev.extras || {}) };
      if (nextQty === 0) {
        delete nextExtras[unitVal];
      } else {
        nextExtras[unitVal] = nextQty;
      }
      return { ...prev, extras: nextExtras };
    });
  };

  return (
    <div className="space-y-4">
      {/* Date Selector & Daily Total Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDateChange(shiftDate(selectedDate, -1))}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              className="text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg px-2.5 py-1"
            />
            <p className="text-xs text-slate-500 mt-0.5">
              {dayName} • <span className="font-medium">{menuForDay.ur}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onDateChange(shiftDate(selectedDate, 1))}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Yesterday ({yesterdayStr.slice(5)})
            </p>
            <p className="text-sm font-bold text-slate-700">{yesterdayUnits} u</p>
            <p className="text-[11px] font-semibold text-emerald-700">
              Combined: {combinedUnits} u • Avg: {monthAvgUnits}u/d
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-right">
            <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
              Day Total
            </p>
            <p className="text-xl font-bold text-emerald-800">{totalUnits} Units</p>
          </div>
        </div>
      </div>

      {/* 3 Meals Cards */}
      <div className="space-y-3">
        {MEAL_META.map(({ key, label }) => {
          const mealMenu = menuForDay[key];
          const mealState = entry[key];
          const isSecondHazri = mealState.hazri === 2;
          const baseUnits = Number(mealState.units || 0);
          const effectiveUnits = mealState.enabled
            ? (isSecondHazri ? baseUnits * 2 : baseUnits) + (isSecondHazri ? 10 : 0)
            : 0;

          return (
            <div
              key={key}
              className={`bg-white rounded-2xl border p-4 transition ${
                mealState.enabled ? 'border-emerald-300 shadow-xs' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-emerald-700 uppercase">
                    {label}
                  </span>
                  <h3 className="text-base font-bold text-slate-800 mt-0.5">
                    {mealMenu.name}
                  </h3>
                  {mealMenu.isOff && (
                    <span className="inline-block mt-1 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-medium">
                      Naagha (Off) — Default 0
                    </span>
                  )}
                  {mealMenu.isSurprise && (
                    <span className="inline-block mt-1 text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md font-medium">
                      Surprise — Units enter karein
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Meal Total</span>
                  <span className="text-base font-bold text-slate-900">
                    {effectiveUnits} u
                  </span>
                </div>
              </div>

              {/* Variants (e.g. Mangal Lunch, Budh/Juma Dinner) */}
              {mealMenu.variants && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {mealMenu.variants.map((v) => {
                    const active = mealState.variant === v.label;
                    return (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => selectVariant(key, v)}
                        className={`text-xs px-2.5 py-1 rounded-full border transition cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 font-medium'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {v.label} ({v.units})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Controls: Include Toggle, -/+ Units, Direct Input, 1st/2nd Hazri (2x + 10u) */}
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleMealToggle(key, mealMenu.defaultUnits)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mealState.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {mealState.enabled ? 'Included ✓' : 'Add Meal'}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustMealUnits(key, -5)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                    title="-5 Units"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="number"
                    min="0"
                    value={mealState.units}
                    onChange={(e) => setDirectMealUnits(key, e.target.value)}
                    className="w-16 text-center text-sm font-semibold border border-slate-200 rounded-lg py-1"
                  />

                  <button
                    type="button"
                    onClick={() => adjustMealUnits(key, 5)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                    title="+5 Units"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => toggleHazri(key, mealMenu.defaultUnits)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    isSecondHazri
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                  title="Second hazri doubles units and adds +10 extra"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isSecondHazri ? '2nd Hazri (2x + 10u)' : '1st Hazri'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Extra Add-ons Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-bold text-slate-800">Extra Items (Menu Rules)</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EXTRA_ITEMS.map((item) => {
            const qty = entry.extras?.[item.units] || 0;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-100 bg-slate-50/70"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800">{item.name}</p>
                  <p className="text-[11px] text-slate-500">+{item.units} units</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustExtra(item.units, -1)}
                    className="p-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => adjustExtra(item.units, 1)}
                    className="p-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <input
          type="text"
          placeholder="Optional note (e.g. Guest lunch, extra roti...)"
          value={entry.note || ''}
          onChange={(e) => onChangeEntry((prev) => ({ ...prev, note: e.target.value }))}
          className="mt-3 w-full text-xs border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500"
        />
      </div>
    </div>
  );
}
