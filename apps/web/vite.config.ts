import { execSync } from "node:child_process";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

function gitHash(): string {
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "unknown";
  }
}

// Computed once so the JS bundle's __GIT_HASH__/__BUILD_TIME__ (below) and
// the version.json file emitted by writeVersionJson() below always agree —
// two separate `new Date()` calls could otherwise disagree by a few ms.
const buildTime = new Date().toISOString();
const buildHash = gitHash();

// Emits a small version.json alongside the built assets so a running tab can
// poll it (use-version-check.ts) and detect that a newer build has since
// been deployed — deliberately NOT reusing the service worker's own update
// lifecycle, since that only ever tells a tab a new SW *installed*, not
// whether the code already running in memory is stale.
function writeVersionJson(): Plugin {
  return {
    name: "write-version-json",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ hash: buildHash, buildTime }),
      });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  define: {
    // Surfaced in the Settings window and logged on boot so a stale-cache
    // report ("I reloaded and nothing changed") can be confirmed or ruled
    // out by comparing this against the latest commit, instead of guessing.
    __BUILD_TIME__: JSON.stringify(buildTime),
    __GIT_HASH__: JSON.stringify(buildHash),
    __GIT_REPO__: JSON.stringify("https://github.com/moul/gnomputer"),
  },
  build: {
    // Published, deliberately. This is an open-source app, so the source is
    // already public and a map leaks nothing — while without one, a stack
    // trace from a real user is minified nonsense and a bug report costs
    // far more to act on (AUD-041).
    //
    // Maps do not reach anyone who is not looking for them: a browser
    // fetches a .map only when devtools is open, they are not in the
    // service worker's precache allow-list, and they are excluded from the
    // first-visit bundle budget. Both of those are asserted below and in
    // scripts/check-bundle-budget.mjs rather than assumed.
    sourcemap: true,
    // The bundle sits around 1MB largely because of @gnolang/tm2-rpc and
    // @gnolang/tm2-js-client's own dependency chain (@cosmjs/*, protobufjs,
    // @bufbuild/protobuf) — the price of using the maintained Gno/Tendermint2
    // clients instead of hand-rolling wire-protocol encoding. That chain is
    // its own manual chunk (below), separate from both "vendor" (react et
    // al.) and the app-code chunk — none of the three change together, so a
    // future app-code-only deploy invalidates only the smallest of the
    // three for a returning visitor instead of one ~1MB blob.
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](@gnolang|@cosmjs|protobufjs|@bufbuild)[\\/]/.test(id)) {
            return "chain-client";
          }
          if (/[\\/]node_modules[\\/](react|react-dom|@tanstack|zustand)[\\/]/.test(id)) {
            return "vendor";
          }
          return undefined;
        },
      },
      // @gnolang/tm2-js-client declares no `sideEffects` field, so Rollup has
      // to assume every module in it might do something on import and keeps
      // them all. What that kept, in a read-only app with no signing at all,
      // included @cosmjs/ledger-amino — Ledger hardware-wallet support — plus
      // axios, on top of the fetch layer this app already has.
      //
      // Declaring these packages inert is safe to assert but not safe to
      // assume, so it was verified against the live chain rather than by
      // reading: render and source queries, block detail with transaction
      // decoding, the validator set, and an account balance (the amino and
      // bech32 paths most likely to break) all still work, with no console
      // or page errors. Scoped to these packages on purpose — a blanket
      // `moduleSideEffects: false` would also strip real polyfills.
      treeshake: {
        preset: "recommended",
        moduleSideEffects(id) {
          if (/[\\/]node_modules[\\/](@gnolang|@cosmjs|@noble|protobufjs|@bufbuild)[\\/]/.test(id)) {
            return false;
          }
          return true;
        },
      },
    },
  },
  plugins: [
    react(),
    writeVersionJson(),
    VitePWA({
      // "prompt" (not "autoUpdate") because we ARE prompting — the update
      // banner's Refresh button calls updateServiceWorker() (use-sw-update.ts,
      // via virtual:pwa-register/react) rather than silently swapping the
      // active version out from under a tab with unsaved state. injectRegister
      // is off because that hook does its own navigator.serviceWorker.register()
      // call — the auto-injected registerSW.js script (the default) would
      // otherwise register a second, uncoordinated time.
      registerType: "prompt",
      injectRegister: false,
      workbox: {
        // NOT skipWaiting/clientsClaim. Those were set to avoid the classic
        // "I reloaded and it's still the old version" bug, but combined with
        // registerType: "prompt" they caused it instead: a new worker that
        // never *waits* never sets the `needRefresh` flag the update banner
        // keys off, so the banner's Refresh button fell through to a plain
        // reload — which the OLD worker still served from its own precache.
        // Reproduced end to end (see update-banner.tsx): the tab stayed on
        // the old build and the banner reappeared, forever.
        //
        // Letting the new worker wait is what makes the prompt flow work:
        // `needRefresh` becomes true, and the banner's Refresh posts
        // SKIP_WAITING and reloads only after controllerchange.
        // version.json must always hit the network (use-version-check.ts
        // already fetches it with cache: "no-store" and a cache-busting
        // query param) — precaching it here would let the service worker
        // serve a stale copy from the very build being checked against.
        globIgnores: ["version.json"],
        // Precache the SHELL only. The default pattern swept in all 27 built
        // files (~1.86MB), including the 449KB code editor, the markdown
        // renderer, and every per-app chunk — so a first visit downloaded
        // every app up front, exactly undoing the lazy-loading those chunks
        // exist for. This is an explicit allow-list rather than a list of
        // exclusions so a newly-added lazy chunk is runtime-cached by
        // default instead of silently rejoining the precache (AUD-038).
        // The manifest, favicon and icons are injected by vite-plugin-pwa
        // itself — listing them here too produced duplicate precache
        // entries (16 entries for 11 unique URLs).
        globPatterns: [
          "index.html",
          "assets/index-*.js",
          "assets/vendor-*.js",
          "assets/chain-client-*.js",
          "assets/*.css",
        ],
        runtimeCaching: [
          {
            // Everything not precached — the lazy app chunks — is cached the
            // first time it's actually needed. Content-hashed filenames mean
            // a cached entry can never be stale: a new build produces a new
            // URL. CacheFirst is therefore safe and avoids a revalidation
            // round trip on every window open.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes("/assets/"),
            handler: "CacheFirst",
            options: {
              cacheName: "app-chunks",
              expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: "Gnomputer",
        short_name: "Gnomputer",
        description: "Boot the shared computer.",
        theme_color: "#0b0f14",
        background_color: "#0b0f14",
        display: "standalone",
        // iOS ignores SVG icons entirely, and Android needs a dedicated
        // "maskable" asset — with only the SVG here, an installed app got a
        // blurry screenshot icon on iOS and a letterboxed one on Android.
        // The maskable variant keeps the logo inside the ~80% safe zone
        // with the background bled to the edges, so platform cropping to a
        // circle/squircle can't clip it.
        icons: [
          { src: "favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  test: {
    environment: "jsdom",
    exclude: ["**/node_modules/**", "e2e/**"],
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "lcov"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      // Excluded from the DENOMINATOR, not from testing: type-only files
      // and entry points have nothing meaningfully coverable, and counting
      // them just makes the number dishonest.
      exclude: ["src/**/*.d.ts", "src/main.tsx", "src/**/*.test.{ts,tsx}"],
      // A ratchet, not a target: set just under today's real numbers so the
      // gate catches a regression immediately, rather than an aspirational
      // figure that ends up ignored. Raise them as coverage improves; do not
      // lower one to make a branch pass.
      //
      // THERE IS NO BRANCH THRESHOLD, and since that reads like the rule above
      // being broken, here is the measurement behind it.
      //
      // Branch percentage kept falling *while the testing improved* — 90 to
      // 88 to 87, each time because a new test pulled previously-unloaded
      // modules into the denominator. A component test rendering through
      // SdkProvider drags in lazily-imported route files that are 0% here by
      // design; they are covered by the e2e suite, which this number cannot
      // see. So the one honest response to a failure was always to lower the
      // gate, which is a ratchet that only ever turns the wrong way.
      //
      // The fix this comment used to prescribe — `all: true` for a stable
      // denominator — was tried, and does not work. Measured on this repo:
      // with and without it the report is byte-identical, because `include`
      // already puts every src file in scope. Statements/lines/functions get a
      // fixed denominator from that (11,046 statements, unchanged whether or
      // not a new test file is added). Branches do not: v8 reports branch
      // *counts* only for code it actually instrumented, so an unloaded module
      // contributes statements but no branches. Adding
      // use-network-persistence.test.tsx moved branches 1183 -> 1226 while
      // 11,046 stayed put. That is a v8 limitation, not a config gap, and it
      // makes a branch ratchet unbuildable here short of switching provider.
      //
      // So branches is dropped and the three metrics with a stable denominator
      // are tightened to compensate — 28 -> 32 and 41 -> 46, against measured
      // 32.86% and 47.07%. That is a stricter gate than before, not a looser
      // one: it now fails on a real regression instead of on a good test.
      //
      // MEASURE ON MAIN, not on a feature branch. The first version of these
      // numbers was taken on a branch predating lazy-loaded routes (#105):
      // lazy imports are not pulled in during unit tests, so those modules
      // count in the denominator without contributing covered lines, and a
      // branch that adds one reads about two points low.
      //
      // vitest 4 re-baseline: @vitest/coverage-v8 4 remaps through the AST,
      // which changes what counts as a function. The same suite on the same
      // code went from 47.07% of functions to 29.01% (466/1606), with lines
      // and statements still above 32. That is a new ruler, not lost tests,
      // so functions is reset just under the new measurement.
      thresholds: { lines: 32, statements: 32, functions: 28 },
    },
  },
});
