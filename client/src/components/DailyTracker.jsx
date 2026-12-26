import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, Minus, Users, Flame, UserPlus, Trash2, Clock } from 'lucide-react';
import { WEEKLY_MENU, EXTRA_ITEMS } from '../data/messMenu';
import { calcDayTotal, calcMealUnits, calcSingleMemberDay, getDayName } from '../utils/reportHelpers';

const MEALS = [
  { key: 'breakfast', label: 'Breakfast (ناشتہ)' },
  { key: 'lunch', label: 'Lunch (دوپہر کا کھانا)' },
  { key: 'dinner', label: 'Dinner (رات کا کھانا)' },
];

const SECOND_MEMBER_EXTRA_UNITS = 10;

const getMealWindow = (dayName, mealKey) => {
  const isWeekend = dayName === 'Saturday' || dayName === 'Sunday';
  if (mealKey === 'breakfast') {
    if (isWeekend) return null;
    return { startMin: 7 * 60, endMin: 9 * 60, text: '07:00–09:00' };
  }
  if (mealKey === 'lunch') {
    if (dayName === 'Friday' || isWeekend) {
      return { startMin: 11 * 60, endMin: 13 * 60, text: '11:00–13:00' };
    }
    return { startMin: 12 * 60, endMin: 14 * 60, text: '12:00–14:00' };
  }
  return { startMin: 18 * 60, endMin: 20 * 60, text: '18:00–20:00' };
};

const shiftDate = (dateStr, delta) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const getTodayLocalStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const buildAllDishes = () => {
  const map = new Map();
  const add = (name, units, tag = '') => {
    const clean = name.trim();
    if (!clean || units <= 0) return;
    const key = clean.toLowerCase();
    if (!map.has(key)) map.set(key, { name: clean, units, tag });
  };
  Object.entries(WEEKLY_MENU).forEach(([day, menu]) => {
    ['breakfast', 'lunch', 'dinner'].forEach((mealKey) => {
      const m = menu[mealKey];
      if (!m || m.isOff) return;
      if (m.variants) m.variants.forEach((v) => add(v.label, v.units, day.slice(0, 3)));
      else if (m.defaultUnits > 0) add(m.name, m.defaultUnits, day.slice(0, 3));
    });
  });
  EXTRA_ITEMS.forEach((item) => add(item.name, item.units, 'Extra'));
  return Array.from(map.values());
};

const ALL_DISHES = buildAllDishes();

const detectUnits = (rawText, dynamicItems) => {
  const q = String(rawText || '').toLowerCase().trim();
  if (!q) return null;
  const pool = [...dynamicItems, ...ALL_DISHES].sort((a, b) => b.name.length - a.name.length);
  const exact = pool.find((item) => item.name.toLowerCase() === q);
  if (exact) return exact.units;
  const partial = pool.find((item) => {
    const target = item.name.toLowerCase();
    return target.includes(q) || q.includes(target);
  });
  return partial ? partial.units : null;
};

const emptyMemberSlice = (menu) => ({
  breakfast: { enabled: false, units: menu.breakfast.isOff ? 0 : menu.breakfast.defaultUnits, hazri: 1, variant: '' },
  lunch: { enabled: false, units: menu.lunch.variants ? menu.lunch.variants[0].units : menu.lunch.defaultUnits, hazri: 1, variant: '' },
  dinner: { enabled: false, units: menu.dinner.variants ? menu.dinner.variants[0].units : menu.dinner.defaultUnits, hazri: 1, variant: '' },
  extras: {},
  note: '',
});

const hasAnyMealActivity = (logObj) => {
  if (!logObj) return false;
  if (calcSingleMemberDay(logObj) > 0) return true;
  return ['breakfast', 'lunch', 'dinner'].some((k) => Boolean(logObj?.[k]?.enabled));
};

export default function DailyTracker({
  selectedDate,
  onDateChange,
  dayName,
  entry,
  logs = {},
  profile,
  activeMember = 'm1',
  onMemberChange,
  onUpdateProfile,
  onChangeEntry,
}) {
  const [focusedMeal, setFocusedMeal] = useState(null);
  const [member2Enabled, setMember2Enabled] = useState(false);
  const [member2Dismissed, setMember2Dismissed] = useState(false);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  const seededDatesRef = useRef(new Set());

  useEffect(() => {
    const id = setInterval(() => {
      const n = new Date();
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
    }, 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setMember2Dismissed(false);
    seededDatesRef.current.clear();
  }, [profile?.userId]);

  const menuForDay = WEEKLY_MENU[dayName] || WEEKLY_MENU.Monday;
  const yesterdayStr = shiftDate(selectedDate, -1);
  const yesterdayMenu = WEEKLY_MENU[getDayName(yesterdayStr)] || WEEKLY_MENU.Sunday;
  const yesterdayEntry = logs[yesterdayStr];

  const isToday = selectedDate === getTodayLocalStr();
  const isWeekend = dayName === 'Saturday' || dayName === 'Sunday';

  const hasMember2 =
    !member2Dismissed &&
    (member2Enabled ||
      activeMember === 'm2' ||
      Boolean(
        profile?.member2Name?.trim() ||
          profile?.member2Hostel?.trim() ||
          profile?.member2Room?.trim()
      ));
  const m1Name = profile?.name?.trim() || 'Member 1';
  const m2Name = profile?.member2Name?.trim() || 'Member 2';

  // Auto-default +10 extra units flag ONLY for new/un-seeded days when 2nd member exists
  useEffect(() => {
    if (!hasMember2 || !selectedDate) return;
    if (entry?.includeSecondMember !== undefined) return;
    if (hasAnyMealActivity(entry) || hasAnyMealActivity(entry?.member2)) return;
    const seedKey = `${profile?.userId || 'default'}:${selectedDate}`;
    if (seededDatesRef.current.has(seedKey)) return;
    seededDatesRef.current.add(seedKey);

    onChangeEntry((prev) => {
      if (prev?.includeSecondMember !== undefined) return prev;
      return { ...prev, includeSecondMember: true };
    });
  }, [hasMember2, selectedDate, profile?.userId, entry, onChangeEntry]);

  const currentKey = hasMember2 && activeMember === 'm2' ? 'm2' : 'm1';
  const activeSlice = currentKey === 'm2' ? entry?.member2 || emptyMemberSlice(menuForDay) : entry;

  const includeSecondMember = hasMember2 && Boolean(entry?.includeSecondMember);
  const secondMemberBonus = includeSecondMember ? SECOND_MEMBER_EXTRA_UNITS : 0;

  const m1Units = calcSingleMemberDay(entry);
  const m2Units = calcSingleMemberDay(entry?.member2);
  const totalUnits = m1Units + m2Units + secondMemberBonus;
  const yesterdayExtra =
    yesterdayEntry?.includeSecondMember ? SECOND_MEMBER_EXTRA_UNITS : 0;
  const yesterdayUnits = calcDayTotal(yesterdayEntry) + yesterdayExtra;

  const monthAvgUnits = useMemo(() => {
    const prefix = selectedDate.slice(0, 7);
    const active = Object.keys(logs).filter((d) => {
      const bonus = logs[d]?.includeSecondMember ? SECOND_MEMBER_EXTRA_UNITS : 0;
      return d.startsWith(prefix) && calcDayTotal(logs[d]) + bonus > 0;
    });
    if (!active.length) return 0;
    const sum = active.reduce((acc, d) => {
      const bonus = logs[d]?.includeSecondMember ? SECOND_MEMBER_EXTRA_UNITS : 0;
      return acc + calcDayTotal(logs[d]) + bonus;
    }, 0);
    return (sum / active.length).toFixed(1);
  }, [logs, selectedDate]);

  const dynamicLeftovers = useMemo(() => {
    const prevD = Number(yesterdayEntry?.dinner?.units || 0) || Number(yesterdayMenu?.dinner?.defaultUnits || 80);
    const prevL = Number(yesterdayEntry?.lunch?.units || 0) || Number(yesterdayMenu?.lunch?.defaultUnits || 120);
    const curL = Number(activeSlice?.lunch?.units || 0) || Number(menuForDay?.lunch?.defaultUnits || 120);
    const curB = Number(activeSlice?.breakfast?.units || 0) || Number(menuForDay?.breakfast?.defaultUnits || 60);
    return [
      { name: `Dopehr Ka Bacha (${activeSlice?.lunch?.variant || menuForDay?.lunch?.name || 'Lunch'})`, units: curL, tag: 'Leftover' },
      { name: `Kal Raat Ka Bacha (${yesterdayEntry?.dinner?.variant || yesterdayMenu?.dinner?.name || 'Dinner'})`, units: prevD, tag: 'Leftover' },
      { name: `Kal Dopehr Ka Bacha (${yesterdayEntry?.lunch?.variant || yesterdayMenu?.lunch?.name || 'Lunch'})`, units: prevL, tag: 'Leftover' },
      ...(curB > 0 ? [{ name: `Subah Ka Bacha (${activeSlice?.breakfast?.variant || menuForDay?.breakfast?.name || 'Breakfast'})`, units: curB, tag: 'Leftover' }] : []),
    ];
  }, [activeSlice, yesterdayEntry, menuForDay, yesterdayMenu]);

  const updateActiveSlice = (updater) => {
    onChangeEntry((prev) => {
      if (currentKey === 'm2') {
        const baseM2 = prev.member2 || emptyMemberSlice(menuForDay);
        const nextM2 = typeof updater === 'function' ? updater(baseM2) : { ...baseM2, ...updater };
        return { ...prev, member2: nextM2 };
      }
      return typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
    });
  };

  const updateMeal = (key, updater) => {
    updateActiveSlice((slice) => {
      const cur = slice[key] || {};
      const next = typeof updater === 'function' ? updater(cur) : { ...cur, ...updater };
      return { ...slice, [key]: next };
    });
  };

  const handleDishInput = (key, value, fallbackUnits) => {
    const detected = detectUnits(value, dynamicLeftovers);
    updateMeal(key, (cur) => ({
      ...cur,
      variant: value,
      enabled: value.trim().length > 0 ? true : cur.enabled,
      units: detected !== null ? detected : Number(cur.units ?? fallbackUnits ?? 0),
    }));
  };

  const adjustExtra = (unitVal, delta) => {
    updateActiveSlice((slice) => {
      const nextQty = Math.max(0, (slice.extras?.[unitVal] || 0) + delta);
      const extras = { ...(slice.extras || {}) };
      if (nextQty === 0) delete extras[unitVal];
      else extras[unitVal] = nextQty;
      return { ...slice, extras };
    });
  };

  const handleAddMember = () => {
    setMember2Dismissed(false);
    setMember2Enabled(true);
    onMemberChange?.('m2');
    onUpdateProfile?.({ member2Name: profile?.member2Name?.trim() || 'Member 2' });
    onChangeEntry((prev) => (prev?.includeSecondMember === undefined ? { ...prev, includeSecondMember: true } : prev));
  };

  const handleRemoveMember2 = () => {
    const label = profile?.member2Name?.trim() || 'Member 2';
    if (!window.confirm(`Remove "${label}" from this account? (Saved meal logs remain intact.)`)) return;
    setMember2Enabled(false);
    setMember2Dismissed(true);
    onMemberChange?.('m1');
    onUpdateProfile?.({ member2Name: '', member2Hostel: '', member2Room: '' });
    onChangeEntry((prev) => ({ ...prev, includeSecondMember: false }));
  };

  const toggleIncludeSecondMember = () => {
    onChangeEntry((prev) => ({
      ...prev,
      includeSecondMember: !Boolean(prev?.includeSecondMember),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              {secondMemberBonus > 0 && (
                <p className="text-[10px] font-semibold text-emerald-700">Includes +{secondMemberBonus}u (2nd member)</p>
              )}
            </div>
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          {!hasMember2 ? (
            <>
              <span className="text-xs text-slate-500">Default: 1 Member</span>
              <button
                type="button"
                onClick={handleAddMember}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Member</span>
              </button>
            </>
          ) : (
            <div className="w-full space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onMemberChange?.('m1')}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    currentKey === 'm1' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{m1Name}</span>
                  <span className={currentKey === 'm1' ? 'text-emerald-100' : 'text-emerald-700'}>{m1Units}u</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMemberChange?.('m2')}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    currentKey === 'm2' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{m2Name}</span>
                  <span className={currentKey === 'm2' ? 'text-emerald-100' : 'text-emerald-700'}>{m2Units}u</span>
                </button>
              </div>

              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs cursor-pointer">
                <span className="font-semibold text-emerald-900">
                  Include {m2Name} meals (+{SECOND_MEMBER_EXTRA_UNITS} units)
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(entry?.includeSecondMember)}
                  onChange={toggleIncludeSecondMember}
                  className="h-4 w-4 accent-emerald-600 cursor-pointer"
                />
              </label>

              {currentKey === 'm2' && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={profile?.member2Name || ''}
                    onChange={(e) => onUpdateProfile?.({ member2Name: e.target.value })}
                    placeholder="Member 2 ka naam..."
                    className="flex-1 text-xs border border-slate-200 rounded-lg px-2.5 py-1 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveMember2}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer shrink-0"
                    title="Delete Member 2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Baqi meals aur extra items section same as before */}
      <div className="space-y-3">
        {MEALS.map(({ key, label }) => {
          const mealMenu = menuForDay[key];
          const m = activeSlice?.[key] || {};
          const hazri = Math.min(3, Math.max(1, Number(m.hazri || 1)));
          const hazriText = hazri === 1 ? '1st Hazri' : hazri === 2 ? '2nd Hazri (+10u)' : '3rd Hazri (+20u)';
          const windowCfg = getMealWindow(dayName, key);
          const isNow = Boolean(isToday && windowCfg && nowMinutes >= windowCfg.startMin && nowMinutes <= windowCfg.endMin);
          const cardLabel = key === 'lunch' && isWeekend ? 'Brunch (ناشتہ + دوپہر)' : label;

          const query = (m.variant || '').toLowerCase().trim();
          const suggestions = [...dynamicLeftovers, ...ALL_DISHES]
            .filter((item) => !query || item.name.toLowerCase().includes(query) || item.tag.toLowerCase().includes(query))
            .slice(0, 7);

          return (
            <div
              key={key}
              className={`bg-white rounded-2xl border p-4 transition ${
                isNow
                  ? 'border-emerald-500 ring-1 ring-emerald-400/70 shadow-xs'
                  : m.enabled
                  ? 'border-emerald-300 shadow-xs'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-emerald-700 uppercase">{cardLabel}</span>
                    {windowCfg && (
                      <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {windowCfg.text}
                      </span>
                    )}
                    {isNow && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <Clock className="w-2.5 h-2.5" />
                        <span>Now</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-800 mt-0.5">{mealMenu.name}</h3>
                  {mealMenu.isOff && <span className="inline-block mt-1 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-medium">Naagha (Off) — Default 0</span>}
                  {mealMenu.isSurprise && <span className="inline-block mt-1 text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md font-medium">Surprise — Units enter karein</span>}
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Meal Total</span>
                  <span className="text-base font-bold text-slate-900">{calcMealUnits(m)} u</span>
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

              <div className="mt-2.5 relative">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={m.variant || ''}
                    onFocus={() => setFocusedMeal(key)}
                    onBlur={() => setTimeout(() => setFocusedMeal((prev) => (prev === key ? null : prev)), 150)}
                    onChange={(e) => {
                      setFocusedMeal(key);
                      handleDishInput(key, e.target.value, mealMenu.defaultUnits);
                    }}
                    placeholder="Dish ya bacha khana type karein..."
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-none focus:border-emerald-500"
                  />
                  {m.variant && (
                    <button type="button" onClick={() => updateMeal(key, { variant: '', units: mealMenu.defaultUnits })} className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 shrink-0 cursor-pointer">
                      Reset
                    </button>
                  )}
                </div>

                {focusedMeal === key && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {suggestions.map((item) => (
                      <button
                        key={`${item.tag}-${item.name}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          updateMeal(key, { enabled: true, variant: item.name, units: item.units });
                          setFocusedMeal(null);
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-medium text-slate-800 truncate">{item.name}</span>
                        <span className="shrink-0 flex items-center gap-1.5">
                          {item.tag && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">{item.tag}</span>}
                          <span className="font-bold text-emerald-700">{item.units}u</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateMeal(key, (cur) => ({
                      ...cur,
                      enabled: !cur.enabled,
                      hazri: cur.hazri || 1,
                      units: !cur.enabled && Number(cur.units || 0) === 0 ? mealMenu.defaultUnits : Number(cur.units || 0),
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${m.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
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

                <button
                  type="button"
                  onClick={() =>
                    updateMeal(key, (cur) => {
                      const nextH = (Math.min(3, Math.max(1, Number(cur.hazri || 1))) % 3) + 1;
                      return { ...cur, enabled: true, units: Number(cur.units || 0) || mealMenu.defaultUnits, hazri: nextH };
                    })
                  }
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    hazri === 3 ? 'bg-rose-600 text-white border-rose-600' : hazri === 2 ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{hazriText}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-bold text-slate-800">Extra Items (Menu Rules)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EXTRA_ITEMS.map((item) => {
            const qty = activeSlice?.extras?.[item.units] || 0;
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
        <input
          type="text"
          placeholder="Optional note..."
          value={activeSlice?.note || ''}
          onChange={(e) => updateActiveSlice((slice) => ({ ...slice, note: e.target.value }))}
          className="mt-3 w-full text-xs border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500"
        />
      </div>
    </div>
  );
}
