export const getDayName = (dateStr) => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const [y, m, d] = dateStr.split('-').map(Number);
  return days[new Date(y, m - 1, d).getDay()];
};

const calcMealUnits = (meal) => {
  if (!meal || !meal.enabled) return 0;
  const baseUnits = Number(meal.units || 0);
  const isSecondHazri = meal.hazri === 2;
  const combinedUnits = isSecondHazri ? baseUnits * 2 : baseUnits;
  const secondHazriExtra = isSecondHazri ? 10 : 0;
  return combinedUnits + secondHazriExtra;
};

export const calcDayTotal = (entry) => {
  if (!entry) return 0;
  const b = calcMealUnits(entry.breakfast);
  const l = calcMealUnits(entry.lunch);
  const d = calcMealUnits(entry.dinner);
  const ext = Object.entries(entry.extras || {}).reduce((sum, [units, qty]) => {
    return sum + Number(units || 0) * Number(qty || 0);
  }, 0);
  return b + l + d + ext;
};

// Kisi bhi selected month (e.g. "2026-12") ki Weekly & Monthly summary nikalne ke liye
export const buildMonthlyReport = (monthKey, logs, monthConfig = {}) => {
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
    const dayUnits = calcDayTotal(logs[date]);
    dailyTotalUnits += dayUnits;

    let weekLabel = 'Week 5 (29-31)';
    if (dayNum <= 7) weekLabel = 'Week 1 (1-7)';
    else if (dayNum <= 14) weekLabel = 'Week 2 (8-14)';
    else if (dayNum <= 21) weekLabel = 'Week 3 (15-21)';
    else if (dayNum <= 28) weekLabel = 'Week 4 (22-28)';

    weeks[weekLabel].units += dayUnits;
    if (dayUnits > 0) weeks[weekLabel].days += 1;
    weeks[weekLabel].entries.push({ date, day: getDayName(date), units: dayUnits, detail: logs[date] });
  });

  const hasManualUnits =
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
