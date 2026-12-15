# Changelog

## 0.1.10 — Sydney West city banner

- Fix the missing banner for YSWS: explicitly resolve the served city Sydney (Wikidata Q3130) when the airport-to-city association is absent from the airport query.
- Retrieve the city image from Wikidata and resolve the image URL, author and license from Wikimedia Commons. Existing source/credit validation, local-photo priority and `online_images: false` are retained.
- 56 offline automated tests, including the YSWS city lookup, rejected missing credits/untrusted URLs, local photos and disabled online lookup. The live public lookup also returns Sydney with valid author/license metadata.
- Update through HACS and reload the frontend. Manual installations should use `?v=0.1.10`.

## 0.1.9 — Western Sydney International

- Add Sydney Ouest / Western Sydney International (Nancy-Bird Walton) Airport: ICAO `YSWS`, IATA `WSI`, Australia. The catalog now contains 1,154 airports; Sydney Kingsford Smith (`YSSY` / `SYD`) remains a separate entry.
- Include Sydney city labels for the 13 supported languages and searches by code, French name and official English name.
- Embed `Australia/Sydney` for YSWS, including daylight-saving changes, without an online time-zone lookup.
- 53 offline automated tests, including YSWS search, read-only provisional selection, the existing Sydney airport and both seasonal UTC offsets.
- Update through HACS and reload the frontend. Manual installations should use `?v=0.1.9`. No integration or entity configuration migration is required.

## 0.1.8 — Guided configuration and lighter flight boards

### Added

- A visual editor with five collapsible sections: Data, Display, Tracked flights, Banner and clocks, and Advanced.
- Entity suggestions by friendly name or ID, filtered by expected domain; detection proposals require explicit review/application.
- Live diagnostics for source availability, ICAO validity and flight arrays/counts.
- Validated per-airport photo/city/time-zone forms and departure/arrival field mappings with nested paths.
- Translations for the new editor in the existing 13 languages, with English fallback and RTL support.

### Fixed

- Identical configuration echoes from Home Assistant no longer rebuild inputs during blur and lose the next click.
- Existing YAML options, unrelated airport settings and pending drafts survive normal editor interactions.

### Performance

- Decorative character panels are created only around each table's scroll window, with a two-row buffer on either side. All flight rows, accessible text, hover titles and global column-width calculations are retained.
- Incoming rows show their latest values immediately. Visible character cycling, cell/row ordering and Departures-before-Arrivals sequencing are retained.
- Offline Edge scenario, 50 flights per board / three visible rows / animations off: 16,936 → 3,208 board DOM elements; 5,200 → 624 panels; 293 → 71.2 ms median synchronous update time. Results are local, not a guarantee for all devices.

### Validation and upgrade

- 52 offline automated tests pass. A separate read-only Home Assistant test card was checked with 50 departures and 50 arrivals, including scrolling to the final row and reopening the editor.
- The maintainer reports physical phone/tablet acceptance of the new editor as passed, separately from the automated responsive tests.
- Existing card YAML remains compatible; no entity/integration/automation migration is needed. Actions remain disabled by default.
- After the release is published, update through HACS and reload the frontend. If necessary, refresh the Companion app frontend cache. Manual installs should update the resource query version to `0.1.8`.

## 0.1.7

- Readable phone tables with independent horizontal scrolling, retaining desktop/tablet auto-fit.
- English country aliases remain searchable with Home Assistant's active-language Intl polyfill.

[Published 0.1.7 notes](https://github.com/JustKidding49/oasis-flightradar-card/releases/tag/v0.1.7)
