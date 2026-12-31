package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.config.VNPayConfig;
import com.restaurant.restaurant_management.dto.*;
import com.restaurant.restaurant_management.entity.Customer;
import com.restaurant.restaurant_management.entity.Order;
import com.restaurant.restaurant_management.entity.Payment;
import com.restaurant.restaurant_management.repository.CustomerRepository;
import com.restaurant.restaurant_management.repository.OrderRepository;
import com.restaurant.restaurant_management.repository.PaymentRepository;
import com.restaurant.restaurant_management.util.VNPayUtil;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final VNPayConfig vnPayConfig;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final CustomerRepository customerRepository;
    private final OrderService orderService;
    private final PromotionService promotionService;
    private final WebSocketEventService wsEventService;

    /**
     * Tạo URL thanh toán VNPay Sandbox
     */
    public VNPayPaymentResponse createPaymentUrl(VNPayPaymentRequest request, HttpServletRequest httpRequest) {
        Order order = orderRepository.findById(request.getOrderId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng #" + request.getOrderId()));

        // Nếu thu ngân gắn khách hàng trước khi tạo QR VNPay -> lưu customerId vào Order
        attachCustomerIfProvided(order, request.getCustomerId(), request.getCustomerPhone());

        BigDecimal amount = request.getAmount() != null && request.getAmount().compareTo(BigDecimal.ZERO) > 0
                ? request.getAmount()
                : order.getTotalAmount();

        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Số tiền thanh toán phải lớn hơn 0");
        }

        // VNPay quy định số tiền nhân 100
        long vnpAmount = amount.multiply(BigDecimal.valueOf(100)).longValue();

        String vnpTxnRef = order.getId() + "_" + System.currentTimeMillis();
        String vnpIpAddr = VNPayUtil.getIpAddress(httpRequest);

        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
        ZoneId zone = ZoneId.of("Asia/Ho_Chi_Minh");
        LocalDateTime now = LocalDateTime.now(zone);
        String vnpCreateDate = now.format(formatter);
        String vnpExpireDate = now.plusMinutes(15).format(formatter);

        Map<String, String> vnpParams = new HashMap<>();
        vnpParams.put("vnp_Version", vnPayConfig.getVersion());
        vnpParams.put("vnp_Command", vnPayConfig.getCommand());
        vnpParams.put("vnp_TmnCode", vnPayConfig.getTmnCode());
        vnpParams.put("vnp_Amount", String.valueOf(vnpAmount));
        vnpParams.put("vnp_CurrCode", "VND");
        vnpParams.put("vnp_TxnRef", vnpTxnRef);
        vnpParams.put("vnp_OrderInfo", request.getOrderInfo() != null && !request.getOrderInfo().isBlank()
                ? request.getOrderInfo().replace("#", "")
                : "Thanh toan don hang " + order.getId());
        vnpParams.put("vnp_OrderType", "other");
        vnpParams.put("vnp_Locale", "vn");
        String effectiveReturnUrl = vnPayConfig.getReturnUrl();
        if (request.getReturnUrl() != null && !request.getReturnUrl().isBlank()) {
            effectiveReturnUrl = request.getReturnUrl().trim();
        } else {
            String origin = httpRequest.getHeader("Origin");
            if (origin != null && !origin.isBlank() && !origin.contains("localhost") && !origin.contains("127.0.0.1")) {
                effectiveReturnUrl = origin + "/payment/vnpay-return";
            }
        }
        vnpParams.put("vnp_ReturnUrl", effectiveReturnUrl);
        vnpParams.put("vnp_IpAddr", vnpIpAddr);
        vnpParams.put("vnp_CreateDate", vnpCreateDate);
        vnpParams.put("vnp_ExpireDate", vnpExpireDate);

        if (request.getBankCode() != null && !request.getBankCode().isBlank()) {
            vnpParams.put("vnp_BankCode", request.getBankCode());
        }

        // Sắp xếp tham số theo alphabet
        List<String> fieldNames = new ArrayList<>(vnpParams.keySet());
        Collections.sort(fieldNames);

        StringBuilder hashData = new StringBuilder();
        StringBuilder query = new StringBuilder();

        for (String fieldName : fieldNames) {
            String fieldValue = vnpParams.get(fieldName);
            if (fieldValue != null && !fieldValue.isEmpty()) {
                if (hashData.length() > 0) {
                    hashData.append("&");
                    query.append("&");
                }
                hashData.append(fieldName).append("=").append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                query.append(URLEncoder.encode(fieldName, StandardCharsets.US_ASCII))
                     .append("=")
                     .append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
            }
        }

        String queryUrl = query.toString();
        String vnpSecureHash = VNPayUtil.hmacSHA512(vnPayConfig.getHashSecret(), hashData.toString());
        queryUrl += "&vnp_SecureHash=" + vnpSecureHash;
        String paymentUrl = vnPayConfig.getPayUrl() + "?" + queryUrl;

        log.info("Created VNPay payment URL for Order #{}: {}", order.getId(), paymentUrl);

        return VNPayPaymentResponse.builder()
                .status("OK")
                .message("Tạo URL thanh toán thành công")
                .paymentUrl(paymentUrl)
                .orderId(order.getId())
                .amount(amount.longValue())
                .txnRef(vnpTxnRef)
                .build();
    }

    /**
     * Xử lý xác thực phản hồi (Return URL / IPN) từ VNPay
     */
    @Transactional
    public VNPayCallbackResponse handleCallback(Map<String, String> params) {
        log.info("Handling VNPay callback with params: {}", params);

        String vnpSecureHash = params.get("vnp_SecureHash");
        Map<String, String> fields = new HashMap<>();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            String key = entry.getKey();
            String value = entry.getValue();
            if (key != null && key.startsWith("vnp_") && !key.equals("vnp_SecureHash") && !key.equals("vnp_SecureHashType")) {
                fields.put(key, value);
            }
        }

        String signValue = VNPayUtil.hashAllFields(fields, vnPayConfig.getHashSecret());
        boolean isValidSignature = signValue.equalsIgnoreCase(vnpSecureHash);

        String vnpResponseCode = params.get("vnp_ResponseCode");
        String vnpTxnRef = params.get("vnp_TxnRef");
        String vnpBankCode = params.get("vnp_BankCode");
        String vnpTransactionNo = params.get("vnp_TransactionNo");
        String vnpPayDate = params.get("vnp_PayDate");
        Long amount = params.get("vnp_Amount") != null ? Long.parseLong(params.get("vnp_Amount")) / 100 : 0L;

        Long orderId = null;
        if (vnpTxnRef != null) {
            try {
                orderId = Long.parseLong(vnpTxnRef.split("_")[0]);
            } catch (Exception ignored) {}
        }

        if (!isValidSignature) {
            log.error("VNPay signature verification failed for TxnRef: {}", vnpTxnRef);
            return VNPayCallbackResponse.builder()
                    .success(false)
                    .responseCode(vnpResponseCode)
                    .message("Chữ ký bảo mật không hợp lệ (Invalid SecureHash)")
                    .orderId(orderId)
                    .txnRef(vnpTxnRef)
                    .amount(amount)
                    .build();
        }

        if ("00".equals(vnpResponseCode)) {
            // Thanh toán thành công - dùng Pessimistic Write Lock trên Order để chống callback Return URL & IPN chạy song song gây cộng tiền/điểm 2 lần
            OrderResponse updatedOrder = null;
            if (orderId != null) {
                Order order = orderRepository.findByIdWithLock(orderId).orElse(null);
                if (order != null) {
                    boolean alreadyProcessedByTxnRef = vnpTxnRef != null && paymentRepository.findByTxnRef(vnpTxnRef).isPresent();
                    boolean alreadyCompleted = "COMPLETED".equalsIgnoreCase(order.getStatus())
                            || paymentRepository.existsByOrderIdAndStatus(orderId, "SUCCESS");

                    if (alreadyProcessedByTxnRef || alreadyCompleted) {
                        log.info("[VNPAY-IDEMPOTENT] Order #{} (txnRef={}) đã được xử lý trước đó, bỏ qua callback trùng.", orderId, vnpTxnRef);
                        return VNPayCallbackResponse.builder()
                                .success(true)
                                .responseCode("00")
                                .message("Giao dịch đã được xử lý trước đó")
                                .orderId(orderId)
                                .txnRef(vnpTxnRef)
                                .amount(amount)
                                .bankCode(vnpBankCode)
                                .transactionNo(vnpTransactionNo)
                                .payDate(vnpPayDate)
                                .order(orderService.toOrderResponse(order))
                                .build();
                    }

                    // 1. Lưu bản ghi Payment
                    Payment payment = new Payment();
                    payment.setOrder(order);
                    payment.setAmount(BigDecimal.valueOf(amount));
                    payment.setPaymentMethod("VNPAY");
                    payment.setStatus("SUCCESS");
                    payment.setTransactionCode(vnpTransactionNo);
                    payment.setTxnRef(vnpTxnRef);
                    payment.setBankCode(vnpBankCode);
                    payment.setDiscountAmount(BigDecimal.ZERO);
                    payment.setDiscountPercent(0);
                    payment.setNote("Thanh toán thành công qua cổng VNPay");
                    payment.setCreatedAt(LocalDateTime.now());
                    payment.setUpdatedAt(LocalDateTime.now());
                    paymentRepository.save(payment);
                    log.info("Saved VNPay Payment record for Order #{}", orderId);

                    // 2. Ghi chú, số tiền thực tế và cập nhật trạng thái đơn hàng (tự động tích điểm nếu có customerId)
                    String paymentNote = "[VNPay #" + vnpTransactionNo + " | " + vnpBankCode + "]";
                    if (order.getNote() == null || order.getNote().isBlank()) {
                        order.setNote("Đã thanh toán qua " + paymentNote);
                    } else if (!order.getNote().contains("VNPay")) {
                        order.setNote(order.getNote() + " - " + paymentNote);
                    }
                    if (amount > 0) {
                        order.setFinalAmount(BigDecimal.valueOf(amount));
                    }
                    orderRepository.save(order);

                    // Chuyển đơn sang COMPLETED, giải phóng bàn và tích điểm khách hàng
                    updatedOrder = orderService.updateOrderStatus(orderId, new OrderStatusRequest("COMPLETED"));

                    // Gửi thông báo WebSocket
                    wsEventService.sendOrderEvent(
                            "PAYMENT_SUCCESS",
                            "Đơn #" + orderId + " đã được thanh toán thành công qua VNPay!",
                            updatedOrder
                    );
                }
            }

            return VNPayCallbackResponse.builder()
                    .success(true)
                    .responseCode("00")
                    .message("Giao dịch thành công")
                    .orderId(orderId)
                    .txnRef(vnpTxnRef)
                    .amount(amount)
                    .bankCode(vnpBankCode)
                    .transactionNo(vnpTransactionNo)
                    .payDate(vnpPayDate)
                    .order(updatedOrder)
                    .build();
        } else {
            // Giao dịch lỗi hoặc người dùng bấm Hủy
            String errMessage = getVNPayErrorMessage(vnpResponseCode);
            log.warn("VNPay payment failed for order #{}: code={}, msg={}", orderId, vnpResponseCode, errMessage);

            return VNPayCallbackResponse.builder()
                    .success(false)
                    .responseCode(vnpResponseCode)
                    .message(errMessage)
                    .orderId(orderId)
                    .txnRef(vnpTxnRef)
                    .amount(amount)
                    .bankCode(vnpBankCode)
                    .transactionNo(vnpTransactionNo)
                    .payDate(vnpPayDate)
                    .build();
        }
    }

    /**
     * Xử lý thanh toán Tiền mặt / Chuyển khoản / Cà thẻ trực tiếp tại quầy thu ngân
     */
    @Transactional
    public PaymentResponse processCheckout(CashPaymentRequest request) {
        Order order = orderRepository.findByIdWithLock(request.getOrderId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng #" + request.getOrderId()));

        if ("COMPLETED".equalsIgnoreCase(order.getStatus())
                || "CANCELLED".equalsIgnoreCase(order.getStatus())
                || paymentRepository.existsByOrderIdAndStatus(order.getId(), "SUCCESS")) {
            throw new IllegalStateException("Đơn hàng #" + order.getId() + " đã được thanh toán hoặc đã đóng trước đó.");
        }

        // Nếu thu ngân gắn khách hàng trước khi tạo QR VNPay -> lưu customerId vào Order
        attachCustomerIfProvided(order, request.getCustomerId(), request.getCustomerPhone());

        BigDecimal amount = request.getAmount() != null && request.getAmount().compareTo(BigDecimal.ZERO) > 0
                ? request.getAmount()
                : order.getTotalAmount();

        String method = (request.getPaymentMethod() != null && !request.getPaymentMethod().isBlank())
                ? request.getPaymentMethod().toUpperCase()
                : "CASH";

        LocalDateTime now = LocalDateTime.now();
        String txnCode = "PAY_" + order.getId() + "_" + System.currentTimeMillis();

        // 1. Tạo bản ghi thanh toán
        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setAmount(amount);
        payment.setPaymentMethod(method);
        payment.setStatus("SUCCESS");
        payment.setTransactionCode(txnCode);
        payment.setTxnRef(txnCode);
        payment.setCashGiven(request.getCashGiven());
        payment.setChangeAmount(request.getChangeAmount());
        payment.setDiscountAmount(request.getDiscountAmount() != null ? request.getDiscountAmount() : BigDecimal.ZERO);
        payment.setDiscountPercent(request.getDiscountPercent() != null ? request.getDiscountPercent() : 0);
        payment.setNote(request.getNote() != null && !request.getNote().isBlank()
                ? request.getNote()
                : "Thanh toán thành công tại quầy (" + method + ")");
        payment.setCreatedAt(now);
        payment.setUpdatedAt(now);

        Payment savedPayment = paymentRepository.save(payment);
        log.info("Processed checkout for Order #{}, amount: {}, method: {}", order.getId(), amount, method);

        // Cập nhật thông tin khuyến mãi & khách hàng vào Order trước khi hoàn tất đơn
        attachCustomerIfProvided(order, request.getCustomerId(), request.getCustomerPhone());

        if (request.getPromotionCode() != null && !request.getPromotionCode().isBlank()) {
            order.setPromotionCode(request.getPromotionCode().trim().toUpperCase());
            promotionService.incrementUsedCount(request.getPromotionCode());
        }
        if (request.getDiscountAmount() != null) {
            order.setDiscountAmount(request.getDiscountAmount());
        }
        order.setFinalAmount(amount);
        orderRepository.save(order);

        // 2. Chuyển đơn sang COMPLETED (OrderService tự động tích điểm cho customerId)
        OrderResponse updatedOrder = orderService.updateOrderStatus(order.getId(), new OrderStatusRequest("COMPLETED"));

        // 3. Gửi thông báo WebSocket
        String methodText = "CASH".equalsIgnoreCase(method) ? "Tiền mặt" : ("BANK_TRANSFER".equalsIgnoreCase(method) ? "Chuyển khoản" : method);
        wsEventService.sendOrderEvent(
                "PAYMENT_SUCCESS",
                "Đơn #" + order.getId() + " đã thanh toán " + amount + "đ bằng " + methodText,
                updatedOrder
        );

        PaymentResponse resp = toPaymentResponse(savedPayment);
        if (updatedOrder != null) {
            resp.setCustomerId(updatedOrder.getCustomerId());
            resp.setCustomerName(updatedOrder.getCustomerName());
            resp.setCustomerPhone(updatedOrder.getCustomerPhone());
            resp.setPointsEarned(updatedOrder.getPointsEarned());
        }
        return resp;
    }

    private void attachCustomerIfProvided(Order order, Long customerId, String customerPhone) {
        Long resolvedId = null;
        if (customerId != null) {
            resolvedId = customerRepository.findById(customerId).map(Customer::getId).orElse(null);
        } else if (customerPhone != null && !customerPhone.isBlank()) {
            resolvedId = customerRepository.findByPhone(customerPhone.trim()).map(Customer::getId).orElse(null);
        }
        if (resolvedId != null) {
            order.setCustomerId(resolvedId);
            orderRepository.save(order);
        }
    }

    /**
     * Lấy lịch sử thanh toán của một đơn hàng
     */
    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByOrderId(Long orderId) {
        return paymentRepository.findByOrderIdOrderByCreatedAtDesc(orderId)
                .stream()
                .map(this::toPaymentResponse)
                .collect(Collectors.toList());
    }

    /**
     * Lấy toàn bộ danh sách thanh toán
     */
    @Transactional(readOnly = true)
    public List<PaymentResponse> getAllPayments() {
        return paymentRepository.findAll()
                .stream()
                .map(this::toPaymentResponse)
                .collect(Collectors.toList());
    }

    public PaymentResponse toPaymentResponse(Payment p) {
        Integer tableNum = null;
        if (p.getOrder() != null && p.getOrder().getTable() != null) {
            tableNum = p.getOrder().getTable().getTableNumber();
        }

        return PaymentResponse.builder()
                .id(p.getId())
                .orderId(p.getOrder() != null ? p.getOrder().getId() : null)
                .tableNumber(tableNum)
                .amount(p.getAmount())
                .paymentMethod(p.getPaymentMethod())
                .status(p.getStatus())
                .transactionCode(p.getTransactionCode())
                .txnRef(p.getTxnRef())
                .bankCode(p.getBankCode())
                .cashGiven(p.getCashGiven())
                .changeAmount(p.getChangeAmount())
                .discountAmount(p.getDiscountAmount())
                .discountPercent(p.getDiscountPercent())
                .note(p.getNote())
                .createdAt(p.getCreatedAt())
                .build();
    }

    private String getVNPayErrorMessage(String responseCode) {
        if (responseCode == null) return "Lỗi không xác định";
        return switch (responseCode) {
            case "07" -> "Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường).";
            case "09" -> "Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking tại ngân hàng.";
            case "10" -> "Khách hàng xác thực thông tin thẻ/tài khoản không đúng quá 3 lần.";
            case "11" -> "Đã hết hạn chờ thanh toán. Xin vui lòng thực hiện lại giao dịch.";
            case "12" -> "Thẻ/Tài khoản bị khóa.";
            case "13" -> "Quý khách nhập sai mật khẩu xác thực giao dịch (OTP).";
            case "24" -> "Khách hàng hủy giao dịch.";
            case "51" -> "Tài khoản của quý khách không đủ số dư để thực hiện giao dịch.";
            case "65" -> "Tài khoản của quý khách đã vượt quá hạn mức giao dịch trong ngày.";
            case "75" -> "Ngân hàng thanh toán đang bảo trì.";
            case "79" -> "KH nhập sai mật khẩu thanh toán quá số lần quy định.";
            default -> "Giao dịch không thành công (Mã lỗi: " + responseCode + ")";
        };
    }
}
