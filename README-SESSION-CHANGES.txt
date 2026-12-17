SHARERIDE-AI — COMPLETE UPDATED PROJECT
=========================================
This zip is the FULL project with every change from this session
merged in. It supersedes all the smaller zips sent earlier
(hotfix, phase2, homepage, phase3-part1, phase3-part2) - you only
need this one.

node_modules, dist, and venv folders are stripped out (standard
practice - never commit/ship these). Reinstall them yourself:
  backend:      cd backend && npm install
  frontend:     cd frontend && npm install
  ml-service:   cd ml-service && python -m venv venv && (activate it) && pip install -r requirements.txt

=====================================================================
STEP 1 — DATABASE: run every migration below, IN THIS EXACT ORDER
=====================================================================
Some may already be applied from earlier in this session - running
an already-applied one again is safe (they use IF NOT EXISTS /
CREATE TABLE IF NOT EXISTS where possible). If one errors because
it's already applied, just move to the next.

  mysql -u <user> -p <db_name> < database/migrations/001_dedupe_driver_documents.sql
  mysql -u <user> -p <db_name> < database/migrations/002_add_passenger_behavior_category.sql
  mysql -u <user> -p <db_name> < database/migrations/003_add_user_settings.sql
  mysql -u <user> -p <db_name> < database/migrations/004_add_phase2_tables.sql
  mysql -u <user> -p <db_name> < database/migrations/005_add_phase3_wallet_and_expiry.sql
  mysql -u <user> -p <db_name> < database/migrations/006_add_ride_offers_and_cancel_attribution.sql
  mysql -u <user> -p <db_name> < database/migrations/007_add_document_quality_fields.sql
  mysql -u <user> -p <db_name> < database/migrations/008_add_razorpay_payment_gateway.sql

Note: 007_add_document_quality_fields.sql was already in your project
before this session (not something I built) - included here only for
correct ordering, not because I changed it.

=====================================================================
STEP 2 — BACKEND: fill in .env, then install and start
=====================================================================
  cd backend
  copy .env.example to .env and fill in real values, including the
  two new Razorpay keys (see below for how to get them)
  npm install
  npm run dev

=====================================================================
STEP 3 — FRONTEND: install and start
=====================================================================
  cd frontend
  npm install
  npm run dev

=====================================================================
GETTING RAZORPAY TEST KEYS (free, no business/KYC needed for testing)
=====================================================================
  1. Sign up at https://razorpay.com/ (free)
  2. Once in the dashboard, make sure you're in "Test Mode" (toggle
     top-left) - this is the default for a new account
  3. Go to Settings > API Keys > Generate Test Key
  4. Copy the Key Id and Key Secret into backend/.env:
       RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
       RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
  5. Restart the backend after adding these.

  Test payments use Razorpay's published test card/UPI numbers (see
  their docs) - no real money moves in test mode, ever. Going live
  with real payouts later requires a KYC-verified Razorpay business
  account - a separate decision, not a code change.

=====================================================================
IMPORTANT: FOLDER RENAME ALREADY APPLIED
=====================================================================
frontend/src/components/Admin (capital A) was renamed to
frontend/src/components/admin (lowercase) in this zip - this fixes
the Admin Dashboard, which was completely broken due to this casing
mismatch (worked by accident on Windows, would fail on Linux/most
hosting). If you're diffing against an older copy of your project,
this rename is why those 4 files show as "new."

=====================================================================
EVERYTHING BUILT IN THIS SESSION
=====================================================================

PROFILE PAGE (Passenger & Driver)
  - Tabs: Overview, Rewards & Coins, Payment Methods, Settings, and
    Favorite Drivers (passengers only)
  - Rewards/coins are DERIVED from your real completed-ride count
    (not stored/faked): 20 points + 5 coins per completed ride
  - Payment Methods (cards/UPI) are stored per-device (localStorage)
    - no backend table for this yet, clearly commented in code
  - Settings (notifications + privacy) are REAL, stored server-side
    per account (user_settings table), and genuinely filter what
    shows in the notification bell

DRIVER DASHBOARD
  - Real Go Online / Go Offline toggle (driver_sessions table) -
    online hours and earnings/hour computed from actual timestamps
  - Live map (pickup/destination + route) using MapLibre + MapTiler
  - Payment collection: real, scannable UPI QR code generated
    client-side after completing a ride
  - Wallet: real earnings-based withdrawable balance + withdrawal
    request history. IMPORTANT: withdrawal = a recorded DB request,
    NOT a real bank transfer (no payment processor for payouts)
  - Performance card: real Acceptance Rate and Cancellation Rate,
    computed from a new ride_offers log + cancelled_by_user_id
    attribution (tracking starts from when migration 006 is applied
    - can't retroactively count older activity)
  - Document upload: optional expiry date for Licence/Insurance,
    with "expiring soon" / "expired" warnings

PASSENGER DASHBOARD
  - Saved Places (Home/Work/College/custom) - quick-select chips for
    pickup and destination, real DB-backed
  - Favorite Drivers - heart icon on an active ride, list/remove
    under Profile > Favorite Drivers
  - Counterpart rating shown on an active ride (respects the OTHER
    person's "show my rating to others" privacy setting)
  - Share live location button (generates a real link to a public
    ride-tracking page), gated by your own privacy setting
  - REAL in-app payment: "Pay [amount] now" button on a completed
    ride, using actual Razorpay Checkout (test mode = safe, no real
    money) - alternative to paying the driver's UPI QR directly

ADMIN DASHBOARD
  - Fixed entirely (was completely broken - see folder rename note
    above)
  - Driver Verification panel now shows a real "Documents Expiring
    Soon" summary at the top, plus expiry dates per document

HOME PAGE
  - Full redesign: For Passengers/For Drivers split, AI match score
    explainer, fare savings example, rewards teaser, impact stats,
    testimonials (clearly labeled as demo content), FAQ accordion
  - No backend changes - pure frontend/CSS

WHAT WAS DELIBERATELY NOT BUILT (and why)
  - AI-assisted document verification: needs a real ML/vision model
    or paid third-party API - explicitly skipped per your request,
    not something to fake with a random "confidence %"
  - Real payout rails (driver wallet -> actual bank account): would
    need RazorpayX or similar payout API with business KYC - a
    business decision, not a code change

=====================================================================
QUICK TEST CHECKLIST
=====================================================================
  [ ] Backend starts with no errors after adding .env values
  [ ] Frontend loads at localhost:3000, home page shows new sections
  [ ] Profile > Settings loads and toggles save
  [ ] Driver: Go Online, see online hours count up
  [ ] Passenger: add a Saved Place, see it as a chip
  [ ] Passenger: favorite a driver on an active ride, see it in
      Profile > Favorite Drivers
  [ ] Complete a ride as driver -> real UPI QR appears
  [ ] Complete a ride as passenger -> "Pay [amount] now" button
      appears, opens real Razorpay checkout (use their test card)
  [ ] Admin login -> Dashboard actually renders all 4 tabs
  [ ] Driver Dashboard shows a Performance card (may show "—" until
      you've had at least one ride offered/accepted after migration
      006 was applied)
