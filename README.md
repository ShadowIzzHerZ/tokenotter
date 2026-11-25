# Pitstop

Spend firewall for AI coding agents. Website: https://shadowizzherz.github.io/pitstop/

Install: download the .zip for your system from [Releases](https://github.com/ShadowIzzHerZ/pitstop/releases/latest), unzip it and double-click the installer. It links the MCP server to Claude Code and the Claude desktop app and asks for a Max key.

Or from a terminal (macOS / Linux):

```bash
curl -fsSL https://shadowizzherz.github.io/pitstop/install.sh | sh
```

Windows and all binaries: [Releases](https://github.com/ShadowIzzHerZ/pitstop/releases/latest). Each release has `checksums.txt` (SHA-256).

Link the MCP server to Claude Code:

```bash
claude mcp add pitstop -- ~/.local/bin/pitstop mcp
```

This repository holds the website and release binaries only. The source code is proprietary and not published.

Copyright (c) 2026 Soham Ghosh. All rights reserved.

## Payments (Razorpay, Max plan)

Functions in `api/`, served by `server.mjs` on Antideploy (app id in `.antideploy.json`): `POST /api/create-subscription` starts a Max subscription on `RAZORPAY_PLAN_ID`; `POST /api/verify-payment` checks the Razorpay signature (HMAC-SHA256 of `payment_id|subscription_id`) and succeeds only on a match. After a verified payment it returns a Max license key; `POST /api/license-refresh` renews a key while the subscription is active. Keys live only in environment variables, never in this repo: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `LICENSE_SIGNING_KEY`.

Local test: create `.env` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, then `node server.mjs` and open http://localhost:3000.
