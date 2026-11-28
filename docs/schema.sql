-- ==============================================================================
-- Schema Design for British Auction in RFQ System (PostgreSQL)
-- Company: GoComet Assignment
-- ==============================================================================

-- 1. Create Enums
CREATE TYPE trigger_type_enum AS ENUM (
    'BID_RECEIVED',
    'ANY_RANK_CHANGE',
    'L1_RANK_CHANGE'
);

CREATE TYPE rfq_status_enum AS ENUM (
    'UPCOMING',
    'ACTIVE',
    'CLOSED',
    'FORCE_CLOSED'
);

CREATE TYPE activity_event_enum AS ENUM (
    'RFQ_CREATED',
    'BID_SUBMITTED',
    'AUCTION_EXTENDED',
    'AUCTION_CLOSED'
);

-- 2. RFQs Table (Request for Quotations)
CREATE TABLE rfqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_id VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(150) NOT NULL,
    bid_start_time TIMESTAMPTZ NOT NULL,
    bid_close_time TIMESTAMPTZ NOT NULL,
    original_bid_close_time TIMESTAMPTZ NOT NULL,
    forced_bid_close_time TIMESTAMPTZ NOT NULL,
    pickup_service_date DATE NOT NULL,
    
    -- British Auction Configuration
    trigger_window_minutes INTEGER NOT NULL DEFAULT 10,
    extension_duration_minutes INTEGER NOT NULL DEFAULT 5,
    trigger_type trigger_type_enum NOT NULL DEFAULT 'BID_RECEIVED',
    status rfq_status_enum NOT NULL DEFAULT 'ACTIVE',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Validation Rules
    CONSTRAINT chk_forced_close_gt_close CHECK (forced_bid_close_time > bid_close_time),
    CONSTRAINT chk_close_gt_start CHECK (bid_close_time > bid_start_time),
    CONSTRAINT chk_positive_window CHECK (trigger_window_minutes > 0),
    CONSTRAINT chk_positive_extension CHECK (extension_duration_minutes > 0)
);

-- Indexes for fast listing, querying and status evaluation
CREATE INDEX idx_rfqs_status ON rfqs(status);
CREATE INDEX idx_rfqs_close_time ON rfqs(bid_close_time);
CREATE INDEX idx_rfqs_forced_close ON rfqs(forced_bid_close_time);

-- 3. Quotes Table (Supplier Submissions)
CREATE TABLE quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    carrier_name VARCHAR(100) NOT NULL,
    freight_charges NUMERIC(12, 2) NOT NULL CHECK (freight_charges >= 0),
    origin_charges NUMERIC(12, 2) NOT NULL CHECK (origin_charges >= 0),
    destination_charges NUMERIC(12, 2) NOT NULL CHECK (destination_charges >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    transit_time VARCHAR(50) NOT NULL,
    quote_validity DATE NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_total_sum CHECK (total_amount = freight_charges + origin_charges + destination_charges)
);

-- Indexes for ranking and fast retrieval per RFQ
CREATE INDEX idx_quotes_rfq_total ON quotes(rfq_id, total_amount ASC);
CREATE INDEX idx_quotes_carrier ON quotes(carrier_name);

-- 4. Activity Logs Table (Audit trail of bids & auto-extensions)
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    event_type activity_event_enum NOT NULL,
    title VARCHAR(150) NOT NULL,
    details TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for chronological timeline per RFQ
CREATE INDEX idx_activity_logs_rfq_created ON activity_logs(rfq_id, created_at DESC);
