import { isAppRoute, renderDocument } from './document.js';

/**
 * Files `@alia.onl/sdk` loads from this origin in every app that still embeds it: the voice call's
 * worklets (`/sdk/voice-worklets/<revision>.js`). A cross-origin `audioWorklet.addModule` needs
 * CORS to run at all. `@gemies/sdk` loads them from `gemies.ai` instead.
 */
const SHARED_PREFIXES = ['/sdk/'];

/**
 * Paths whose file name carries a hash of its content, so a name is never reused for other bytes:
 * `@alia.onl/sdk`'s voice worklets (`<16 hex>.js`, committed and append-only, see
 * `__tests__/voice-worklets-served.test.ts`) and Expo's web export (`/_expo/static/…-<32 hex>.js|css`,
 * `/assets/….<32 hex>.png`). Entry files — `index.html`, `public/` — are not here and keep the
 * asset server's revalidate-every-time default.
 */
const HASHED = [
  /^\/sdk\/voice-worklets\/[0-9a-f]{16}\.js$/,
  /^\/_expo\/static\/.+-[0-9a-f]{32}\.[a-z0-9]+$/,
  /^\/assets\/.+\.[0-9a-f]{32}\.[a-z0-9]+$/,
];
const IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Where the gemies live (Gemies ADR 0034). alia.onl was once the agents' home too: a gemie's thread
 * (`/@pepe`), its page and editor (`/@pepe/details`, `/@pepe/edit`) and the catalogue
 * (`/agents`, `/agents/…`). This app is Alia's alone now, so those addresses — in every link copied
 * from them — move permanently to the same path on Gemies, rather than ending on a page that is
 * not here.
 */
const GEMIES_ORIGIN = 'https://gemies.ai';
const GEMIES_PATH = /^\/(?:@|agents(?:\/|$))/;

/** The same address on Gemies, path and query as they were typed. */
function toGemies(request) {
  const { pathname, search } = new URL(request.url);
  return Response.redirect(`${GEMIES_ORIGIN}${pathname}${search}`, 301);
}

/** A request for a file rather than a page: what a miss under it answers with is not the app. */
function isFile(pathname, hashed) {
  return hashed || pathname.startsWith('/.well-known/') || /\.[^/]*$/.test(pathname);
}

function missingFile() {
  return new Response('Not found', {
    status: 404,
    headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' },
  });
}

/**
 * The app shell as the page at this address (`document.js`): 200 where the app has a screen, 404
 * where it has none, so a crawler is not told a broken link is a page. The 404 is still the shell,
 * and the app draws its own not-found screen on it.
 */
async function page(request, env, found) {
  const url = new URL(request.url);
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url)));
  if (!shell.ok) return shell;
  const { html, indexable } = renderDocument(await shell.text(), url, found);
  const headers = new Headers(shell.headers);
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  headers.delete('ETag');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  if (!indexable) headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (!found) headers.set('Cache-Control', 'no-store');
  return new Response(request.method === 'HEAD' ? null : html, {
    status: found ? 200 : 404,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const isDocumentRequest = request.method === 'GET' || request.method === 'HEAD';
    if (isDocumentRequest && GEMIES_PATH.test(pathname)) return toGemies(request);
    if (isDocumentRequest && isAppRoute(pathname)) return page(request, env, true);

    const response = await env.ASSETS.fetch(request);
    const shared = SHARED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    const hashed = HASHED.some((pattern) => pattern.test(pathname));
    if (isDocumentRequest && response.status === 404) {
      // A file this deploy does not have (an old tab asking for last release's chunk) says so and
      // lets nothing keep it, rather than hand back HTML that a year-long cache would pin to the name.
      return isFile(pathname, hashed) ? missingFile() : page(request, env, false);
    }
    if (!shared && !hashed) return response;
    const served = new Response(response.body, response);
    if (shared) served.headers.set('Access-Control-Allow-Origin', '*');
    // A hashed name's bytes never change, so a browser keeps them and never asks again. The asset
    // server's default (`max-age=0, must-revalidate`) made a returning visitor revalidate every
    // one.
    if (hashed && (response.status === 200 || response.status === 304)) {
      served.headers.set('Cache-Control', IMMUTABLE);
    }
    return served;
  },
};
