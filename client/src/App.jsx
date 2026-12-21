import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { CalendarDays, BarChart3, BookOpen, Cloud, CloudOff, UserCheck } from 'lucide-react';
import { WEEKLY_MENU } from './data/messMenu';
import { getDayName } from './utils/reportHelpers';
import { readQueue, flushSyncQueue, syncOrQueue } from './utils/syncQueue';
import DailyTracker from './components/DailyTracker';
import ReportsView from './components/ReportsView';
import MenuModal from './components/MenuModal';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const USER_ID_KEY = 'hostel_mess_user_id_v1';
const scopedKey = (base, uid) => `${base}_${uid || 'guest'}`;

const emptyProfile = (uid = '', name = '') => ({
  userId: uid.toUpperCase(),
  name: name || uid.toUpperCase(),
  member2Name: '',
  member2Hostel: '',
  member2Room: '',
  hostel: '',
  room: '',
});

const getTodayStr = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};

const createDefaultDayEntry = (dayName) => {
  const menu = WEEKLY_MENU[dayName] || WEEKLY_MENU.Monday;
  return {
    breakfast: { enabled: false, units: menu.breakfast.isOff ? 0 : menu.breakfast.defaultUnits, hazri: 1, variant: '' },
    lunch: { enabled: false, units: menu.lunch.variants ? menu.lunch.variants[0].units : menu.lunch.defaultUnits, hazri: 1, variant: menu.lunch.variants ? menu.lunch.variants[0].label : '' },
    dinner: { enabled: false, units: menu.dinner.variants ? menu.dinner.variants[0].units : menu.dinner.defaultUnits, hazri: 1, variant: menu.dinner.variants ? menu.dinner.variants[0].label : '' },
    extras: {},
    note: '',
  };
};

const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [userId, setUserId] = useState(() => localStorage.getItem(USER_ID_KEY) || '');
  const [showIdModal, setShowIdModal] = useState(() => !localStorage.getItem(USER_ID_KEY));
  const [idInput, setIdInput] = useState(() => localStorage.getItem(USER_ID_KEY) || '');
  const [nameInput, setNameInput] = useState('');

  const [activeTab, setActiveTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayStr);
  const [activeMember, setActiveMember] = useState('m1');
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState('syncing');
  const [pendingCount, setPendingCount] = useState(() => readQueue(localStorage.getItem(USER_ID_KEY) || '').length);

  const [logs, setLogs] = useState({});
  const [monthConfigs, setMonthConfigs] = useState({});
  const [profile, setProfile] = useState(() => emptyProfile());

  const saveTimerRef = useRef(null);
  const flushingRef = useRef(false);

  const runFlush = useCallback(async () => {
    if (!userId) return;
    setSyncStatus('syncing');
    const res = await flushSyncQueue(userId, flushingRef);
    setPendingCount(res.remaining);
    setSyncStatus(res.ok ? 'synced' : 'offline');
  }, [userId]);

  const dispatchSync = useCallback(
    (sendFn, fallbackOp) =>
      syncOrQueue({ uid: userId, sendFn, fallbackOp, flushingRef, setSyncStatus, setPendingCount }),
    [userId]
  );

  // Load scoped local cache whenever userId changes
  useEffect(() => {
    if (!userId) return;
    setActiveMember('m1');
    setLogs(readJson(scopedKey('hostel_mess_logs_v1', userId), {}));
    setMonthConfigs(readJson(scopedKey('hostel_mess_months_v1', userId), {}));
    setProfile(readJson(scopedKey('hostel_mess_profile_v1', userId), emptyProfile(userId, nameInput)));
    setPendingCount(readQueue(userId).length);
  }, [userId]);

  // Sync from backend for the active userId
  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    setSyncStatus('syncing');

    axios
      .get(`${API_BASE}/sync`, { headers: { 'x-user-id': userId } })
      .then(({ data }) => {
        if (!mounted) return;
        if (readQueue(userId).length === 0) {
          setLogs(data.logs || {});
          setMonthConfigs(data.monthConfigs || {});
          setProfile({ ...emptyProfile(userId), ...(data.profile || {}), userId: userId.toUpperCase() });
          setSyncStatus('synced');
        } else {
          runFlush();
        }
      })
      .catch(() => {
        if (mounted) setSyncStatus('offline');
      });

    window.addEventListener('online', runFlush);
    const timer = setInterval(() => {
      if (readQueue(userId).length > 0) runFlush();
    }, 8000);

    return () => {
      mounted = false;
      window.removeEventListener('online', runFlush);
      clearInterval(timer);
    };
  }, [userId, runFlush]);

  useEffect(() => {
    if (userId) localStorage.setItem(scopedKey('hostel_mess_logs_v1', userId), JSON.stringify(logs));
  }, [logs, userId]);

  useEffect(() => {
    if (userId) localStorage.setItem(scopedKey('hostel_mess_months_v1', userId), JSON.stringify(monthConfigs));
  }, [monthConfigs, userId]);

  useEffect(() => {
    if (userId) localStorage.setItem(scopedKey('hostel_mess_profile_v1', userId), JSON.stringify(profile));
  }, [profile, userId]);

  const handleSaveUserId = (e) => {
    e.preventDefault();
    const cleaned = idInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleaned) return;
    const isSameUser = cleaned === userId;

    localStorage.setItem(USER_ID_KEY, cleaned);
    setShowIdModal(false);

    if (!isSameUser) {
      clearTimeout(saveTimerRef.current);
      const cachedProfile = readJson(scopedKey('hostel_mess_profile_v1', cleaned), null);
      setActiveMember('m1');
      setLogs(readJson(scopedKey('hostel_mess_logs_v1', cleaned), {}));
      setMonthConfigs(readJson(scopedKey('hostel_mess_months_v1', cleaned), {}));
      setProfile(
        cachedProfile
          ? { ...emptyProfile(cleaned), ...cachedProfile, name: nameInput.trim() || cachedProfile.name }
          : emptyProfile(cleaned, nameInput.trim())
      );
      setUserId(cleaned);
    } else if (nameInput.trim()) {
      const updated = { ...profile, userId: cleaned.toUpperCase(), name: nameInput.trim() };
      setProfile(updated);
      axios.put(`${API_BASE}/profile`, updated, { headers: { 'x-user-id': cleaned } }).catch(() => {});
    }
  };

  const authHeaders = { headers: { 'x-user-id': userId } };
  const dayName = getDayName(selectedDate);
  const currentEntry = logs[selectedDate] || createDefaultDayEntry(dayName);

  const updateDayEntry = (updater) => {
    const targetDate = selectedDate;
    setLogs((prev) => {
      const base = prev[targetDate] || createDefaultDayEntry(getDayName(targetDate));
      const next = typeof updater === 'function' ? updater(base) : updater;
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        dispatchSync(
          () => axios.put(`${API_BASE}/logs/${targetDate}`, next, authHeaders),
          { type: 'putLog', date: targetDate, payload: next }
        );
      }, 400);
      return { ...prev, [targetDate]: next };
    });
  };

  const deleteDayLog = async (dateStr) => {
    setLogs((prev) => {
      const next = { ...prev };
      delete next[dateStr];
      if (userId) {
        localStorage.setItem(scopedKey('hostel_mess_logs_v1', userId), JSON.stringify(next));
      }
      return next;
    });

    try {
      await dispatchSync(
        () => axios.delete(`${API_BASE}/logs/${dateStr}`, authHeaders),
        { type: 'deleteLog', date: dateStr }
      );
    } catch (err) {
      console.error('Delete log failed:', err);
    }
  };

  const updateMonthConfig = (monthKey, patch) => {
    setMonthConfigs((prev) => {
      const updated = { rate: '', fixedCharges: '', manualUnits: '', isPaid: false, ...(prev[monthKey] || {}), ...patch };
      dispatchSync(
        () => axios.put(`${API_BASE}/months/${monthKey}`, updated, authHeaders),
        { type: 'putMonth', monthKey, payload: updated }
      );
      return { ...prev, [monthKey]: updated };
    });
  };

  const deleteMonthConfig = (monthKey) => {
    setMonthConfigs((prev) => {
      const next = { ...prev };
      delete next[monthKey];
      return next;
    });
    dispatchSync(
      () => axios.delete(`${API_BASE}/months/${monthKey}`, authHeaders),
      { type: 'deleteMonth', monthKey }
    );
  };

  const updateProfile = (patch) => {
    setProfile((prev) => {
      const updated = { ...prev, ...patch };
      dispatchSync(
        () => axios.put(`${API_BASE}/profile`, updated, authHeaders),
        { type: 'putProfile', payload: updated }
      );
      return updated;
    });
  };

  const activeProfile = {
    ...emptyProfile(userId),
    ...profile,
    userId: (userId || '').toUpperCase(),
    name: profile.name || (userId || '').toUpperCase(),
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20 print:bg-white print:pb-0">
      <header className="sticky top-0 z-20 bg-emerald-700 text-white shadow-md print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/logo.jpeg" alt="Hostel Mess Logo" className="w-9 h-9 rounded-xl object-cover bg-emerald-600 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold leading-tight truncate">Hostel 1–6 Mess Manager</h1>
              <div className="flex items-center gap-1.5 text-xs text-emerald-100 flex-wrap">
                {syncStatus === 'offline' ? (
                  <span className="inline-flex items-center gap-1 text-amber-200 font-medium">
                    <CloudOff className="w-3 h-3" />{pendingCount > 0 ? `Queued (${pendingCount})` : 'Local'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-medium">
                    <Cloud className="w-3 h-3" />{syncStatus === 'syncing' ? 'Syncing...' : 'Synced'}
                  </span>
                )}
                <span>•</span>
                <button
                  type="button"
                  onClick={() => { setIdInput(userId); setNameInput(profile.name || ''); setShowIdModal(true); }}
                  className="inline-flex items-center gap-1 bg-emerald-800/80 hover:bg-emerald-900 px-2 py-0.5 rounded text-[11px] font-semibold text-white cursor-pointer"
                >
                  <UserCheck className="w-3 h-3" /><span className="truncate max-w-[100px]">{userId || 'Set ID'}</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMenuModal(true)}
            className="flex items-center gap-1.5 bg-emerald-800/80 hover:bg-emerald-800 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0"
          >
            <BookOpen className="w-4 h-4" /><span>Menu</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 print:max-w-none print:px-0 print:pt-0">
        {activeTab === 'daily' ? (
          <DailyTracker
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            dayName={dayName}
            entry={currentEntry}
            logs={logs}
            profile={activeProfile}
            activeMember={activeMember}
            onMemberChange={setActiveMember}
            onUpdateProfile={updateProfile}
            onChangeEntry={updateDayEntry}
          />
        ) : (
          <ReportsView
            logs={logs}
            monthConfigs={monthConfigs}
            userId={userId}
            profile={activeProfile}
            activeMember={activeMember}
            onMemberChange={setActiveMember}
            onUpdateProfile={updateProfile}
            onUpdateMonthConfig={updateMonthConfig}
            onDeleteMonthConfig={deleteMonthConfig}
            onDeleteLog={deleteDayLog}
            onSelectDate={(d) => { setSelectedDate(d); setActiveTab('daily'); }}
          />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-20 print:hidden">
        <div className="max-w-3xl mx-auto grid grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`flex items-center justify-center gap-2 py-3 text-sm font-semibold border-t-2 transition cursor-pointer ${
              activeTab === 'daily' ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="w-4 h-4" /><span>Daily Entry</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex items-center justify-center gap-2 py-3 text-sm font-semibold border-t-2 transition cursor-pointer ${
              activeTab === 'reports' ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" /><span>Weekly & Monthly</span>
          </button>
        </div>
      </nav>

      {showMenuModal && <MenuModal onClose={() => setShowMenuModal(false)} />}

      {showIdModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveUserId} className="bg-white w-full max-w-sm rounded-2xl shadow-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Apni Mess ID Enter Karein</h2>
              <p className="text-xs text-slate-500 mt-1">
                Apna Roll No ya Hostel-Room ID likhein (e.g. <span className="font-mono text-slate-700">1196-bsps</span>).
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student ID / Roll No *</label>
              <input type="text" required value={idInput} onChange={(e) => setIdInput(e.target.value)} placeholder="e.g. 1196-bsps" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
              <input type="text" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="e.g. Zubair" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              {userId && <button type="button" onClick={() => setShowIdModal(false)} className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>}
              <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">Continue</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
