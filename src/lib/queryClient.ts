import { defaultShouldDehydrateQuery, QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { kvStore } from './kvStore';

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 401 || status === 403 || status === 429) return false;
  return true;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 2 * 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
    },
    mutations: {
      retry: 0,
    },
  },
});

const persister = createSyncStoragePersister({ storage: kvStore, key: 'app-rq-cache' });

/**
 * What is kept to show without a connection, encrypted. Leave out a query with data
 * that should not be stored at all: `useQuery({ ..., meta: { persist: false } })`.
 */
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: 24 * 60 * 60 * 1000,
  // Change this when the shape of cached data changes
  buster: 'v2',
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      defaultShouldDehydrateQuery(query) && query.meta?.persist !== false,
  },
};

/** Forget all data of the user, in memory and on the phone. */
export function clearQueryCache() {
  queryClient.clear();
  void persister.removeClient();
}
