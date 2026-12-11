# SwiftCare nearby places and invoice design

**Status:** Implementation complete; location configuration issue corrected  
**Date:** 2026-12-11

## Goal

Polish the existing Orders and printable invoice experience to match the supplied invoice references, and add consent-based, live nearby pharmacy and diagnostic-place discovery. Keep the existing checkout, payment, and price calculations intact.

## Findings from the current code

- The `orders` tab and `CheckoutHistoryScreen` already show completed checkouts and expand their invoice snapshots.
- `CashlessInvoiceDocument` already prints or saves through the browser print dialog and includes item names, provider names, quantities, and saved checkout totals.
- Older passes without `invoice_data` cannot be reconstructed into item-level invoices. The UI must label these records as summary-only instead of inventing line items.
- The location modal currently simulates GPS. The provider catalog is a fixed Nagpur demo list with preset distances; `coords.x/z` are 3D-scene coordinates, not map coordinates.
- This Vite app has no existing live places integration or Express API server.
- TomTom Maps tools are available in the assistant, but they cannot be called by the deployed SwiftCare website. They confirmed the `PHARMACY` POI category; no diagnostic-laboratory category was returned for the category terms, so the app will use a text query for labs.
- Maps Census only supplies aggregate business counts, not individual places, so it cannot power the nearby directory.
- Lovable has one project in the connected workspace, but its file list is a generic Vite/shadcn shell and does not identify as SwiftCare. Do not edit that separate project; implement in the open SwiftCare workspace.

## Proposed design

### Checkout history and invoice

- Keep the existing Orders tab and order records; no route, database, or checkout contract change.
- Restyle the invoice as a high-contrast warm ivory paper sheet with a cocoa header and restrained antique-gold details, based on the colored template.
- Use the other invoice image only for information hierarchy: issuer/reference/date, patient and fulfilment details, item rows, and totals. Use SwiftCare checkout data only.
- Identify each line's selected pharmacy or lab, neighborhood when available, quantity, unit rate, and line total.
- Use the pass code as the invoice reference, and the saved payment method and timestamp as checkout details. Do not add GST/tax figures, legal seller details, signature, address, or other facts the app does not store.
- Add a low-contrast diagonal `SWIFTCARE` watermark behind the printable content. Keep the footer clear that the document is a SwiftCare checkout price snapshot, not the provider's tax invoice.
- Keep the existing print/save-PDF action. No PDF dependency is needed.

### Live nearby pharmacy and diagnostic listings

- Use browser geolocation only after the user selects **Use my location**. Keep exact coordinates in memory for the current session; do not store or transmit them to Supabase.
- Tell the user before the browser permission prompt that coordinates are sent with only a pharmacy/lab place query to TomTom when configured, or OpenStreetMap as the no-key/failure fallback. SwiftCare keeps them only in session memory and does not send them to Supabase.
- Query the TomTom Places Search API Discover endpoint for pharmacies and diagnostic laboratories near the coordinates, restricted to India and the selected 2/5/10 km radius. Use the discovered pharmacy category where supported and a text query for diagnostic labs.
- Show live place name, address, distance, phone, and website only when the API returns them. Add a directions link from the returned coordinates.
- Keep these place listings visually distinct from SwiftCare-priced partners. External place results do not prove SwiftCare pricing, inventory, stock, licensing, or NABL accreditation; they must not be used to populate price cards or provider quotes.
- Provide loading, permission-denied, unavailable, no-results, and retry states. Manual/default location and the existing directory remain available when GPS or the API is unavailable. If TomTom is unconfigured or fails, use a single OpenStreetMap Overpass query and show attribution plus a data freshness caveat.
- No silent tracking or background refresh. Re-fetch only when the user requests location or changes the search radius.

### API configuration and privacy

- Add an optional `VITE_TOMTOM_API_KEY` configuration placeholder; never put an actual key in source control. Vite loads `.env.local`, not `.env.example`; the local runtime file is ignored by `.gitignore`.
- Use TomTom Places Search API Discover. Current TomTom documentation recommends Places Search for new integrations and lists 5,000 free monthly Discover requests. A TomTom key must be provisioned by the project owner and restricted to the deployed domain and the Places product.
- Use the TomTom REST API directly from the app; the assistant-side plugin cannot act as the deployed website's runtime data source. Do not add a framework, SDK, server, or dependency.

## Files/components expected to change

- `src/components/CashlessInvoiceDocument.tsx` — invoice hierarchy, watermark, and print layout markup.
- `src/components/CheckoutHistoryScreen.tsx` — presentation refinements for order records and invoice sections.
- `src/index.css` — colored invoice sheet and print styling.
- `src/components/Modals.tsx` — real user-triggered geolocation and accessible permission/error status.
- `src/App.tsx` — in-memory location state and nearby-place fetch orchestration.
- `src/components/DirectoryScreen.tsx` — separate live-nearby listings, preserving existing priced partner comparisons.
- `src/services/tomtomPlaces.ts` (new) — typed API request/response normalization and graceful errors.
- `src/services/browserLocation.ts` (new) — one-shot browser geolocation and user-safe errors.
- `src/components/TopAppBar.tsx` — show when nearby results use the current browser location.
- `.env.example` — documented TomTom key placeholder.
- `src/services/*.test.ts` and `src/components/CashlessInvoiceDocument.test.tsx` — service, invoice, and privacy-facing behavior tests.

## Verification after approval

- Run the existing TypeScript lint/build scripts and existing `node:test` tests as requested.
- Review permission denial, unsupported geolocation, no-result, loading, retry, and reduced-motion behavior.
- Confirm checkout creates the invoice with current item/provider snapshots, and browser print output contains only the open invoice with the watermark.
- Confirm the local TomTom key is visible to Vite without printing it. A live request still requires the browser user's location permission.

## Source references

- [TomTom Places Search Discover API](https://docs.tomtom.com/places-search-api/documentation/places-search/discover)
- [TomTom current pricing](https://docs.tomtom.com/pricing)
- [TomTom API key management best practices](https://docs.tomtom.com/platform/documentation/api-best-practices/api-key-management-best-practices)
- [Overpass API browser/CORS documentation](https://dev.overpass-api.de/command_line.html)
- [OpenStreetMap healthcare tags](https://wiki.openstreetmap.org/wiki/Key:healthcare)

## Approval gate

The user approved this design on 2026-12-11. TomTom's browser key is optional because the app has an OpenStreetMap fallback; keys remain local, domain-restricted, and never pasted into chat or committed.

## Implementation notes

- The approved browser-side integration prefers TomTom Places Discover when `VITE_TOMTOM_API_KEY` is configured, then falls back to OpenStreetMap Overpass if the key is absent or TomTom fails. Vite ignores `.env.example`, so the user's supplied value was moved into ignored `.env.local` and the example was restored to a placeholder. Vite's `loadEnv` confirmed the runtime key is loaded without printing it.
- GPS remains opt-in, is held in React memory for the current session, and is sent only with pharmacy/lab search requests. Radius changes re-run the search; there is no watcher or background refresh.
- Live place cards do not claim SwiftCare prices, stock, licensing, or lab accreditation. The fixed Nagpur partner catalog remains separate.
- OpenStreetMap is a public community dataset with browser CORS support; its instance can be busy and its listings can be incomplete or stale. The UI credits OpenStreetMap and advises users to confirm details.
- New checkouts already save item-level invoice snapshots; the success view and Orders page share the printable invoice. Legacy records without item snapshots now render as summary-only.
- Verified after the location repair: all 22 existing and added `node:test` cases pass, `npm run lint` passes, and `npm run build` succeeds.
- The build reports the pre-existing Vite `__dirname` config warning and the existing large JavaScript chunk warning. A real GPS-backed request was not made during this repair; the service flows are verified with mocked TomTom and OpenStreetMap responses.
