# v0.1.9 — Western Sydney International

**Sydney Ouest / Western Sydney International (Nancy-Bird Walton) Airport** is now included in the airport search:

- ICAO: **YSWS**; IATA: **WSI**; country: Australia.
- Search by `YSWS`, `WSI`, `Sydney Ouest`, `Western Sydney` or the supported localized Sydney city labels.
- Built-in **Australia/Sydney** time zone, including daylight-saving changes. The airport clock works without online time-zone lookup.
- **1,154 airports** in the bundled catalog. Sydney Kingsford Smith (`YSSY` / `SYD`) remains a separate entry.

## Validation and update

53 automated tests pass offline with simulated Home Assistant services, including airport searches, seasonal time-zone offsets and read-only safeguards.

Update through HACS and reload the browser or Companion frontend. For manual installation, update the resource query to `?v=0.1.9`. Existing card configuration remains compatible. Adding an airport to this card does not alter the airport currently followed by the integration or guarantee its flight-data coverage.

The attached JavaScript matches `dist/oasis-flightradar-card.js` from tag `v0.1.9`. Source archive and SHA-256 checksums are included. GPL-3.0-only; third-party notices and photo credits remain applicable.
