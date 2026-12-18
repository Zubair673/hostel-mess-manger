import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const getQueueKey = (uid) => `hostel_mess_pending_queue_v1_${uid || 'guest'}`;

export const readQueue = (uid) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(getQueueKey(uid)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const writeQueue = (uid, queue) => {
  try {
    localStorage.setItem(getQueueKey(uid), JSON.stringify(queue));
  } catch {}
};

export const enqueueSyncOp = (uid, op) => {
  if (!uid) return [];
  const filtered = readQueue(uid).filter((x) => {
    if (op.type === 'putLog' || op.type === 'deleteLog') {
      return !((x.type === 'putLog' || x.type === 'deleteLog') && x.date === op.date);
    }
    if (op.type === 'putMonth' || op.type === 'deleteMonth') {
      return !((x.type === 'putMonth' || x.type === 'deleteMonth') && x.monthKey === op.monthKey);
    }
    if (op.type === 'putProfile') return x.type !== 'putProfile';
    return true;
  });
  const next = [...filtered, { ...op, id: `${Date.now()}-${Math.random()}` }];
  writeQueue(uid, next);
  return next;
};

const sendQueuedItem = async (item, uid) => {
  const config = { headers: { 'x-user-id': uid } };
  if (item.type === 'putLog') await axios.put(`${API_BASE}/logs/${item.date}`, item.payload, config);
  else if (item.type === 'deleteLog') await axios.delete(`${API_BASE}/logs/${item.date}`, config);
  else if (item.type === 'putMonth') await axios.put(`${API_BASE}/months/${item.monthKey}`, item.payload, config);
  else if (item.type === 'deleteMonth') await axios.delete(`${API_BASE}/months/${item.monthKey}`, config);
  else if (item.type === 'putProfile') await axios.put(`${API_BASE}/profile`, item.payload, config);
};

export const flushSyncQueue = async (uid, flushingRef) => {
  if (!uid || flushingRef.current) return { remaining: 0, ok: true };
  const queue = readQueue(uid);
  if (!queue.length) return { remaining: 0, ok: true };

  flushingRef.current = true;
  const remaining = [];
  for (let i = 0; i < queue.length; i += 1) {
    try {
      await sendQueuedItem(queue[i], uid);
    } catch {
      remaining.push(...queue.slice(i));
      break;
    }
  }
  writeQueue(uid, remaining);
  flushingRef.current = false;
  return { remaining: remaining.length, ok: remaining.length === 0 };
};

export const syncOrQueue = async ({ uid, sendFn, fallbackOp, flushingRef, setSyncStatus, setPendingCount }) => {
  if (!uid) return;
  setSyncStatus('syncing');
  try {
    await sendFn();
    const res = await flushSyncQueue(uid, flushingRef);
    setPendingCount(res.remaining);
    setSyncStatus(res.ok ? 'synced' : 'offline');
  } catch {
    const next = enqueueSyncOp(uid, fallbackOp);
    setPendingCount(next.length);
    setSyncStatus('offline');
  }
};
