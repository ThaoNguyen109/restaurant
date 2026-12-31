# XỬ LÝ TRANH CHẤP ĐỒNG THỜI (CONCURRENCY CONTROL)

Tài liệu này mô tả cơ chế **Concurrency Control** được áp dụng cho luồng **Đặt bàn (`Reservation`)** và **Thanh toán (`Payment` / VNPay Callback)** nhằm đảm bảo tính toàn vẹn dữ liệu khi có nhiều người dùng hoặc webhook gọi API đồng thời.

---

## 1. Mục tiêu & Bài toán giải quyết

1. **Chống đặt trùng bàn (Double Booking):**
   - Khi 2 khách hàng cùng đặt một bàn (`tableId`) vào cùng ngày và khung giờ trùng nhau (hoặc 2 nhân viên cùng chỉnh sửa 1 đơn đặt bàn).
2. **Chống thanh toán trùng / cộng tiền & điểm 2 lần (Double Payment / Idempotency):**
   - Khi VNPay gửi **Return URL** và **IPN Webhook** về `/api/payment/vnpay/callback` gần như cùng một thời điểm.
   - Khi thu ngân bấm thanh toán 2 lần liên tiếp hoặc thanh toán tại quầy trùng với giao dịch VNPay vừa hoàn tất.

---

## 2. Kiến trúc 3 lớp bảo vệ (Defense in Depth)

### Lớp 1: Optimistic Locking (`@Version`)
- Thêm cột `version` (`BIGINT NOT NULL DEFAULT 0`) và annotation `@Version` vào 4 Entity:
  - `Reservation` (`reservations.version`)
  - `RestaurantTable` (`restaurant_tables.version`)
  - `Order` (`orders.version`)
  - `Payment` (`payments.version`)
- **Cơ chế:** Khi 2 request cùng đọc một bản ghi (`version = 0`) và cùng cập nhật, request đến sau sẽ bị Hibernate từ chối bằng `ObjectOptimisticLockingFailureException` do `version` trong DB đã tăng lên `1`.
- **Xử lý lỗi:** `GlobalExceptionHandler` bắt `ObjectOptimisticLockingFailureException` / `OptimisticLockException` và trả về HTTP **409 Conflict** kèm thông báo yêu cầu tải lại dữ liệu.

### Lớp 2: Pessimistic Write Locking (`SELECT ... FOR UPDATE`)
- **Trong `RestaurantTableRepository`:**
  ```java
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT t FROM RestaurantTable t WHERE t.id = :id")
  Optional<RestaurantTable> findByIdWithLock(@Param("id") Long id);
  ```
  - Dùng trong `ReservationService` (`createReservation`, `updateReservation`, `updateStatus` khi xác nhận bàn) bên trong `@Transactional`.
  - Khi khách A đang đặt bàn số 5, dòng dữ liệu bàn số 5 bị khóa ghi (`FOR UPDATE`). Khách B gửi request đặt bàn số 5 cùng lúc sẽ phải chờ transaction của khách A commit xong, sau đó kiểm tra trùng khung giờ (±120 phút) qua `validateNoTableConflict(...)`. Nếu trùng, hệ thống ném `IllegalStateException` → HTTP **409 Conflict**.

- **Trong `OrderRepository`:**
  ```java
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT o FROM Order o WHERE o.id = :id")
  Optional<Order> findByIdWithLock(@Param("id") Long id);
  ```
  - Dùng trong `PaymentService.handleCallback(...)` và `PaymentService.processCheckout(...)` bên trong `@Transactional`.
  - Mọi yêu cầu thanh toán hoặc callback VNPay cho cùng một `orderId` đều được tuần tự hóa (serialize) ở tầng database.

### Lớp 3: Idempotency & Ràng buộc Database (`UNIQUE`)
- **Database Migration (`V18__add_concurrency_control.sql`):**
  - Thêm cột `version` cho `reservations`, `restaurant_tables`, `orders`, `payments`.
  - Thêm ràng buộc `CONSTRAINT uk_payments_txn_ref UNIQUE (txn_ref)` trên bảng `payments` để đảm bảo không bao giờ ghi được 2 giao dịch có cùng mã `txn_ref`.
- **Idempotency trong `PaymentService.handleCallback`:**
  - Sau khi khóa dòng `Order`, hệ thống kiểm tra `paymentRepository.findByTxnRef(vnpTxnRef).isPresent()`, `order.getStatus().equals("COMPLETED")`, và `paymentRepository.existsByOrderIdAndStatus(orderId, "SUCCESS")`.
  - Nếu đơn đã được xử lý trước đó: **không tạo thêm `Payment`, không cộng điểm khách hàng lại, không bắn trùng WebSocket**, và trả về `VNPayCallbackResponse` thành công với thông điệp *"Giao dịch đã được xử lý trước đó"*.
- **Kiểm tra trạng thái trong `PaymentService.processCheckout`:**
  - Sau khi khóa dòng `Order`, nếu đơn đã `COMPLETED`, `CANCELLED` hoặc đã có giao dịch `SUCCESS`, ném `IllegalStateException` → HTTP **409 Conflict**.

---

## 3. Danh sách file liên quan

| Thành phần | File | Vai trò |
|---|---|---|
| Migration | `src/main/resources/db/migration/V18__add_concurrency_control.sql` | Thêm cột `version` và `UNIQUE (txn_ref)` |
| Entities | `Reservation.java`, `RestaurantTable.java`, `Order.java`, `Payment.java` | Khai báo `@Version` |
| Repositories | `RestaurantTableRepository.java`, `OrderRepository.java`, `PaymentRepository.java` | `findByIdWithLock` (`PESSIMISTIC_WRITE`), `existsByOrderIdAndStatus` |
| Services | `ReservationService.java`, `PaymentService.java` | `@Transactional`, lock bàn/đơn, kiểm tra trùng giờ & idempotency |
| Exception Handler | `GlobalExceptionHandler.java` | Trả về `409 Conflict` cho các lỗi khóa & xung đột dữ liệu |
