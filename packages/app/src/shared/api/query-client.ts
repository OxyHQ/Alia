/**
 * Alia's React Query client. `OxyProvider` mounted one until `@oxy.so/services` 15, which no
 * longer uses React Query: these are the defaults it gave every query the app ran.
 */
import { retryAfterSecondsOf } from '@oxy.so/core';
import { QueryClient } from '@tanstack/react-query';

const MAX_QUERY_RETRIES = 2;
/** The longest a query waits, silently, for a refusal's `Retry-After`. */
const MAX_RETRY_AFTER_MS = 30_000;

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const value =
    (error as { status?: unknown }).status ??
    (error as { response?: { status?: unknown } }).response?.status;
  return typeof value === 'number' ? value : null;
}

const retryAfterMs = (error: unknown): number => (retryAfterSecondsOf(error) ?? 0) * 1000;

/** Retry only failures that another attempt can plausibly change. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (retryAfterMs(error) > MAX_RETRY_AFTER_MS) return false;
  const status = statusOf(error);
  if (status === null) return true; // a transport error, with no HTTP response
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

/** What the refusal asked for (`Retry-After`), else exponential backoff. */
export function queryRetryDelay(attemptIndex: number, error: unknown): number {
  return retryAfterMs(error) || Math.min(1000 * 2 ** attemptIndex, 30_000);
}

export function createAliaQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: shouldRetryQuery,
        retryDelay: queryRetryDelay,
        refetchOnReconnect: true,
        refetchOnWindowFocus: false,
        // Cached data at once, refreshed behind it.
        networkMode: 'offlineFirst',
      },
      mutations: {
        // A mutation proves no idempotency; one that does opts into retrying itself.
        retry: false,
        // Paused while offline, run when the network is back.
        networkMode: 'offlineFirst',
      },
    },
  });
}
