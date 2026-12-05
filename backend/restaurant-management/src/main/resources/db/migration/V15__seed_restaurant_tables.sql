-- ============================================================
-- V15: Seed dữ liệu 10 bàn ăn (trạng thái TRỐNG / AVAILABLE)
-- ============================================================

INSERT IGNORE INTO restaurant_tables (table_number, capacity, status, created_at, updated_at) VALUES
(1,  2, 'AVAILABLE', NOW(), NOW()),
(2,  2, 'AVAILABLE', NOW(), NOW()),
(3,  4, 'AVAILABLE', NOW(), NOW()),
(4,  4, 'AVAILABLE', NOW(), NOW()),
(5,  4, 'AVAILABLE', NOW(), NOW()),
(6,  4, 'AVAILABLE', NOW(), NOW()),
(7,  6, 'AVAILABLE', NOW(), NOW()),
(8,  6, 'AVAILABLE', NOW(), NOW()),
(9,  8, 'AVAILABLE', NOW(), NOW()),
(10, 8, 'AVAILABLE', NOW(), NOW());
