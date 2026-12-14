# NXT GEN CAFÉ — Gaming Café POS & Management System

Full-stack Gaming Café Management System built with **Create React App (`react-scripts`) + Tailwind CSS v3** (frontend) and **Node.js + Express + MongoDB / Mongoose** (backend).

## Security, Roles & Customer Booking

- **Admin & Staff Login (`/api/auth/login`)**: All management POS routes (live sessions, extensions, billing history, analytics, expenses, backups, settings) are protected with JWT authentication.
  - Default Admin: `admin` / `admin123`
  - Default Staff: `staff` / `staff123`
- **Customer Self-Booking Portal (`/api/public/*`)**: Customers can check live station availability/pricing, book a session (`BK-XXXXXX`), and track booking status by mobile number without accessing any private admin data. Admin/Staff can seat pending bookings into live sessions with 1 click.

## Key Features

1. **Live Session Extension & Automatic Charging**
   - Live Stations Dashboard with 1-second countdown timers and real-time SSE updates.
   - Quick extension buttons (`+15 Minutes`, `+30 Minutes`, `+45 Minutes`, `+1 Hour`, `+2 Hours`, `Custom Duration`).
   - Server-side pricing calculation, configurable rounding and minimum billing rules, per-station hourly rates, and idempotent duplicate-submission protection.
   - Extension Confirmation Modal with full breakdown and optional WhatsApp message trigger.
   - Expired session reactivation with recorded audit history (`reactivate` vs `extend`).
   - Immutable `startTime` and `originalEndTime` with full `SessionExtension` history.

2. **Complete Billing History & Past Transactions**
   - Dedicated Billing History view with all session, duration, pricing, tax, discount, payment, and staff columns.
   - Search by customer name, mobile number, invoice number, or station name; filters for Today, Yesterday, Last 7/30 Days, This/Previous Month, Custom Date Range, Payment Method, Payment Status, and Gaming Device.
   - Dedicated Invoice Details page with PDF download, print layout, share summary, additional payment recording, immutable refunds/adjustments, and full transaction ledger.

3. **Advanced Business Analytics & Financial Reports**
   - Real MongoDB aggregations for Revenue, Gaming Devices, Sessions, Payments, Customers, and Financial Reports (Real Revenue - Recorded Expenses = Net Profit).
   - 6 interactive Chart.js charts (Daily Revenue Line, Monthly Revenue Bar, Device Revenue Pie, Payment Distribution Doughnut, Station Usage Bar, Customer Growth Line).

4. **Historical Data Persistence, Export & Backup**
   - Permanent MongoDB records with compound indexes (`wiredTiger` persistent storage).
   - CSV and Excel (`.xlsx`) export for Billing History.
   - Full JSON Database Backup & Restore (Safe Merge or Full Replace).

## Running Locally

### Backend
```bash
cd backend
npm install
npm start
```
Runs on `http://localhost:5000`.

### Frontend (Create React App + Tailwind v3)
```bash
cd frontend
npm install --legacy-peer-deps
npm start
```
Runs on `http://localhost:3000` and proxies `/api` to `http://localhost:5000`.

### Running Acceptance Tests
```bash
cd backend
npm test
```
