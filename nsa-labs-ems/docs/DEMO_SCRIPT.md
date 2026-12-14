# 10-minute demo

Open `http://localhost:3000`. The home screen is the role switcher. Click a name. There is no password.

Stay on English for this script. The language button switches the whole app to Arabic and right-to-left.

## 1. Chemist reports a failure from the QR page (about 2 minutes)

1. Sign in as **Nour El-Sayed**, chemist, immunology.
2. Open Equipment and find **1-2-02 Roche Cobas e 411**, or go straight to `http://localhost:3000/d/1-2-02`. That URL is what the QR code encodes.
3. On a phone, scan the QR from the device page or from Equipment → QR labels. Set `BASE_URL` to the PC’s LAN address first, or the code will point at localhost.
4. The phone page shows status, last and next PPM, last and next calibration, open failures, manuals, and a red **Report failure** button.
5. Tap **Report failure**. Tap a quick phrase (that fills the description). Tap **Submit report**. Operator, start time, and the chemist’s signature are already filled. That is the three-tap path.
6. The new report is `EMS.06.PP.01.F01`. Nour’s name and time are on the chemist sign-off.

If you want the training alert instead, sign in as **Omar Fathy** and report against **1-3-01 Cobas c 311**. He has no training record for it. The red banner appears before you send, and Quality sees the alert afterwards.

## 2. Biomedical engineer closes it (about 2 minutes)

1. Switch role. Choose **Youssef Nabil**.
2. Open Failures and the report you just created. It is escalated only if it sits past the priority window (high = 24 hours).
3. Fill the corrective action, leave **Confirmed working** as now, leave **Sign as biomedical engineer** ticked, and press **Save and sign**.
4. Downtime is the time from the report to “confirmed working”. The status becomes “Awaiting sign-off” because the doctor has not signed.

The October gripper case **F-2026-001** is already closed if you want a finished paper form first. Open it and use **Paper form PDF**.

## 3. Unit doctor signs (about 1 minute)

1. Switch role to **Dr. Tarek Hosny**.
2. Open the same failure. He only sees immunology.
3. Optionally write the effect on patient results, then press **Sign as unit doctor**.
4. With all three names and times present, the status becomes **Closed**. A high failure with no backup also returns the analyzer to “in service” when nothing else is open.

## 4. KPIs move (about 2 minutes)

1. Switch to **Mona Hassan** (quality control).
2. Open KPIs. December 2026 is selected. Note CM compliance.
3. After the new failure is closed, refresh. December’s completed ÷ total has changed.
4. Select **2026-10**. The gripper failure is the immunology story: CM at 100%, and equipment failure for the e 411 around 13% (about 4.1 days ÷ 31), under the 20% line. PPM for that month is on target.
5. The formula is written above each chart. On this page Mona can switch it to “non-working equipment ÷ total equipment”. The bars change. Target stays under 20% for failure and at least 90% for PPM and CM.
6. **KPI PDF** opens the print view. Use the browser’s Save as PDF.

Microbiology is the weak PPM bar in December: the incubator’s monthly visit and the biosafety cabinet’s weekly check were not done.

## 5. CEO finance (about 2 minutes)

1. Switch to **Hany Farouk**.
2. The dashboard shows devices down, open failures, contract warnings, and the finance snapshot. He does not get the buttons for daily data entry.
3. Open Finance. Every number is labelled as a sample value in EGP.
4. Show the percent of devices under contract. The Roche contract (e 411 and c 311) ends on 10 January 2027, inside 30 days.
5. Show straight-line depreciation, parts, repairs, contract allocation, year-to-date uptime, and downtime cost.
6. The hint column: Cobas e 411 stays “repair” (the gripper bill is below send-out). The old ELISA washer is “replace” (fully depreciated, and a retirement request is waiting). ChemWell is “send out”.
7. Open Contracts and approve a 12-month renewal if you want the audit line. Or open the ELISA washer under Equipment and approve retirement.

## 6. GAHAR file (about 1 minute)

1. From the e 411 device page, press **GAHAR device file**.
2. One click opens the print layout and the browser print dialog (`?autoprint=1`).
3. The file has identity, reception / installation / acceptance, calibration, PPM, the failure history including F-2026-001, training, manuals, and retirement if any. It cites EMS.01 through EMS.06.

## Extra beats if there is time

- Arabic: the language control flips the shell, tables, and forms to RTL. Cairo is the font, with Tahoma as the Windows fallback.
- Alerts: biosafety cabinet down since 12 December (high, escalated), pipette and thermometer calibrations overdue, hygrometer due 20 December, fridge warranty inside 30 days, an expired lot, and Omar’s training alert. Each row opens an email preview. Nothing is sent.
- Audit log: the October closure and whatever you just did, with the person and the time.
- Settings: custom field on a category (it shows on every device in that category with no code change), the parts toggle, and the unit-manager / medical-director permission grid.
- Inventory: issue the gripper spare to a device. The sample cost lands on that device’s finance row. Rania Kamal sees the item cost and not the contracts.
- PPM: as Nour, open the e 411 weekly checklist. The boxes are large on a phone.
