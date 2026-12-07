---
layout: article
title: "Introducing AirREST: An Offline-First, Multi-Platform API Testing Studio"
description: "A feature and architecture walkthrough of AirREST, an open-source API testing studio for Desktop, Android, and Chrome with Chained Runs, JSONC editing, and built-in Stress Testing."
keywords: "AirREST, REST client, API testing studio, Chained Run, stress testing, Postman alternative, Bruno alternative, Tauri v2, Chrome Manifest V3, offline API client"
date: 2026-12-07
date_modified: 2026-12-07
permalink: /articles/introducing-airrest-api-testing-studio
tags: [developer-productivity, rest-api, open-source, tools]
breadcrumb: "Articles"
breadcrumb_short: "Introducing AirREST"
snippet: "Why I built AirREST, how a single workflow moves from request debugging to Chained Runs and local stress testing, and the architectural trade-offs behind Tauri v2, QuickJS, and Rust."
snippet_id: "Alasan di balik pembuatan AirREST, bagaimana satu alur kerja bergerak dari debugging request ke Chained Run dan stress testing lokal, serta trade-off arsitektur di balik Tauri v2, QuickJS, dan Rust."
image: /images/airrest/screenshot-studio.webp
og_image_width: 1253
og_image_height: 783
og_image_type: image/webp
published: false
---

## Table of Contents
{: .no_toc}

* TOC
{:toc}

---

## Introduction

Most developers only need a dependable way to hit an endpoint, tweak a JSON body, pass a login token into a follow-up request, and occasionally push a service under load before shipping. Yet many mainstream API clients have steadily moved toward mandatory cloud accounts, noisy dashboards, and local runner caps unless you pay for a team tier.

I built **[AirREST](/air-rest)** (`v1.19.0`, MIT licensed) around a simpler premise: keep the everyday studio fast, local-first, and free from cloud lock-in. It runs primarily as a native **Desktop app** (macOS, Windows, and Linux) and **Android app**, alongside a lightweight **Google Chrome Extension (Manifest V3)** companion for quick checks in the browser.

To make the workflow concrete, let's follow one realistic scenario across this article: testing a local e-commerce service (`http://127.0.0.1:8788`) from start to finish:

1. Inspecting a single catalog endpoint and debugging path/query parameters.
2. Modifying a JSON order payload while temporarily commenting out a field.
3. Chaining `login -> extract token -> list catalog -> create order` into a single reusable workflow.
4. Stepping up virtual users in Stress Test mode until the local mock service hits its breaking point.

Along the way, we'll look at where AirREST fits compared to Postman, Insomnia, and Bruno, and why its underlying stack uses Tauri v2, WebAssembly QuickJS, and Rust.

---

## 1. Step One: Debugging Endpoints in the Studio

Our scenario starts with a single `GET` request against a local catalog endpoint (`{% raw %}{{stress_base_url}}{% endraw %}/api/catalog/items/:id?sample=true`).

![AirREST Desktop Studio showing Request Builder, Path Variables, and JSON Response Inspector](/images/airrest/screenshot-studio.webp)
*Desktop Studio workspace showing live variable resolution, Query Params, Path Variables (`:id`), and a formatted JSON response.*

Rather than forcing you to hunt through separate dialogs just to check what URL will actually be dispatched, AirREST keeps the request lifecycle visible in one view:

- **Two-Way URL & Parameter Sync**: Editing query params in the table updates the URL bar immediately (and vice versa), `:path` segments populate the Path Variables table automatically, and the evaluated target (`RESOLVED -> http://127.0.0.1:8788/...`) stays pinned underneath.
- **Instant `Ctrl+V` cURL Paste**: If you copy a cURL command from Chrome DevTools or API docs and press `Ctrl+V` (`Cmd+V`) anywhere inside the studio, AirREST parses it into a new request tab without overwriting your active tab.
- **Safe Tab Editing**: Every tab keeps up to 50 Undo/Redo snapshots (`Ctrl+Z` / `Ctrl+Y`), remembers which sub-tab (`Overview`, `Params`, `Headers`, `Auth`, `Body`, `Pre-request`, `Tests`) you last used, and prompts sequentially before closing tabs with unsaved changes.
- **Built-In Docs & Saved Examples**: Collections, Folders, and Requests each carry an `Overview` tab with audit metadata and XSS-safe Markdown notes, and JSON/XML/HTML responses can be saved as Postman-compatible examples (`item.response[]`).

---

## 2. Step Two: Visual Payload Editing & Two-Way JSONC

Next in our scenario, we switch to `POST /api/orders` to test creating an order while temporarily omitting `itemId`. Normally, commenting out a JSON line breaks strict parsers, or you end up deleting and re-typing fields across test runs.

AirREST solves this with a 3-way payload toggle (`Raw | Builder | Result Preview`) for JSON and XML, usable inline or inside the full-screen **Request Payload Editor** modal:

![AirREST Visual Payload Builder showing typed JSON tree, ISO-8601 date, and commented-out JSONC field](/images/airrest/screenshot-payload-builder.webp)
*Visual Payload Builder showing a grayed-out `// itemId` JSONC field, nested list/object nodes, an ISO-8601 date preset, and the type selector.*

- **Typed Visual Tree**: Build nested objects and lists with explicit types (`String`, `Number`, `Boolean`, `Date`, `List`, `Object`, `Null`), including one-click ISO-8601 and Unix timestamp formatting.
- **Two-Way JSONC Comments**: Unchecking a field's checkbox in Builder mode turns it into a grayed-out `//` node. Switching to Raw mode (`Ctrl+/`) keeps those comments intact for readability, while AirREST automatically strips `//` comments, `/* */` blocks, and resulting trailing commas from outbound requests, `Result Preview`, and exported cURL snippets.

---

## 3. Step Three: Chained Run (Login -> Extract Token -> Create Order)

Once individual requests work, testing the full user journey (`login -> extract token -> list catalog -> create order`) usually forces you to write JavaScript `tests` boilerplate to parse responses and mutate environment variables manually.

AirREST provides **Chained Run** as a first-class workflow mode inside the runner:

![AirREST Chained Run multi-step workflow with secret extractors and polling](/images/airrest/screenshot-chained-run.webp)
*Chained Run pipeline showing downstream `{% raw %}{{token}}{% endraw %}` and `{% raw %}{{productId}}{% endraw %}` connectors, declarative JSONPath extraction, and step controls.*

Instead of scattering scripts across four different requests, the pipeline makes data flow explicit:

- **No-Code Response Extractors**: Capture values via `JSON Path`, `Response Header`, `HTTP Status`, or `Regex` (including a **One-Click JSONPath Picker** on live responses). Marking an extractor as `Secret` masks the extracted token in logs and exported reports.
- **Per-Step Overrides Without Mutating Collections**: Reuse the same saved request multiple times in a chain with temporary overrides for URLs, headers, auth, or bodies.
- **Conditional Branching & Async Polling**: Add `Run If` / `Skip If` rules on extracted variables, or enable `Retry & Async Polling` (`Poll Until`) with fixed or exponential backoff, `Stop & Fail Early If` guards, and `Max Wait` limits for asynchronous jobs.
- **Partial Execution (`Run up to here` / `Run from here`)**: When step 4 fails, fix the request and click `Run from here · cached vars` to resume using cached variable snapshots from your active session instead of re-running authentication from step 1.
- **Saved Chains**: Save multi-step workflows in the sidebar's `Chains` tab or export them as `.airrest-chain.json` bundles.

---

## 4. Step Four: Functional, Performance & Stress Testing

AirREST organizes automation into **three Runner modes**: **`Functional`**, **`Chained`**, and **`Performance`** (which itself contains two sub-modes: **`Load Test`** and **`Stress Test`**).

Continuing our e-commerce scenario, once the chained flow passes functionally, we switch to **`Performance` -> `Stress Test`** against our local mock stress server (`http://127.0.0.1:8788`, included in `scripts/mock/mock-stress-server.mjs`):

![AirREST Stress Test runner KPIs and Breaking Point analysis](/images/airrest/screenshot-stress-test.webp)
*Demonstration Stress Test report on the Native Rust Engine against the local mock server (`127.0.0.1:8788`), showing Pre-run Setup, Breaking Point detection at 130 VUs, and latency percentiles.*

> **Note on the numbers shown above:** The `130 VUs` breaking point and `2,852.2 req/s` peak in the screenshot are **demonstration figures** recorded against AirREST's local mock stress server (`mock-stress-server.mjs`), which intentionally simulates latency saturation at 40 concurrent in-flight requests and 5xx failures at 120 concurrent in-flight requests. Likewise, the Desktop runner's `up to 10,000 VUs` limit is a configuration ceiling for pure HTTP requests; actual throughput depends on target hardware, OS file descriptor limits, and payload size.

Here is how the three runner modes fit together:

- **Functional Mode**: Executes checked requests sequentially across CSV/JSON data-file iterations with `pm.test()` / `pm.expect()` Chai assertions, `setNextRequest()` branching, and `Re-run Failed`.
- **Chained Mode**: Runs cross-collection workflows with declarative extractors, conditional branching, and async polling as shown in Section 3.
- **Performance Mode (`Load Test` & `Stress Test`)**: Configures `Fixed`, `Ramp up`, `Spike`, `Peak`, or draggable 2D `Staircase` curves (`Load Test`), or step-up VU scheduling with rolling-window auto-stop and Breaking Point / Saturation diagnostics (`Stress Test`). You can mark authentication endpoints as `Pre-run Setup (1x)` so token fetching is excluded from load metrics and refreshed automatically on `HTTP 401`.
- **Portable Reports**: All three modes export Standalone Interactive HTML (with print-friendly PDF styles), JSON, Markdown summaries, and sanitized `.airrest-report.json` bundles that redact URL credentials before sharing. Functional and Chained runs also export JUnit XML for CI pipelines, while Performance runs add CSV Summary and 1s Time-Series exports.

---

## 5. Authorization & Secret Guardrails Without Accidental Leaks

Real API testing quickly runs into two headaches: keeping auth configuration DRY across folders, and making sure personal tokens do not leak when you share a collection or paste a cURL snippet into chat.

AirREST supports **13+ authorization schemes** with `Collection -> Folder -> Subfolder -> Request` inheritance and live read-only previews inside the `Headers` and `Params` tabs:

| Category | Supported Capabilities |
|---|---|
| **Standard & Cloud Schemes** | `Bearer Token`, `Basic Auth`, `API Key`, `AWS Signature v4` (Header and Query presigned), `Digest Auth`, `NTLM` (socket-level NTLMv2 on Desktop) |
| **OAuth & JWT Flows** | `OAuth 2.0` (Auth Code + PKCE, Client Credentials, Password, Implicit, Refresh, Device Flow RFC 8628, JWT Bearer Assertion RFC 7523, **OIDC Discovery Auto-Fill**), `OAuth 1.0`, `JWT Bearer` (13 algorithms including `EdDSA` and encrypted PEM passphrases), `Hawk`, `Akamai EdgeGrid`, `Atlassian ASAP` |
| **Diagnostics & Guardrails** | **Pre-Flight Auth Health & JWT Inspector** (unresolved `{% raw %}{{var}}{% endraw %}` warnings, header collision alerts, decoded JWT claims), **1-Click Configure Auth** from `HTTP 401 WWW-Authenticate`, inline **Secret Leak Guard**, and `<REDACTED>` export toggles |

To prevent credential leaks in teams, environment and collection variables strictly split shared `Initial Value` fields from local-only `Current Value` overrides. Exports (`Postman JSON`, `.http`/`.rest`, `http-client.env.json`) never emit `Current Value` or local OAuth 2.0 tokens, and importing `.private.env.json` routes secrets exclusively into `Current Value`.

For custom signing or dynamic assertions, AirREST also provides a `pm.*` and `CryptoJS` scripting engine (`pm.environment`, `pm.collectionVariables`, `pm.variables`, `pm.request.auth`, `pm.cookies.jar()`, and `pm.sendRequest()`).

---

## 6. Interoperability, Team Sync & Choosing Your Client

Switching tools should not require rewriting existing collections, and using a browser companion should not hide what it cannot do.

- **Drop-In Import & Export**: Imports and exports Postman Collection v2.1.0 and Environment JSON (with a visual diff inspector when replacing existing items), alongside VS Code REST Client and JetBrains `.http` / `.rest` files.
- **Offline by Default, Self-Hosted Sync Optional**: Every workspace defaults to local `IndexedDB` storage with zero login required. If your team wants shared collections, environments, and cloud report history, you can self-host the **AirREST Hub** portal and sync server with role-based access control (`superadmin`, `access_manager`, `auditor`, `admin`, `user` + project `min_role` gates) and Optimistic Concurrency Control (`HTTP 409` side-by-side diff resolution).

Between the three clients, **Desktop** is the primary studio, **Android** handles mobile checks, and the **Chrome Extension** serves as a lightweight browser option:

![AirREST responsive mobile layout testing POST /api/orders with JSONC payload and 201 Created response](/images/airrest/screenshot-android.webp)
*Responsive mobile layout used by the Android app, showing tab overflow navigation, Raw JSONC comments, and a `201 Created` response.*

| Capability | Desktop (macOS, Windows, Linux) | Android (Preview) | Chrome Extension (Manifest V3) |
|---|---|---|---|
| **Performance Runner** | Up to **10,000 VUs** (native Rust) | Up to **15 VUs** (Preview) | Up to **30 VUs** (browser HTTP/1.1 cap) |
| **mTLS & Custom Proxy** | Domain-scoped PEM certs, proxy + `NO_PROXY` | Not available | Managed by Chrome / OS |
| **NTLMv2 & Self-Signed SSL** | Socket-level NTLMv2 + `Ignore SSL` toggle | Hybrid JS NTLMv2 + `Ignore SSL` | Config round-trip only; trust certs in tab |
| **Credential Storage** | OS Keychain / Credential Manager / Secret Service | Android Keystore AES-GCM | Browser storage + `chrome.cookies` |
| **Updates & Editions** | Signed GitHub in-app auto-updater | ARM64 APK release notices | Full Edition or 100% Offline Edition |

---

## 7. AirREST vs. Postman, Insomnia, and Bruno

No single API client fits every workflow. Here is a candid comparison against the tools developers reach for most often:

| Dimension | AirREST | Postman | Insomnia | Bruno |
|---|---|---|---|---|
| **Account & Sync Model** | 100% offline or self-hosted Go + Postgres | Cloud account & SaaS workspaces by default | Local Scratch Pad or cloud sync | 100% local Git-friendly files (`.bru`) |
| **Local Runner Limits** | Unlimited Functional / Chained runs | Local Collection Runner metered on free tiers | Local runner available | Unlimited local CLI/UI runs |
| **No-Code Chaining & Polling** | Built-in visual extractors, `Run If`, `Poll Until` | Requires `pm.*` JS scripts or Flows | Chained tags (`response` tags), no polling UI | Script-based (`bru.setNextRequest`) |
| **Built-In Stress Testing** | Up to 10,000 VUs on Desktop (Rust Tokio) | Performance testing gated by plan / caps | Not a built-in load tester | Not a built-in load tester |
| **Git-Native File Diffs** | Exportable JSON / `.http` / `.airrest-chain.json` | JSON export | JSON / YAML export | First-class plain-text `.bru` per request |

### When AirREST Is Not the Right Fit

You should probably skip AirREST and use another tool if:

- **You want Git-native plain-text request files inside your repo**: **Bruno** (with `.bru` files) or **VS Code REST Client** (`.http` files edited directly in your IDE) fits PR-reviewed request diffs better than an IndexedDB/database-backed studio.
- **You rely on hosted cloud mock servers or 24/7 scheduled cloud monitors**: AirREST does not provide a managed SaaS cloud; its mock servers are local test fixtures and runners execute from your machine or CI.
- **Your primary protocols are gRPC, WebSockets, or SSE streaming**: AirREST is focused on HTTP/HTTPS REST and GraphQL over HTTP rather than multi-protocol streaming.

---

## 8. Architecture Decisions & Trade-Offs

AirREST is structured as a TypeScript monorepo (`@airrest/common`) sharing UI and store logic across targets, backed by native runtimes where browsers hit hard limits. Four key choices shaped the architecture:

1. **Why Tauri v2 Instead of Electron?**
   Bundling Chromium and Node.js per desktop install inflates binary size and memory footprint, and does not translate cleanly to Android. **Tauri v2** lets us share one `React 19` + `TypeScript` + `Tailwind CSS v4` + `Zustand` + `CodeMirror 6` frontend across Chrome Extension, Desktop, and Android while keeping the desktop shell thin over the OS WebView and a Rust backend.
   *Trade-off:* Relying on system WebViews (`WebKit` on macOS/Linux, `WebView2` on Windows) means CSS and scrolling edge cases must be tested per OS rather than assuming identical Chromium rendering everywhere.

2. **Why `quickjs-emscripten` (WASM) for Native Script Sandboxing?**
   Running user-imported `pm.*` scripts directly inside a desktop runtime with Node or OS APIs creates an obvious security risk. Compiling **QuickJS** to WebAssembly gives every native script execution a fresh, isolated `64 MiB` heap and `512 KiB` stack with a strict `2000ms` timeout guard, while the Chrome Extension enforces equivalent isolation through a Manifest V3 `sandbox.html` iframe.
   *Trade-off:* Scripts cannot import arbitrary Node.js filesystem or socket modules, which is intentional for safety.

3. **Why a Rust (`Tokio` + `reqwest`) Load Engine on Desktop?**
   In the browser extension, Chromium caps concurrent HTTP/1.1 sockets per host and shares memory with the UI, making anything beyond ~30 Virtual Users unreliable. Offloading HTTP execution on Desktop to an async **Tokio + `reqwest`** connection pool enables high-concurrency Load and Stress tests (with reusable QuickJS worker pools when scripts are enabled) without freezing the React UI.
   *Trade-off:* Pure HTTP requests reach peak throughput cleanly, whereas heavy per-iteration JavaScript scripts still pay JS worker serialization overhead.

4. **Why Go 1.26 + PostgreSQL with an OpenAPI 3.1.0 Contract?**
   For teams that do want shared collections and RBAC, **Go (`Chi` + `pgx`)** and **PostgreSQL** compile into a small, easy-to-self-host server. Just as importantly, publishing the full **OpenAPI 3.1.0** specification (`backend/openapi.yaml` and `backend/API_CONTRACT.md`) ensures teams running Java, TypeScript, Python, or Rust backends can re-implement the sync API without altering the client.

---

## Conclusion & What's Next

AirREST started as a personal tool to combine everyday REST debugging, visual JSONC payloads, no-code Chained Runs, and local Stress Testing without surrendering collections to a third-party cloud.

Looking ahead, the focus is on hardening mobile ergonomics (refining the **Android** app beyond preview and tightening compact-viewport toolbars), expanding self-hosted sync reliability, and gathering real-world feedback on Chained Run and Stress Test workflows across different backend stacks.

- Try the Desktop or Android builds and inspect the full platform matrix on the **[AirREST Product Page](/air-rest)**.
- Explore the source code, open issues, or share feedback on **[GitHub (`adiputera/AirREST`)](https://github.com/adiputera/AirREST)**.
- Install the lightweight browser companion from the **[Chrome Web Store](https://chromewebstore.google.com/detail/airrest-rest-client/kpajbolnoepgalhoinilfdfpcmgbdlld)**.
