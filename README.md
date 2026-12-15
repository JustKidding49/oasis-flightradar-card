# Oasis Flightradar Card

An airport-style Home Assistant dashboard card: city banner, split-flap clocks, ICAO search, departures, arrivals and flight tracking — in one standalone JavaScript module.

[Latest release](https://github.com/JustKidding49/oasis-flightradar-card/releases/latest) · [Français](README.fr.md) · [Report an issue](https://github.com/JustKidding49/oasis-flightradar-card/issues)

**Version 0.1.10 · GPL-3.0-only · Maintained by JustKidding49**

Available in the **official HACS default catalog** since October 20, 2026. Search for **Oasis Flightradar Card** directly in HACS; no custom repository is required. [Approval and merged submission](https://github.com/hacs/default/pull/11540).

Fixed in **0.1.10**: Sydney Ouest (`YSWS`) now resolves Sydney's city banner even when the airport-to-city link is missing from the Wikidata airport query. Online photo credits and local/offline settings are preserved. See [release notes](docs/release-v0.1.10.md).

## Quick installation — no custom repository

[![Open Oasis Flightradar Card in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=JustKidding49&repository=oasis-flightradar-card)

1. With **HACS already installed**, click the button above and select your Home Assistant instance if prompted. It opens this card's HACS page; it does not install anything automatically.
2. Click **Download**, then reload Home Assistant in your browser.
3. Add **Oasis Flightradar Card** to your dashboard and select your Flightradar24 entities.

Alternatively, open **HACS**, search for **Oasis Flightradar Card** and download it from the **Dashboard** category. **No custom repository is needed.** The [Flightradar24 integration](https://github.com/AlexandrErohin/home-assistant-flightradar24) must be configured separately. See [detailed installation](#hacs-installation) and [configuration](#configuration).

## Automatic language selection

The card and visual editor follow the current user's Home Assistant interface language (`hass.locale.language`, with `hass.language` as a compatibility fallback). No YAML language option is required. Changing the interface language also updates the card, including open dialogs, without changing any Home Assistant entity.

Supported languages: French, English, German, Spanish, Italian, Hungarian, Portuguese, Indonesian, Chinese (Simplified), Hindi, Bengali, Arabic and Urdu. Regional variants such as `en-GB`, `pt-BR` and `hu-HU` use their base translation. Unsupported or missing language settings, as well as missing translation entries, fall back to English. Translations are bundled locally; no translation service or network request is used.

Arabic and Urdu interfaces use right-to-left layout. Flight boards retain the same left-to-right column order; ICAO codes and clock digits remain left-to-right and clocks retain 24-hour Latin digits. Sensor statuses, photo metadata and custom titles remain as supplied by their source; the card does not modify integration data. Translation wording welcomes review by native speakers.

### Localized airport search

The search dialog displays and searches city/country names in the Home Assistant language. For example, Hungarian `Bécs` / `becs` or `Ausztria` finds Vienna (`LOWW`, `VIE`). Original names, English city/country names and ICAO/IATA codes remain searchable. Results are sorted by localized country and airport title; changing language preserves the current search and provisional selection without submitting it.

All 217 catalog countries/territories have ISO region mappings. Country display names use the browser's local `Intl.DisplayNames` data, with bundled English names as a fallback. The embedded Wikidata snapshot (October 4, 2026, CC0) identifies cities for 845 of 1,154 airports; translation availability varies (760 Hungarian labels). Missing city translations fall back to English, and unmatched cities retain their original catalog city name. Coverage is not claimed to be complete. Official airport names, patronyms and brands are preserved; the localized city is displayed alongside them when needed. No online translation/search request is made.

Custom `airports` entries can provide `country_code` (ISO region) and `city_names` (for example `{en: "Vienna", hu: "Bécs"}`). A custom city override never inherits translations for a different bundled city with the same ICAO code. Only the selector/catalog display is localized; flight sensor data and banner photo metadata are unchanged.

The ten-language set follows total speakers (first and second language), using the [2026 Ethnologue ranking reproduced here](https://en.wikipedia.org/wiki/List_of_languages_by_total_number_of_speakers), not a native-speaker-only ranking. German, Italian and Hungarian are additionally included.

## Preview

Public previews use synthetic flight data and the fallback banner: no live traffic, private entities or Home Assistant connection. Local or automatically fetched city photos can be configured, with attribution.

![Desktop preview: clocks and side-by-side flight boards](https://raw.githubusercontent.com/JustKidding49/oasis-flightradar-card/main/docs/desktop.png)

<details>
<summary>Phone and tablet previews</summary>

### Phone

![Phone preview](https://raw.githubusercontent.com/JustKidding49/oasis-flightradar-card/main/docs/mobile.png)

### Tablet

![Tablet preview](https://raw.githubusercontent.com/JustKidding49/oasis-flightradar-card/main/docs/tablet.png)

</details>

## Features

- Dynamic city banner with local images or credited Wikimedia Commons photos.
- Device-local and airport-local clocks using IANA time zones and daylight-saving rules. Hours/minutes flip; seconds update instantly.
- Search 1,154 airports by name, city, country, ICAO or IATA, or enter an ICAO code manually.
- Departures/arrivals with sticky headers, vertical scrolling and ten visible rows by default. Tables stack on narrow screens.
- Character cycling without half-panel rotation: shortest path through `space → A…Z → 0…9 → : → - → space`.
- Sequential updates: time, destination/origin, flight, status, then next row; departures before arrivals. Only visible rows animate; reduced-motion preferences disable cycling.
- After an airport switch, the first fresh data for each board appears instantly, even if the sensors update separately or temporarily become unavailable. Later updates animate normally.
- Five panels for time and six for flight numbers. Destination/status widths are calculated from both boards; on desktop and tablet, long text scales down, with original text accessible and available on hover.
- On phone-sized viewports (600px or less), panels retain a readable size and each board scrolls horizontally independently. Ten rows and sticky column headers are preserved; the page itself does not scroll horizontally.
- Followed-flight summaries, Flightradar24 links, add/remove forms and confirmation before clearing follows.
- Visual configuration editor; **read-only mode enabled by default**.

No additional `card-mod`, `browser_mod`, external flight card, JavaScript CDN or framework is required. Followed flights use native summaries rather than an external photo carousel.

## Requirements

Configure the [Flightradar24 integration](https://github.com/AlexandrErohin/home-assistant-flightradar24) first. Sensors must expose a `flights` attribute containing a list of objects. Entity IDs vary: select your own entities instead of copying the example unchanged.

A modern browser supporting `DecompressionStream` is required for the bundled catalog. The card reads Home Assistant entities; it does not authenticate directly with Flightradar24 or ask for passwords/tokens.

## HACS installation

1. Open **HACS** and search for **Oasis Flightradar Card**.
2. Open the card's entry in the **Dashboard** category.
3. Download **Oasis Flightradar Card** and reload your browser.
4. Check `/hacsfiles/oasis-flightradar-card/oasis-flightradar-card.js` is registered as a **JavaScript module**. Do not keep a second manual/inline copy.
5. Add the card, select your entities and keep `read_only: true` while checking configuration.

HACS manages the resource version query in storage-mode dashboards. If an old copy remains cached, hard-reload the browser or reset the frontend cache in the Companion app.

### Custom repository fallback

If the card is not yet visible in your HACS search, refresh HACS and check your filters. As a fallback, open **HACS → Custom repositories** and add `https://github.com/JustKidding49/oasis-flightradar-card`, category **Dashboard**, then follow the installation steps above. Existing custom-repository installations can keep updating normally; do not uninstall or register a second copy of the card.

### Manual installation

Download `oasis-flightradar-card.js` from the latest release, put it in Home Assistant's existing `www` directory and register `/local/oasis-flightradar-card.js?v=0.1.10` as a JavaScript module. Bump the query version on updates. Do not use manual and HACS resources simultaneously.

## Configuration

### Guided visual editor

The editor groups settings into **Data**, **Display**, **Tracked flights**, **Banner and clocks**, and **Advanced**. Choose entities by friendly name or ID, or use **Detect entities** to review suggestions before applying them. Diagnostics show unavailable sources and flight counts. Detection cannot always distinguish multiple integration instances: check the proposed associations.

Configure local photos and IANA time zones per airport without editing YAML. Departure/arrival field mappings also have dedicated inputs, with support for nested paths. Tracking actions remain disabled by default; enabling them is an explicit setting. Existing YAML options are preserved.

See the [visual editor guide](docs/configuration-editor.md) and [release changes](CHANGELOG.md). The editor follows the same 13 Home Assistant languages as the card.

![Visual editor with synthetic data](docs/editor-desktop.png)

### YAML configuration

```yaml
type: custom:oasis-flightradar-card
airport_entity: text.my_airport
departures_entity: sensor.my_departures
arrivals_entity: sensor.my_arrivals
followed_entity: sensor.my_followed_flights
add_entity: text.my_add_flight
remove_entity: text.my_remove_flight
clear_entity: button.my_clear_follows
visible_rows: 10
read_only: true
```

Only `airport_entity` is required. Other entities are optional; missing data is reported and actions without targets are disabled. Explicitly set `read_only: false` to enable follow submissions. Opening search or selecting a provisional result does not write an entity; submitting does. Read-only mode is an interface guard, not an account-permission replacement.

Airport/add/remove entities accept `text` or `input_text`; clear accepts `button` or `input_button`. Prefer native integration entities. Helpers need an existing mechanism connecting them to the integration. No service is called except following a user confirmation/submission.

### Options

| Option | Default | Purpose |
| --- | --- | --- |
| `visible_rows` | `10` | Visible rows, from 1 to 30. |
| `table_animations` | `true` | Enable character-cycle animations in both departure and arrival boards. Available in the visual editor. Set to `false` for immediate updates; panel styling and clocks remain unchanged. |
| `flights_attribute` | `flights` | Attribute containing flight objects. |
| `read_only` | `true` | Block follow-action submissions. |
| `online_images` | `true` | Allow Wikidata/Commons photo lookup. |
| `online_timezones` | `true` | Allow public time-zone lookup for unknown airports. |
| `airport_timezones` | Built-in mappings | Per-card ICAO → IANA overrides. |
| `local_images` | None | ICAO → `{city, url}`; local path or HTTPS URL. |
| `airports` | Bundled catalog | Custom list: `code`, `name`, `country`; optional `city`, `iata`. |
| `departures_fields` | Below | Mappings for `time`, `city`, `flight`, `status`; nested paths allowed. |
| `arrivals_fields` | Below | Equivalent mappings for arrivals. |

Departure defaults: `time_scheduled_departure`, `airport_city`, `flight_number`, `status_text`.
Arrival defaults: `time_scheduled_arrival`, `airport_city`, `flight_number`, `status_text`.

Times accept Unix timestamps **in seconds** or ISO strings with a time zone. Empty flight numbers fall back to `callsign`. Numbers exceeding six characters are visually truncated, with the full value on hover. Unknown time zones show `--:--`, not a misleading local time.

### Local photos and offline lookups

```yaml
airport_timezones:
  LFPB: Europe/Paris
local_images:
  LFPB:
    city: Paris
    url: /local/photos/paris.jpg
online_images: false
online_timezones: false
```

The local clock follows device settings, **not GPS**. Online photo lookup sends the ICAO code to Wikidata; images load from their source. Time-zone fallback downloads the public `mwgg/Airports` database. No Home Assistant credentials are sent. Disable both `online_*` options and provide local photos/time zones to avoid external lookups. Photo credits remain accessible in the banner.

## Troubleshooting

- **Custom element not found:** check resource/module registration and reload. Remove duplicate resources.
- **No flights:** check configured sensors and their `flights` attribute. Coverage is controlled by the integration, not this card.
- **Disabled actions:** check read-only mode, entity mappings and availability. Enable actions only when ready to change real follows.
- **Unknown time zone:** add an `airport_timezones` override.
- **No city photo:** configure a local image or check online lookup availability. The fallback keeps the card usable.

Issue reports should include card/HA/browser versions and redacted configuration or synthetic data. **Never publish tokens, passwords, private URLs or unredacted backups.**

## Development and verification

Requires Node.js 20+. On Windows:

```powershell
npm install
npm run build
npx playwright install chromium
$env:OASIS_BROWSER_CHANNEL='chromium'
npm test
node scripts/screenshots.cjs
```

On Linux/macOS, use `OASIS_BROWSER_CHANNEL=chromium npm test` and the same prefix for screenshots. Tests default to Microsoft Edge without a channel override. `scripts/build.cjs` generates `dist/oasis-flightradar-card.js`; do not edit it directly. `examples/demo.html` runs with synthetic data offline.

**56 automated tests passed** for version 0.1.10. Network requests are blocked and services/airport changes are simulated. Coverage includes safeguards, confirmation/errors, readable phone tables with horizontal scrolling, desktop/tablet auto-fit, time zones, HTML injection prevention, multiple instances, character cycling, airport-switch first refresh, all 13 interface languages, translation completeness and localized city/country search. New coverage includes entity detection review, editor validation, preserved settings/drafts, parent configuration echoes, per-airport photo/time-zone forms, nested field mappings and decorative-panel creation/removal while scrolling. English country aliases remain available independently of the active Intl language.

Flight rows and accessible text are retained, while decorative character panels are mounted only around each table's scroll window. In one offline Edge benchmark with 50 flights per board, three visible rows and animations disabled, board DOM elements fell from 16,936 to 3,208 and median synchronous update time from 293 to 71.2 ms. These local results are not a frame-rate or device-independent guarantee. Reproduce with `node scripts/measure-boards.cjs`.

The maintainer reports phone/tablet acceptance of the new editor as passed, in addition to previously reported action tests. The new editor and board optimization were also checked in an isolated, read-only Home Assistant dashboard with 50 flights per board. These are acceptance results, separate from the automated tests. No exhaustive HA/browser/Companion compatibility matrix is claimed.

## License and credits

Original code: **GPL-3.0-only**. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). OurAirports data is public domain; time-zone data retains its MIT notice. Photos retain their individual licenses and attribution. No third-party flight-card or integration code is bundled. Source/build scripts are available in every release tag; the standalone JavaScript is attached to each release.

Not affiliated with Flightradar24, Home Assistant or HACS. **Not an aviation navigation tool.**
