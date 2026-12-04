/**
 * Writes `worker/app-routes.generated.json`: the patterns of every address the app has a screen
 * for, so the Worker can answer anything else with a real 404. They come from Expo Router's own
 * route manifest over `app/`, so no route is listed by hand. `bun run build` runs this, and
 * `worker/__tests__/app-routes.test.ts` fails when the committed file is behind `app/`.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

export const OUTPUT = fileURLToPath(
  new URL('../worker/app-routes.generated.json', import.meta.url),
);

export function appRoutePatterns() {
  const { createRoutesManifest } = require('@expo/router-server/build/routes-manifest');
  const requireContext =
    require('expo-router/build/testing-library/require-context-ponyfill').default;
  const { EXPO_ROUTER_CTX_IGNORE } = require('expo-router/_ctx-shared');
  const { expo } = require('../app.json');

  const appDir = fileURLToPath(new URL('../app', import.meta.url));
  const files = requireContext(appDir, true, EXPO_ROUTER_CTX_IGNORE)
    .keys()
    // Metro's default block list keeps tests out of the bundle; they are not screens.
    .filter((file) => !file.includes('/__tests__/'));
  const manifest = createRoutesManifest(files, expo.extra.router);

  return [...manifest.htmlRoutes, ...manifest.redirects, ...manifest.rewrites]
    .map((route) => route.namedRegex)
    .sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const patterns = appRoutePatterns();
  writeFileSync(OUTPUT, `${JSON.stringify(patterns, null, 2)}\n`);
  console.log(`generate-app-routes: ${patterns.length} route patterns.`);
}
