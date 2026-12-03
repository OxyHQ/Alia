/**
 * The signed-in account's React Query data across restarts and account switches. It was
 * `OxyProvider`'s `accountQueries` until `@oxy.so/services` 15; the conversations, their
 * collections and a gemie's profile now persist in `@gemies/sdk`'s own account store.
 *
 * - Stored by account (`alia_account_queries:<id>`): a restore can only hydrate its own account.
 * - On a change of account, the leaving account's latest state is written, then its persisted
 *   queries and the account's mutations leave memory before anybody renders the next one.
 * - A sign-out deletes what was stored and empties the client.
 */
import {
  dehydrate,
  type DehydratedState,
  hashKey,
  hydrate,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';

const KEY_PREFIX = 'alia_account_queries';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const WRITE_THROTTLE_MS = 1_000;

export interface AccountQueryStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface AccountQueryCacheConfig {
  client: QueryClient;
  storage: AccountQueryStorage;
  /** Query-key roots (`queryKey[0]`) that are the account's and survive a restart. */
  roots: readonly string[];
  /** Mutation keys that are the account's: dropped from memory when it changes. */
  mutationKeys: readonly (readonly unknown[])[];
  /** The shape of what is stored; a blob written under another one is dropped. */
  buster: string;
}

export interface AccountQueryCache {
  /** The signed-in account now (`null`: none). Synchronous in memory; storage follows. */
  activate(accountId: string | null): void;
  /** Write now and stop watching. */
  detach(): void;
  /** Resolves once everything asked of storage so far is done. */
  settled(): Promise<void>;
}

export function createAccountQueryCache({
  client,
  storage,
  roots,
  mutationKeys,
  buster,
}: AccountQueryCacheConfig): AccountQueryCache {
  const persisted = new Set(roots);
  const owned = new Set(mutationKeys.map((key) => hashKey(key)));
  const owns = (query: Pick<Query, 'queryKey'>): boolean => {
    const root = query.queryKey[0];
    return typeof root === 'string' && persisted.has(root);
  };
  // What is stored is read back from memory, so it must stay there as long as it is on disk.
  for (const root of roots) client.setQueryDefaults([root], { gcTime: Number.POSITIVE_INFINITY });

  let accountId: string | null = null;
  let generation = 0;
  let restored = false;
  let stop: (() => void) | undefined;
  let io: Promise<unknown> = Promise.resolve();
  const enqueue = (operation: () => Promise<unknown>) => {
    // A storage that refuses costs a cold start, never the app.
    io = io.then(operation).catch(() => undefined);
  };
  const keyFor = (id: string) => `${KEY_PREFIX}:${encodeURIComponent(id)}`;
  const serialize = () =>
    JSON.stringify({
      buster,
      timestamp: Date.now(),
      clientState: dehydrate(client, {
        shouldDehydrateQuery: (query) => query.state.status === 'success' && owns(query),
        shouldDehydrateMutation: () => false,
      }),
    });

  const watch = (key: string) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      clearTimeout(timer);
      timer = undefined;
      const blob = serialize();
      enqueue(() => storage.setItem(key, blob));
    };
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (owns(event.query)) timer ??= setTimeout(write, WRITE_THROTTLE_MS);
    });
    stop = () => {
      clearTimeout(timer);
      unsubscribe();
    };
  };

  const stopWatching = () => {
    stop?.();
    stop = undefined;
  };

  const restore = () => {
    const id = accountId;
    if (id === null) return;
    const current = generation;
    const key = keyFor(id);
    enqueue(async () => {
      const raw = await storage.getItem(key).catch(() => null);
      // Same tick as the hydrate: a switch in between cannot be missed.
      if (current !== generation) return;
      const blob = parse(raw);
      if (blob && blob.buster === buster && Date.now() - blob.timestamp <= MAX_AGE_MS) {
        hydrate(client, blob.clientState);
      } else if (raw !== null) {
        await storage.removeItem(key).catch(() => undefined);
        if (current !== generation) return;
      }
      restored = true;
      watch(key);
    });
  };

  const dropFromMemory = () => {
    client.removeQueries({ predicate: owns });
    const mutations = client.getMutationCache();
    for (const mutation of mutations.getAll()) {
      const key = mutation.options.mutationKey;
      if (key && owned.has(hashKey(key))) mutations.remove(mutation);
    }
  };

  /** Keep the account's latest state, once its own blob is in memory to be overwritten. */
  const flush = () => {
    if (accountId === null || !restored) return;
    const key = keyFor(accountId);
    const blob = serialize();
    enqueue(() => storage.setItem(key, blob));
  };

  return {
    activate(next) {
      if (next === accountId) {
        // Back after `detach` (a remount): read again and watch.
        if (next !== null && !restored) restore();
        return;
      }
      const previous = accountId;
      flush();
      generation += 1;
      stopWatching();
      dropFromMemory();
      accountId = next;
      restored = false;
      if (next === null && previous !== null) {
        client.clear();
        const key = keyFor(previous);
        enqueue(() => storage.removeItem(key));
      }
      restore();
    },
    detach() {
      flush();
      generation += 1;
      stopWatching();
      restored = false;
    },
    settled: () => io.then(() => undefined),
  };
}

interface Blob {
  buster: string;
  timestamp: number;
  clientState: DehydratedState;
}

function parse(raw: string | null): Blob | null {
  if (!raw) return null;
  try {
    const blob = JSON.parse(raw) as Blob;
    return blob?.clientState && typeof blob.timestamp === 'number' ? blob : null;
  } catch {
    return null;
  }
}
