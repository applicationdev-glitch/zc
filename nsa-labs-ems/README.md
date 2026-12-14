# NSA Labs Equipment Management System

Demo for NSA Diagnostic Laboratories (معامل ناصح أمين). It covers the equipment register, QR device page, failure reports with three sign-offs, PPM, calibration, manuals, KPI reports, inventory, contracts, finance, role dashboards, alerts, the audit log, a GAHAR device file, and Arabic / English with RTL.

The app is a Vite + React + TypeScript client and one Node server. Prisma stores the data in a local SQLite file. One process listens on `0.0.0.0:3000`, so a phone on the same Wi-Fi can open a QR code.

## Windows setup

Install Node.js 20 or newer, then in this folder:

```bat
npm install
npm run seed
npm run dev
```

Open `http://localhost:3000`.

`npm run dev` binds to `0.0.0.0` port `3000`. If Windows Firewall asks, allow Node on private networks.

To print QR codes that a phone can open, set `BASE_URL` to this PC's LAN address before starting:

```bat
set BASE_URL=http://192.168.1.20:3000
npm run dev
```

PowerShell:

```powershell
$env:BASE_URL = "http://192.168.1.20:3000"
npm run dev
```

Use the PC's real IPv4 address (`ipconfig`). The phone must be on the same Wi-Fi.

Production build:

```bat
npm run build
npm run start
```

`npm run build` typechecks the client and the server, then builds the web app. `npm run start` serves that build on `0.0.0.0:3000`.

`npm run seed` resets the local SQLite file and loads the Dokki – Mosadak story. It deletes demo data in `prisma/dev.db` only.

## Demo login

There are no passwords. On the home screen, click a person. They are fictional.

Useful accounts:

| Person | Role | Use |
| --- | --- | --- |
| Nour El-Sayed | Chemist, immunology | Report a failure on Cobas e 411 (`1-2-02`) |
| Youssef Nabil | Biomedical engineer | Close the failure. He is assigned to every device |
| Dr. Tarek Hosny | Unit doctor, immunology | Third sign-off |
| Mona Hassan | Quality control | KPIs, calibration, training, GAHAR |
| Karim Adel | Finance | Contracts and costs, no technical edits |
| Hany Farouk | CEO | Finance plus retirement and contract approval |
| Omar Fathy | Chemist, chemistry | No training record on Cobas c 311, so the training alert fires |
| Rania Kamal | Inventory keeper | Warehouse and item cost only |

The walkthrough is in `docs/DEMO_SCRIPT.md`.

## Assumptions

- The story is set in December 2026 (Africa/Cairo, UTC+2). October 2026 holds the Cobas e 411 gripper case: about 4.1 non-working days, three sign-offs, service report attached.
- High failures are due in 24 hours, medium within 7 days, low within 30 days. Past that, the request shows as escalated.
- PPM compliance counts scheduled occurrences whose due time has passed, divided into completed records. Daily and weekly plans are chemist checklists. Monthly and longer plans are closed by the biomedical engineer. The current calendar day counts after 23:00 Cairo.
- The default failure formula is non-working days ÷ days in the period. The unit figure is total device-days down ÷ (devices × days). Settings can switch to non-working equipment ÷ total equipment. Quality control and the CEO can change it.
- CM compliance is closed requests ÷ all requests that started in the period. A request with no rows counts as “no requests”, not 0%.
- Chemist, unit doctor, and unit manager see their own unit. Biomedical engineers see assigned devices. Youssef Nabil is assigned to all of them so the demo path works.
- Quality approval of chemist entries is a setting. The seed uses “review only”, so a new failure is official immediately. Switch it to “must approve” on the settings page to hold the entry out of the KPI until quality approves.
- Spare parts and consumables are behind a toggle because that scope is still open. It starts on. Issuing a part adds its sample cost to the device.
- Contract percentage is active devices covered by a non-expired contract ÷ active devices. Stored, retired, and replaced assets are left out. Contract value is split evenly across the devices on that contract. These are sample EGP figures, not a ledger.
- Depreciation is straight-line with no salvage value. Downtime cost for the year is annual depreciation × downtime days ÷ 365.25.
- The repair / replace / send-out hint replaces a fully depreciated asset, or one whose repairs exceed 60% of the purchase price with more than 15 downtime days this year. It suggests send-out when in-house cost plus repairs per test is above the send-out price. Otherwise it says repair.
- Unit manager and medical director permissions are editable. The other roles are fixed.
- The CEO approves retirement, replacement, and contract renewal, and does not do daily data entry.
- Finance can see costs and edit prices and contracts. Finance cannot change technical records.
- Alerts include an email preview. Nothing is sent. WhatsApp is not in this demo.
- Videos are in-app storyboards, not media files.
- gLab, analyser connections, and patient QC (Levey-Jennings) are out of scope.
- Uploaded photos and certificates go to `public/uploads` and are not part of git, except the sample files under `public/uploads/seed`.
- The logo is an SVG wordmark (blue “nsa labs” with معامل تحاليل). No logo file was in the repository.

## Branches in the seed

Dokki – Mosadak is the headquarters and holds the devices. The other NSA branches are listed so the directory matches the lab: Mohandessin, 6th of October, Faisal, Nasr City, Maadi, and Downtown.
