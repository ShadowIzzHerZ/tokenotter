# Pitstop

Spend firewall for AI coding agents. Website: https://shadowizzherz.github.io/pitstop/

Install (macOS / Linux):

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

Serverless functions in `api/` (Vercel): `POST /api/create-subscription` starts a Max subscription on `RAZORPAY_PLAN_ID`; `POST /api/verify-payment` checks the Razorpay signature (HMAC-SHA256 of `payment_id|subscription_id`) and succeeds only on a match. Keys live only in environment variables, never in this repo.

Local test: create `.env` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, then `node dev.mjs` and open http://localhost:3000.
