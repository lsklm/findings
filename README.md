# Investigation Findings

A React, TypeScript and Chakra UI app for browsing investigation findings. Supports search by entity, notes and case ID, matching-text highlighting, a type filter, column sorting, and a finding detail dialog. Click a finding ID
to inspect its normalized fields, source link and expandable original record. Dates display in Estonian format using Europe/Tallinn time; hovering shows the source timestamp.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev:server # terminal 1: API on port 3000
# In another terminal:
npm run dev        # Vite frontend, proxies /api to port 3000
```

```sh
npm test
npm run build
npm run lint
npm run preview
```

## Data and architecture

The source dataset is `data/findings.json`. It is preserved unchanged.
`shared/findings.ts` validates and normalizes records. `server/loadFindings.ts`
provides a Node loader to call once at server startup. The resulting array can be
shared by HTTP and MCP services. An in-memory array is sufficient for 1,032 static
records and preserves their source ordering and duplicate records.

The frontend searches and sorts through the HTTP API. Typing is debounced by
200 ms, and outdated requests are cancelled. Search and sorting functions live
in `shared/`; the service in `server/findings.ts` can also be called by future MCP
tools. No database or extra runtime framework is needed for this static dataset.
Reload the server after changing the data file.

## Production server and API

```sh
npm run build
npm start
# Open http://localhost:3000
```

The Node server serves the built frontend and API on one port. `PORT` defaults to
3000 and `HOST` to `0.0.0.0`; set them through environment variables if needed.
`npm run preview` previews only the frontend build and does not provide the API;
use `npm start` for the integrated app.

- `GET /api/findings`: accepts `q`, `type`, `caseId`, `sortBy`, `sortDirection`.
  Returns `{ findings, total, totalRecords, availableTypes }`. The type dropdown
  uses all normalized dataset types, even when the current search has no matches. All matching records are returned;
  there is no pagination. Default order is `observedAt` descending.
- `q` matches entity, notes or any case ID. Filters combine with AND. `type` is
  trimmed/lowercased and `ipv4` maps to `ip`; `caseId` is an exact case-ID filter.
- Sort columns: `id`, `caseIds`, `entity`, `type`, `sourceUrl`, `observedAt`, `notes`.
  Directions: `ascending`, `descending`. Missing values sort last.
- `GET /api/findings/:id`: returns `{ finding }`, 404 when missing, or 409 with
  an explicit ambiguous result containing all records sharing the ID.
- `GET /api/cases`: returns `{ cases: [{ id, findingCount }] }`, including each
  case in array-valued memberships. Missing cases are omitted.
- `GET /api/health`: returns `{ status: "ok" }` after successful dataset loading.
- Invalid/repeated search parameters return 400, unsupported methods 405, and
  unexpected server errors 500. Query length is limited to 1,000 characters.

Example: `/api/findings?q=beaconing&type=ip&sortBy=observedAt&sortDirection=descending`.

Only `dist/index.html` and `dist/assets/` are served as static files. Source data
is accessed through the API. MCP transport and Podman packaging remain pending.

## Normalization decisions

- `caseId` becomes `caseIds: string[]`: a single string becomes one entry, arrays
  are retained, and null/missing cases become `[]`. Entries are trimmed and blank
  entries omitted. The table displays them comma-separated and searches every ID.
- Entity values are trimmed, preserving capitalization and internal whitespace.
- Types are trimmed and lowercased; `ipv4` maps to `ip`. Other types, including
  `url`, are preserved rather than discarded or guessed.
- Numeric timestamps are Unix milliseconds. Valid numeric and string timestamps
  become UTC ISO strings. Invalid/missing timestamps become null, while their
  originals remain available. Current string timestamps all include a timezone.
- Null/missing notes become empty strings. Existing note text is preserved.
- Each normalized record contains an `original` copy of its source fields.
  The table displays only the selected normalized fields.
- Malformed record shapes or unexpected field types fail loading with an error,
  rather than silently dropping records.

## Duplicate IDs

All 1,032 records are retained. `F-10578` and `F-10401` each occur twice.
An ID is therefore not a unique record key. `getFindingById` returns a
`found`, `not_found`, or `ambiguous` result; ambiguous results contain all matching
records. It never silently chooses or overwrites one. The UI keeps each returned row distinct and opens details from that exact
selected record. It does not look up details by ID or select the first duplicate.
Source links open in a new tab; only HTTP(S) URLs become clickable. Missing or
invalid URLs remain text. The dialog supports Escape/Close and restores focus
to the selected ID button.

The HTTP adapter returns HTTP 409 for ambiguous IDs. The future MCP adapter
should report an explicit tool error.

## Search assumptions and checks

Search is a case-insensitive, Unicode NFC-normalized substring match across
entity, notes, or any case ID. An empty query returns all records. Estonian and
English text are supported without stemming, translation, or fuzzy matching.
Original strings remain available for display and inspection.

`npm test` checks the full dataset, timestamp conversion, case-ID arrays, null
values, type aliases, and duplicate lookup behavior. Build and lint checks cover
the frontend integration.

HTTP handler tests cover search/filter combinations, default sorting, ID errors,
case counts and health. They invoke the actual request listener without binding
a port, so they also run in restricted environments.
