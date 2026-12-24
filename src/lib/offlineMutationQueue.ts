import axios from 'axios';
import { randomUUID } from 'expo-crypto';
import { addBreadcrumb, captureException } from '@/lib/sentry';
import { http } from '@/services/http';
import { kvStore } from './kvStore';
import { queryClient } from './queryClient';

const STORAGE_KEY = 'app-mutation-queue';
const MAX_RETRIES = 3;
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 h

export interface QueuedMutation {
  id: string;
  endpoint: string;
  method: 'post' | 'put' | 'patch' | 'delete';
  data?: unknown;
  invalidateKeys?: string[];
  createdAt: number;
  retries: number;
}

function loadQueue(): QueuedMutation[] {
  try {
    const queue = JSON.parse(kvStore.getItem(STORAGE_KEY) ?? '[]') as QueuedMutation[];
    return queue.filter((m) => Date.now() - m.createdAt < MAX_AGE_MS);
  } catch {
    return [];
  }
}

function saveQueue(queue: QueuedMutation[]) {
  if (queue.length === 0) kvStore.removeItem(STORAGE_KEY);
  else kvStore.setItem(STORAGE_KEY, JSON.stringify(queue));
}

/**
 * Keep a change to send later. Call this when a request fails with `isOfflineError`,
 * and only for requests that may arrive twice: the answer can get lost on the way.
 */
export function enqueueMutation(mutation: Omit<QueuedMutation, 'id' | 'createdAt' | 'retries'>) {
  const queue = loadQueue();
  queue.push({ ...mutation, id: randomUUID(), createdAt: Date.now(), retries: 0 });
  saveQueue(queue);
  addBreadcrumb('offline-queue', `Enqueued ${mutation.method} ${mutation.endpoint}`, {
    queueSize: queue.length,
  });
}

/** The request never got an answer. */
export function isOfflineError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

let draining: Promise<{ succeeded: number; failed: number }> | null = null;

/**
 * Send the queue, oldest first. `OfflineGate` calls this when the app starts and
 * when the connection is back.
 */
export function drainMutationQueue(): Promise<{ succeeded: number; failed: number }> {
  draining ??= drain().finally(() => {
    draining = null;
  });
  return draining;
}

async function drain() {
  let succeeded = 0;
  let failed = 0;

  for (const { id } of loadQueue()) {
    // Read it again: the user can sign out or add a change while we wait for an answer
    const mutation = loadQueue().find((m) => m.id === id);
    if (!mutation) continue;
    const { endpoint: url, method, data } = mutation;

    try {
      await http.request({ url, method, data });
      succeeded++;
      saveQueue(loadQueue().filter((m) => m.id !== id));
      for (const key of mutation.invalidateKeys ?? []) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    } catch (error) {
      // The later ones can depend on this one, so stop until the server answers again
      if (isOfflineError(error)) break;

      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const canRetry = !status || status >= 500 || status === 429 || status === 401;
      if (canRetry && mutation.retries + 1 < MAX_RETRIES) {
        saveQueue(loadQueue().map((m) => (m.id === id ? { ...m, retries: m.retries + 1 } : m)));
        break;
      }
      failed++;
      saveQueue(loadQueue().filter((m) => m.id !== id));
      captureException(error, { offlineMutation: `${method} ${url}`, status });
    }
  }

  return { succeeded, failed };
}

/** Returns the current count of pending mutations. */
export function pendingMutationCount(): number {
  return loadQueue().length;
}

/** Clear the entire queue (on sign-out). */
export function clearMutationQueue() {
  saveQueue([]);
}
