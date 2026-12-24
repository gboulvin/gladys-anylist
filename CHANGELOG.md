# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An AnyList server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-09

### Added

- First version of the AnyList integration, created from the Gladys JavaScript template.
- Each AnyList shopping list is a device with an "Items to buy" counter, read at the user's refresh interval.
- Scene triggers "Item added" and "Item checked off", fired when a change made in AnyList is read.
- Scene actions to add, check off, uncheck and remove an item, and to uncheck a whole list.
- "Shopping list" dashboard widget with the live counter, the items to buy and refresh / uncheck-all buttons.
- "Test the connection" button in the configuration, and `fr`, `de`, `es` texts everywhere.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1): no upgrade needed.

### Removed

- The demonstration devices, weather provider, scene trigger, action and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-anylist/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-anylist/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-anylist/releases/tag/v1.1.0
