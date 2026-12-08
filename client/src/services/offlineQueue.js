import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from './apiClient';

const QUEUE_KEY = 'smart_bus_offline_tickets_v1';
let offlineCounter = 0;

// FR-05, NFR-02, TSK-504: Persist offline tickets in AsyncStorage & reconcile via POST /api/tickets/sync
export function createOfflineTicketPayload({
  tripId,
  fromStopId,
  toStopId,
  passengerCategory,
  passengerCount,
  fareAmount,
  fareVersionUsed,
}) {
  offlineCounter += 1;
  const issuedAt = new Date().toISOString();
  const ticketUuid = `OFFLINE_${Date.now()}_${offlineCounter}`;

  return {
    ticket: {
      ticketUuid,
      tripId,
      fromStopId,
      toStopId,
      passengerCategory,
      passengerCount,
      fareAmount,
      fareVersionUsed,
      issuedOffline: true,
      issuedAt,
      status: 'PENDING_SYNC',
    },
    qrPayload: JSON.stringify({
      ticketUuid,
      tripId,
      fromStopId,
      toStopId,
      fareAmount,
      issuedAt,
      offline: true,
    }),
  };
}

export async function getOfflineQueue() {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineTicket(ticket) {
  const queue = await getOfflineQueue();
  queue.push(ticket);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  return queue.length;
}

export async function syncOfflineTickets() {
  const queue = await getOfflineQueue();
  if (queue.length === 0) {
    return { synced: 0, duplicates: 0, remaining: 0 };
  }

  const payload = {
    tickets: queue.map((t) => ({
      ticketUuid: t.ticketUuid,
      tripId: t.tripId,
      fromStopId: t.fromStopId,
      toStopId: t.toStopId,
      passengerCategory: t.passengerCategory,
      passengerCount: t.passengerCount,
      issuedAt: t.issuedAt,
    })),
  };

  const res = await apiClient.post('/tickets/sync', payload);
  const { syncedTicketUuids = [], duplicateTicketUuids = [] } = res.data;
  const resolvedSet = new Set([...syncedTicketUuids, ...duplicateTicketUuids]);

  const remainingQueue = queue.filter((t) => !resolvedSet.has(t.ticketUuid));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remainingQueue));

  return {
    synced: syncedTicketUuids.length,
    duplicates: duplicateTicketUuids.length,
    remaining: remainingQueue.length,
  };
}
