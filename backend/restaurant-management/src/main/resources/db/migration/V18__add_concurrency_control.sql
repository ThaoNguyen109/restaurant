-- ============================================================
-- V18: Bổ sung Concurrency Control (Optimistic Locking & Idempotency)
-- - Thêm cột version (@Version) cho reservations, restaurant_tables, orders, payments
-- - Thêm ràng buộc UNIQUE cho payments(txn_ref) để chống ghi nhận trùng giao dịch VNPay
-- ============================================================

ALTER TABLE reservations
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE restaurant_tables
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE orders
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE payments
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE payments
    ADD CONSTRAINT uk_payments_txn_ref UNIQUE (txn_ref);
