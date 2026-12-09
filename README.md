# AnyList

AnyList shopping lists: view, add and check off items

_Listes de courses AnyList pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

Cloud integration (internet access required) using the unofficial API of the AnyList web app, like the Home Assistant integration [ha-anylist](https://github.com/moryoav/ha-anylist). Each shopping list is a device; scene triggers, scene actions and a dashboard widget are included.

## Install

From Gladys: **Integrations** → external integrations store → **AnyList** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-anylist · Open in a codespace: https://codespaces.new/gboulvin/gladys-anylist

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-anylist:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
