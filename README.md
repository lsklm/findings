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
provides a Node loader to call once at server startup. The resulting array is
shared by HTTP and MCP services. An in-memory array is sufficient for 1,032 static
records and preserves their source ordering and duplicate records.

The frontend searches and sorts through the HTTP API. Typing is debounced by
200 ms, and outdated requests are cancelled. Search and sorting functions live
in `shared/`; the service in `server/findings.ts` is called by both HTTP routes and MCP
tools. No database or extra runtime framework is needed for this static dataset.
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
is accessed through the API. The Containerfile packages the frontend, HTTP API and MCP endpoint together.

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

The HTTP adapter returns HTTP 409 for ambiguous IDs. The MCP adapter
reports an explicit tool error.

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

The transport is a small direct Node implementation in `server/mcp.ts`.
The official v2 SDK supports this revision, but could not be installed in the
implementation environment because the npm registry was unreachable. The
implementation validates the exact string/object/enum constraints used by its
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

The server now binds to loopback by default. Set `HOST=0.0.0.0` explicitly when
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
binding a port. A live external-client interoperability test has not been run
in the restricted implementation environment. The curl example above provides
a live check once the server is running locally.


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
