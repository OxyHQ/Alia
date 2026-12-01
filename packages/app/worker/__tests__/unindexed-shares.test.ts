import { describe, expect, it } from 'vitest';
import worker from '../index.js';

/** The app shell, as the asset server answers any route of the single-page export. */
const env = {
  ASSETS: {
    fetch: async () =>
      new Response('<!doctype html><html><head><title>Alia</title></head><body></body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
  },
};

const get = (path: string) => worker.fetch(new Request(`https://alia.onl${path}`), env);

describe('a shared conversation is never indexed', () => {
  it('says noindex on /shared/<token>, in the response', async () => {
    const response = await get('/shared/abc123');
    expect(response.status).toBe(200);
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('leaves every other page indexable', async () => {
    expect((await get('/')).headers.get('X-Robots-Tag')).toBeNull();
    expect((await get('/download')).headers.get('X-Robots-Tag')).toBeNull();
  });

  it('only adds the generic social card to the bare root', async () => {
    expect(await (await get('/')).text()).toContain(
      'property="og:image" content="https://alia.onl/og-image-editorial.jpg?v=28a5732f42"',
    );
    for (const path of ['/shared/abc123', '/chat/123', '/?token=sample']) {
      expect(await (await get(path)).text()).not.toContain('og-image-editorial.jpg');
    }
  });
});
