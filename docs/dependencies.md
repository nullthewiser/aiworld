# Dependencies

Direct npm packages, with versions and licences as installed on 2026-12-31. `package-lock.json` is the full list, including indirect ones.

| Package | Version | Licence | Used by | Type |
| --- | --- | --- | --- | --- |
| `@ai-sdk/openai-compatible` | 3.0.112 | Apache-2.0 | packages/ai | runtime |
| `@capacitor/android` | 9.2.1 | MIT | apps/web | runtime |
| `@capacitor/cli` | 9.2.1 | MIT | apps/web | dev |
| `@capacitor/core` | 9.2.1 | MIT | apps/web | runtime |
| `@capacitor/ios` | 9.2.1 | MIT | apps/web | runtime |
| `@dicebear/core` | 9.4.3 | MIT | apps/web | runtime |
| `@dicebear/open-peeps` | 9.4.3 | MIT | apps/web | runtime |
| `@dimforge/rapier3d-compat` | 0.21.0 | Apache-2.0 | apps/web | runtime |
| `@fastify/static` | 8.3.0 | MIT | apps/server | runtime |
| `@heroiclabs/nakama-js` | 2.8.0 | Apache-2.0 | apps/backend, apps/web | runtime |
| `@ionic/vue` | 9.1.2 | MIT | apps/web | runtime |
| `@opentelemetry/api` | 1.10.0 | Apache-2.0 | apps/web | runtime |
| `@opentelemetry/exporter-logs-otlp-http` | 0.303.0 | Apache-2.0 | apps/web | runtime |
| `@opentelemetry/exporter-metrics-otlp-http` | 0.303.0 | Apache-2.0 | apps/web | runtime |
| `@opentelemetry/resources` | 3.2.0 | Apache-2.0 | apps/web | runtime |
| `@opentelemetry/sdk-logs` | 3.2.0 | Apache-2.0 | apps/web | runtime |
| `@opentelemetry/sdk-metrics` | 3.2.0 | Apache-2.0 | apps/web | runtime |
| `@playwright/test` | 1.66.1 | Apache-2.0 | apps/web | dev |
| `@recast-navigation/core` | 0.44.0 | MIT | apps/web | runtime |
| `@recast-navigation/generators` | 0.44.0 | MIT | apps/web | runtime |
| `@rollup/plugin-commonjs` | 29.1.2 | MIT | apps/backend | dev |
| `@rollup/plugin-json` | 6.2.0 | MIT | apps/backend | dev |
| `@rollup/plugin-node-resolve` | 16.1.0 | MIT | apps/backend | dev |
| `@rollup/plugin-typescript` | 12.4.0 | MIT | apps/backend | dev |
| `@vueuse/core` | 15.1.0 | MIT | apps/web | runtime |
| `@types/json-logic-js` | 2.0.8 | MIT | apps/backend | dev |
| `@vitejs/plugin-vue` | 6.1.2 | MIT | apps/web | dev |
| `ai` | 7.1.23 | Apache-2.0 | packages/ai | runtime |
| `ajv` | 8.21.0 | MIT | packages/domain | dev |
| `electron` | 45.8.3 | MIT | apps/desktop | dev |
| `electron-builder` | 26.18.0 | MIT | apps/desktop | dev |
| `fastify` | 5.12.10 | MIT | apps/server | runtime |
| `json-logic-js` | 2.0.5 | MIT | packages/domain | runtime |
| `maplibre-gl` | 5.24.2 | BSD-3-Clause | apps/web | runtime |
| `gltf-validator` | 2.0.0-dev.3.10 | Apache-2.0 | contributed packs | development |
| `mistreevous` | 4.3.1 | MIT | packages/ai | runtime |
| `mocha` | 11.8.2 | MIT | root | dev |
| `nakama-runtime` | 1.50.0 | Apache-2.0 | apps/backend | dev |
| `pure-rand` | 8.4.2 | MIT | packages/domain | runtime |
| `rollup` | 5.2.1 | MIT | apps/backend | dev |
| `ipaddr.js` | 2.5.0 | MIT | apps/web | runtime |
| `simplex-noise` | 4.0.3 | MIT | packages/domain | runtime |
| `testcontainers` | 12.2.4 | MIT | apps/backend tests | dev |
| `three` | 0.188.0 | MIT | apps/web | runtime |
| `tslib` | 2.9.1 | 0BSD | apps/backend | dev |
| `turbo` | 2.11.19 | MIT | root | dev |
| `typescript` | 5.9.3 | Apache-2.0 | root | dev |
| `vite` | 8.4.6 | MIT | apps/web | dev |
| `vue` | 3.5.49 | MIT | apps/web | runtime |
| `vue-router` | 5.7.7 | MIT | apps/web (Ionic needs it) | runtime |
| `vue-i18n` | 11.7.3 | MIT | apps/web | runtime |

## Not from npm
| Item | Used for |
| --- | --- |
| `node:24`, `eclipse-temurin:21` images | app and job containers |
| Microsoft.UI.Xaml 2.8.7 (NuGet) | Xbox shell |
| Ollama (optional, installed by you) | local models |
| Nakama 3.43.0 (Apache-2.0) and PostgreSQL 16 | game backend |
| Open Peeps portraits (CC0, via DiceBear), OpenStreetMap data (ODbL, credit shown on the map), Open-Meteo data (CC BY 4.0, credited) | art, maps, weather |
| OpenTofu providers: docker, aws, digitalocean, google | infrastructure |
| GitHub actions: checkout, cache, setup-node, setup-java, setup-dotnet, setup-msbuild, setup-opentofu, upload and download artifact | pipelines |
| `game-ci/steam-deploy` (third party, receives Steam login data) | Steam upload |
| `christopherhx/gitea-upload-artifact` (third party) | artifacts on Gitea |
| `gitea/gitea`, `gitea/act_runner` images | self-hosting |

Check licences again before selling commercial licences, and pin third-party actions to a commit.

## .NET tests
`Testcontainers.PostgreSql` 4.17.0 (MIT) starts a real PostgreSQL for the identity tests, so `test.ps1` needs Docker.
