# Danh sách Sequence Diagrams (PNG & PlantUML)

Thư mục `docs/diagrams/sequence` được chia thành 2 thư mục con:
- [png/](file:///d:/RestaurantManagement/docs/diagrams/sequence/png) — Chứa 17 ảnh `.png` chuẩn Visual Paradigm (đã tách riêng từng luồng gọn gàng).
- [puml/](file:///d:/RestaurantManagement/docs/diagrams/sequence/puml) — Chứa 15 file mã nguồn `.puml` (PlantUML).

## Danh sách file PNG (`png/`)

1. [01a_seq_login.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/01a_seq_login.png) — Đăng nhập hệ thống (`AuthController.login`)
2. [01b_seq_register_customer.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/01b_seq_register_customer.png) — Đăng ký tài khoản khách hàng (`AuthController.registerCustomer`)
3. [02_seq_create_user.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/02_seq_create_user.png) — Tạo tài khoản nhân viên (`UserController.createUser`)
4. [03_seq_create_category.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/03_seq_create_category.png) — Thêm danh mục món ăn (`CategoryController.createCategory`)
5. [04_seq_create_menu_item.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/04_seq_create_menu_item.png) — Thêm món ăn mới vào thực đơn (`MenuItemController.createMenuItem`)
6. [05_seq_create_combo.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/05_seq_create_combo.png) — Tạo Combo món ăn (`ComboController.createCombo`)
7. [06_seq_update_table_status.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/06_seq_update_table_status.png) — Cập nhật trạng thái bàn Realtime (`RestaurantTableController.updateTableStatus`)
8. [07_seq_create_reservation.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/07_seq_create_reservation.png) — Khách hàng đặt bàn (`ReservationController.createReservation`)
9. [08_seq_create_order.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/08_seq_create_order.png) — Gọi món cho bàn POS / QR (`OrderController.createOrder`)
10. [09_seq_kds_update_item.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/09_seq_kds_update_item.png) — Bếp (KDS) cập nhật trạng thái món (`OrderController.updateOrderItemStatus`)
11. [10_seq_apply_promotion.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/10_seq_apply_promotion.png) — Áp dụng mã khuyến mãi vào đơn hàng (`PromotionController.applyToOrder`)
12. [11a_seq_payment_cash.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/11a_seq_payment_cash.png) — Thanh toán Tiền mặt / Chuyển khoản (`PaymentController.processCheckout`)
13. [11b_seq_payment_vnpay.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/11b_seq_payment_vnpay.png) — Thanh toán trực tuyến VNPay Sandbox (`PaymentController.createPaymentUrl` & `handleCallback`)
14. [12_seq_customer_loyalty.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/12_seq_customer_loyalty.png) — Điều chỉnh điểm tích lũy khách hàng (`CustomerController.adjustPoints`)
15. [13_seq_customer_portal.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/13_seq_customer_portal.png) — Xem hồ sơ & lịch sử khách hàng (`CustomerPortalController.getMyProfile`)
16. [14_seq_ai_chatbot.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/14_seq_ai_chatbot.png) — Trợ lý AI Chatbot tư vấn thực đơn (`ChatController.chat`)
17. [15_seq_notification_broadcast.png](file:///d:/RestaurantManagement/docs/diagrams/sequence/png/15_seq_notification_broadcast.png) — Phát thông báo hệ thống Broadcast (`NotificationController.broadcastSystemNotification`)
