# Western Trout Intelligence — simpler waterbody reports (v2.1)

This build expands the original stream lookup into a multi-source fishing-intelligence foundation. It is designed to be honest about data coverage: it distinguishes a live query from a portal link, a fish survey from a stocking event, a river-specific hatch reference from a broad seasonal possibility, and a report-derived signal from a validated forecast.

## What is implemented

### 1. Twelve-state source registry and normalized record shape

All 12 western states are registered in `data/state-sources.js`: Alaska, Arizona, California, Colorado, Idaho, Montana, Nevada, New Mexico, Oregon, Utah, Washington, and Wyoming. Each has official agency links for stocking, fish management, and surveys. State records are normalized into fields such as water, species, quantity, average length, date, method, hatchery, and source record ID.

**Important coverage boundary:** the registry does not mean all 12 state databases have a working automated feed. This version has structured stocking adapters for Utah (public DWR HTML table) and Montana (FWP ArcGIS Fish Stocking Records layer). The other ten states have official portal links registered but are explicitly returned as `portal_only` until a stable public data interface and its terms/field definitions are verified. Their records are not fabricated or treated as zero. State survey/species-distribution links are registered, but automated fish-survey matching is not yet implemented for all agencies.

### 2. Stocking and fish-population evidence

- Utah: queries the public DWR fish stocking table and normalizes abbreviations such as `FK` → `Fork`, `CR` → `Creek`, `R` → `River`, and `RES` → `Reservoir`. This allows names such as `Diamond Fork River` to match agency records such as `DIAMOND FK R`.
- Montana: queries the FWP Fisheries Information System ArcGIS layer 38, matching the waterbody/location comment and normalizing species, count, size, stocking date, strain, method, reason, and hatchery.
- Other states: returns an official agency source link and `portal_only` status.
- Fish presence, species composition, wild reproduction, and current abundance remain `unknown` unless direct fish-survey evidence is connected. Stocking history is never used as proof of current fish presence or natural reproduction.

### 3. Live water and weather data

- USGS Water Data OGC API v1: nearest monitoring-location lookup and latest continuous observations. Only the nearest station is queried; the interface no longer creates multiple station-specific report fragments.
- National Weather Service API: seven-day point forecast for the approximate waterbody midpoint. The report shows one compact day-by-day table with conditions, high/low, and precipitation chance.
- Flow and water temperature are not synthesized when the API returns no relevant measurement. A nearby gauge is not automatically assumed representative for the entire waterbody.

### 4. Hatch and dry-fly outlook

- The report displays a compact timetable with estimated clock-time windows for likely seasonal insect groups.
- These are broad estimated windows, explicitly marked low confidence; they are not claims of a confirmed hatch. Temperature- and river-specific calibration remains future work.
- Reservoirs/lakes receive a stillwater-specific midge/caddis possibility table rather than a river hatch list.
- River-specific hatch references are linked where registered. Provo River Upper and Middle references are distinct; Henry’s Fork is treated as a separate Snake River tributary fishery, not merged into the Snake mainstem report.

### 5. Local fly-shop and angler reports

- The report API combines public web-indexed reports, configured local shop pages, and selected state-agency regional reports into one short summary.
- Provo River reports are separated into Upper, Middle, and Lower searches; Snake River mainstem and Henry’s Fork are separate; Logan River receives upper/canyon and lower section searches. Section cards appear only when the waterbody has named sections.
- Diamond Fork and Scofield include Utah DWR regional report references.
- Report extraction is a clue, not verified field data. Private, paywalled, unindexed, or blocked forums may not be available.

### 6. Ratings and unknown handling

- Overall fishing potential and solitude stay `unknown` until the necessary evidence and calibration data exist.
- A provisional dry-fly report signal can appear when a dated direct fly-shop report contains explicit dry-fly language. It is labeled as a report signal, not a catch probability or a validated forecast.
- Numeric flow suitability, temperature suitability, hatch probability, and pressure scores are intentionally withheld until reach-specific baselines and validation data exist.

## API routes

- `GET /api/streams?name=Scofield%20Reservoir&state=Utah&type=reservoir` — USGS 3DHP waterbody and flowline search.
- `GET /api/streams?name=Diamond%20Fork%20River&state=Utah&type=river` — alias-aware partial-name search for rivers and tributaries.
- `GET /api/intelligence?name=Diamond%20Fork&state=Utah&lat=39.98&lon=-111.35&type=freestone` — stocking, fish-evidence status, one nearest USGS reference station, seven-day NWS forecast, and estimated hatch timetable.
- `GET /api/reports?name=Provo%20River&state=Utah` — one combined report summary plus separate section searches where relevant.
- `GET /api/sources` — all 12 state source records and integration status.

## Deploy to Vercel

1. Replace the files in the GitHub repository connected to the Vercel project with the contents of this folder. Keep `index.html`, `package.json`, `vercel.json`, `api/`, and `data/` at the Vercel project root.
2. Commit and push to the connected branch, or import this folder as a new Vercel project.
3. In Vercel, confirm the Root Directory is the folder containing `index.html`, `package.json`, `vercel.json`, `api/`, and `data/`.
4. Open the deployed URL and test `Scofield Reservoir` / Utah, `Diamond Fork River` / Utah, `Provo River` / Utah, and `Snake River` / Idaho.
5. Inspect Vercel → Functions → Logs if an external agency or RSS service returns an error.

No API keys are configured. Public services may rate-limit, change field names, or block automated requests. The app reports errors and missing data rather than substituting invented values.

## Local checks

Run `npm run check` (or `node --check` on each file) to verify JavaScript syntax. This is a static syntax check, not a live end-to-end test of external agency services. The search endpoint was also exercised with mocked USGS responses for Scofield Reservoir and Diamond Fork River to verify that the waterbody layer and abbreviation aliases are handled.

## Known next integrations

1. Obtain and validate stable query/download interfaces for stocking and fish survey datasets in Idaho, Wyoming, Colorado, Nevada, Arizona, New Mexico, California, Oregon, Washington, and Alaska.
2. Match state fish-survey records to individual mapped reaches and distinguish observation date, sampling method, abundance, species, and wild/stocked status.
3. Parse additional river-specific hatch charts into month/temperature/section profiles and validate emergence windows with local entomology and shop reports.
4. Match each reach to representative gauges, establish historical flow/temperature percentiles, and avoid using a distant gauge as a proxy.
5. Add report-quality scoring, report observation dates, and independent source corroboration.
6. Build a defensible pressure model from access-point use, visitation, remoteness, and validated local observations. Solitude remains unknown until then.
7. Add legal-access layers and state-specific stream-access law/easement logic; public ownership alone is not a guarantee of legal stream access.
