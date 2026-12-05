# Contributing

Thanks for helping make unrom the most accurate device ↔ ROM compatibility
source, and the easiest one to reach. The product is access to the data, so a
change is welcome when it makes the data more trustworthy or more reachable,
whether it lands in the pipeline, the API, the web app or an export.

Read [`PRODUCT.md`](./PRODUCT.md) for the two questions unrom answers in
priority order, and for what is deliberately secondary.

## Licensing of contributions

By contributing, you agree that:

- **Code** (everything outside `data/`) is licensed under **AGPL-3.0-only**
  (see [`LICENSE`](./LICENSE)).
- **Data** (the compiled database, exports, and the records derived from
  `data/`) is licensed under **ODbL-1.0** (see [`DATA_LICENSE`](./DATA_LICENSE)).

Upstream ROM data keeps its own terms; we can only license our compilation.
Every source must be recorded in [`ATTRIBUTION.md`](./ATTRIBUTION.md).

## Developer Certificate of Origin

All commits must be signed off under the [Developer Certificate of Origin
1.1](./DCO). Sign off with:

```
git commit -s
```

This adds a `Signed-off-by: Your Name <you@example.com>` trailer certifying you
have the right to submit the contribution under the project's licenses.

## Adding or fixing a source

1. **Raw data** lives in `data/`, one file per source, written by a fetcher in
   `server/src/ingest/fetch/` and registered in `server/src/ingest/sources.ts`.
2. **Normalizers** in `server/src/sources/` map a source's shape into the
   canonical `NormalizedRomDevice` record; register them in the source registry.
3. Keep `data/` immutable: never hand-edit it; change the fetcher instead.
4. Add the source to `ATTRIBUTION.md`.
5. Unit tests live in `server/test/`, one file named after its subject; they
   import the code under test from `../src/`. A parser test passes a fixture
   through `parseSource(file, fixture)` (`server/test/support/source.ts`) and
   asserts the fields it maps, so an upstream rename fails without a network
   call.

## Contract and OpenAPI

`contract/src/index.ts` defines every API and export shape as a Zod schema. The
TypeScript types are inferred from the schema and the OpenAPI components are
generated from it, so a field is added once. Response objects are strict: an
undeclared field is a contract change, not noise. `export-json.ts` validates
the bulk export and `e2e/contract.spec.ts` validates the API responses with the
same schemas, so a shape change that skips the contract fails the build or the
browser suite.

## Build invariants

`npm run build:data` audits the built dataset before exporting
(`server/src/build/audit.ts`). It fails when a source record resolves to no
vendor, a non-device codename reaches the device table, or a device key
repeats, and writes `server/dist/audit-report.json` naming the roster. An
attribution failure is fixed by adding the brand to `VENDOR_BY_BRAND` or
seeding the codename in `VENDOR_BY_CODENAME` (`server/src/data/identity.ts`).
The rules are unit-tested in `server/test/audit.test.ts`, so the live dataset
is not rebuilt for every assertion.

## Device names and variants

- A `codename` identifies a build target, not necessarily one model. When a
  source lists several models for one codename (LineageOS `variant: 1|2`, e.g.
  `otter` = SHIFTphone 8.0 and 8.1), merge them into one record and keep every
  name in `names`.
- The registry owns the canonical spelling: sources decide which models exist,
  the registry decides how they are written. `registry-report.json` lists
  `nameGaps` where a source reports a model a curated entry omits.
- Separate build targets have separate codenames (`ginkgo/willow`) and stay
  separate devices.

## Typography

- Brand name is always lowercase: `unrom`, including at the start of a sentence.
- Separate the page name from the brand with a spaced pipe (`|`) in titles,
  e.g. `Devices | unrom`.
- Use an en dash (`–`) for compounds, e.g. `device–ROM`.
- Use neither in code, filenames, or exported data.

## Before pushing

CI runs `npm run verify` and the browser suite on every push and pull request
(`.github/workflows/ci.yml`). Run the same commands locally before opening a
pull request, and enable the repository's pre-push hook once per clone:

```sh
npm run hooks
```

It runs `npm run verify` (typecheck, lint, format check, unit tests) on every
push. The browser suite covers UI, SEO, and accessibility; run it before larger
or UI-changing work:

```sh
npm run verify:all
```

Use `npm run build:data` if you want to rebuild the dataset and exports locally.

## Ports

`npm run dev` is vanilla: the API on `3000` and the web app on Vite's default
port, like any other Vite project.

`npm run dev:host` is the proxied mode: web on `5200`, API on `5201`, both bound
to IPv4 loopback. Those are the private upstreams the machine-level dev proxy
points at, so the app is reached at `http://unrom.localhost:7357` and the ports
never appear in a URL. `WEB_PORT` / `API_PORT` override either mode; a checkout
that needs different upstreams sets them and adds the matching hostname to
`~/.config/dev/proxy.json`.

The proxy is machine setup, not repository code. `--strictPort` in host mode
keeps its mapping honest.

## Checking on a phone

Run the app in host mode (`npm run dev:host`), then plug the phone in with USB
debugging enabled and map the proxy port once:

```sh
dev-tunnel
```

Open the same `http://unrom.localhost:7357` on the phone. `adb reverse` carries
it over the cable: the phone's `localhost` is this machine's loopback, so no
Wi-Fi, LAN address or firewall rule is involved, and relative `/api` requests
keep working. `dev-tunnel --watch` re-applies the mapping after a reconnect.
Chrome on Android resolves `*.localhost` itself; tools that use the Android
system resolver need the upstream port mapped separately.

Report wrong mappings via an issue rather than editing generated artifacts.
