import { onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccountQueryCache } from '@/shared/api/account-query-cache';
import { ALIA_ACCOUNT_QUERIES, EMAIL_ALERTS_MUTATION_KEY } from '@/shared/api/query-keys';

const stored = new Map<string, string>();
const storage = {
  getItem: async (key: string) => stored.get(key) ?? null,
  setItem: async (key: string, value: string) => void stored.set(key, value),
  removeItem: async (key: string) => void stored.delete(key),
};
const SKILLS = ['skills', 'installed'];

function launch(buster: string = ALIA_ACCOUNT_QUERIES.buster) {
  const client = new QueryClient();
  const cache = createAccountQueryCache({ client, storage, ...ALIA_ACCOUNT_QUERIES, buster });
  return { client, cache };
}

/** A has skills on screen, and its app is closed. */
async function accountALeaves() {
  const { client, cache } = launch();
  cache.activate('A');
  await cache.settled();
  client.setQueryData(SKILLS, ['A’s skill']);
  client.setQueryData(['credits'], { balance: 10 });
  cache.detach();
  await cache.settled();
}

beforeEach(() => stored.clear());
afterEach(() => onlineManager.setOnline(true));

describe('the account’s persisted queries', () => {
  it('draws a returning person’s skills, and nothing that holds money', async () => {
    await accountALeaves();
    const { client, cache } = launch();
    cache.activate('A');
    await cache.settled();
    expect(client.getQueryData(SKILLS)).toEqual(['A’s skill']);
    expect(client.getQueryData(['credits'])).toBeUndefined();
  });

  it('never shows one account’s data to another, and gives it back on the way back', async () => {
    await accountALeaves();
    const { client, cache } = launch();
    cache.activate('A');
    await cache.settled();
    cache.activate('B');
    // Gone before anybody renders B, not once storage answers.
    expect(client.getQueryData(SKILLS)).toBeUndefined();
    await cache.settled();
    expect(client.getQueryData(SKILLS)).toBeUndefined();
    cache.activate('A');
    await cache.settled();
    expect(client.getQueryData(SKILLS)).toEqual(['A’s skill']);
  });

  it('deletes what was stored and empties the client on a sign-out', async () => {
    await accountALeaves();
    const { client, cache } = launch();
    cache.activate('A');
    await cache.settled();
    client.setQueryData(['credits'], { balance: 10 });
    cache.activate(null);
    await cache.settled();
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect([...stored.keys()]).toEqual([]);
  });

  it('drops what another shape of the data wrote', async () => {
    await accountALeaves();
    const { client, cache } = launch('app999');
    cache.activate('A');
    await cache.settled();
    expect(client.getQueryData(SKILLS)).toBeUndefined();
    expect([...stored.keys()]).toEqual([]);
  });

  it('removes only the account’s mutation when the account changes', async () => {
    const { client, cache } = launch();
    cache.activate('A');
    await cache.settled();
    onlineManager.setOnline(false);
    const build = (mutationKey: readonly unknown[]) =>
      client.getMutationCache().build(client, { mutationKey, mutationFn: async () => {} });
    const own = build(EMAIL_ALERTS_MUTATION_KEY);
    const other = build(['unrelated']);
    void own.execute(undefined);
    void other.execute(undefined);
    await vi.waitFor(() => expect(own.state.isPaused && other.state.isPaused).toBe(true));
    cache.activate('B');
    expect(client.getMutationCache().getAll()).toEqual([other]);
    cache.detach();
    client.clear();
  });
});
