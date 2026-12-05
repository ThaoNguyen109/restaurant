-- ============================================================
-- V16: Liên kết tài khoản đăng nhập cho khách hàng + theo dõi tích điểm trên đơn hàng
-- ============================================================

-- Cho phép tài khoản khách hàng có thể đăng ký bằng SĐT mà không bắt buộc email
ALTER TABLE users
    MODIFY COLUMN email VARCHAR(100) NULL;

-- Liên kết customers <-> users (1-1 tùy chọn)
ALTER TABLE customers
    ADD COLUMN user_id BIGINT NULL,
    ADD CONSTRAINT uk_customers_user_id UNIQUE (user_id),
    ADD CONSTRAINT fk_customers_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

-- Theo dõi điểm đã cộng cho từng đơn hàng (chống cộng trùng khi thanh toán/callback)
ALTER TABLE orders
    ADD COLUMN points_earned INT NOT NULL DEFAULT 0,
    ADD COLUMN points_awarded TINYINT(1) NOT NULL DEFAULT 0;
