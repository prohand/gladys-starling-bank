# Starling Bank

Starling Bank account: balance of the account and savings spaces, in [Gladys Assistant](https://gladysassistant.com).

_Soldes de vos comptes Starling Bank et de vos espaces d'épargne dans Gladys._

- One device per account (effective balance, cleared balance, pending transactions) and per savings space (saved, target).
- Scene triggers (balance changed, savings goal reached, connection lost), scene actions (refresh, get a balance) and a dashboard widget.
- Read-only personal access token, cloud API, UK accounts.

An external integration built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-starling-bank/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Starling Bank** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

The code lives in `src/`: `starling.js` (API client), `devices/` (accounts and savings spaces), `sync.js` (refresh loop and scene triggers), `scenes.js`, `widgets.js`, `actions.js`. The tests use the SDK's fake Gladys and a fake Starling API (`test/fixtures.js`), never the network.

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-starling-bank · Open in a codespace: https://codespaces.new/prohand/gladys-starling-bank

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-starling-bank:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
