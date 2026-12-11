import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { CalendarDays, BarChart3, BookOpen, Cloud, CloudOff, UserCheck } from 'lucide-react';
import { WEEKLY_MENU } from './data/messMenu';
import { getDayName } from './utils/reportHelpers';
import DailyTracker from './components/DailyTracker';
import ReportsView from './components/ReportsView';
import MenuModal from './components/MenuModal';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const STORAGE_USER_ID_KEY = 'hostel_mess_user_id_v1';
const getScopedKey = (base, uid) => `${base}_${uid || 'guest'}`;

const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const createDefaultDayEntry = (dayName) => {
  const menu = WEEKLY_MENU[dayName] || WEEKLY_MENU.Monday;
  return {
    breakfast: {
      enabled: false,
      units: menu.breakfast.isOff ? 0 : menu.breakfast.defaultUnits,
      hazri: 1,
      variant: '',
    },
    lunch: {
      enabled: false,
      units: menu.lunch.variants ? menu.lunch.variants[0].units : menu.lunch.defaultUnits,
      hazri: 1,
      variant: menu.lunch.variants ? menu.lunch.variants[0].label : '',
    },
    dinner: {
      enabled: false,
      units: menu.dinner.variants ? menu.dinner.variants[0].units : menu.dinner.defaultUnits,
      hazri: 1,
      variant: menu.dinner.variants ? menu.dinner.variants[0].label : '',
    },
    extras: {},
    note: '',
  };
};

const readQueue = (uid) => {
  try {
    const raw = localStorage.getItem(getScopedKey('hostel_mess_pending_queue_v1', uid));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeQueue = (uid, queue) => {
  try {
    localStorage.setItem(getScopedKey('hostel_mess_pending_queue_v1', uid), JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
};

const sendQueuedItem = async (item, uid) => {
  const config = { headers: { 'x-user-id': uid } };
  if (item.type === 'putLog') {
    await axios.put(`${API_BASE}/logs/${item.date}`, item.payload, config);
  } else if (item.type === 'putMonth') {
    await axios.put(`${API_BASE}/months/${item.monthKey}`, item.payload, config);
  } else if (item.type === 'deleteMonth') {
    await axios.delete(`${API_BASE}/months/${item.monthKey}`, config);
  } else if (item.type === 'putProfile') {
    await axios.put(`${API_BASE}/profile`, item.payload, config);
  } else if (item.type === 'importData') {
    await axios.post(`${API_BASE}/import`, item.payload, config);
  }
};

export default function App() {
  const [userId, setUserId] = useState(() => localStorage.getItem(STORAGE_USER_ID_KEY) || '');
  const [showIdModal, setShowIdModal] = useState(() => !localStorage.getItem(STORAGE_USER_ID_KEY));
  const [idInput, setIdInput] = useState(() => localStorage.getItem(STORAGE_USER_ID_KEY) || '');
  const [nameInput, setNameInput] = useState('');

  const [activeTab, setActiveTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayStr);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState('syncing');
  const [pendingCount, setPendingCount] = useState(() =>
    readQueue(localStorage.getItem(STORAGE_USER_ID_KEY) || '').length
  );

  const [logs, setLogs] = useState({});
  const [monthConfigs, setMonthConfigs] = useState({});
  const [profile, setProfile] = useState({ name: '', hostel: 'Hostel 1–6', room: '' });

  const saveTimerRef = useRef(null);
  const flushingRef = useRef(false);

  useEffect(() => {
    if (!userId) return;
    try {
      const savedLogs = localStorage.getItem(getScopedKey('hostel_mess_logs_v1', userId));
      setLogs(savedLogs ? JSON.parse(savedLogs) : {});
    } catch {
      setLogs({});
    }
    try {
      const savedMonths = localStorage.getItem(getScopedKey('hostel_mess_months_v1', userId));
      setMonthConfigs(savedMonths ? JSON.parse(savedMonths) : {});
    } catch {
      setMonthConfigs({});
    }
    try {
      const savedProfile = localStorage.getItem(getScopedKey('hostel_mess_profile_v1', userId));
      setProfile(
        savedProfile
          ? JSON.parse(savedProfile)
          : { userId: userId.toUpperCase(), name: nameInput || userId.toUpperCase(), hostel: 'Hostel 1–6', room: '' }
      );
    } catch {
      setProfile({ userId: userId.toUpperCase(), name: nameInput || userId.toUpperCase(), hostel: 'Hostel 1–6', room: '' });
    }
    setPendingCount(readQueue(userId).length);
  }, [userId]);

  const enqueueOp = useCallback(
    (op) => {
      if (!userId) return;
      const current = readQueue(userId);
      let filtered = current;

      if (op.type === 'putLog') {
        filtered = current.filter((x) => !(x.type === 'putLog' && x.date === op.date));
      } else if (op.type === 'putMonth' || op.type === 'deleteMonth') {
        filtered = current.filter(
          (x) =>
            !(
              (x.type === 'putMonth' || x.type === 'deleteMonth') &&
              x.monthKey === op.monthKey
            )
        );
      } else if (op.type === 'putProfile') {
        filtered = current.filter((x) => x.type !== 'putProfile');
      }

      const nextQueue = [...filtered, { ...op, id: `${Date.now()}-${Math.random()}` }];
      writeQueue(userId, nextQueue);
      setPendingCount(nextQueue.length);
    },
    [userId]
  );

  const flushQueue = useCallback(async () => {
    if (!userId || flushingRef.current) return;
    const queue = readQueue(userId);
    if (queue.length === 0) {
      setPendingCount(0);
      return;
    }

    flushingRef.current = true;
    setSyncStatus('syncing');

    const remaining = [];
    for (let i = 0; i < queue.length; i += 1) {
      const item = queue[i];
      try {
        await sendQueuedItem(item, userId);
      } catch {
        remaining.push(...queue.slice(i));
        break;
      }
    }

    writeQueue(userId, remaining);
    setPendingCount(remaining.length);
    setSyncStatus(remaining.length === 0 ? 'synced' : 'offline');
    flushingRef.current = false;
  }, [userId]);

  const runSyncOrQueue = useCallback(
    async (sendFn, fallbackOp) => {
      if (!userId) return;
      setSyncStatus('syncing');
      try {
        await sendFn();
        if (readQueue(userId).length === 0) {
          setSyncStatus('synced');
        } else {
          await flushQueue();
        }
      } catch {
        enqueueOp(fallbackOp);
        setSyncStatus('offline');
      }
    },
    [userId, enqueueOp, flushQueue]
  );

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    setSyncStatus('syncing');

    axios
      .get(`${API_BASE}/sync`, { headers: { 'x-user-id': userId } })
      .then((res) => {
        if (!mounted) return;
        const { logs: remoteLogs, monthConfigs: remoteMonths, profile: remoteProfile } = res.data;
        if (readQueue(userId).length === 0) {
          if (remoteLogs && Object.keys(remoteLogs).length > 0) setLogs(remoteLogs);
          if (remoteMonths && Object.keys(remoteMonths).length > 0) setMonthConfigs(remoteMonths);
          if (remoteProfile && remoteProfile.name) {
            setProfile({ ...remoteProfile, userId: userId.toUpperCase() });
          }
          setSyncStatus('synced');
        } else {
          flushQueue();
        }
      })
      .catch(() => {
        if (mounted) setSyncStatus('offline');
      });

    const handleOnline = () => flushQueue();
    window.addEventListener('online', handleOnline);
    const interval = setInterval(() => {
      if (readQueue(userId).length > 0) flushQueue();
    }, 8000);

    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      clearInterval(interval);
    };
  }, [userId, flushQueue]);

  useEffect(() => {
    if (!userId) return;
    localStorage.setItem(getScopedKey('hostel_mess_logs_v1', userId), JSON.stringify(logs));
  }, [logs, userId]);

  useEffect(() => {
    if (!userId) return;
    localStorage.setItem(getScopedKey('hostel_mess_months_v1', userId), JSON.stringify(monthConfigs));
  }, [monthConfigs, userId]);

  useEffect(() => {
    if (!userId) return;
    localStorage.setItem(getScopedKey('hostel_mess_profile_v1', userId), JSON.stringify(profile));
  }, [profile, userId]);

  const handleSaveUserId = (e) => {
    e.preventDefault();
    const cleaned = idInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleaned) return;

    localStorage.setItem(STORAGE_USER_ID_KEY, cleaned);
    setUserId(cleaned);
    setShowIdModal(false);

    const resolvedName = nameInput.trim() || profile.name || cleaned.toUpperCase();
    const updatedProfile = {
      ...profile,
      userId: cleaned.toUpperCase(),
      name: resolvedName,
      hostel: profile.hostel || 'Hostel 1–6',
      room: profile.room || cleaned.toUpperCase(),
    };

    setProfile(updatedProfile);
    localStorage.setItem(
      getScopedKey('hostel_mess_profile_v1', cleaned),
      JSON.stringify(updatedProfile)
    );
    axios
      .put(`${API_BASE}/profile`, updatedProfile, { headers: { 'x-user-id': cleaned } })
      .catch(() => {});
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
        runSyncOrQueue(
          () => axios.put(`${API_BASE}/logs/${targetDate}`, next, authHeaders),
          { type: 'putLog', date: targetDate, payload: next }
        );
      }, 400);

      return { ...prev, [targetDate]: next };
    });
  };

  const updateMonthConfig = (monthKey, patch) => {
    setMonthConfigs((prev) => {
      const updated = {
        rate: '',
        fixedCharges: '',
        manualUnits: '',
        isPaid: false,
        ...(prev[monthKey] || {}),
        ...patch,
      };

      runSyncOrQueue(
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

    runSyncOrQueue(
      () => axios.delete(`${API_BASE}/months/${monthKey}`, authHeaders),
      { type: 'deleteMonth', monthKey }
    );
  };

  const updateProfile = (patch) => {
    setProfile((prev) => {
      const updated = { ...prev, ...patch };
      runSyncOrQueue(
        () => axios.put(`${API_BASE}/profile`, updated, authHeaders),
        { type: 'putProfile', payload: updated }
      );
      return updated;
    });
  };

  const handleImportData = (payload) => {
    if (!payload || typeof payload !== 'object') return false;
    if (payload.logs && typeof payload.logs === 'object') setLogs(payload.logs);
    if (payload.monthConfigs && typeof payload.monthConfigs === 'object') {
      setMonthConfigs(payload.monthConfigs);
    }
    if (payload.profile && typeof payload.profile === 'object') {
      setProfile((prev) => ({ ...prev, ...payload.profile }));
    }

    runSyncOrQueue(
      () => axios.post(`${API_BASE}/import`, payload, authHeaders),
      { type: 'importData', payload }
    );

    return true;
  };

  const activeProfile = {
    ...profile,
    userId: (userId || '').toUpperCase(),
    name: profile.name || (userId || '').toUpperCase(),
    hostel: profile.hostel || 'Hostel 1–6',
    room: profile.room || (userId || '').toUpperCase(),
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20 print:bg-white print:pb-0">
      <header className="sticky top-0 z-20 bg-emerald-700 text-white shadow-md print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.jpeg"
              alt="Hostel Mess Logo"
              className="w-9 h-9 rounded-xl object-cover bg-emerald-600 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold leading-tight truncate">
                Hostel 1–6 Mess Manager
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-emerald-100 flex-wrap">
                {syncStatus === 'offline' ? (
                  <span className="inline-flex items-center gap-1 text-amber-200 font-medium">
                    <CloudOff className="w-3 h-3" />
                    {pendingCount > 0 ? `Queued (${pendingCount})` : 'Local'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-medium">
                    <Cloud className="w-3 h-3" />
                    {syncStatus === 'syncing' ? 'Syncing...' : 'Synced'}
                  </span>
                )}
                <span>•</span>
                <button
                  type="button"
                  onClick={() => {
                    setIdInput(userId);
                    setNameInput(profile.name || '');
                    setShowIdModal(true);
                  }}
                  className="inline-flex items-center gap-1 bg-emerald-800/80 hover:bg-emerald-900 px-2 py-0.5 rounded text-[11px] font-semibold text-white cursor-pointer"
                  title="Switch Student ID"
                >
                  <UserCheck className="w-3 h-3" />
                  <span className="truncate max-w-[100px]">{userId || 'Set ID'}</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMenuModal(true)}
            className="flex items-center gap-1.5 bg-emerald-800/80 hover:bg-emerald-800 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            <span>Menu</span>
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
            onChangeEntry={updateDayEntry}
          />
        ) : (
          <ReportsView
            logs={logs}
            monthConfigs={monthConfigs}
            userId={userId}
            profile={activeProfile}
            onUpdateProfile={updateProfile}
            onUpdateMonthConfig={updateMonthConfig}
            onDeleteMonthConfig={deleteMonthConfig}
            onImportData={handleImportData}
            onSelectDate={(dateStr) => {
              setSelectedDate(dateStr);
              setActiveTab('daily');
            }}
          />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-20 print:hidden">
        <div className="max-w-3xl mx-auto grid grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`flex items-center justify-center gap-2 py-3 text-sm font-semibold border-t-2 transition cursor-pointer ${
              activeTab === 'daily'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Daily Entry</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex items-center justify-center gap-2 py-3 text-sm font-semibold border-t-2 transition cursor-pointer ${
              activeTab === 'reports'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Weekly & Monthly</span>
          </button>
        </div>
      </nav>

      {showMenuModal && <MenuModal onClose={() => setShowMenuModal(false)} />}

      {showIdModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUserId}
            className="bg-white w-full max-w-sm rounded-2xl shadow-xl border border-slate-200 p-5 space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-800">Apni Mess ID Enter Karein</h2>
              <p className="text-xs text-slate-500 mt-1">
                Apna Roll No ya Hostel-Room ID likhein taake aapke units alag save hon (e.g.{' '}
                <span className="font-mono text-slate-700">1196-bsps</span> ya{' '}
                <span className="font-mono text-slate-700">h3-r63</span>).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Student ID / Roll No *
              </label>
              <input
                type="text"
                required
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                placeholder="e.g. 1196-bsps"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Name
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Zubair"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              {userId && (
                <button
                  type="button"
                  onClick={() => setShowIdModal(false)}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
