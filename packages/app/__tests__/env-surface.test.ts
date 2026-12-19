import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Alia's environment is as small as it can be: a real secret, or an endpoint that cannot be derived,
 * and nothing else. A tunable, a model, a derivable URL or a flag is code. This holds the surface
 * where it is, so a new variable is a decision in a diff and not a drift (docs/environment.md).
 */
const APP = fileURLToPath(new URL('..', import.meta.url));
const REPO = join(APP, '..', '..');

/** Every variable the app's own code may read, and why. */
const ALLOWED_APP_ENV = new Set([
  // The one endpoint that cannot be derived: a device or emulator reaching a dev API on the host's LAN.
  'EXPO_PUBLIC_API_URL',
  // Build switch for the validation-fixtures bundle; only the repo's own scripts set it.
  'EXPO_PUBLIC_ALIA_FIXTURES',
  // Local native build selector (a dev build beside the release app); never set in CI or EAS.
  'APP_VARIANT',
  // EAS file secret: the path of google-services.json (FCM push config).
  'GOOGLE_SERVICES_JSON',
]);

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-fixtures',
  '.expo',
  '__tests__',
  'scripts',
]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP_DIRS.has(name) ? [] : sources(path);
    return /\.(?:[cm]?[jt]sx?)$/.test(name) ? [path] : [];
  });
}

describe('the environment surface', () => {
  it('reads no variable outside the allowed few', () => {
    const found = new Map<string, string[]>();
    for (const file of sources(APP)) {
      const text = readFileSync(file, 'utf8');
      for (const [, name] of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
        found.set(name, [...(found.get(name) ?? []), relative(APP, file)]);
      }
    }
    const unexpected = [...found].filter(([name]) => !ALLOWED_APP_ENV.has(name));
    expect(unexpected).toEqual([]);
  });

  it('declares no build env in eas.json: the app has no per-profile configuration', () => {
    const eas = JSON.parse(readFileSync(join(APP, 'eas.json'), 'utf8'));
    for (const [name, profile] of Object.entries<{ env?: unknown }>(eas.build)) {
      expect(profile.env, `eas.json build.${name}.env`).toBeUndefined();
    }
  });

  it('uses no GitHub variable and only the Cloudflare deploy secrets and the release test account', () => {
    const workflows = join(REPO, '.github', 'workflows');
    const secrets = new Set<string>();
    for (const name of readdirSync(workflows)) {
      const text = readFileSync(join(workflows, name), 'utf8');
      expect(text, `${name} reads a GitHub variable`).not.toMatch(/\$\{\{\s*vars\./);
      for (const [, secret] of text.matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g)) secrets.add(secret);
    }
    // The test account's password: the Android release signs it in for its signed-in smoke on an emulator (oxy#2785).
    expect([...secrets].sort()).toEqual([
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_API_TOKEN',
      'OXY_TEST_ACCOUNT_PASSWORD',
    ]);
  });

  it('has one copy of the Oxy client id: the OTA workflow reads it from the app file', () => {
    const workflow = readFileSync(join(REPO, '.github', 'workflows', 'publish-update.yml'), 'utf8');
    expect(workflow).not.toMatch(/oxy_dk_/);
    expect(workflow).toContain('src/shared/platform/oxy.json');
  });
});
