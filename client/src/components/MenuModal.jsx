import React, { useEffect } from 'react';
import { X, Printer, BookOpen } from 'lucide-react';
import { WEEKLY_MENU } from '../data/messMenu';

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const formatMealSummary = (meal) => {
  if (!meal) return '—';
  if (meal.isOff) return `Off (${meal.defaultUnits ?? 0}u)`;
  if (Array.isArray(meal.variants) && meal.variants.length > 0) {
    return meal.variants.map((v) => `${v.label} (${v.units}u)`).join(' / ');
  }
  const label = meal.item || meal.name || 'Standard';
  const units = meal.defaultUnits ?? meal.units ?? 0;
  return `${label} (${units}u)`;
};

export default function MenuModal({ onClose }) {
  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-menu');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      document.body.classList.remove('printing-menu');
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  const handleSavePdf = () => {
    document.body.classList.add('printing-menu');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-menu');
    }, 1000);
  };

  return (
    <div className="menu-print-modal fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:bg-white">
      <div className="menu-print-sheet bg-white w-full max-w-2xl max-h-[88vh] rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 print:px-0 print:py-2.5 print:border-b-2 print:border-emerald-700">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpeg"
              alt="Hostel Mess Logo"
              className="hidden print:block w-8 h-8 rounded-lg object-cover"
            />
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center print:hidden">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-800 print:text-base">
                Hostel 1–6 Weekly Mess Menu
              </h2>
              <p className="text-xs text-slate-500 print:text-[11px]">
                Weekly Meal Schedule & Standard Units Reference
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleSavePdf}
              className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Screen View: Cards */}
        <div className="p-5 overflow-y-auto space-y-3 print:hidden">
          {DAYS.map((day) => {
            const dayMenu = WEEKLY_MENU[day] || {};
            return (
              <div
                key={day}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60"
              >
                <div className="font-bold text-sm text-emerald-800 mb-2">
                  {day}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-100">
                    <div className="font-semibold text-slate-500 mb-0.5">
                      Breakfast
                    </div>
                    <div className="text-slate-800 font-medium">
                      {formatMealSummary(dayMenu.breakfast)}
                    </div>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-100">
                    <div className="font-semibold text-slate-500 mb-0.5">
                      Lunch
                    </div>
                    <div className="text-slate-800 font-medium">
                      {formatMealSummary(dayMenu.lunch)}
                    </div>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-100">
                    <div className="font-semibold text-slate-500 mb-0.5">
                      Dinner
                    </div>
                    <div className="text-slate-800 font-medium">
                      {formatMealSummary(dayMenu.dinner)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Print / PDF View: Clean Single-Page A4 Table */}
        <div className="hidden print:block pt-3">
          <table className="w-full border-collapse text-[11px] leading-snug">
            <thead>
              <tr className="bg-emerald-700 text-white">
                <th className="border border-emerald-700 px-2.5 py-2 text-left font-semibold w-[14%]">
                  Day
                </th>
                <th className="border border-emerald-700 px-2.5 py-2 text-left font-semibold w-[28%]">
                  Breakfast
                </th>
                <th className="border border-emerald-700 px-2.5 py-2 text-left font-semibold w-[29%]">
                  Lunch
                </th>
                <th className="border border-emerald-700 px-2.5 py-2 text-left font-semibold w-[29%]">
                  Dinner
                </th>
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day, idx) => {
                const dayMenu = WEEKLY_MENU[day] || {};
                return (
                  <tr
                    key={day}
                    className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                  >
                    <td className="border border-slate-300 px-2.5 py-2 font-bold text-emerald-900">
                      {day}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-800">
                      {formatMealSummary(dayMenu.breakfast)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-800">
                      {formatMealSummary(dayMenu.lunch)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-800">
                      {formatMealSummary(dayMenu.dinner)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-500">
            <span>Note: 2nd Hazri calculates as (2 × Meal Units) + 10u.</span>
            <span>Hostel 1–6 Mess Manager</span>
          </div>
        </div>
      </div>
    </div>
  );
}
