# British Auction in RFQ System - System Design & Architecture

## 1. Executive Summary & Domain Concept
In logistics and freight procurement (like **GoComet**), a buyer (e.g., an exporter/importer) issues a **Request for Quotation (RFQ)** asking multiple logistics service providers (carriers/freight forwarders) for prices to ship cargo.

A **British Auction** (also known as an English Reverse Auction with dynamic anti-sniping extension rules) is used so suppliers compete openly:
1. **Reverse Auction:** Unlike regular auctions where highest bid wins, in procurement the **lowest bid (L1)** wins.
2. **Anti-Sniping (Soft Close / Dynamic Extension):** If a supplier waits until the last seconds (e.g. 5:59 PM for a 6:00 PM close) to submit a low bid, competitors don't have time to respond. To prevent this, if qualifying activity happens within a **Trigger Window ($X$ minutes)** before close, the auction automatically extends by **$Y$ minutes**.
3. **Hard Cap (Forced Close Time):** The auction cannot extend infinitely. A hard deadline (`forced_bid_close_time`) guarantees the auction terminates no matter what.

---

## 2. High-Level Design (HLD) Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend Layer (React + Vite + Tailwind CSS)"]
        UI_List["Auction Listing Dashboard"]
        UI_Detail["Auction Detail & Live Leaderboard"]
        UI_Create["Create RFQ Modal"]
        UI_Bid["Carrier Quote Submission Form"]
    end

    subgraph API_Gateway["Backend API Layer (Python Django + DRF)"]
        Router_RFQ["/api/rfqs (CRUD & Lifecycle)"]
        Router_Quotes["/api/rfqs/{id}/quotes (Bid Engine)"]
        Router_Audit["/api/rfqs/{id}/activity (Audit Logs)"]
        Engine["British Auction Extension & Ranking Engine"]
    end

    subgraph Storage["Data Persistence Layer"]
        DB[(PostgreSQL / SQLite via Django ORM)]
        Table_RFQ["rfqs (Metadata & Config)"]
        Table_Quote["quotes (Supplier Bids)"]
        Table_Log["activity_logs (Audit Trail)"]
    end

    UI_List -->|GET /api/rfqs| Router_RFQ
    UI_Detail -->|GET /api/rfqs/{id}| Router_RFQ
    UI_Create -->|POST /api/rfqs| Router_RFQ
    UI_Bid -->|POST /api/rfqs/{id}/quotes| Router_Quotes
    UI_Detail -->|GET /api/rfqs/{id}/activity| Router_Audit

    Router_Quotes --> Engine
    Engine --> DB
    Router_RFQ --> DB
    Router_Audit --> DB
```

### Component Breakdown
1. **Frontend (React 18 + Tailwind CSS):**
   - **Listing Page:** Displays active, closed, and force-closed RFQs with live timers, current L1 lowest price, and quick actions.
   - **Details Page:** Real-time countdown timer, L1/L2/L3 ranking board, quote breakdown (freight, origin, destination charges), configuration display ($X, Y$), and interactive quote submission.
   - **Activity Log:** Shows chronologically sorted bid placements, automatic extensions, and the specific reason why the extension fired.

2. **Backend (Django 5 + Django REST Framework):**
   - High performance REST API with DRF serializers for input validation (`forced_bid_close_time > bid_close_time`, positive charges, valid datetime formats).
   - Core Auction Extension Engine handles state transitions and extension triggers with atomic database transactions (`transaction.atomic()` & `select_for_update()`).
   - Django Admin integration for inspection of auctions, quotes, and audit trails.

3. **Database (Django ORM):**
   - Standard relational schema with database indexes, cascading deletes, and foreign keys. Compatible with PostgreSQL and SQLite.

---

## 3. Database Schema Design (ERD)

```mermaid
erDiagram
    RFQ ||--o{ QUOTE : receives
    RFQ ||--o{ ACTIVITY_LOG : records

    RFQ {
        uuid id PK
        string reference_id "Unique RFQ Ref e.g. RFQ-2026-001"
        string title "Route/Cargo Description"
        datetime bid_start_time
        datetime bid_close_time "Dynamic current closing time"
        datetime original_bid_close_time "Initial scheduled close"
        datetime forced_bid_close_time "Hard ceiling deadline"
        date pickup_service_date
        integer trigger_window_minutes "X Minutes"
        integer extension_duration_minutes "Y Minutes"
        string trigger_type "ANY_BID | ANY_RANK_CHANGE | L1_RANK_CHANGE"
        string status "ACTIVE | CLOSED | FORCE_CLOSED"
        datetime created_at
    }

    QUOTE {
        uuid id PK
        uuid rfq_id FK
        string carrier_name
        decimal freight_charges
        decimal origin_charges
        decimal destination_charges
        decimal total_amount "freight + origin + destination"
        integer transit_time_days
        date quote_validity
        datetime submitted_at
    }

    ACTIVITY_LOG {
        uuid id PK
        uuid rfq_id FK
        string event_type "BID_SUBMITTED | AUCTION_EXTENDED | AUCTION_CLOSED"
        string title
        text details "Human readable explanation"
        datetime created_at
    }
```

---

## 4. Extension Engine Algorithm

When a supplier submits a quote at timestamp $T_{bid}$:

1. **Active Check:** 
   Verify $T_{bid} \ge \text{bid\_start\_time}$ and $T_{bid} < \min(\text{bid\_close\_time}, \text{forced\_bid\_close\_time})$. If not, reject bid as auction is closed.

2. **Trigger Window Check:**
   $$\text{Window Start} = \text{bid\_close\_time} - X \text{ minutes}$$
   If $T_{bid} < \text{Window Start}$, the bid is accepted normally without extending the auction.

3. **Trigger Condition Evaluation:**
   If $T_{bid} \ge \text{Window Start}$:
   - **Case A (`ANY_BID`):** Any valid bid automatically triggers an extension.
   - **Case B (`ANY_RANK_CHANGE`):** If the new quote alters the relative order of suppliers (e.g. Carrier B moves from #3 to #2 or #1).
   - **Case C (`L1_RANK_CHANGE`):** Only if the new quote sets a new absolute lowest price ($\text{total\_amount} < \text{previous L1}$).

4. **Extension Calculation & Boundary Clamping:**
   $$\text{Proposed New Close} = \max(\text{bid\_close\_time}, T_{bid}) + Y \text{ minutes}$$
   If $\text{Proposed New Close} > \text{forced\_bid\_close\_time}$:
   $$\text{New Close} = \text{forced\_bid\_close\_time}$$
   Log reason: *"Extended to forced close limit ($Y$ min extension clamped)."*
   Otherwise:
   $$\text{New Close} = \text{Proposed New Close}$$

5. **Persistence:**
   Save Quote, update `bid_close_time`, and create an `activity_log` entry within a single atomic database transaction using row-level locking.
