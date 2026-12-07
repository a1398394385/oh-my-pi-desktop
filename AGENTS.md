# AGENTS.md

`oh-my-pi` desktop client: `src-tauri/` (Tauri shell) + `host/` (Bun RPC host) + `ui-src/` (React 19 + zustand UI built to `ui/dist/`).

- Run `bun run check` after every change; run `bun run ui:build` before desktop/UI verification.
- `?preview=1` is sample-only (no host); verify real UI via `bun run dev:browser`.
- Tests/smokes must use `omp-desktop-test` (`scripts/smoke-profile.ts`), never `default`.
- Code comments in English (why only); user-facing strings in `ui-src/i18n/`; CSS colors/motion use `ui/css/global/tokens.css`.
