# TÀI LIỆU MÔ TẢ CHI TIẾT CÁC LUỒNG HỆ THỐNG QUẢN LÝ NHÀ HÀNG HOA SEN
*(Restaurant Management System - Architecture & Workflow Documentation)*

---

## MỤC LỤC TỔNG QUAN

1. [Tổng Quan Kiến Trúc Hệ Thống (System Architecture)](#1-tổng-quan-kiến-trúc-hệ-thống)
2. [Luồng 1: Gọi Món Cho Bàn (Table Ordering & Add Items)](#2-luồng-1-gọi-món-cho-bàn-table-ordering)
3. [Luồng 2: Quản Lý Đơn Hàng & Vòng Đời Trạng Thái (Order Lifecycle)](#3-luồng-2-quản-lý-đơn-hàng--vòng-đời-trạng-thái)
4. [Luồng 3: Chế Biến Tại Bếp (Kitchen Display System - KDS)](#4-luồng-3-chế-biến-tại-bếp-kitchen-display-system)
5. [Luồng 4: Thanh Toán & Xuất Hóa Đơn (Billing & Payment Flow)](#5-luồng-4-thanh-toán--xuất-hóa-đơn-billing--payment)
   - 5.1. [Thanh toán Tiền mặt / Chuyển khoản tại quầy (Cash / Direct Transfer)](#51-thanh-toán-tiền-mặt--chuyển-khoản-tại-quầy)
   - 5.2. [Thanh toán Cổng trực tuyến VNPay Sandbox (QR Code & Thẻ)](#52-thanh-toán-cổng-trực-tuyến-vnpay-sandbox)
6. [Luồng 5: Trợ Lý Ảo Chatbot AI (Gemini AI Restaurant Assistant)](#6-luồng-5-trợ-lý-ảo-chatbot-ai-gemini-assistant)
7. [Hạ Tầng Giao Tiếp Thời Gian Thực (Real-Time WebSocket Architecture)](#7-hạ-tầng-giao-tiếp-thời-gian-thực-websocket)
8. [Bảng Tổng Hợp APIs, Repositories, Services & Components](#8-bảng-tổng-hợp-kỹ-thuật)

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG

Hệ thống được xây dựng theo mô hình phân lớp rõ ràng (Client-Server Architecture) kết hợp truyền thông thời gian thực hai chiều (Bi-directional Real-Time Communication via WebSocket STOMP):

```
+-----------------------------------------------------------------------------------+
|                            FRONTEND (React SPA + Vite)                            |
|  - Staff POS (StaffDashboard.jsx)         - Kitchen Display (KitchenPage.jsx)     |
|  - Cashier Checkout (CashierPage.jsx)     - Admin Management (OrdersPage.jsx)     |
|  - Customer Portal (CustomerPage.jsx)     - AI Chatbot Box (CustomerChatBox.jsx)  |
+-----------------------------------------------------------------------------------+
             | HTTP REST (Fetch / JWT)                  ^ WebSocket (STOMP /ws)
             v                                          |
+-----------------------------------------------------------------------------------+
|                        BACKEND (Spring Boot 3 + Java 21)                          |
|  [REST Controllers]                                                               |
|    * OrderController         * PaymentController                                  |
|    * ChatController          * RestaurantTableController                          |
|  [Business Services]                                                              |
|    * OrderService            * PaymentService                                     |
|    * GeminiService           * RestaurantTableService                             |
|    * WebSocketEventService   * JwtService                                         |
|  [Data Access Layer (Spring Data JPA Repositories)]                               |
|    * OrderRepository         * OrderItemRepository                                |
|    * PaymentRepository       * RestaurantTableRepository                          |
|    * MenuItemRepository      * ComboRepository                                    |
+-----------------------------------------------------------------------------------+
             |                                          |
             v                                          v
+------------------------+                 +------------------------+
|   MySQL / PostgreSQL   |                 | Google Gemini 3.5 API  |
|   (Relational Data)    |                 |   (AI Chatbot LLM)     |
+------------------------+                 +------------------------+
```

---

## 2. LUỒNG 1: GỌI MÓN CHO BÀN (TABLE ORDERING)

Luồng gọi món cho phép nhân viên phục vụ mở bàn mới và tạo order, hoặc gọi thêm món vào đơn hàng hiện có của bàn đang phục vụ.

### 2.1. Sơ đồ trình tự (Sequence Diagram)

```
[Nhân viên (Staff UI)]       [OrderController]       [OrderService]     [Database (Repos)]    [WebSocket Broker]
          |                          |                     |                    |                     |
          |-- 1. Chọn bàn trống ---->|                     |                    |                     |
          |   (Status: AVAILABLE)    |                     |                    |                     |
          |-- 2. Chọn món & Note --->|                     |                    |                     |
          |-- 3. POST /api/orders -->|                     |                    |                     |
          |      (CreateOrderRequest)|-- createOrder() --->|                    |                     |
          |                          |                     |-- find table ----->|                     |
          |                          |                     |-- update OCCUPIED->|                     |
          |                          |                     |-- build items & -->|                     |
          |                          |                     |   calc subtotal    |                     |
          |                          |                     |-- save Order ----->|                     |
          |                          |                     |-- sendEvents() ------------------------->|
          |                          |                     |   (ORDER_CREATED)  |    /topic/kitchen   |
          |                          |                     |                    |    /topic/orders    |
          |                          |                     |                    |    /topic/tables    |
          |                          |<-- OrderResponse ---|                    |                     |
          |<-- 201 Created (Order) --|                     |                    |                     |
          |-- 4. Chuyển sang View -->|                     |                    |                     |
          |      sơ đồ bàn (OCCUPIED)|                     |                    |                     |
```

### 2.2. Chi tiết Phía Frontend (Client-side)
* **File chính:** `fontend/restaurant/src/pages/staff/StaffDashboard.jsx`
* **Service gọi API:** `fontend/restaurant/src/services/orderService.js`
* **Trạng thái giao diện:**
  - `tables`: Danh sách bàn (trạng thái `AVAILABLE`, `OCCUPIED`, `RESERVED`).
  - `cart`: Mảng các món đang chọn `[{ key, menuItemId, comboId, name, price, quantity, note }]`.
  - `selectedTable`: Bàn đang được chọn để mở order hoặc gọi thêm.
  - `activeTableOrder`: Đơn hàng hiện tại đang mở của bàn (nếu bàn đang `OCCUPIED`).
* **Hành vi người dùng & Xử lý mã nguồn:**
  1. **Chọn bàn:**
     - Nếu bàn `AVAILABLE`: Click chọn bàn -> Chuyển sang màn hình chọn món `viewMode = 'ordering'`.
     - Nếu bàn `OCCUPIED`: Hiển thị Modal chi tiết đơn hiện tại -> Nhấn **"Gọi thêm món"** -> `viewMode = 'ordering'`.
  2. **Thao tác giỏ hàng (Cart):**
     - Thêm món / Combo: `handleAddToCart(product, isCombo)`.
     - Tăng / Giảm số lượng: `handleUpdateCartQty(index, delta)`.
     - Ghi chú 1 chạm (Quick Note tags: *"Ít cay"*, *"Không hành"*, *"Nhiều đá"*): `handleAppendQuickNote(index, quickTag)`.
  3. **Gửi đơn bếp (`handleSubmitOrder`):**
     - **Trường hợp bàn mới (Mở đơn):**
       Gọi hàm `createOrder(payload)`:
       ```javascript
       await createOrder({
         tableId: selectedTable.id,
         note: orderNote.trim() || undefined,
         items: cart.map(item => ({
           menuItemId: item.menuItemId,
           comboId: item.comboId,
           quantity: item.quantity,
           note: item.note ? item.note.trim() : undefined,
         })),
       })
       ```
     - **Trường hợp gọi thêm món cho bàn đang có khách:**
       Duyệt từng item trong giỏ và gọi `addOrderItem(orderId, itemPayload)`:
       ```javascript
       for (const item of cart) {
         await addOrderItem(activeTableOrder.id, {
           menuItemId: item.menuItemId,
           comboId: item.comboId,
           quantity: item.quantity,
           note: item.note ? item.note.trim() : undefined,
         })
       }
       ```

### 2.3. Chi tiết Phía Backend (Server-side)
* **Controller:** `OrderController.java`
  - Endpoint 1 (Tạo đơn): `POST /api/orders`
    - Request Body: `CreateOrderRequest` (`tableId`, `note`, `items: List<OrderItemRequest>`)
    - Quyền truy cập (`SecurityConfig.java`): `ADMIN`, `MANAGER`, `WAITER`, `STAFF`
  - Endpoint 2 (Gọi thêm món): `POST /api/orders/{id}/items`
    - Path Variable: `id` (Mã đơn hàng)
    - Request Body: `OrderItemRequest` (`menuItemId`, `comboId`, `quantity`, `note`)
* **Service:** `OrderService.java`
  - **Phương thức `createOrder(CreateOrderRequest request)`:**
    1. Kiểm tra sự tồn tại của bàn: `restaurantTableRepository.findById(request.getTableId())`.
    2. Khởi tạo `Order` với trạng thái `PENDING`, `createdAt = now()`, `totalAmount = 0`.
    3. Duyệt `request.getItems()`, gọi helper `buildOrderItemFromRequest`:
       - Kiểm tra `menuItemId` hoặc `comboId` (chỉ được chọn 1 trong 2).
       - Truy vấn `menuItemRepository.findById()` hoặc `comboRepository.findById()` để lấy đơn giá (`unitPrice`) từ hệ thống nhằm đảm bảo an toàn, không nhận giá trực tiếp từ client.
       - Tạo `OrderItem` với `status = "PENDING"`, `subtotal = unitPrice * quantity`.
       - Gắn vào đơn: `order.addOrderItem(item)`.
    4. Cập nhật trạng thái bàn sang `OCCUPIED`:
       ```java
       table.setStatus("OCCUPIED");
       restaurantTableRepository.save(table);
       ```
    5. Lưu đơn hàng: `orderRepository.save(order)`.
    6. **Phát sự kiện thời gian thực (WebSocket Events):**
       - Gửi thông báo đến Bếp: `wsEventService.sendKitchenEvent("ORDER_CREATED", "Bàn X vừa gọi món mới", resp)` -> `/topic/kitchen`.
       - Gửi thông báo đơn hàng: `wsEventService.sendOrderEvent("ORDER_CREATED", "Bàn X vừa mở đơn", resp)` -> `/topic/orders`.
       - Đồng bộ trạng thái bàn: `wsEventService.sendTableEvent("TABLE_UPDATED", "Bàn X chuyển sang Có khách", tableResp)` -> `/topic/tables`.
  - **Phương thức `addOrderItem(Long orderId, OrderItemRequest request)`:**
    1. Kiểm tra trạng thái đơn: Không cho phép thêm nếu đơn đã `COMPLETED` hoặc `CANCELLED`.
    2. Tạo `OrderItem` mới, thêm vào `order.addOrderItem(newItem)`.
    3. Tính toán lại tổng tiền: `recalculateTotal(order)`.
    4. Cập nhật `order.setUpdatedAt(now())`, lưu `orderRepository.save(order)`.
    5. Bắn WebSocket `/topic/kitchen` (`ITEM_ADDED`) và `/topic/orders` (`ITEM_ADDED`).

---

## 3. LUỒNG 2: QUẢN LÝ ĐƠN HÀNG & VÒNG ĐỜI TRẠNG THÁI (ORDER LIFECYCLE)

### 3.1. Vòng đời trạng thái đơn hàng (State Machine)

```
       [Khách vào bàn]
              |
              v
       +-------------+
       |   PENDING   |  (Chờ xác nhận / Chờ bếp nhận món)
       +-------------+
              |
              |-- [Bếp bấm Bắt đầu nấu / Nhận đơn]
              v
       +-------------+
       |  PREPARING  |  (Đang nấu nướng trong bếp)
       +-------------+
              |
              |-- [Bếp nấu xong toàn bộ món]
              v
       +-------------+
       |   SERVING   |  (Đã lên bàn, khách đang dùng bữa)
       +-------------+
              |
              |-- [Thu ngân xác nhận thanh toán]
              v
       +-------------+
       |  COMPLETED  |  (Thanh toán hoàn tất -> Bàn chuyển sang AVAILABLE)
       +-------------+

   * Trường hợp đặc biệt:
     Bất kỳ lúc nào trước khi COMPLETED -> CANCELLED (Hủy đơn, giải phóng bàn)
```

### 3.2. Vòng đời trạng thái món ăn trong đơn (`order_items.status`)
1. `PENDING`: Món mới gọi, nằm trong hàng đợi chế biến.
2. `COOKING`: Bếp trưởng đang thực hiện chế biến món ăn.
3. `SERVED`: Món đã nấu xong và nhân viên bưng lên bàn cho khách.
4. `CANCELLED`: Món bị khách hủy hoặc bếp báo hết nguyên liệu.

### 3.3. Tự động liên kết Bàn ăn (Table Auto-Release Logic)
Trong `OrderService.updateOrderStatus(id, request)`:
- Khi đơn hàng chuyển sang `COMPLETED` hoặc `CANCELLED`:
  Hệ thống chạy truy vấn:
  ```java
  List<Order> otherActiveOrders = orderRepository.findActiveOrdersByTableId(tableId)
          .stream()
          .filter(o -> !o.getId().equals(order.getId()))
          .collect(Collectors.toList());
  ```
- Nếu bàn **không còn bất kỳ đơn hàng nào khác đang hoạt động** -> Tự động chuyển `RestaurantTable.status = "AVAILABLE"` và lưu lại vào cơ sở dữ liệu.
- Ngược lại, nếu đơn ở các trạng thái `PENDING`, `PREPARING`, `SERVING` -> Bàn luôn được bảo đảm ở trạng thái `OCCUPIED`.

---

## 4. LUỒNG 3: CHẾ BIẾN TẠI BẾP (KITCHEN DISPLAY SYSTEM - KDS)

Hệ thống KDS hỗ trợ đầu bếp theo dõi các món ăn theo thời gian thực mà không cần in giấy order thủ công.

### 4.1. Sơ đồ tương tác KDS

```
[Nhân viên phục vụ]          [Backend Server]                   [Màn hình Bếp (KDS)]
         |                           |                                    |
         |-- Gửi đơn gọi món ------->|                                    |
         |                           |-- WebSocket (/topic/kitchen) ----->|
         |                           |   Event: ORDER_CREATED             |-- 1. Chuông cảnh báo kêu
         |                           |                                    |-- 2. Đơn mới xuất hiện
         |                           |                                    |
         |                           |<-- PATCH item status: COOKING -----|-- 3. Bếp bấm "Nấu"
         |                           |    (Đơn chuyển sang PREPARING)     |
         |                           |                                    |
         |                           |<-- PATCH item status: SERVED ------|-- 4. Bếp bấm "Lên món"
         |                           |    (Đơn chuyển sang SERVING)       |
```

### 4.2. Chi tiết Phía Frontend (Kitchen Page)
* **File chính:** `fontend/restaurant/src/pages/staff/KitchenPage.jsx`
* **Cơ chế Real-time & Âm thanh:**
  - Component đăng ký lắng nghe STOMP destination `/topic/kitchen`:
    ```javascript
    const unsubscribe = subscribeWebSocket('/topic/kitchen', (event) => {
      if (event?.eventType === 'ORDER_CREATED' || event?.eventType === 'ITEM_ADDED') {
        playKitchenAlert() // Phát âm thanh chuông bếp
        showToast(event.message || 'Có món mới cần nấu!')
      }
      fetchOrders() // Tải lại danh sách đơn active
    })
    ```
  - Định kỳ dự phòng (Polling fallback): `setInterval(fetchOrders, 30000)` (30 giây/lần).
* **Các hành động nghiệp vụ của Bếp trưởng:**
  1. **Nấu từng món:**
     - Bấm nút "Nấu" trên món -> Gọi `updateOrderItemStatus(orderId, itemId, 'COOKING')`.
     - Nếu đơn hàng đang `PENDING`, frontend tự động kích hoạt `updateOrderStatus(orderId, 'PREPARING')`.
  2. **Nấu toàn bộ đơn (`handleStartAllItems`):**
     - Duyệt tất cả món có trạng thái `PENDING` -> Chuyển thành `COOKING`.
     - Chuyển trạng thái đơn thành `PREPARING`.
  3. **Hoàn thành toàn bộ đơn (`handleCompleteAllItems`):**
     - Duyệt các món chưa xong -> Chuyển thành `SERVED`.
     - Chuyển trạng thái đơn thành `SERVING`.
  4. **Báo hết món trực tiếp tại bếp (Stock Out Toggle):**
     - Tab "Kho món & Hết hàng": Bếp có thể bật/tắt trạng thái món ăn giữa `ACTIVE` và `OUT_OF_STOCK` thông qua `updateMenuItemStatus(item.id, newStatus)`.

### 4.3. Chi tiết Phía Backend (Kitchen APIs)
* **APIs phụ trách:**
  - `PATCH /api/orders/{id}/items/{itemId}/status` (Body: `OrderItemStatusRequest`)
  - `PATCH /api/orders/{id}/status` (Body: `OrderStatusRequest`)
* **Xử lý tại `OrderService`:**
  - Cập nhật trường `status` trong `OrderItem`.
  - Nếu món bị `CANCELLED`, hệ thống gọi hàm `recalculateTotal(order)` để trừ tiền món bị hủy khỏi tổng hóa đơn.
  - Gọi `wsEventService.sendKitchenEvent("ITEM_STATUS_CHANGED", ...)` và `sendOrderEvent(...)` để cập nhật lập tức cho cả màn hình Bếp và màn hình Phục vụ/Thu ngân.

---

## 5. LUỒNG 4: THANH TOÁN & XUẤT HÓA ĐƠN (BILLING & PAYMENT)

Hệ thống hỗ trợ 2 phương thức thanh toán chuyên nghiệp: Thanh toán trực tiếp tại quầy và Cổng thanh toán quét mã VNPay Sandbox.

```
                            +--------------------------+
                            |     CHỌN PHƯƠNG THỨC     |
                            +--------------------------+
                                    /          \
                                   /            \
          [Tiền mặt / Quẹt thẻ / CK]             [Cổng trực tuyến VNPay QR]
                      |                                       |
                      v                                       v
          POST /api/payment/checkout              POST /api/payment/vnpay/create
                      |                                       |
             Lưu bảng `payments`                  Tạo mã chữ ký SHA512 & URL
                      |                                       |
            Order -> COMPLETED                   Khách quét mã trên Cổng Sandbox
                      |                                       |
             Giải phóng bàn                      VNPay Callback -> Return URL
                      |                                       |
             In hóa đơn quầy                      Xác thực chữ ký Hash -> COMPLETED
```

---

### 5.1. Thanh toán Tiền mặt / Chuyển khoản tại quầy

#### A. Phía Frontend
* **File chính:** `fontend/restaurant/src/pages/staff/CashierPage.jsx`
* **Dữ liệu tính toán:**
  - `subtotal`: Tổng tiền món ăn từ order.
  - `discountPercent`: Tỉ lệ giảm giá (0% - 100%).
  - `discountAmount = Math.round((subtotal * discountPercent) / 100)`.
  - `finalTotal = Math.max(0, subtotal - discountAmount)`.
  - `cashGiven`: Tiền mặt khách đưa.
  - `changeAmount = Math.max(0, cashGiven - finalTotal)` (Tiền thừa thối lại cho khách).
* **Thực hiện gửi thanh toán (`handleCheckoutSubmit`):**
  ```javascript
  const paymentRecord = await processPaymentCheckout({
    orderId: selectedOrder.id,
    amount: finalTotal,
    paymentMethod: paymentMethod || 'CASH', // 'CASH' | 'BANK_TRANSFER' | 'CREDIT_CARD'
    cashGiven: numCashGiven,
    changeAmount: changeAmount,
    discountAmount: discountAmount,
    discountPercent: discountPercent,
    note: `Thanh toán tại quầy - Bàn ${selectedOrder.tableNumber}`
  })
  ```
* **In hóa đơn:**
  - Sau khi nhận kết quả thanh toán, hệ thống lưu `completedOrder`, bật Modal Bill (`setShowBillModal(true)`) và gọi lệnh in trình duyệt `window.print()`.

#### B. Phía Backend
* **Controller:** `PaymentController.java` (`POST /api/payment/checkout`)
* **Service:** `PaymentService.processCheckout(CashPaymentRequest request)`:
  1. Kiểm tra đơn hàng: `orderRepository.findById(request.getOrderId())`.
  2. Tạo mã giao dịch nội bộ: `String txnCode = "PAY_" + order.getId() + "_" + System.currentTimeMillis()`.
  3. Tạo entity `Payment` và thiết lập các thông tin:
     - `order`, `amount`, `paymentMethod`, `status = "SUCCESS"`.
     - `cashGiven`, `changeAmount`, `discountAmount`, `discountPercent`.
     - `createdAt = now()`, `updatedAt = now()`.
  4. Lưu vào cơ sở dữ liệu: `paymentRepository.save(payment)`.
  5. Chuyển trạng thái đơn hàng sang `COMPLETED`:
     ```java
     OrderResponse updatedOrder = orderService.updateOrderStatus(
         order.getId(), new OrderStatusRequest("COMPLETED")
     );
     ```
     *(Bàn ăn tự động được chuyển về `AVAILABLE` nhờ hàm `updateOrderStatus`)*.
  6. Gửi WebSocket thông báo thanh toán thành công sang `/topic/orders` với event `PAYMENT_SUCCESS`.

---

### 5.2. Thanh toán Cổng trực tuyến VNPay Sandbox

#### A. Quy trình tạo URL thanh toán (Payment URL Generation)
1. **Frontend:**
   - Khi thu ngân chọn phương thức `VNPAY`, `CashierPage.jsx` gọi `createVNPayUrl`:
     ```javascript
     createVNPayUrl({
       orderId: selectedOrder.id,
       amount: finalTotal,
       orderInfo: `Thanh toan don ${selectedOrder.id} - Ban ${selectedOrder.tableNumber}`
     })
     ```
2. **Backend (`PaymentService.createPaymentUrl`):**
   - Lấy cấu hình VNPay: `vnp_TmnCode`, `hashSecret`, `payUrl`, `returnUrl` từ `VNPayConfig.java`.
   - Nhân số tiền với 100 theo quy định VNPay: `long vnpAmount = amount.multiply(BigDecimal.valueOf(100)).longValue()`.
   - Tạo mã tham chiếu giao dịch: `String vnpTxnRef = order.getId() + "_" + System.currentTimeMillis()`.
   - Lấy IP client: `VNPayUtil.getIpAddress(httpRequest)`.
   - Thu thập tập tham số:
     `vnp_Version`, `vnp_Command`, `vnp_TmnCode`, `vnp_Amount`, `vnp_CurrCode`, `vnp_TxnRef`, `vnp_OrderInfo`, `vnp_ReturnUrl`, `vnp_IpAddr`, `vnp_CreateDate`, `vnp_ExpireDate`.
   - Sắp xếp Alphabet toàn bộ key, tạo chuỗi query string và dữ liệu băm `hashData`.
   - Tạo chữ ký bảo mật:
     ```java
     String vnpSecureHash = VNPayUtil.hmacSHA512(vnPayConfig.getHashSecret(), hashData.toString());
     String paymentUrl = vnPayConfig.getPayUrl() + "?" + queryUrl + "&vnp_SecureHash=" + vnpSecureHash;
     ```
   - Trả về `paymentUrl` cho frontend.

#### B. Quy trình xác thực kết quả (Callback & IPN Return)
1. **Khách hàng thao tác trên cổng VNPay Sandbox:**
   - Thực hiện quét mã QR hoặc nhập thông tin thẻ test.
   - VNPay chuyển hướng trình duyệt về `vnp_ReturnUrl`: `http://localhost:5173/payment/vnpay-return?vnp_Amount=...&vnp_ResponseCode=00&vnp_SecureHash=...`
2. **Trang xác thực Frontend (`VNPayReturnPage.jsx`):**
   - Đọc query params: `location.search`.
   - Gọi `verifyVNPayCallback(location.search)` -> Gửi request `GET /api/payment/vnpay/callback?...` về backend.
3. **Backend kiểm tra chữ ký & cập nhật DB (`PaymentService.handleCallback`):**
   - Thu thập toàn bộ param có tiền tố `vnp_` (loại trừ `vnp_SecureHash` và `vnp_SecureHashType`).
   - Băm lại bằng `VNPayUtil.hashAllFields(fields, secretKey)` và so sánh với `vnp_SecureHash`:
     - Nếu sai chữ ký -> Trả về lỗi `Chữ ký bảo mật không hợp lệ (Invalid SecureHash)`.
   - Nếu `vnp_ResponseCode == "00"` (Giao dịch thành công):
     - Kiểm tra tránh trùng lặp: `paymentRepository.findByTxnRef(vnpTxnRef)`.
     - Tạo và lưu `Payment` (`status = "SUCCESS"`, `paymentMethod = "VNPAY"`, `transactionCode = vnpTransactionNo`, `bankCode = vnpBankCode`).
     - Bổ sung ghi chú hóa đơn vào `order.setNote("[VNPay #... | Bank: ...]")`.
     - Chuyển trạng thái đơn: `orderService.updateOrderStatus(orderId, new OrderStatusRequest("COMPLETED"))`.
     - Bắn WebSocket sự kiện `PAYMENT_SUCCESS` sang `/topic/orders`.
4. **Cơ chế đồng bộ Real-time kép tại Màn hình Thu ngân (`CashierPage.jsx`):**
   - **Kênh 1 (WebSocket):** Lắng nghe `/topic/orders`, khi nhận event `PAYMENT_SUCCESS` -> Tự động chuyển đơn sang đã thanh toán, mở sẵn nút in hóa đơn.
   - **Kênh 2 (Polling tự động mỗi 2 giây):** Khi đang mở thanh toán VNPay, `CashierPage` thăm dò `getOrderById(targetOrderId)` để bắt kịp trạng thái ngay cả khi kết nối WebSocket của máy trạm thu ngân bị gián đoạn.

---

## 6. LUỒNG 5: TRỢ LÝ ẢO CHATBOT AI (GEMINI ASSISTANT)

Trợ lý ảo "Hoa Sen 🌸" hỗ trợ khách hàng truy vấn thực đơn, tư vấn món ăn hợp khẩu vị, tra cứu giờ mở cửa và hướng dẫn đặt bàn nhanh chóng.

### 6.1. Sơ đồ kiến trúc Chatbot

```
[Khách hàng (Customer Chat Box)]             [ChatController / GeminiService]             [Google Gemini API]
                |                                            |                                      |
                |-- 1. Nhập câu hỏi / Chọn Quick Prompt ---->|                                      |
                |   (Message + 10 History msgs)              |                                      |
                |   POST /api/chat                           |-- 2. Query DB thực đơn thời gian thực|
                |                                            |      (Categories, MenuItems, Combos) |
                |                                            |-- 3. Xây dựng System Prompt động     |
                |                                            |-- 4. Gửi REST Call (Model Flash-Lite)|
                |                                            |      + Context thực đơn ------------>|
                |                                            |<-- 5. Trả về nội dung tư vấn --------|
                |                                            |-- 6. Phân tích Action Suggestion     |
                |                                            |      (Nút Đặt bàn / Xem menu)        |
                |<-- 7. ChatResponse (Reply + Action) -------|                                      |
                |-- 8. Render tin nhắn & Nút bấm liên kết -->|                                      |
```

### 6.2. Chi tiết Phía Frontend (Customer Chat Box)
* **File chính:** `fontend/restaurant/src/components/customer/CustomerChatBox.jsx`
* **Service:** `fontend/restaurant/src/services/chatService.js`
* **Giao diện & Tương tác:**
  - Nút bấm tròn nổi (Floating Action Button) hình đóa hoa sen nở ở góc dưới bên phải màn hình.
  - Hỗ trợ câu hỏi nhanh 1 chạm (`quickPrompts`):
    - 🍽️ *Món ăn đặc sắc*
    - 📅 *Cách đặt bàn*
    - 🕒 *Giờ mở cửa & Địa chỉ*
    - 🎁 *Ưu đãi hôm nay*
    - 🥗 *Món thanh đạm / Chay*
  - Hỗ trợ định dạng văn bản: Tự động parse và in đậm các tên món ăn có cú pháp `**tên món**` (`renderFormattedText`).
  - Gắn nút hành động thông minh: Nếu phản hồi có `actionText` và `actionUrl` (ví dụ: *"Đặt bàn ngay bây giờ"* -> chuyển đến `#reservation`, *"Xem toàn bộ thực đơn"* -> chuyển đến `/customer/menu`).
* **Gọi API:**
  ```javascript
  const history = updatedMessages.slice(-10).map((m) => ({
    role: m.sender === 'user' ? 'user' : 'model',
    text: m.text,
  }))
  const response = await sendChatMessage(textToSend, history)
  ```

### 6.3. Chi tiết Phía Backend (Gemini Service)
* **Controller:** `ChatController.java` (`POST /api/chat`, không yêu cầu JWT để khách vãng lai dùng được).
* **Service:** `GeminiService.java`
* **Cơ chế nạp tri thức động thời gian thực (`buildSystemPrompt()`):**
  - Khác với chatbot thông thường bị "cứng" thông tin, Trợ lý Hoa Sen tự động truy vấn dữ liệu thực tế từ Database:
    ```java
    List<Category> categories = categoryRepository.findAll();
    List<MenuItem> menuItems = menuItemRepository.findAll();
    List<Combo> combos = comboRepository.findAll();
    ```
  - Định dạng toàn bộ danh sách món ăn, giá tiền VNĐ, tình trạng còn/hết hàng (`AVAILABLE` / `OUT_OF_STOCK`), nguyên liệu chính và mô tả vào `System Instruction`.
  - Nhờ vậy, chatbot luôn trả lời chính xác món nào đang bán, giá bao nhiêu, nguyên liệu gồm những gì mà không cần huấn luyện lại mô hình!
* **Cấu hình gọi Google Gemini REST API:**
  - Model mặc định: `gemini-3.5-flash-lite` (nhanh, nhẹ, tiết kiệm chi phí).
  - Nhiệt độ (`temperature`): `0.7` để câu trả lời tự nhiên, thân thiện.
  - Sử dụng Spring `RestClient` hiện đại (Spring Boot 3) gửi HTTP POST tới:
    `https://generativelanguage.googleapis.com/v1beta/models/{modelName}:generateContent?key={apiKey}`
* **Cơ chế Fallback thông minh (Smart Local Fallback):**
  - Nếu chưa điền API Key hoặc mất kết nối mạng quốc tế, hệ thống kích hoạt hàm `generateLocalFallback(userMessage)`:
    - Phân tích từ khóa câu hỏi (đặt bàn, giờ mở cửa, món chay, khuyến mãi).
    - Tự động truy vấn `menuItemRepository.findByStatus("AVAILABLE")` để lấy 4 món ăn tiêu biểu giới thiệu cho khách kèm giá tiền.
    - Đảm bảo hệ thống chatbot **không bao giờ bị chết hoặc báo lỗi trắng màn hình** đối với người dùng!

---

## 7. HẠ TẦNG GIAO TIẾP THỜI GIAN THỰC (WEBSOCKET)

Hệ thống sử dụng giao thức STOMP trên nền tảng WebSocket để đảm bảo tất cả các phân hệ (Thu ngân - Phục vụ - Bếp - Quản lý) hoạt động đồng bộ tức thì mà không cần tải lại trang.

### 7.1. Cấu hình Backend
* **File:** `config/WebSocketConfig.java`
  - Đăng ký endpoint kết nối: `/ws` (Native WebSocket) và `/ws-sockjs` (SockJS fallback).
  - Tiền tố Broker: `/topic` (Pub/Sub).
  - Tiền tố ứng dụng: `/app`.

### 7.2. Các Topics và Mục đích sử dụng
| STOMP Topic | Sự kiện (`eventType`) | Đối tượng nhận | Mục đích |
|---|---|---|---|
| `/topic/kitchen` | `ORDER_CREATED`<br>`ITEM_ADDED`<br>`ITEM_STATUS_CHANGED`<br>`ITEM_DELETED` | Bếp trưởng (`KitchenPage`) | Phát chuông báo, hiển thị món mới cần nấu, cập nhật tiến độ nấu. |
| `/topic/orders` | `ORDER_CREATED`<br>`ORDER_STATUS_CHANGED`<br>`ITEM_STATUS_CHANGED`<br>`PAYMENT_SUCCESS` | Thu ngân (`CashierPage`), Quản lý (`OrdersPage`) | Cập nhật trạng thái đơn, tiếp nhận thanh toán thành công, in hóa đơn. |
| `/topic/tables` | `TABLE_UPDATED` | Phục vụ (`StaffDashboard`), Quản lý bàn | Đổi màu trạng thái bàn (`AVAILABLE`, `OCCUPIED`, `RESERVED`) theo thời gian thực. |
| `/topic/reservations` | `RESERVATION_CREATED`<br>`RESERVATION_STATUS_CHANGED` | Tiếp tân, Phục vụ, Quản lý | Báo có khách đặt bàn trước trên website. |

### 7.3. Client Frontend (`websocketService.js`)
- Quản lý kết nối STOMP Client dạng Singleton (`@stomp/stompjs`).
- Cơ chế tự động kết nối lại sau 5 giây (`reconnectDelay: 5000`).
- Gửi nhịp tim định kỳ (`heartbeat: 10000ms`) để giữ kết nối ổn định xuyên suốt ca làm việc.

---

## 8. BẢNG TỔNG HỢP KỸ THUẬT

### 8.1. Danh mục API Endpoints

| STT | Phương thức | Endpoint | DTO Request / Params | DTO Response | Mô tả nghiệp vụ |
|:---:|:---:|---|---|---|---|
| 1 | `POST` | `/api/orders` | `CreateOrderRequest` | `OrderResponse` | Tạo đơn hàng mới cho bàn trống |
| 2 | `GET` | `/api/orders` | `status`, `date`, `search`, `tableId` | `List<OrderResponse>` | Lấy danh sách đơn hàng có bộ lọc |
| 3 | `GET` | `/api/orders/{id}` | - | `OrderResponse` | Xem chi tiết đơn hàng |
| 4 | `PUT` | `/api/orders/{id}` | `UpdateOrderRequest` | `OrderResponse` | Cập nhật bàn hoặc ghi chú đơn |
| 5 | `PATCH` | `/api/orders/{id}/status` | `OrderStatusRequest` | `OrderResponse` | Đổi trạng thái đơn (PENDING -> COMPLETED) |
| 6 | `DELETE` | `/api/orders/{id}` | - | `Map<String, String>` | Xóa đơn hàng |
| 7 | `GET` | `/api/orders/stats/summary`| - | `OrderStatsResponse` | Thống kê doanh thu, số đơn hôm nay |
| 8 | `GET` | `/api/orders/active-by-table/{tableId}` | - | `List<OrderResponse>` | Lấy đơn đang hoạt động của bàn |
| 9 | `POST` | `/api/orders/{id}/items` | `OrderItemRequest` | `OrderResponse` | Gọi thêm món vào đơn hiện có |
| 10 | `PUT` | `/api/orders/{id}/items/{itemId}` | `UpdateOrderItemRequest` | `OrderResponse` | Sửa số lượng / ghi chú của món |
| 11 | `PATCH`| `/api/orders/{id}/items/{itemId}/status` | `OrderItemStatusRequest` | `OrderResponse` | Bếp đổi trạng thái món (COOKING, SERVED) |
| 12 | `DELETE`| `/api/orders/{id}/items/{itemId}` | - | `OrderResponse` | Hủy một món khỏi đơn hàng |
| 13 | `POST` | `/api/payment/checkout` | `CashPaymentRequest` | `PaymentResponse` | Thanh toán tại quầy (tiền mặt/quẹt thẻ) |
| 14 | `POST` | `/api/payment/vnpay/create` | `VNPayPaymentRequest` | `VNPayPaymentResponse` | Tạo URL thanh toán VNPay Sandbox |
| 15 | `GET` | `/api/payment/vnpay/callback` | Query params từ VNPay | `VNPayCallbackResponse` | Xác thực chữ ký và hoàn tất đơn VNPay |
| 16 | `GET` | `/api/payment/order/{orderId}`| - | `List<PaymentResponse>` | Xem lịch sử thanh toán của đơn |
| 17 | `GET` | `/api/payment` | - | `List<PaymentResponse>` | Lấy toàn bộ lịch sử thanh toán |
| 18 | `POST` | `/api/chat` | `ChatRequest` | `ChatResponse` | Khách trò chuyện với Gemini AI Chatbot |
| 19 | `GET` | `/api/tables` | `status` (tuỳ chọn) | `List<RestaurantTableResponse>` | Lấy danh sách bàn đang hoạt động |
| 20 | `PATCH`| `/api/tables/{id}/status` | `TableStatusRequest` | `RestaurantTableResponse` | Cập nhật nhanh trạng thái bàn |

---

### 8.2. Danh mục File Mã Nguồn Tham Chiếu Trong Dự Án

#### Phía Backend (`backend/restaurant-management/src/main/java/com/restaurant/restaurant_management/`):
- **Controllers:**
  - `controller/OrderController.java`
  - `controller/PaymentController.java`
  - `controller/ChatController.java`
  - `controller/RestaurantTableController.java`
- **Services:**
  - `service/OrderService.java`
  - `service/PaymentService.java`
  - `service/GeminiService.java`
  - `service/RestaurantTableService.java`
  - `service/WebSocketEventService.java`
- **Repositories:**
  - `repository/OrderRepository.java`
  - `repository/OrderItemRepository.java`
  - `repository/PaymentRepository.java`
  - `repository/RestaurantTableRepository.java`
  - `repository/MenuItemRepository.java`
  - `repository/ComboRepository.java`
- **Configs:**
  - `config/SecurityConfig.java`
  - `config/WebSocketConfig.java`
  - `config/VNPayConfig.java`

#### Phía Frontend (`fontend/restaurant/src/`):
- **Pages:**
  - `pages/staff/StaffDashboard.jsx` (Giao diện sơ đồ bàn & POS gọi món cho nhân viên)
  - `pages/staff/KitchenPage.jsx` (Màn hình KDS hiển thị và chế biến món cho Bếp)
  - `pages/staff/CashierPage.jsx` (Màn hình tính tiền, chọn giảm giá, tạo VNPay QR và in bill)
  - `pages/payment/VNPayReturnPage.jsx` (Màn hình tiếp nhận kết quả trả về từ VNPay)
  - `pages/admin/OrdersPage.jsx` (Màn hình quản lý danh sách đơn hàng cho Admin)
  - `pages/customer/CustomerPage.jsx` (Trang chủ khách hàng)
  - `pages/customer/CustomerMenuPage.jsx` (Trang xem thực đơn món ăn cho khách)
- **Components:**
  - `components/customer/CustomerChatBox.jsx` (Hộp thoại Chatbot AI Gemini góc màn hình)
- **Services:**
  - `services/orderService.js`
  - `services/paymentService.js`
  - `services/chatService.js`
  - `services/tableService.js`
  - `services/websocketService.js`
  - `services/apiClient.js`

---
*Tài liệu được tổng hợp và đối chiếu trực tiếp từ mã nguồn thực tế của dự án RestaurantManagement.*
