# Follow this for manual CRM testing

**Use only this file:** `CRM_V1_MANUAL_MASTER_SHEET.csv`

Open in Excel or Google Sheets. Work top to bottom:

1. Filter `manual_focus` = `FOLLOW — core UI` for a minimum release pass (add P1 rows next).
2. Skip rows where `user_journey` starts with `00 — Optional API` unless you care about API checks.
3. For each row: log in as `login_url_and_account` → open `start_here` → do `what_you_do` → confirm `you_should_see`.
4. Fill `manual_result` (Pass / Fail / Skip), `tester`, `date_tested`, `your_notes`.

**Prod:** https://www.ternigo.in · E2E users: e2e_crm_te / e2e_crm_lqe / e2e_crm_tl (password E2eCrmTest!26) or your admin user.

Longer narrative: repo `docs/CRM_V1_MANUAL_TESTING.md` (optional read alongside this sheet).

Regenerate:
`cd ~/Documents/terningo/backend && node scripts/generate-manual-journey-sheet.mjs`
