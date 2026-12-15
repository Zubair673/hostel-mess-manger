export const getDayName = (dateStr) => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const [y, m, d] = dateStr.split('-').map(Number);
  return days[new Date(y, m - 1, d).getDay()];
};

// 1st Hazri: base | 2nd Hazri: base * 2 + 10 | 3rd Hazri: base * 3 + 20
export const calcMealUnits = (meal) => {
  if (!meal || !meal.enabled) return 0;
  const base = Math.max(0, Number(meal.units || 0));
  const hazri = Math.min(3, Math.max(1, Number(meal.hazri || 1)));
  if (base === 0 && hazri === 1) return 0;
  return base * hazri + (hazri > 1 ? (hazri - 1) * 10 : 0);
};

export const calcSingleMemberDay = (slice) => {
  if (!slice) return 0;
  const b = calcMealUnits(slice.breakfast);
  const l = calcMealUnits(slice.lunch);
  const d = calcMealUnits(slice.dinner);
  const ext = Object.entries(slice.extras || {}).reduce(
    (sum, [units, qty]) => sum + Number(units || 0) * Number(qty || 0),
    0
  );
  return b + l + d + ext;
};

// mode: 'combined' | 'm1' | 'm2'
export const calcDayTotal = (entry, mode = 'combined') => {
  if (!entry) return 0;
  const m1 = calcSingleMemberDay(entry);
  const m2 = calcSingleMemberDay(entry.member2);
  if (mode === 'm1') return m1;
  if (mode === 'm2') return m2;
  return m1 + m2;
};

// mode: 'combined' | 'm1' | 'm2'
export const buildMonthlyReport = (monthKey, logs, monthConfig = {}, mode = 'combined') => {
  const dates = Object.keys(logs)
    .filter((date) => date.startsWith(monthKey))
    .sort();

  const weeks = {
    'Week 1 (1-7)': { units: 0, days: 0, entries: [] },
    'Week 2 (8-14)': { units: 0, days: 0, entries: [] },
    'Week 3 (15-21)': { units: 0, days: 0, entries: [] },
    'Week 4 (22-28)': { units: 0, days: 0, entries: [] },
    'Week 5 (29-31)': { units: 0, days: 0, entries: [] },
  };

  let dailyTotalUnits = 0;

  dates.forEach((date) => {
    const dayNum = Number(date.split('-')[2]);
    const dayUnits = calcDayTotal(logs[date], mode);
    dailyTotalUnits += dayUnits;

    let weekLabel = 'Week 5 (29-31)';
    if (dayNum <= 7) weekLabel = 'Week 1 (1-7)';
    else if (dayNum <= 14) weekLabel = 'Week 2 (8-14)';
    else if (dayNum <= 21) weekLabel = 'Week 3 (15-21)';
    else if (dayNum <= 28) weekLabel = 'Week 4 (22-28)';

    weeks[weekLabel].units += dayUnits;
    if (dayUnits > 0) weeks[weekLabel].days += 1;

    const slice = mode === 'm2' ? logs[date]?.member2 || {} : logs[date] || {};
    weeks[weekLabel].entries.push({
      date,
      day: getDayName(date),
      units: dayUnits,
      detail: slice,
      breakdown: {
        breakfast: calcMealUnits(slice.breakfast),
        lunch: calcMealUnits(slice.lunch),
        dinner: calcMealUnits(slice.dinner),
        extras: Object.entries(slice.extras || {}).reduce(
          (sum, [u, q]) => sum + Number(u || 0) * Number(q || 0),
          0
        ),
      },
    });
  });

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
    isManualUnits: hasManualUnits,
    rate,
    fixedCharges,
    totalBill,
    isPaid: Boolean(monthConfig.isPaid),
    weeks,
    allDates: dates,
  };
};
