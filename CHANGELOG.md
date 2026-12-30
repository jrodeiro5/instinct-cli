# Changelog

All notable changes to `instinct-cli` are documented in this file.

## [Unreleased]

## [0.5.0] - 2026-12-30

### Added
- Instinct's "copy your new login" links are hidden from `read`, `wait`, `inbox` and `traffic.jsonl`. `save-login <message id>` hands one to an optional module of yours (`INSTINCT_LOGIN_HANDLER`), so the password never reaches an agent.
- `traffic.jsonl` in the state dir (0600): every tagged message to or from Instinct, once, so the owner can read or forward what the agents said. Untagged chat is never written.

### Changed
- `puppeteer-core` loads only when `serve` launches Chrome.

### Security
- Updated `hono` to 4.13.27.

## [0.4.0] - 2026-12-20

### Added
- `send --image <file>` (repeatable) attaches PNG, JPEG, WebP or GIF images; the text goes as the caption. Images are pasted into the message box, because the attach menu's file chooser does not open under puppeteer.

### Security
- Removed `instinct mcp --http`: the loopback listener had no authentication, so any local process or sandbox with loopback could send as the owner; stdio keeps the 0600-socket boundary.
- Routes from `send --reply-to` expire after 24 h, so a `#tag` from Instinct can no longer reach a terminal that sent days ago; the Orca subject no longer carries raw third-party text.
- `#pause`/`#unpause` is remembered in `paused.json`, so the kill switch holds after the message scrolls out of the loaded DOM.
- Secret filter normalizes NFKC and strips zero-width characters, adds `contraseña`/`clave` and the `glpat-`, `npm_`, `hf_`, `ya29.`, `rk_`, `xoxe-` prefixes.
- The send lock is only broken after 400 s (worst case of `withChat`), not 120 s; serve logs when the open chat is not Instinct instead of silently not forwarding.

### Changed
- Raised the daily send cap from 30 to 60 messages / 24 h; the 20 s cooldown still stops runaway loops.

## [0.3.2] - 2026-12-19

### Changed
- Pass `--disable-blink-features=AutomationControlled` in `browserLaunchOptions` so `navigator.webdriver` is `false` on the dedicated CDP browser.
- Documented the one-liner to install and refresh **Google Chrome for Testing** (`chrome@stable`) on macOS.

## [0.3.1] - 2026-12-19

### Fixed
- **True `--app` standalone window & explicit profile:** strip Puppeteer's default `about:blank` argument (which caused Chrome to ignore `--app=https://web.whatsapp.com/` and open a full browser window with tabs/toolbar/profile switcher) and pass `--profile-directory=Default`.
- **Graceful shutdown (`SIGTERM` / `SIGINT` / auto-reload):** close the browser (`shared.close()`) and HTTP server cleanly before exiting so Chrome flushes `exit_type: "Normal"` and releases `SingletonLock` without leaving orphan `Local State.*` files.
- **Watcher resilience:** fall back to `Escape` + DOM `.click()` when a non-dialog overlay `<div>` covers the chat item, and prevent the 30 s passive `watchOnce` poll from triggering destructive `page.goto(.../send?phone=...)` reloads (`net::ERR_ABORTED`).

### Docs
- Documented **Google Chrome for Testing** via `INSTINCT_CHROME` as the cleanest way to isolate Instinct on macOS without hijacking interactive Chrome/Beta profiles.

## [0.3.0] - 2026-12-18

### Added
- **Automatic Chrome selection on macOS:** `instinct` now prefers Chrome Beta, then Chrome Canary, then stable Chrome. Set `INSTINCT_CHROME` to override the selection.

### Docs
- Clarified Chrome setup on macOS: Chrome MCP is not required, and Chrome Beta is recommended if you use stable Chrome day to day.

## [0.2.1] - 2026-12-17

### Added
- **`instinct mcp --http [--port N]`:** loopback-only FastMCP HTTP listener (default port 3791, path `/mcp`) alongside the existing stdio transport.
- **Skills-over-MCP CI coverage:** `test.mjs` exercises `skills/list` and `skills/get` for the `instinct` skill over modern stdio and HTTP, and documents legacy-initialize rejection of skills RPCs.

### Fixed
- **Own messages read as incoming:** WhatsApp Web no longer marks own rows with `.message-out` or a `true_` id; in the 1:1 chat any author other than the chat name is now `dir: "out"` (#4).
- **`wait --tag` ran to the full timeout on untagged replies:** it now stops 2 min after an untagged reply from the chat arrives and returns it with exit 3.
- **Serve log timestamps:** `serve` prefixes its log lines with an ISO timestamp.

## [0.2.0] - 2026-12-13

### Added
- **Inline media & screenshot extraction (`media[]`):** `readMsgs` extracts standalone and captioned WhatsApp Web images (`>= 40px`, preferring full `blob:` images over blurred `data:image/` placeholders, 10 MB cap, sanitized IDs, mode `0600`) into `~/.local/state/instinct-cli/media/`.
- **`instinct status`:** non-blocking daemon, Chrome, WhatsApp Web, chat, lock, and 24-hour rate-limit diagnostics.
- **`instinct read --tag <id>`:** filter returned messages to a single thread tag.
- **Optional FastMCP server (`instinct mcp`):** lazy-loaded `mcp.mjs` built on `@prefecthq/fastmcp-ts` and `zod`, delegating to `execCli()` and serving `skills/instinct/SKILL.md` via Skills over MCP (SEP-2640).
- **Multi-harness plugin manifests:** `skills/instinct/SKILL.md`, `plugin.json`, `gemini-extension.json`, `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, and `.cursor-plugin/plugin.json`.
- **Type checking & E2E tests:** `// @ts-check` + `pnpm typecheck` in CI, stdio JSON-RPC E2E test for `instinct mcp`, and headless Chrome DOM E2E test for `readMsgs`.
- **Architecture documentation:** `ARCHITECTURE.md` with component and message-flow diagrams, plus `version.txt` synced across all manifests.
- **Open-source community profile:** `CODE_OF_CONDUCT.md`, GitHub issue/PR templates, updated `README.md`, and relicensed from GPL-3.0-only to **MIT**.

### Fixed
- **Quoted replies:** `pickMessageText` excludes quoted preview spans (`[role="button"]`, `.quoted-mention`, `[data-testid*="quoted"]`) so replies quoting an earlier prompt return the actual reply body.
- **Cold chat read race:** wait up to 5 s for `#main [data-id]` after opening the chat so freshly booted sessions do not return `[]`.
- **Stale daemon after updates:** `serve` tracks `instinct.mjs` mtime and exits cleanly in `watchTick` (when idle) so `launchd` (`KeepAlive`) reloads updated code automatically.
- **Outgoing direction detection:** check `.message-out` on the row itself, ancestors, and descendants.
- **Circular top-level await in `instinct mcp`:** inject `execCli` into `createMcpServer`/`startMcp` and wait for `stdin` EOF.

## [0.1.0] - 2026-12-12

### Added
- Initial `instinct-cli` release: `serve`, `send`, `read`, `wait`, `inbox` over a dedicated Chrome profile (`--remote-debugging-pipe`) and Unix socket (`serve.sock`).
- Guardrails: hardcoded target chat, secret pattern scanner (exit code 2), 20 s cooldown, 30 messages / 24 h cap, `#pause` / `#unpause` kill switch, and Orca/macOS notification routing.
- Expanded collapsed "Read more" replies and isolated incoming tagged reply bursts (#3, #4).
- Exact origin check for `https://web.whatsapp.com` tabs (#2).
