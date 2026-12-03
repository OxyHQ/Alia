# Environment

Alia's rule: the environment holds **real secrets** and **endpoints that cannot be derived**, and
nothing else. A tunable, a limit, a model name, a derivable URL, a feature flag or an id is code (or
Oxy/Gemies configuration), not a variable. `packages/app/__tests__/env-surface.test.ts` enforces it.

## What exists

| Name | Where | Why it is not code |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | optional, development only (`packages/app/.env`) | A device or emulator cannot reach the host's `localhost`; unset, the app uses `http://localhost:4150` in development and `https://api.gemies.ai` in a release. |
| `GOOGLE_SERVICES_JSON` | EAS file secret | The FCM push config for the Android build. |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | org secrets, `deploy-frontends.yml` | Deploys the `alia-app` Worker. |
| `EXPO_PUBLIC_ALIA_FIXTURES` | set by the repo's own scripts | Picks the fixtures entry when bundling; never a platform setting. |
| `APP_VARIANT` | local native builds | Builds a dev app beside the release app; never set in CI or EAS. |

The Oxy API URL and Alia's public client id are constants in
`packages/app/src/shared/platform/oxy.json`, read by the app, `app.config.ts` and the OTA workflow. There is no GitHub repository variable, no `eas.json` `env`, and the Worker
(`wrangler.toml`) declares no variable or secret: it only uses the `ASSETS` binding.

The backend's configuration (API, integrations, SSM, ECS) lives with [OxyHQ/Gemies](https://github.com/OxyHQ/Gemies).
