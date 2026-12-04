# Investigation Findings

The dark mode switch at the top right changes the page, table, filters and dialogs.
It initially follows the system preference and saves your choice in this browser.

A React, TypeScript and Chakra UI app for browsing investigation findings. Supports search by finding ID, entity, notes and case ID, matching-text highlighting, a type filter, column sorting, and a finding detail dialog. Click a finding ID
to inspect its normalized fields, source link and always-visible original record. Dates display in Estonian format using Europe/Tallinn time; hovering shows the source timestamp.

The table starts sorted by ID ascending. Open **Columns** at the top right of the table to show or hide columns using
the **Show columns** checkboxes; all are enabled by default. These
choices last until the page is reloaded and do not change which fields are searched.
If all columns are hidden, a message prompts you to select one.
Click any Case ID in the table to filter by that exact case, including records
with multiple case memberships. The current text search and type filter are
preserved, so all filters combine. The active case appears below search with a
**Clear case filter** button that clears only the case filter.
A compact case summary shows its total findings, counts per type, and earliest
and latest valid observation dates (without times), using Europe/Tallinn. Type
counts are clickable buttons that apply the type filter while preserving the
case and search text; clicking the selected type again clears the type filter. Missing or invalid
dates are counted separately. The summary covers the whole case even when search
or type filters narrow the table.
The daily activity timeline below the summary follows the selected type and
ignores text search. Bars count observations by calendar day in Europe/Tallinn,
including gaps with zero findings. Click a bar to filter table results to that
day; click it again or use **Clear date** to remove the date filter. Changing or
clearing the case also clears the date filter. Undated findings are counted
separately. Date filtering is applied in the browser to the returned results.
Click a Type value in the table to apply that type in the dropdown, keeping the
current search and case filter. Choose **All types** to clear the type filter.
The search field and type selector each show an X clear button when populated.
Each button clears only its own filter and returns focus to its control.
Valid HTTP(S) source URLs are clickable in both the table and details dialog and
open in a new tab. The details dialog uses a responsive two-column layout,
a separate notes panel, and an original record section with no collapse control.
Rows highlight on hover. Click a row, or focus it and press Enter or Space, to
open its details. Case/type buttons and source links retain their own actions.

## Requirements coverage

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Node backend and free-text HTTP search | `server/http.ts`, `server/findings.ts` | Handler and search tests |
| Estonian and English queries | Unicode NFC, case-insensitive substring matching | Estonian/English and decomposed-Unicode tests |
| Dirty JSON handling | `shared/findings.ts`; source values retained | Full dataset and edge-case tests |
| Three MCP tools at `/mcp`, revision 2026-07-28 | `server/mcp.ts` | Transport tests, HTTP/MCP parity, and live official SDK 2.4.0 client check passed |
| Search, highlighting and type filter | `src/App.tsx`, Chakra UI | Typechecked and built; interactive browser review pending |
| Detail view and source link | `src/FindingDetails.tsx` | Typechecked and built; interactive browser review pending |
| Podman execution | `Containerfile`, `scripts/test-container.sh` | Script syntax checked; image build/run pending |

## Run locally

Use Node.js 24 and npm (`nvm use` reads the included `.nvmrc`).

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
```

## Data and architecture

The source dataset is `data/findings.json`. It is preserved unchanged.
`shared/findings.ts` validates and normalizes records. `server/loadFindings.ts`
provides a Node loader to call once at server startup. The resulting array is
shared by HTTP and MCP services. An in-memory array is sufficient for 1,032 static
records and preserves their source ordering and duplicate records.

The frontend searches and sorts through the HTTP API. Typing is debounced by
200 ms, and outdated requests are cancelled. While findings load, skeleton rows
follow the visible column selection and a screen-reader status announces loading.
Search and sorting functions live
in `shared/`; the service in `server/findings.ts` is called by both HTTP routes and MCP
tools. Each search scans the normalized array and sorts its matches. This simple O(n)
scan plus O(m log m) sort is adequate for 1,032 records, and keeps HTTP and MCP
behavior consistent. No database or extra runtime framework is needed. A larger
or frequently changing dataset would justify indexing and pagination.
Reload the server after changing the data file.

## Production server and API

```sh
npm run build
npm start
# Open http://localhost:3000
```

The Node server serves the built frontend and API on one port. `PORT` defaults to
3000 and `HOST` to `127.0.0.1`; set them through environment variables if needed.
`npm run preview` previews only the frontend build and does not provide the API;
use `npm start` for the integrated app.

- `GET /api/findings`: accepts `q`, `type`, `caseId`, `sortBy`, `sortDirection`.
  Returns `{ findings, total, totalRecords, availableTypes }`. The type dropdown
  uses all normalized dataset types, even when the current search has no matches. All matching records are returned;
  there is no pagination. Without explicit sort parameters, the API defaults to
  `observedAt` descending. The table explicitly requests `id` ascending initially.
- `q` matches finding ID, entity, notes or any case ID. Filters combine with AND. `type` is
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
is accessed through the API. The Containerfile packages the frontend, HTTP API and MCP endpoint together.

## Normalization decisions

- `caseId` becomes `caseIds: string[]`: a single string becomes one entry, arrays
  are retained, and null/missing cases become `[]`. Entries are trimmed and blank
  entries omitted. The table displays them as spaced filter buttons and searches every ID.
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

## Dataset findings and unresolved semantics

The supplied file has 1,032 records. Inspection found 122 numeric timestamps,
seven null notes, four entities with surrounding whitespace, one array-valued
case ID, one missing case ID, one blank source URL, and two duplicated IDs.
Type variants include `ipv4`, `IP`, `Domain`, `ALIAS`, `Handle`, and ` email `;
one record uses `url`, outside the six types described in the user story.

These are treated as data-quality issues, not reasons to discard evidence:

- A matching entity does not mean two records are duplicates: separate sources,
  timestamps and case memberships can represent distinct observations.
- Case membership can be plural or unknown. Unknown cases remain empty arrays;
  the app does not invent a case or infer it from another record.
- Unknown type values are retained and appear in the dropdown. No entity is
  reclassified based on a guessed format.
- Domain/email/wallet identity rules are not inferred. Search ignores case, but
  stored entity capitalization is preserved. Accents remain significant:
  `ÖÖKULL` matches `Öökull`, while `ookull` does not.
- Source URLs, including tracking parameters, are preserved. Missing URLs have
  no link; valid HTTP(S) links open directly. The server does not verify whether
  a source exists or whether its claims are reliable.
- The supplied timestamps contain explicit offsets or are Unix milliseconds.
  The loader uses JavaScript date parsing; timezone-less or nonstandard future
  inputs would need a stricter, documented parsing policy.

## Duplicate IDs

All 1,032 records are retained. `F-10578` and `F-10401` each occur twice.
An ID is therefore not a unique record key. `getFindingById` returns a
`found`, `not_found`, or `ambiguous` result; ambiguous results contain all matching
records. It never silently chooses or overwrites one. The UI keeps each returned row distinct and opens details from that exact
selected record. It does not look up details by ID or select the first duplicate.
Source links open in a new tab; only HTTP(S) URLs become clickable. Missing or
invalid URLs remain text. The dialog supports Escape/Close and restores focus
to the row or ID button that opened it.

The HTTP adapter returns HTTP 409 for ambiguous IDs. The MCP adapter
reports an explicit tool error.

## Search assumptions and checks

Search is a case-insensitive, Unicode NFC-normalized substring match across
finding ID, entity, notes, or any case ID. An empty query returns all records. Estonian and
English text are supported without stemming, translation, or fuzzy matching.
Original strings remain available for display and inspection.
Full or partial finding IDs work too: `F-10327`, `f-10327`, and `10327` match the
same ID. Matching ID text is highlighted in the table. The search placeholder
reads “Search by ID, case ID, entity or notes…”.

`npm test` checks the full dataset, timestamp conversion, case-ID arrays, null
values, type aliases, full and partial finding-ID searches, and duplicate lookup behavior. Build and lint checks cover
the frontend integration.

HTTP handler tests cover search/filter combinations, default sorting, ID errors,
case counts and health. They invoke the actual request listener without binding
a port, so they also run in restricted environments.


## MCP interface

The same server exposes `POST http://127.0.0.1:3000/mcp`, implementing the
read-only tools surface of MCP revision **2026-07-28**:

| Tool | Arguments | Result |
| --- | --- | --- |
| `search_findings` | Optional `query`, `type`, `caseId`, `sortBy`, `sortDirection` | Same search result as HTTP, with all matches |
| `get_finding` | Required `id` | A finding, or a tool error for a missing/ambiguous ID |
| `list_cases` | Empty object | Case IDs and finding counts |

Search defaults and normalization match the HTTP API. All tools are read-only;
source URLs are returned as data and are never fetched. Results include both
`structuredContent` and serialized JSON text. No pagination or truncation is
applied to finding results.

### Transport and compatibility

This revision is stateless: there is **no initialize handshake or session ID**.
Use `server/discover`, `tools/list`, and `tools/call` with per-request metadata.
Every request includes `params._meta` with protocol version and client
capabilities; client information is optional. Every successful result has
`resultType: "complete"` and server identity metadata.

The transport returns a single JSON response, which Streamable HTTP explicitly
permits instead of an SSE stream. GET and DELETE return 405. No subscriptions,
server notifications, SSE resumption, or legacy initialization are implemented.
Older clients requiring the 2025 handshake must be upgraded; the server does not
claim compatibility with them.

Required HTTP headers are `Content-Type: application/json`,
`Accept: application/json, text/event-stream`, `MCP-Protocol-Version: 2026-07-28`,
and `Mcp-Method` matching the method. `tools/call` additionally requires
`Mcp-Name` matching `params.name` (including Base64 sentinel decoding).

Header mismatch returns HTTP 400 / code -32020; unsupported versions return
HTTP 400 / -32022 with supported versions. Missing metadata returns HTTP 400 /
-32602. Unknown methods return HTTP 404 / -32601. Unknown tools or malformed
call envelopes return protocol errors; invalid tool arguments and missing or
ambiguous finding IDs return HTTP 200 tool results with `isError: true`.
Unsupported client notifications are rejected with HTTP 400 and no JSON-RPC reply.

The transport is a small direct Node implementation in `server/mcp.ts`, with no
MCP SDK runtime dependency. Validation against the official SDK 2.4.0 is documented
in the Validation section below. The implementation validates the exact string/object/enum constraints used by its
fixed JSON Schema 2020-12 tool definitions; it does not accept arbitrary schemas.

References:

- [Streamable HTTP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)

### Try it

Start the server with `npm start`, then run from the repository root:

```sh
curl http://127.0.0.1:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: tools/call' \
  -H 'Mcp-Name: search_findings' \
  --data-binary @examples/mcp-search.json
```

For discovery or listing tools, change the body method to `server/discover` or
`tools/list`, retain `_meta`, remove `name`/`arguments`, and change `Mcp-Method`
accordingly. No `Mcp-Name` header is needed for those methods.

### Local access and limits

The server binds to loopback by default. Set `HOST=0.0.0.0` explicitly when
running in a container. Present Origin headers must match an exact allowlist;
by default localhost and 127.0.0.1 on ports 3000 and 5173 are allowed. Override
with comma-separated `MCP_ALLOWED_ORIGINS` when using a different port or origin.
Requests without Origin (such as CLI clients) are accepted.

MCP bodies are limited to 64 KiB and the endpoint has a global fixed-window limit
of 120 POST requests per minute. Set `MCP_TOKEN` to require a bearer token on
MCP requests; clients then send `Authorization: Bearer <token>`.
This is a local exercise deployment, not an OAuth-protected public service.
The optional token protects only `/mcp`; the frontend and HTTP API remain public.

### Validation

`npm test` checks discovery, listing, tool results, service parity, duplicate-ID
errors, required metadata, mirrored headers, versions, Base64 names, malformed
requests, Origin checks, authentication, rate limiting, and request size limits.
Tests use actual Node readable streams and the `/mcp` request listener without
binding a port. Discovery, tool listing and all tool-result shapes also passed
validation against the official SDK 2.4.0 schemas.

A live independent-client check was run from the developer's terminal using
`@modelcontextprotocol/client` **2.4.0**, with automatic protocol negotiation,
against the local HTTP server. The reported run passed:

- Discovery of the modern 2026-07-28 protocol and listing all three tools.
- Search with HTTP result parity: `beaconing` (93), `ÖÖKULL` (18), `C-122` (20),
  and an empty query (1,032).
- `get_finding`, `list_cases`, and duplicate/missing-ID error handling.

The first client run caught missing `ttlMs` and `cacheScope` fields in tool
listing. Discovery and tool listing now include `ttlMs: 0` and
`cacheScope: "private"`, and regression assertions cover both fields. The live
client check passed after this fix. This verifies the tested SDK and operations;
it is not a claim of compatibility with every MCP host or protocol revision.


## Run with Podman

Install Podman first. On macOS or Windows, initialize a machine once with
`podman machine init` if none exists, then run `podman machine start`. Linux
can run Podman directly. `podman info` should succeed before building.

From the repository root:

```sh
podman build --format docker -t localhost/investigation-findings .
podman run --rm --name investigation-findings \
  -p 127.0.0.1:3000:3000 \
  localhost/investigation-findings
```

Open http://127.0.0.1:3000. The API and MCP endpoint are available on the same
port at `/api` and `/mcp`. Stop with Ctrl+C, or from another terminal:

```sh
podman stop investigation-findings
```

The image listens on `0.0.0.0` inside the container; the example publishes only
on the host loopback address. The build downloads the Node image and npm
packages, so it needs registry access. No host Node/npm installation is required.
The Docker image format is requested to retain the Containerfile HEALTHCHECK;
Podman builds and runs this format directly.

The multi-stage build runs tests, lint and the production build. The runtime
contains Node 24, built frontend assets, server/shared code, and the dataset.
It runs as the non-root `node` user, with no npm dependencies or development
server in the runtime image. Node runs directly as the container process and
handles termination signals. The Node 24 base tag receives updates; pin its
image digest if byte-for-byte build reproducibility is needed.

The source data is copied into the image; rebuild after editing it. No writable
volume is required. `.containerignore` excludes local dependencies, build output,
Git metadata and local environment/credential files from the build context.

### Container verification

```sh
# Builds a test image, starts a temporary container, checks it, then stops it:
sh scripts/test-container.sh

# Equivalent command when npm is installed:
npm run container:test
```

The smoke test checks non-root execution, startup health, frontend assets,
filtered HTTP results, duplicate-ID errors, and identical MCP search results.
It also executes the image healthcheck. The test container is cleaned up;
`localhost/investigation-findings:test` remains available for inspection.

For a manually started container:

```sh
podman healthcheck run investigation-findings
curl --fail http://127.0.0.1:3000/api/health
```

Use the MCP curl example above to check `/mcp` through the published host port.
Pass `-e MCP_TOKEN` to `podman run` to forward an already-exported token, or
`-e MCP_ALLOWED_ORIGINS=...` for custom browser origins. If mapping a different
host port, include that origin in the allowlist.

**Verification status:** local unit/handler tests, build and lint were run.
Podman is not installed in the implementation environment, so the image build
and live container smoke test still need to be run on a Podman-enabled machine.


## Final verification

Automated validation completed with **23 passing tests**, a successful TypeScript
and Vite production build, and a clean ESLint run. Both container scripts passed
syntax checks. The production build reports a non-fatal bundle-size warning
(roughly 585 kB minified / 168 kB gzip); bundle optimization is deferred.

The automated tests exercise request handlers without opening sockets. The
separate live SDK 2.4.0 check also passed as recorded above.
