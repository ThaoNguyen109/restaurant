# Danh sách tính năng Chatbot – Trợ lý Hoa Sen 🌸

Tài liệu tổng hợp ngắn gọn các tính năng hiện có của Chatbot AI trên hệ thống Nhà hàng Hoa Sen.

---

## 1. Tương tác & Nghiệp vụ trực tiếp (Gemini Function Calling)

| Tính năng | Mô tả ngắn | Thành phần liên quan |
|---|---|---|
| **Đặt bàn trực tiếp trong chat** | Hỏi tuần tự thông tin (số khách, ngày/giờ, tên, SĐT, ghi chú), kiểm tra bàn trống theo khung giờ (±90 phút), tạo đặt bàn và trả về mã xác nhận `HS-<id>`. | `check_available_tables`, `create_reservation`, `ReservationService` |
| **Tra cứu đơn hàng & lịch đặt bàn** | Tra cứu trạng thái đơn hàng (`PENDING` → `COMPLETED`) và lịch đặt bàn theo SĐT, mã đơn/mã đặt bàn, hoặc tự động nhận diện tài khoản khách hàng đang đăng nhập (JWT). | `lookup_customer_status`, `OrderRepository`, `ReservationRepository` |
| **Tính voucher lợi nhất** | Tự động lọc các mã khuyến mãi `ACTIVE` còn hạn & đủ điều kiện đơn tối thiểu, tính mức giảm (`PERCENTAGE` có `maxDiscount` hoặc `FIXED_AMOUNT`) và số tiền thực trả sau giảm. | `calculate_best_promotion`, `PromotionRepository` |

---

## 2. Tư vấn thông minh & Cá nhân hóa

- **Tư vấn thực đơn & Combo thời gian thực**: Đọc trực tiếp dữ liệu `MenuItem` (giá, trạng thái còn/hết hàng, mô tả, nguyên liệu) và `Combo` từ cơ sở dữ liệu.
- **Gợi ý theo ngân sách & số lượng khách**: Kết hợp Combo + món lẻ khớp ngân sách (VD: *"Nhóm 4 người 800k ăn gì?"*) kèm gợi ý mã voucher tiết kiệm nhất.
- **Lọc theo dị ứng & chế độ ăn**: Dựa vào `mainIngredients` và mô tả món để lọc món chay, món không hải sản, món ít cay/phù hợp cho trẻ em.
- **Fallback thông minh**: Khi chưa cấu hình Gemini API Key hoặc mất kết nối mạng, hệ thống tự động xử lý các intent phổ biến (khuyến mãi/tính voucher, tra cứu đơn/bàn, đặt bàn, giờ mở cửa, món chay, chuyển lễ tân) trực tiếp từ DB.

---

## 3. Trải nghiệm người dùng (UI/UX – `CustomerChatBox.jsx`)

- **Bong bóng chat kéo thả tự do**: Hỗ trợ kéo thả vị trí trên cả Desktop (chuột) và Mobile (cảm ứng), thu nhỏ/đóng mở linh hoạt.
- **Lưu lịch sử hội thoại (`localStorage`)**: Lưu tối đa 40 tin nhắn gần nhất theo khóa `hoasen_chat_history_v1` để không mất ngữ cảnh khi reload hoặc chuyển trang; có nút **Cuộc trò chuyện mới** trên header để làm mới phiên chat.
- **Gợi ý câu hỏi động (Contextual Quick Replies)**: Hiển thị 2–3 nút gợi ý tiếp theo phù hợp ngữ cảnh sau mỗi câu trả lời của bot.
- **Nút điều hướng nhanh**: Gắn kèm nút hành động (`Xem thực đơn`, `Đặt món & Dùng mã voucher`, `Mở trang đặt bàn`) tùy theo nội dung tư vấn.
- **Chuyển tiếp lễ tân thật (Human Handoff)**: Khi gặp khiếu nại, tiệc đoàn lớn hoặc yêu cầu đặc biệt, bot gợi ý nút **Gửi yêu cầu lễ tân hỗ trợ** (hoặc bấm **Gặp lễ tân hỗ trợ** ở footer) để gửi form thông báo khẩn (`NotificationEvent` mức `HIGH`) tới `ADMIN`, `MANAGER`, `RECEPTIONIST`.

---

## 4. API Backend (`ChatController.java`)

- `POST /api/chat`: Nhận tin nhắn hiện tại + lịch sử hội thoại (`history`), tự động đính kèm ngữ cảnh khách hàng nếu có JWT token, trả về `reply`, `actionText`, `actionUrl`, `quickReplies`, `suggestHandoff`.
- `POST /api/chat/handoff`: Tiếp nhận yêu cầu hỗ trợ từ khách hàng và phát thông báo realtime tới bộ phận lễ tân/quản lý.
- `GET /api/chat/stats` *(ADMIN, MANAGER)*: Thống kê tổng lượt chat, lượt hôm nay, tỷ lệ Gemini/Fallback, phân loại chủ đề (`MENU`, `RESERVATION`, `PROMOTION`, `ORDER_STATUS`, `HANDOFF`, `GENERAL`), phân bố theo giờ và 30 câu hỏi gần nhất.
- `POST /api/chat/cache/evict` *(ADMIN, MANAGER)*: Làm mới cache System Prompt ngay lập tức khi cập nhật thực đơn hoặc khuyến mãi.

---

## 5. Tối ưu kỹ thuật & Bảo mật Backend

- **Cache System Prompt (TTL 5 phút)**: Dữ liệu `MenuItem`, `Category`, `Combo`, `Promotion` trong `GeminiService.getOrBuildCatalogPrompt()` được cache 5 phút trong bộ nhớ (kèm `evictPromptCache()`), tránh query `findAll()` lặp lại mỗi tin nhắn.
- **Rate Limiting theo IP (`ChatRateLimiterService`)**: Giới hạn tối đa **20 request/phút** cho `POST /api/chat` và **5 request/5 phút** cho `POST /api/chat/handoff` (trả về HTTP `429` nếu vượt ngưỡng) để chống spam và bảo vệ quota Gemini API.
- **Lưu lịch sử & Thống kê (`ChatLog`, `ChatLogRepository`)**: Tự động lưu câu hỏi, câu trả lời, phân loại intent, khung giờ và trạng thái dùng Gemini/Fallback vào bảng `chat_logs` phục vụ phân tích nhu cầu khách hàng.
