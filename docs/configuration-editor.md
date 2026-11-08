# Visual configuration editor

The editor follows your Home Assistant language. The examples below use synthetic data; entity names and IDs depend on your installation. The editor changes the card configuration, not the integration or device settings.

## 1. Data

Select the airport text entity and optional departure/arrival sensors. Inputs suggest friendly names and entity IDs in the expected domains. **Detect entities** searches for Flightradar/FR24 role names in English/French and opens proposals. Review the integration instance and sensor role before applying: a statistics sensor is not a flight-list sensor. Ambiguous matches stay unselected. Manual entry remains available when detection cannot recognize a renamed or localized entity.

Diagnostics distinguish missing/unavailable entities, incompatible domains, invalid ICAO values, missing flight-list attributes and available flight counts. An empty array is valid. Diagnostics read current frontend entity states; they do not invoke services.

## 2. Display

Choose 1–30 visible rows and enable/disable departure/arrival character-cycle animations. Disabling them preserves panel styling and clock behavior. Only visible rows animate. Decorative panels outside the scroll window and its small buffer are released; scrolling restores the latest values without replaying old updates.

## 3. Tracked flights

Select the optional tracked-flight sensor. **Allow tracking actions** is off by default (`read_only: true`). Enable it only when you intend to submit airport/follow changes, then configure the add/remove text entities and clear button. Hiding action settings preserves their stored values. Read-only is a card interface guard, not an account-permission boundary.

## 4. Banner and clocks

Choose whether the card may look up online photos/time zones. Add a per-airport row for a four-letter ICAO code, optional city/photo and IANA time zone, then explicitly save it. Invalid codes, duplicate entries, unsafe image URLs and invalid time zones are rejected before the row is applied.

Use a `/local/...` path or an HTTPS image URL. The editor does not upload/delete photos; the card loads the selected airport's configured image. Existing photo metadata is retained when editing unrelated values. A row needs a photo or time-zone override; a city alone is not an override. Removing saved settings affects that airport's card overrides, not files or entities.

Time-zone suggestions use browser data, with a small offline fallback. Manual entry is supported, including `UTC`. The local clock follows the device time zone; the airport clock follows its airport's time zone.

## 5. Advanced

Set the flight-list attribute (default `flights`) and individual time, city, flight number and status mappings for departures/arrivals. Dot-separated nested paths are accepted. Placeholders show defaults; clearing an edited mapping restores that default. Unrelated YAML keys are retained.

## Compatibility and acceptance

Existing YAML is supported. Detection, validation and mapping behavior have offline regression coverage. The editor was also checked in an isolated read-only Home Assistant dashboard with 50 flights in each table. The maintainer reports phone/tablet acceptance as passed; native suggestion-popup behavior still depends on the browser.

![Editor preview with synthetic entities](editor-desktop.png)

![Phone layout preview with synthetic entities](editor-mobile.png)
