-- ============================================================
-- V19: Tạo bảng restaurant_settings lưu cấu hình nhà hàng & Chatbot AI
-- ============================================================

CREATE TABLE IF NOT EXISTS restaurant_settings (
    id BIGINT PRIMARY KEY,
    restaurant_name VARCHAR(255) NOT NULL,
    address VARCHAR(500),
    phone VARCHAR(50),
    opening_hours VARCHAR(255),
    special_offers TEXT,
    chatbot_name VARCHAR(120),
    chatbot_tone VARCHAR(255),
    chatbot_instructions TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO restaurant_settings (
    id,
    restaurant_name,
    address,
    phone,
    opening_hours,
    special_offers,
    chatbot_name,
    chatbot_tone,
    chatbot_instructions
)
SELECT
    1,
    'Nhà hàng Hoa Sen',
    'Trung tâm TP. Hồ Chí Minh',
    '(028) 3822 1234',
    '10:00 - 22:30 mỗi ngày (cả Thứ 7, Chủ nhật và Lễ Tết)',
    'Tặng món tráng miệng cho bàn từ 4 khách; Giảm 10% dịp sinh nhật khi đặt trước.',
    'Trợ lý Hoa Sen 🌸',
    'Thân thiện, niềm nở, hiếu khách, xưng hô ''Em'' và gọi khách là ''Quý khách''.',
    'Nhà hàng có bãi đỗ xe rộng rãi miễn phí cho khách dùng bữa. Hỗ trợ phòng riêng VIP cho tiệc gia đình và tiếp khách.'
WHERE NOT EXISTS (SELECT 1 FROM restaurant_settings WHERE id = 1);
