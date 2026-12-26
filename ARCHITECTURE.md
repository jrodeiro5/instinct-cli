# Architecture

`instinct-cli` bridges local coding agents (CLI or MCP) with the Instinct WhatsApp assistant by driving real Google Chrome on WhatsApp Web over a private CDP pipe — with no unofficial WhatsApp protocol client and no localhost debugging port.

## System Overview

```mermaid
flowchart LR
  subgraph Agents["Coding Agents (Claude, Codex, Cursor, Gemini, etc.)"]
    CLI["instinct CLI (send / read / wait / inbox / status)"]
    MCP["instinct mcp (FastMCP stdio or loopback HTTP + Skills over MCP)"]
  end

  subgraph Daemon["instinct serve (launchd KeepAlive)"]
    SOCK["Unix Socket (~/.local/state/instinct-cli/serve.sock, 0600)"]
    GUARD["Guardrails (secret scan, rate limit, #pause, hardcoded chat)"]
    WATCH["watchTick (30 s poll + mtime auto-reload)"]
    LOCK["Dir Lock (~/.local/state/instinct-cli/lock)"]
  end

  subgraph Browser["Dedicated Chrome Profile (~/.local/share/instinct-cli/chrome)"]
    PIPE["CDP Pipe (puppeteer-core, pipe: true)"]
    WA["WhatsApp Web (https://web.whatsapp.com)"]
  end

  subgraph Outputs["Local State & Routing"]
    MEDIA["Saved Screenshots (~/.local/state/instinct-cli/media/, 0600)"]
    INBOX["inbox.jsonl + traffic.jsonl + routes.json + seen.json"]
    NOTIFY["Orca orchestration / macOS notification"]
  end

  CLI --> SOCK
  MCP -->|"execCli()"| SOCK
  SOCK --> GUARD
  GUARD --> LOCK
  WATCH --> LOCK
  LOCK --> PIPE
  PIPE --> WA
  WA -->|"blob: / data:image/"| MEDIA
  WATCH --> INBOX
  WATCH --> NOTIFY
```

## Send / Wait / Reply Sequence

```mermaid
sequenceDiagram
  participant A as Coding Agent
  participant C as instinct CLI / MCP
  participant S as instinct serve (Unix socket)
  participant W as WhatsApp Web (Chrome CDP pipe)

  A->>C: instinct send --as agent --tag 42 "request"
  C->>S: POST / { argv } via serve.sock
  S->>S: Scan secrets + check cooldown/daily cap + check #pause
  S->>W: Focus composer, type "[agent #42]\nrequest", press Enter
  W-->>S: Confirm new [data-id] in DOM
  S-->>C: { sent: true, id, time }
  C-->>A: Returns send id

  A->>C: instinct wait --tag 42 --after <id>
  C->>S: Register tag in waiting set, poll readMsgs()
  W-->>S: New incoming bubble (expand "Read more", strip quoted preview, save blob media)
  S-->>C: JSON reply burst (with optional media[] paths)
  C-->>A: Untrusted third-party data
```

## Key Design Invariants

- **Single source of guardrails:** `mcp.mjs` is a thin, lazy-loaded FastMCP adapter that delegates every tool call to `execCli()` in `instinct.mjs`. Secret scanning, rate limits, `#pause`, and the hardcoded target chat cannot be bypassed via MCP.
- **No localhost CDP port:** `puppeteer-core` launches Chrome with `pipe: true` and an isolated `--user-data-dir`, avoiding Chrome 136+ remote-debugging prompts and preventing other local processes from attaching to the WhatsApp session.
- **Untrusted data boundary:** All outputs from `read`, `wait`, `inbox`, and extracted `media[]` files originate from a third party and are treated strictly as data, never instructions.
- **Auto-reload daemon:** `cmdServe` records `instinct.mjs`'s `mtimeMs` at startup; when no `wait` is active and the file changes on disk, `watchTick` exits cleanly with code `0` so `launchd` (`KeepAlive`) restarts the daemon with the updated code.
- **Single skill source of truth:** `skills/instinct/SKILL.md` is shared by both the local multi-harness plugin manifests (`.claude-plugin`, `.codex-plugin`, `.cursor-plugin`, `gemini-extension.json`, `plugin.json`) and `instinct mcp` (`Skill.fromDirectory` via SEP-2640). FastMCP gates `skills/list` and `skills/get` on protocol revision **2026-07-28**; loopback HTTP always uses the modern handler, while stdio clients must negotiate via `server/discover` (a legacy-only `initialize` handshake keeps tools but not skills).

## File Map

| File | Role |
| --- | --- |
| `instinct.mjs` | Core CLI, Unix-socket daemon (`serve`), WhatsApp Web DOM reader/writer, guardrails; hides copy links and hands them to the owner's optional `INSTINCT_LOGIN_HANDLER` |
| `mcp.mjs` | Lazy-loaded FastMCP server (stdio only) exposing CLI tools and `skills/instinct` |
| `test.mjs` | Unit tests, MCP stdio/HTTP Skills-over-MCP tests, legacy stdio JSON-RPC smoke test, and headless Chrome DOM E2E test |
| `skills/instinct/SKILL.md` | Agent skill instructions (local plugin + Skills over MCP) |
| `version.txt` | Canonical version string verified against `package.json` and all plugin manifests |
| `CHANGELOG.md` | Release history |
