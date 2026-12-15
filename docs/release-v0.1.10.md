# v0.1.10 — Sydney West city banner

Fixes the missing city banner when following **Sydney Ouest / Western Sydney International (YSWS)**.

The airport query currently returns no city photo for this ICAO code. The card now uses the verified association **YSWS → Sydney (Wikidata Q3130)** and retrieves Sydney's image directly, then resolves the author and license through Wikimedia Commons. Photo credits remain available in the banner.

Local image overrides still take priority. Setting `online_images: false` still disables online lookups; that mode requires a local photo. No images are bundled or copied into the release.

## Validation and update

56 offline automated tests pass, including the new city lookup, credit/source validation and offline/local-image behavior. The public Wikidata/Commons lookup was also verified with valid Sydney photo metadata.

Update through HACS and reload the browser/Companion frontend. For manual installs, use `?v=0.1.10`. Existing configuration is compatible; no entity or integration changes are needed.

The attached JS matches the source tag. Sources and SHA-256 checksums are included. GPL-3.0-only; individual photo licenses and attribution remain applicable.
