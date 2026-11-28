# British Reverse Auction in RFQ System

A full-stack freight procurement platform implementing **British Auction–style bidding** for logistics Requests for Quotations (RFQs).

Built for the **GoComet Full Stack Developer Intern (Python + Django + React)** technical assignment.

---

## 1. Problem & Business Context

### What is an RFQ?
In freight and logistics, a shipper/buyer publishes a **Request for Quotation (RFQ)** specifying shipment details (cargo weight, origin port, destination port, pickup date). Multiple logistics carriers and freight forwarders submit competitive price quotes.

### What is a British Auction?
A British Auction (in this procurement context) is an open **reverse auction** with dynamic anti-sniping rules:
1. **Reverse Auction:** Unlike regular auctions where highest bid wins, in procurement the **lowest price (L1)** wins.
2. **Anti-Sniping (Soft Close / Dynamic Extension):** Suppliers often attempt last-second bidding ("sniping") right before the deadline so rivals don't have time to react. If qualifying bidding activity occurs inside the **Trigger Window ($X$ minutes)**, the auction deadline automatically extends by **$Y$ minutes**.
3. **Hard Ceiling (Forced Close Time):** To ensure auctions do not loop infinitely, every RFQ has a hard cap (`forced_bid_close_time`). The auction **never** extends beyond this time, no matter how many bids arrive.

---

## 2. System Architecture (HLD)

```mermaid
flowchart TD
    subgraph Frontend["Frontend Client (React + Tailwind CSS)"]
        UI_List["Auction Listing Dashboard"]
        UI_Detail["Auction Detail & Live Leaderboard"]
        UI_Create["Create RFQ Modal"]
        UI_Quote["Carrier Quote Submission Form"]
    end

    subgraph Backend["Django REST Framework Backend Layer"]
        Router_RFQ["/api/rfqs (Listing, Details, Creation)"]
        Router_Quote["/api/rfqs/{id}/quotes (Bid Submission Engine)"]
        Admin_Panel["/admin/ (Django Admin Backoffice)"]
        Engine["British Auction Extension & Ranking Engine (Atomic Transactions)"]
    end

    subgraph Storage["Database Layer (PostgreSQL / SQLite via Django ORM)"]
        T_RFQ[("rfqs")]
        T_Quote[("quotes")]
        T_Log[("activity_logs")]
    end

    UI_List -->|GET /api/rfqs| Router_RFQ
    UI_Detail -->|GET /api/rfqs/{id}| Router_RFQ
    UI_Create -->|POST /api/rfqs| Router_RFQ
    UI_Quote -->|POST /api/rfqs/{id}/quotes| Router_Quote

    Router_Quote --> Engine
    Engine --> T_RFQ
    Engine --> T_Quote
    Engine --> T_Log
```

### System Components:
- **Backend:** Python 3 + **Django 5** + **Django REST Framework (DRF)** with atomic transactions (`transaction.atomic()` & `select_for_update()`) to prevent race conditions during concurrent bid submissions.
- **Django Admin:** Built-in administration portal at `/admin` for inspecting RFQs, quotes, and audit logs.
- **Database:** Relational schema with foreign keys and check constraints. Supports SQLite out of the box and PostgreSQL in production via Django ORM.
- **Frontend:** React 18 + Tailwind CSS featuring real-time countdown timers, live leaderboard ranking (L1, L2, L3...), quote breakdown, and activity audit log.
- **Engine:** Evaluates trigger windows ($X$), calculates extensions ($Y$), enforces forced close limits, and logs extension audit trails.

---

## 3. Database Schema Design

The full PostgreSQL DDL script is located in [`docs/schema.sql`](file:///docs/schema.sql).

### Entity Relationship Diagram:

```mermaid
erDiagram
    rfqs ||--o{ quotes : "receives"
    rfqs ||--o{ activity_logs : "records"

    rfqs {
        UUID id PK
        VARCHAR reference_id UK
        VARCHAR title
        TIMESTAMPTZ bid_start_time
        TIMESTAMPTZ bid_close_time
        TIMESTAMPTZ original_bid_close_time
        TIMESTAMPTZ forced_bid_close_time
        DATE pickup_service_date
        INTEGER trigger_window_minutes
        INTEGER extension_duration_minutes
        ENUM trigger_type
        ENUM status
        TIMESTAMPTZ created_at
    }

    quotes {
        UUID id PK
        UUID rfq_id FK
        VARCHAR carrier_name
        NUMERIC freight_charges
        NUMERIC origin_charges
        NUMERIC destination_charges
        NUMERIC total_amount
        VARCHAR transit_time
        DATE quote_validity
        TIMESTAMPTZ submitted_at
    }

    activity_logs {
        UUID id PK
        UUID rfq_id FK
        VARCHAR event_type
        VARCHAR title
        TEXT details
        TIMESTAMPTZ created_at
    }
```

### Key Schema Constraints:
- `forced_bid_close_time > bid_close_time` (Rule 7 Validation)
- `bid_close_time > bid_start_time`
- `total_amount = freight_charges + origin_charges + destination_charges`

---

## 4. Extension Rules & Logic

When a quote is submitted at timestamp $T_{bid}$:

1. **Active Check:** Verifies $T_{bid} \ge \text{bid\_start\_time}$ and $T_{bid} < \min(\text{bid\_close\_time}, \text{forced\_bid\_close\_time})$.
2. **Trigger Window Check:** Window starts at $\text{Window Start} = \text{bid\_close\_time} - X \text{ minutes}$. If $T_{bid} \ge \text{Window Start}$, condition evaluates:
   - **Mode A (`BID_RECEIVED`):** Any valid bid in the window triggers extension.
   - **Mode B (`ANY_RANK_CHANGE`):** If the new quote alters the ranking order of carriers.
   - **Mode C (`L1_RANK_CHANGE`):** Only if the quote sets a new lowest price (new L1).
3. **Clamping to Forced Close Time:**
   $$\text{New Close Time} = \min(\text{bid\_close\_time} + Y \text{ minutes}, \text{forced\_bid\_close\_time})$$
   Ensures auction deadline **never** exceeds the forced close ceiling.
4. **Audit Trail:** An entry is saved into `activity_logs` explaining why the extension was triggered.

---

## 5. Quick Start & Setup

### Prerequisites
- Python 3.10+
- Node.js 18+ (optional, Django serves the frontend directly)

### Step 1: Start the Django Backend
```bash
cd backend

# 1. Install dependencies
pip install -r requirements.txt

# 2. Run database migrations
python manage.py migrate

# 3. Seed realistic demo auctions
python manage.py seed_data

# 4. Start the Django server
python manage.py runserver 8000
```

> **Instant Web Dashboard:** Open **http://localhost:8000** in your browser. The full interactive React dashboard is served directly by Django!
> **Django Admin:** Open **http://localhost:8000/admin** for backend data management.

### Step 2: (Optional) Run the Vite Frontend Server
If you want to run the standalone Vite development server:
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## 6. Running Tests

A comprehensive automated test suite validates all British Auction rules, forced close capping, and input validations using Django's test runner:

```bash
cd backend
python manage.py test auctions -v 2
```

### Test Cases Covered:
- `test_validation_forced_close_must_be_greater_than_bid_close`: Enforces Rule 7 date validation.
- `test_extension_rule_bid_received`: Validates extension when any bid arrives in trigger window.
- `test_extension_rule_any_rank_change`: Validates extension when supplier rankings change.
- `test_extension_rule_l1_rank_change`: Validates extension occurs only when L1 is beaten.
- `test_forced_close_ceiling_capping`: Confirms that extensions are strictly clamped at `forced_bid_close_time`.
- `test_reject_bid_on_closed_auction`: Confirms bids on closed auctions are rejected with HTTP 400.

---

## 7. REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/rfqs` | List all auctions with status, lowest bid, and closing times |
| `POST` | `/api/rfqs` | Create a new British Auction RFQ with custom $X, Y$, and trigger rule |
| `GET` | `/api/rfqs/{id}` | Auction details, L1/L2/L3 ranking board, quote breakdown, activity log |
| `POST` | `/api/rfqs/{id}/quotes` | Submit a quote as a carrier & evaluate British Auction extension rules |
| `GET` | `/api/rfqs/{id}/activity` | Fetch audit logs of bids and time extensions |
| `GET` | `/api/health` | Health check endpoint |
