# v0.1.8 — Guided configuration and lighter flight boards

Configure the card through five focused editor sections, with searchable entity suggestions, reviewed detection proposals and source diagnostics. Per-airport photo/time-zone overrides and flight-field mappings can now be edited without YAML. The editor supports the card's existing 13 languages and preserves advanced settings.

Flight boards retain every flight and its accessible text while creating decorative character panels only around the scroll window. In an offline Edge scenario with 50 flights per board, three visible rows and animations disabled, board DOM elements dropped by about 81% (16,936 → 3,208); median synchronous update time went from 293 to 71.2 ms. These are local measurements, not a performance guarantee for all devices. Character-cycle sequencing and phone horizontal scrolling remain supported.

Also fixed: Home Assistant configuration echoes could replace the focused input and swallow the next click after typing.

## Validation

- 52 automated tests, network blocked and Home Assistant services simulated.
- Read-only Home Assistant acceptance with 50 departures and 50 arrivals, including last-row scrolling and editor reopening.
- The maintainer reports phone/tablet acceptance of the new editor as passed. Automated responsive tests also pass.

## Upgrade

Update **Oasis Flightradar Card** through HACS and reload the browser/Companion frontend. Existing YAML is compatible; no Home Assistant entity, integration or automation migration is needed. Tracking actions remain disabled by default. For manual installs, use `/local/oasis-flightradar-card.js?v=0.1.8` and avoid duplicate resources.

The release asset `oasis-flightradar-card.js` must match `dist/oasis-flightradar-card.js` from tag `v0.1.8`. Sources and build scripts are included in the source archive. GPL-3.0-only; existing third-party notices and photo attribution remain applicable.
