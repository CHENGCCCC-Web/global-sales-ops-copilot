# Global Sales Ops Copilot

[Live demo](https://chengcccc-web.github.io/global-sales-ops-copilot/) · [中文](README.md) · [Desktop](screenshots/desktop.png) · [Mobile](screenshots/mobile.png)

Which five shipments deserve attention today? Compare the longest waits with the highest order values, inspect shared orders and trace decisions to Excel. This AI-assisted personal portfolio project uses simulated data across six Asian markets.

## Run locally

Double-click start.bat on Windows or open docs/index.html. No login, API key, network or server is required. Search switches to all orders. Filters affect both rankings. CSV export covers the visible list. The weekly report covers all markets.

Open SO-2601 and simulate receipt on 2026-12-26. Overdue shipments fall from ten to nine while total order value stays at USD 58,360.04. Undo or reload to reset. No workbook edits or email delivery occur.

## Rebuild and verify

Run python verify.py, python build.py and python test_client.py from the root using Python 3.10+ and the standard library. Tests target the original fixture. The fixed template supports one shipment per order. Conflicting duplicate IDs stop processing. Local amounts are divided by units per USD and rounded half up to cents per order. Only tracked orders past their promised date without recorded delivery are overdue. Missing shipments are handled separately.

The static UI uses a Python snapshot, browser-side ranking and English templates. A separate read-only MCP server loads Excel at startup. Adapt the absolute path in mcp.example.json for a local stdio host. The included client performs a real handshake and checks get_order, priority_list and follow_up. Ask an agent to compare both lists and draft a request for the shared shipment. No hosted model is included.

GitHub Pages serves the static demo from /docs. Only use simulated or authorized data.
## Import and analysis

Choose 数据接入 to download the template or select a plain .xlsx sheet or UTF-8 CSV. Review column mappings and the cutoff date, preview, then apply. Use one order per row and at most one tracking number per order. Use ISO dates, three-letter currencies and local currency units per USD. Paste formulas as values. Maximum 8 MB, 10,000 orders and 32 MB of expanded Excel data. Use current Edge or Chrome. The original three-sheet fixture is also recognized.

数据分析 shows all markets. Click a bar to inspect orders or overdue shipments. Browser imports are processed locally, cleared on refresh and never synchronized to the Python MCP process. Deploy the entire docs folder.

