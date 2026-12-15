export const getDayName = (dateStr) => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const [y, m, d] = dateStr.split('-').map(Number);
  return days[new Date(y, m - 1, d).getDay()];
};

// Hazri count (1, 2, 3) aur persons count (1, 2, 3...) ke mutabiq meal units:
// 1st hazri: base * persons
// 2nd hazri: base * (persons * 2) + 10
// 3rd hazri: base * (persons * 3) + 20
export const calcMealUnits = (meal) => {
  if (!meal || !meal.enabled) return 0;
  const baseUnits = Math.max(0, Number(meal.units || 0));
  const persons = Math.max(1, Number(meal.persons || 1));
  const hazri = Math.min(3, Math.max(1, Number(meal.hazri || 1)));
  const hazriExtra = hazri > 1 ? (hazri - 1) * 10 : 0;
  return baseUnits * persons * hazri + hazriExtra;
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
