# ZenLyft Manufacturing OS — 8-Minute Evaluation & Investor Demo Script
**Centre for Digital Infrastructure, NIT Tiruchirappalli Internship Evaluation**

---

## Target Audience & Overview
- **Evaluators, Factory Owners & Investors:** Demonstrating the end-to-end Section 5 benchmark in order, proving that ZenLyft provides 100% mathematical precision from field order capture to statutory tax audit.
- **Total Duration:** 8 minutes.
- **Seeded Credentials:**
  - `factory_admin` / `owner`: `Admin@123`
  - `inventory_mgr`, `supervisor`, `salesman_a`, `salesman_b`, `accountant`, `auditor`: `ZenLyft@123`

---

## Timeline & Step-by-Step Flow

### 0:00 – 0:30 | Introduction & Architecture in One View (30 s)
- **Goal:** Set the context and show system architecture.
- **Narrative:**
  > "Small packaged snack factories across India face a daily breakdown: salesmen send orders over WhatsApp, floor supervisors track recipes on paper boards, and accountants scramble to reconcile invoices and inventory at month end.
  > ZenLyft replaces this chaos with a unified, offline-first manufacturing operating system centered around an immutable double-entry stock ledger, automated WAC costing, real-time variance alerting, and statutory GST compliance."
- **Screen:** Open `http://localhost:5173` (or live URL). Point out:
  - Role-based login gateways (Salesman Field Terminal, Admin Desk, Staff Login).
  - Offline-first PWA architecture ready for field use.
  - Append-only stock ledger guaranteeing zero negative inventory.

---

### 0:30 – 1:15 | Step 1: Raw Material Inward Purchase (45 s)
- **Goal:** Inward 60 kg of Flour at ₹45 and show automatic Weighted Average Cost (WAC) update to ₹43.125/kg.
- **Login:** Click **Staff Login** $\rightarrow$ Username `inventory_mgr`, Password `ZenLyft@123`.
- **Click Path:**
  1. Navigate to **Inventory & Warehouse** (`/inventory`).
  2. Locate **Raw Materials** tab $\rightarrow$ Flour row (opening balance: 100 kg @ ₹42.00/kg).
  3. Click **"Inward / Receive Stock"** (or Purchase Inward):
     - **Material:** Wheat Flour (`FLOUR`)
     - **Quantity:** `60` kg
     - **Unit Purchase Rate:** `₹45.00`
     - **Supplier:** Salem Agro Mills
     - **Invoice No / Reference:** `PO-2026-001`
  4. Click **"Record Inward Stock"**.
- **Expected Screen Contents:**
  - Closing stock of Flour immediately updates to **120 kg** ($100 + 60 - 40$ after run).
  - Weighted Average Cost (WAC) updates atomically:
    $$\text{WAC} = \frac{(100 \times 42) + (60 \times 45)}{160} = \frac{4,200 + 2,700}{160} = \mathbf{₹43.125/\text{kg}}$$
  - A new immutable `PURCHASE_INWARD` movement appears in the Stock Ledger.

---

### 1:15 – 2:45 | Steps 2 & 3: Production Run & Recipe Variance Alerting (1.5 min)
- **Goal:** Execute Section 5.2 production run with 40 kg flour, 10.5 L oil (+5% variance), 1.2 kg spices, 188 good packets (-6% yield), 6 damaged pouches, 9 cartons. Show material-only cost ₹21.57. Overheads start at 0.
- **Login:** Switch user $\rightarrow$ Username `supervisor`, Password `ZenLyft@123`.
- **Click Path:**
  1. Navigate to **Production Floor** (`/production`).
  2. Notice the standard BOM for **Murukku 200g** (standard: 40 kg flour, 10 L oil, 1.2 kg spices $\rightarrow$ 200 packets).
  3. In the batch input form, click the **"Fill Section 5 Benchmark"** helper button (or enter values manually):
     - **Flour Issued:** `40` kg (Standard: 40 kg $\rightarrow$ 0% variance ✓)
     - **Cooking Oil Issued:** `10.5` L (Standard: 10.0 L $\rightarrow$ **+5.0% Variance ⚠️ Flagged Red**)
     - **Spice Mix Issued:** `1.2` kg
     - **Actual Good Output:** `188` packets (Expected: 200 pkts $\rightarrow$ **-6.0% Yield Variance ⚠️ Flagged Red**)
     - **Damaged Pouches:** `6` pcs
     - **Cartons Used:** `9` cartons
     - **Direct Labour:** `₹0` (overheads recorded post-run per brief)
     - **Power / Gas:** `₹0`
  4. Click **"Log Production Run"**.
- **Expected Screen Contents:**
  - Run logged successfully as `PR-YYYYMMDD-...`.
  - Live variance flags prominently displayed:
    - **Yield Variance:** `-6.0%` (flagged in red beyond $\pm 3\%$ tolerance).
    - **Oil Variance:** `+5.0%` (flagged in red beyond $\pm 3\%$ tolerance).
  - Material-only cost displayed immediately:
    $$\text{Material Cost} = ₹4,055.00 \div 188 = \mathbf{₹21.57/\text{packet}}$$
  - Prominent banner: *"⚡ Overheads pending allocation: Click 'Add Overheads' below to enter ₹1,200 labour and ₹600 power to reach final ₹31.14."*
  - Finished goods inventory increases from 50 to **238 packets** ($50 + 188$).

---

### 2:45 – 4:15 | Steps 4 & 5: Field Order, Admin Approval, GST Invoice & Dispatch (1.5 min)
- **Goal:** Salesman A books 150 packets for Retailer A on mobile terminal; Admin approves, generates intra-state GST invoice (₹7,875), and dispatches; FG stock drops to 88 packets.
- **Login:** Switch to **Salesman Field Terminal** $\rightarrow$ Username `salesman_a`, Password `ZenLyft@123`.
- **Click Path (Salesman A):**
  1. Open Field Terminal (`/sales`).
  2. Select **Retailer A** (Tiruchirappalli, Tamil Nadu — State 33).
  3. Select **Murukku 200g** $\rightarrow$ tap stepper button `+100` then `+50` to set quantity to **150 packets** in under 15 seconds.
  4. Notice total shows ₹7,500.00 taxable + ₹375.00 tax (2.5% CGST + 2.5% SGST) = **₹7,875.00**.
  5. Click **"Submit Order"** (with simulated GPS check-in tag).
- **Click Path (Admin Approval & Dispatch):**
  6. Switch to **Admin Desk** $\rightarrow$ Login `factory_admin`, Password `Admin@123`.
  7. Navigate to **Billing & Orders** (`/orders`).
  8. Locate Retailer A's pending order for 150 packets:
     - Check stock availability: **238 packets in stock $\ge$ 150 requested** $\rightarrow$ Stock OK.
  9. Click **"Approve Order"**.
  10. Click **"Generate GST Invoice"**:
      - Invoice `INV/2026-27/0001` generated.
      - **Place of Supply:** Tamil Nadu (`33`).
      - **Taxable Value:** ₹7,500.00
      - **CGST (2.5%):** ₹187.50
      - **SGST (2.5%):** ₹187.50
      - **Invoice Total:** **₹7,875.00**
  11. Click **"Dispatch Goods (FEFO)"**.
- **Expected Screen Contents:**
  - Finished goods inventory drops from 238 to **88 packets** ($238 - 150$).
  - Invoice status updates to `DISPATCHED`.
  - Customer Retailer A balance reflects **₹7,875.00 outstanding**.

---

### 4:15 – 5:15 | Step 6: Salesman B Order & Inter-State Shortage Alerting (1 min)
- **Goal:** Salesman B books 120 packets for Distributor B (Bengaluru, Karnataka); system flags shortage of 32 packets ($88 < 120$) without silently altering requested quantity, and computes 5% IGST.
- **Login:** Switch to **Salesman Field Terminal** $\rightarrow$ Username `salesman_b`, Password `ZenLyft@123`.
- **Click Path:**
  1. Open Field Terminal (`/sales`).
  2. Select customer **Distributor B** (Bengaluru, Karnataka — State Code 29).
  3. Select **Murukku 200g** and set quantity to **120 packets**.
  4. Notice tax calculation applies **5.0% IGST** (Inter-State supply to Karnataka):
     - Taxable: ₹6,000.00
     - IGST (5%): ₹300.00
     - Total: ₹6,300.00
  5. Click **"Submit Order"**.
- **Click Path (Admin Inspection):**
  6. Switch to **Admin Desk** (`factory_admin`).
  7. In Billing & Orders, review Distributor B's order:
     - System displays an amber badge: **"⚠️ Shortage of 32 packets flagged (Available: 88, Requested: 120)"**.
     - System preserves the original requested quantity (120) for production demand planning rather than silently clamping it.

---

### 5:15 – 6:00 | Step 7: Payment Collection & Ledger Balance Update (45 s)
- **Goal:** Record ₹4,000 payment from Retailer A; outstanding balance drops to ₹3,875.
- **Login:** Switch to **Staff Login** $\rightarrow$ Username `accountant`, Password `ZenLyft@123`.
- **Click Path:**
  1. Navigate to **Customer Receivables / Invoices** (`/invoices` or `/customers`).
  2. Locate Retailer A's invoice `INV/2026-27/0001` (Total: ₹7,875.00, Paid: ₹0.00, Outstanding: ₹7,875.00).
  3. Click **"Record Payment"**:
     - **Amount Paid:** `₹4,000.00`
     - **Payment Mode:** NEFT / Bank Transfer
     - **Reference:** `UTR-9823412`
  4. Click **"Save Payment"**.
- **Expected Screen Contents:**
  - Invoice balance immediately updates:
    $$\text{Outstanding Balance} = ₹7,875.00 - ₹4,000.00 = \mathbf{₹3,875.00}$$
  - Customer Ledger shows credit entry of ₹4,000 and closing balance of ₹3,875.00.

---

### 6:00 – 6:45 | Step 8: Post-Run Overhead Allocation & Unit Cost Finalization (45 s)
- **Goal:** Enter ₹1,200 labour and ₹600 power/gas on the production run; unit packet cost updates from ₹21.57 to ₹31.14.
- **Login:** Switch to **Staff Login** $\rightarrow$ Username `supervisor`, Password `ZenLyft@123`.
- **Click Path:**
  1. Navigate to **Production Floor** (`/production`).
  2. In the Production Run History table, locate the latest run (`PR-...`).
  3. Click the highlighted button **"Add Overheads"** (or click Edit Overheads):
     - **Direct Labour Cost:** `1200`
     - **Power / Gas Overheads:** `600`
  4. Notice the live preview calculates:
     - Direct Materials: ₹4,055.00
     - Direct Labour: ₹1,200.00
     - Power & Gas: ₹600.00
     - Total Production Cost: ₹5,855.00
     - New Cost per Packet: $₹5,855.00 \div 188 = \mathbf{₹31.14}$
  5. Click **"Save Overheads"**.
- **Expected Screen Contents:**
  - The table badge updates from `Material-only (₹21.57)` to `Full Absorbed (₹31.14)`.
  - Latest Run Costing card displays **Cost per Packet: ₹31.14** and gross margin of **₹18.86 (37.7%)**.

---

### 6:45 – 7:45 | Step 9: Auditor Portal, Statutory Tax Reports & Hash Verification (1 min)
- **Goal:** Auditor inspects statutory tax schedules, exports reports in multiple formats, and verifies data integrity.
- **Login:** Switch to **Staff Login** $\rightarrow$ Username `auditor`, Password `ZenLyft@123`.
- **Click Path:**
  1. Navigate to **Auditor Portal** (`/auditor`).
  2. Notice the top banner: **"Auditor Portal • Strictly Read-Only Mode"** (all mutation controls disabled).
  3. Inspect **GSTR-1 Schedules**:
     - **Table 4 (B2B Taxable Invoices):** Retailer A invoice (₹7,500 taxable, ₹187.50 CGST, ₹187.50 SGST).
     - **Table 12 (HSN Summary):** HSN `19059040` (Murukku snack).
  4. Inspect **Stock Ledger**:
     - Full chronological ledger showing opening stock, purchase inward, batch consumption, production credit, and sales dispatch.
  5. Verify **Immutable Audit Trail**:
     - Review the tamper-evident audit log with timestamps, actor IDs, and action types.
  6. Click **"Export Excel (.xlsx)"**: downloads complete workbook with formatted currency and totals row.
  7. Click **"Export Tally Prime XML"**: downloads standard Tally XML sales vouchers with ledger mappings.

---

### 7:45 – 8:00 | Close & Ground-Truth Features (30 s)
- **Tamil Language Toggle:** Click the **தமிழ்** button in the header $\rightarrow$ instant zero-latency localization for floor staff.
- **Offline PWA Sync:** Click the **Online** status pill in the top bar to simulate connection drop $\rightarrow$ queue an offline order in Dexie.js IndexedDB $\rightarrow$ toggle back online $\rightarrow$ automatic background sync.
- **Closing Statement:**
  > "ZenLyft Manufacturing OS proves that a small manufacturing business doesn't need to choose between usability and compliance. It delivers 100% Section 5 benchmark accuracy, works offline, and scales from the factory floor to the audit desk."

---

## Benchmark Values Reference Card
| Metric | Section 5 Expected | System Result | Status |
|---|---|---|:---:|
| Flour Closing | 120 kg | 120 kg | PASS |
| Oil Closing | 19.5 L | 19.5 L | PASS |
| Pouches Closing | 306 pcs | 306 pcs | PASS |
| Cartons Closing | 21 cartons | 21 cartons | PASS |
| Finished Goods Stock | 238 then 88 pkts | 238 then 88 pkts | PASS |
| Production Yield | -6.00% (Flagged) | -6.00% (Flagged) | PASS |
| Oil Consumption | +5.00% (Flagged) | +5.00% (Flagged) | PASS |
| Retailer A Invoice | ₹7,500 + ₹187.50 + ₹187.50 = ₹7,875 | ₹7,875.00 Total | PASS |
| Retailer A Outstanding | ₹3,875 (after ₹4,000 payment) | ₹3,875.00 | PASS |
| Distributor B Shortage | 32 pkts flagged (IGST if invoiced) | 32 pkts flagged | PASS |
| Murukku Cost / Packet | ₹31.14 (Materials ₹4,055 + Labour ₹1,200 + Overhead ₹600 ÷ 188) | ₹31.14 / pkt | PASS |
