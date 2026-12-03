import { PERSISTED_DATA_STAMP } from './persisted-data-version';

export const EMAIL_ALERTS_MUTATION_KEY = ['email-alerts-update'] as const;
/**
 * Which of Alia's React Query data belongs to the signed-in account (`account-query-cache.ts`).
 *
 * Persisted, per account, so a returning person's first frame is drawn from what they saw last:
 *  - `skills`: the catalogue and the person's installed skills.
 *
 * The conversations, their messages and collections and a gemie's profile persist the same way,
 * in `@gemies/sdk`'s account store. Kept across deploys while `PERSISTED_DATA_STAMP` holds
 * (`persisted-data-version.ts`).
 *
 * NOT persisted, so they live in memory only: billing (a subscription must never be shown from
 * last week) and everything else. `useAccountLifecycle` resets those when the account changes.
 */
export const ALIA_ACCOUNT_QUERIES = {
  roots: ['skills'],
  mutationKeys: [EMAIL_ALERTS_MUTATION_KEY],
  buster: PERSISTED_DATA_STAMP,
} as const;

export const queryKeys = {
  /** "Avísame de emails importantes" from Alia. */
  emailAlerts: ['email-alerts'] as const,
  skills: {
    catalogue: (filters?: Record<string, string | undefined>) =>
      ['skills', 'catalogue', filters ?? {}] as const,
    installed: ['skills', 'installed'] as const,
    detail: (idOrName: string) => ['skills', 'detail', idOrName] as const,
  },
  credits: {
    info: ['credits'] as const,
    price: ['credit-price'] as const,
    /** The last turn's spending warning, written by the stream and consumed when shown. */
    usageWarning: ['usage-warning'] as const,
  },
  billing: {
    packages: ['credit-packages'] as const,
    plans: (product?: string) => ['subscription-plans', product] as const,
    subscription: (product?: string) => ['subscription', product] as const,
    subscriptionPoll: (product?: string) => ['subscription-poll', product] as const,
    transactions: (limit?: number, offset?: number) => ['transactions', limit, offset] as const,
    entitlements: ['entitlements'] as const,
  },
  referrals: {
    info: ['referral-info'] as const,
    history: ['referral-history'] as const,
  },
  /** Settings > Writing style: the profile learnt from the person's messages (memory only). */
  writingStyle: ['writing-style'] as const,
  /** Settings > Security: recent threats and the audit summary (memory only). */
  audit: {
    threats: ['audit', 'threats'] as const,
    summary: ['audit', 'summary'] as const,
  },
  suggestions: {
    welcome: ['suggestions', 'welcome'] as const,
    search: (query: string) => ['suggestions', 'search', query] as const,
  },
} as const;
