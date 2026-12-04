import { describe, expect, it } from 'vitest';
import { appRoutePatterns } from '../../scripts/generate-app-routes.mjs';
import committed from '../app-routes.generated.json';

describe('the route patterns the Worker answers 200 to', () => {
  it('are the ones Expo Router finds in app/ (`bun run generate:routes`)', () => {
    expect(committed).toEqual(appRoutePatterns());
  });

  it('do not swallow an address no screen takes', () => {
    // A `[param]` screen at the root of `app/` would make every one-segment address a page.
    const matches = committed.filter((pattern) => new RegExp(pattern).test('/zzz-not-a-route-404'));
    expect(matches).toEqual([]);
  });
});
