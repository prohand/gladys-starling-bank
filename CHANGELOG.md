# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-03

### Added

- First version of the Starling Bank integration, created from the Gladys JavaScript template.
- Read-only connection to the Starling Bank public API (v2) with a personal access token, production or sandbox environment, configurable refresh interval and a "Test the connection" button.
- One device per account (effective balance, cleared balance, pending transactions) and one per open savings space (amount saved, target), in the account currency, with history.
- Scene triggers: balance changed (money in / money out), savings goal reached, Starling connection lost.
- Scene actions: refresh the balances, get the balance of an account or savings space.
- "Starling balances" dashboard widget: a tile per account, progress of the savings spaces, refresh button.
- Manifest, messages and documentation in English, French, German and Spanish; the store lists the integration for the United Kingdom (`countries: ["GB"]`), cloud transport only.
- Cover image drawn for the integration.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1, already the one of the template).

### Removed

- The template's demo devices (weather station, switch, light, plug, motion sensor, camera), the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/prohand/gladys-starling-bank/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-starling-bank/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-starling-bank/releases/tag/v1.1.0
