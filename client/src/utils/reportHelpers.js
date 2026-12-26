export const SECOND_MEMBER_EXTRA_UNITS = 10;

export const getDayName = (dateStr) => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const [y, m, d] = dateStr.split('-').map(Number);
  return days[new Date(y, m - 1, d).getDay()];
};

// 1st Hazri: base | 2nd Hazri: base * 2 + 10 | 3rd Hazri: base * 3 + 20
export const calcMealUnits = (meal, allowHazri = true) => {
  if (!meal || !meal.enabled) return 0;
  const base = Math.max(0, Number(meal.units || 0));
  if (!allowHazri) return base;
  const hazri = Math.min(3, Math.max(1, Number(meal.hazri || 1)));
  if (base === 0 && hazri === 1) return 0;
  return base * hazri + (hazri > 1 ? (hazri - 1) * 10 : 0);
};

export const countEnabledMeals = (slice) => {
  if (!slice) return 0;
  return ['breakfast', 'lunch', 'dinner'].reduce(
    (count, key) => count + (slice[key]?.enabled ? 1 : 0),
    0
  );
};

export const calcSingleMemberDay = (slice, allowHazri = true) => {
  if (!slice) return 0;
  const b = calcMealUnits(slice.breakfast, allowHazri);
  const l = calcMealUnits(slice.lunch, allowHazri);
  const d = calcMealUnits(slice.dinner, allowHazri);
  const ext = Object.entries(slice.extras || {}).reduce(
    (sum, [units, qty]) => sum + Number(units || 0) * Number(qty || 0),
    0
  );
  return b + l + d + ext;
};

export const calcMember2MealBonus = (entry) => {
  if (!entry?.member2) return 0;
  return countEnabledMeals(entry.member2) * SECOND_MEMBER_EXTRA_UNITS;
};

// mode: 'combined' | 'm1' | 'm2'
export const calcDayTotal = (entry, mode = 'combined') => {
  if (!entry) return 0;
  const m1 = calcSingleMemberDay(entry, true);
  const m2Base = calcSingleMemberDay(entry.member2, false);
  const m2Bonus = calcMember2MealBonus(entry);
  if (mode === 'm1') return m1;
  if (mode === 'm2') return m2Base + m2Bonus;
  return m1 + m2Base + m2Bonus;
};

const getTodayLocalStr = () => {
  const now = new Date();
  return `\${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getWeekBucket = (dayNum) => {
  if (dayNum <= 7) return 'Week 1 (1-7)';
  if (dayNum <= 14) return 'Week 2 (8-14)';
  if (dayNum <= 21) return 'Week 3 (15-21)';
  if (dayNum <= 28) return 'Week 4 (22-28)';
  return 'Week 5 (29-31)';
};

export const buildMonthlyReport = (
  monthKey,
  logs,
  monthConfig = {},
  mode = 'combined',
  dismissedDates = []
) => {
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayStr = getTodayLocalStr();
  const dismissedSet = new Set(dismissedDates || []);

  const weeks = {
    'Week 1 (1-7)': { units: 0, days: 0, entries: [] },
    'Week 2 (8-14)': { units: 0, days: 0, entries: [] },
    'Week 3 (15-21)': { units: 0, days: 0, entries: [] },
    'Week 4 (22-28)': { units: 0, days: 0, entries: [] },
    'Week 5 (29-31)': { units: 0, days: 0, entries: [] },
  };

  let dailyTotalUnits = 0;
  let extraUnitsApplied = 0;
  const allDates = [];

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
    const date = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
    const hasLog = Object.prototype.hasOwnProperty.call(logs || {}, date);
    if (date > todayStr && !hasLog) continue;

    const entry = logs?.[date];
    const dayUnits = calcDayTotal(entry, mode);

    if (dayUnits === 0 && dismissedSet.has(date)) continue;

    if (mode !== 'm1') {
      extraUnitsApplied += calcMember2MealBonus(entry);
    }

    allDates.push(date);
    dailyTotalUnits += dayUnits;

    const weekLabel = getWeekBucket(dayNum);
    weeks[weekLabel].units += dayUnits;
    if (dayUnits > 0) weeks[weekLabel].days += 1;

    const isM2 = mode === 'm2';
    const slice = isM2 ? entry?.member2 || {} : entry || {};
    const allowHazri = !isM2;
    const m2PerMeal = isM2 && entry?.member2 ? SECOND_MEMBER_EXTRA_UNITS : 0;

    weeks[weekLabel].entries.push({
      date,
      day: getDayName(date),
      units: dayUnits,
      hasLog,
      detail: slice,
      breakdown: {
        breakfast: calcMealUnits(slice.breakfast, allowHazri) + (slice.breakfast?.enabled ? m2PerMeal : 0),
        lunch: calcMealUnits(slice.lunch, allowHazri) + (slice.lunch?.enabled ? m2PerMeal : 0),
        dinner: calcMealUnits(slice.dinner, allowHazri) + (slice.dinner?.enabled ? m2PerMeal : 0),
        extras: Object.entries(slice.extras || {}).reduce(
          (sum, [u, q]) => sum + Number(u || 0) * Number(q || 0),
          0
        ),
      },
    });
  }

  const hasManualUnits =
    mode === 'combined' &&
    monthConfig.manualUnits !== undefined &&
    monthConfig.manualUnits !== null &&
    String(monthConfig.manualUnits).trim() !== '';

  const totalUnits = hasManualUnits
    ? Math.max(0, Number(monthConfig.manualUnits || 0))
    : dailyTotalUnits;

  const rate = Number(monthConfig.rate || 0);
  const fixedCharges = Number(monthConfig.fixedCharges || 0);
  const totalBill = totalUnits * rate + (totalUnits > 0 ? fixedCharges : 0);

  return {
    monthKey,
    totalUnits,
    dailyTotalUnits,
    extraUnitsApplied: hasManualUnits ? 0 : extraUnitsApplied,
    isManualUnits: hasManualUnits,
    rate,
    fixedCharges,
    totalBill,
    isPaid: Boolean(monthConfig.isPaid),
    weeks,
    allDates,
  };
};
