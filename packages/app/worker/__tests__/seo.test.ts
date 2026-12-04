import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PUBLIC_PAGES, SITE_URL } from '../../src/shared/seo/pages';
import worker from '../index.js';
import { assetServer } from './asset-server';

const env = assetServer({
  '/robots.txt': 'text/plain',
  '/sitemap.xml': 'application/xml',
  '/llms.txt': 'text/plain',
});
const get = (path: string, method = 'GET') =>
  worker.fetch(new Request(`https://alia.onl${path}`, { method }), env);

const publicFile = (name: string) =>
  readFileSync(new URL(`../../public/${name}`, import.meta.url), 'utf8');

const canonicalOf = (html: string) => html.match(/rel="canonical" href="([^"]*)"/)?.[1];
const descriptionOf = (html: string) => html.match(/name="description" content="([^"]*)"/)?.[1];

describe('an address the app has a screen for', () => {
  it.each([
    '/',
    '/?code=abc&state=xyz',
    '/download',
    '/download/',
    '/subscribe',
    '/connectors',
    '/notifications',
    '/settings',
    '/settings/usage?success=true',
    '/settings/connectors?mcp_oauth_state=s&mcp_oauth_code=c',
    '/authorize?app=discord&token=t',
    '/channel-auth',
    '/forgot-password',
    '/reset-password?token=t',
    '/c/0192f0c1-aaaa',
    '/shared/t1',
    '/invite/ABC123',
    '/org-invite/tok.en',
    '/skills/create',
    '/skills/import',
    '/skills/pdf-forms',
    '/skills/edit/66f0',
    '/(app)/settings/usage',
    '/(biglayout)/subscribe',
  ])('answers %s with the app and a 200', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('etag')).toBeNull();
    expect(await response.text()).toContain('<div id="root">');
  });

  it('answers HEAD the same way, without a body', async () => {
    const response = await get('/c/abc', 'HEAD');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });
});

describe('an address the app has no screen for', () => {
  it.each([
    '/zzz-not-a-route-404',
    '/skills',
    '/invite',
    '/c',
    '/c/abc/extra',
    '/settings/nope',
    '/login',
    '/developers/documentation',
  ])('answers %s with a 404 the app can still draw, never listed', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const html = await response.text();
    expect(html).toContain('<div id="root">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('application/ld+json');
  });

  it.each([
    '/nope.png',
    '/sitemap-blog.xml',
    '/.well-known/assetlinks.json',
    '/.well-known/apple-app-site-association',
  ])('answers the missing file %s with a plain 404', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain');
  });

  it('leaves the files of the export alone', async () => {
    for (const path of ['/robots.txt', '/sitemap.xml', '/llms.txt']) {
      expect((await get(path)).status, path).toBe(200);
    }
  });
});

describe('the head of a page', () => {
  it('gives every public page its own title, description and canonical', async () => {
    const descriptions = new Set<string>();
    for (const path of Object.keys(PUBLIC_PAGES)) {
      const response = await get(`${path}?utm_source=x`);
      expect(response.headers.get('x-robots-tag'), path).toBeNull();
      const html = await response.text();
      expect(canonicalOf(html), path).toBe(`${SITE_URL}${path}`);
      expect(html).not.toContain('<title>Alia</title>');
      const description = descriptionOf(html);
      expect(description, path).toBeTruthy();
      descriptions.add(description as string);
    }
    expect(descriptions.size).toBe(Object.keys(PUBLIC_PAGES).length);
  });

  it('spells the canonical one way: no group, trailing slash or query', async () => {
    expect(canonicalOf(await (await get('/(biglayout)/download/?a=1')).text())).toBe(
      `${SITE_URL}/download`,
    );
    expect(canonicalOf(await (await get('/c/abc?x=1')).text())).toBe(`${SITE_URL}/c/abc`);
  });

  it('never lists a page that is somebody’s own', async () => {
    for (const path of ['/shared/abc123', '/c/abc', '/invite/ABC', '/settings']) {
      const response = await get(path);
      expect(response.headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
      const html = await response.text();
      expect(html, path).toContain('<meta name="robots" content="noindex, nofollow" />');
      expect(descriptionOf(html), path).toBeUndefined();
    }
  });

  it('declares the organization and the website', async () => {
    const html = await (await get('/')).text();
    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
    const types = JSON.parse(json as string)['@graph'].map(
      (node: { '@type': string }) => node['@type'],
    );
    expect(types).toEqual(['Organization', 'WebSite']);
    expect(html.indexOf('application/ld+json')).toBeLessThan(html.indexOf('</head>'));
  });

  it('writes a path into the head as text, never as markup', async () => {
    const html = await (await get('/c/$&"><script>')).text();
    expect(html).not.toContain('"><script>');
    expect(canonicalOf(html)).toBe(`${SITE_URL}/c/$&amp;%22%3E%3Cscript%3E`);
  });
});

describe('the home page', () => {
  it('says what Alia is inside the root the app replaces', async () => {
    const html = await (await get('/')).text();
    expect(html).toMatch(/<div id="root"><main id="static-home">[\s\S]*<h1>Meet Alia<\/h1>/);
    expect(html).toContain('<p>An assistant that remembers what matters');
  });

  it('keeps those words and the social card to the bare root', async () => {
    expect(await (await get('/')).text()).toContain(
      'property="og:image" content="https://alia.onl/og-image-editorial.jpg?v=28a5732f42"',
    );
    for (const path of ['/download', '/shared/abc123', '/c/123', '/?token=sample', '/nope']) {
      const html = await (await get(path)).text();
      expect(html, path).not.toContain('static-home');
      expect(html, path).not.toContain('og-image-editorial.jpg');
    }
  });
});

describe('the files a crawler reads', () => {
  const pages = Object.keys(PUBLIC_PAGES).map((path) => `${SITE_URL}${path}`);

  it('lists exactly the public pages in the sitemap', () => {
    const listed = [...publicFile('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(listed).toEqual(pages);
  });

  it('links exactly the public pages of this site in llms.txt', () => {
    const llms = publicFile('llms.txt');
    expect(llms).toMatch(/^# Alia\n\n> /);
    const linked = [...llms.matchAll(/\]\((https:\/\/alia\.onl[^)]*)\)/g)].map((m) => m[1]);
    expect(linked).toEqual(pages);
  });

  it('names only the sitemap that exists in robots.txt', () => {
    expect(publicFile('robots.txt').match(/^Sitemap: .*$/gm)).toEqual([
      `Sitemap: ${SITE_URL}/sitemap.xml`,
    ]);
  });
});
