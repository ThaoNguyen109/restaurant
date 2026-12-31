package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.ReservationRequest;
import com.restaurant.restaurant_management.dto.ReservationResponse;
import com.restaurant.restaurant_management.dto.ReservationStatusRequest;
import com.restaurant.restaurant_management.entity.Customer;
import com.restaurant.restaurant_management.entity.NotificationPriority;
import com.restaurant.restaurant_management.entity.NotificationType;
import com.restaurant.restaurant_management.entity.Reservation;
import com.restaurant.restaurant_management.entity.RestaurantTable;
import com.restaurant.restaurant_management.notification.NotificationEvent;
import com.restaurant.restaurant_management.notification.NotificationEventPublisher;
import com.restaurant.restaurant_management.repository.CustomerRepository;
import com.restaurant.restaurant_management.repository.ReservationRepository;
import com.restaurant.restaurant_management.repository.RestaurantTableRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final RestaurantTableRepository restaurantTableRepository;
    private final CustomerRepository customerRepository;
    private final EmailService emailService;
    private final WebSocketEventService wsEventService;
    private final NotificationEventPublisher notificationPublisher;

    public ReservationService(ReservationRepository reservationRepository,
                              RestaurantTableRepository restaurantTableRepository,
                              CustomerRepository customerRepository,
                              EmailService emailService,
                              WebSocketEventService wsEventService,
                              NotificationEventPublisher notificationPublisher) {
        this.reservationRepository = reservationRepository;
        this.restaurantTableRepository = restaurantTableRepository;
        this.customerRepository = customerRepository;
        this.emailService = emailService;
        this.wsEventService = wsEventService;
        this.notificationPublisher = notificationPublisher;
    }

    // ── Mapper ─────────────────────────────────────────────────────
    private ReservationResponse toResponse(Reservation r) {
        ReservationResponse res = new ReservationResponse();
        res.setId(r.getId());
        res.setCustomerName(r.getCustomerName());
        res.setCustomerPhone(r.getCustomerPhone());
        res.setCustomerEmail(r.getCustomerEmail());
        res.setReservationDate(r.getReservationDate());
        res.setReservationTime(r.getReservationTime());
        res.setNumberOfGuests(r.getNumberOfGuests());
        res.setStatus(r.getStatus());
        res.setNote(r.getNote());
        res.setCreatedAt(r.getCreatedAt());
        res.setUpdatedAt(r.getUpdatedAt());
        if (r.getTable() != null) {
            res.setTableId(r.getTable().getId());
            res.setTableNumber(r.getTable().getTableNumber());
        }
        return res;
    }

    // ── Lấy tất cả (admin) ────────────────────────────────────────
    public List<ReservationResponse> getAllReservations(String status, String date, String search) {
        List<Reservation> list;

        // Tìm kiếm theo tên / SĐT
        if (search != null && !search.isBlank()) {
            list = reservationRepository.searchByNameOrPhone(search.trim());
        }
        // Lọc theo ngày + trạng thái
        else if (date != null && !date.isBlank() && status != null && !status.isBlank()) {
            LocalDate localDate = LocalDate.parse(date);
            list = reservationRepository.findByReservationDateAndStatusOrderByReservationTimeAsc(localDate, status);
        }
        // Lọc theo ngày
        else if (date != null && !date.isBlank()) {
            LocalDate localDate = LocalDate.parse(date);
            list = reservationRepository.findByReservationDateOrderByReservationTimeAsc(localDate);
        }
        // Lọc theo trạng thái
        else if (status != null && !status.isBlank()) {
            list = reservationRepository.findByStatusOrderByReservationDateDescReservationTimeDesc(status);
        }
        // Tất cả
        else {
            list = reservationRepository.findAllByOrderByReservationDateDescReservationTimeDesc();
        }

        return list.stream().map(this::toResponse).collect(Collectors.toList());
    }

    // ── Lấy theo ID ───────────────────────────────────────────────
    public ReservationResponse getById(Long id) {
        Reservation r = reservationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đặt bàn với ID: " + id));
        return toResponse(r);
    }

    // ── Tạo đặt bàn mới (khách hàng – không cần auth) ────────────
    @Transactional
    public ReservationResponse createReservation(ReservationRequest request) {
        Reservation r = buildReservation(new Reservation(), request);
        String initialStatus = (request.getStatus() != null && !request.getStatus().isBlank())
                ? request.getStatus() : "PENDING";
        r.setStatus(initialStatus);
        if (r.getTable() != null && List.of("PENDING", "CONFIRMED").contains(initialStatus.toUpperCase())) {
            validateNoTableConflict(r.getTable(), r.getReservationDate(), r.getReservationTime(), null);
        }
        r.setCreatedAt(LocalDateTime.now());
        r.setUpdatedAt(LocalDateTime.now());
        Reservation saved = reservationRepository.save(r);
        log.info("[RESERVATION] Đã lưu đặt bàn #{} cho {} ({} khách)",
                saved.getId(), saved.getCustomerName(), saved.getNumberOfGuests());

        // Nếu tạo đơn với trạng thái CONFIRMED và có bàn -> chỉ đánh dấu bàn RESERVED nếu lịch đặt là hôm nay và chưa quá giờ
        if ("CONFIRMED".equals(initialStatus) && saved.getTable() != null && isReservationForTodayActive(saved)) {
            RestaurantTable table = saved.getTable();
            if ("AVAILABLE".equalsIgnoreCase(table.getStatus())) {
                table.setStatus("RESERVED");
                restaurantTableRepository.save(table);
            }
        }

        // ★ GỬI WEBSOCKET EVENT NGAY (TRƯỚC email) để frontend nhận realtime ★
        ReservationResponse resp = toResponse(saved);
        try {
            wsEventService.sendReservationEvent("RESERVATION_CREATED",
                    "Khách " + saved.getCustomerName() + " vừa đặt bàn (" + saved.getNumberOfGuests() + " khách) lúc " + saved.getReservationTime(),
                    resp);
            log.info("[RESERVATION] ✓ Đã gửi WebSocket event RESERVATION_CREATED cho đặt bàn #{}", saved.getId());
        } catch (Exception wsEx) {
            log.error("[RESERVATION] ✗ Lỗi gửi WebSocket event: {}", wsEx.getMessage(), wsEx);
        }

        notificationPublisher.publish(
                NotificationEvent.builder()
                        .type(NotificationType.RESERVATION_CREATED)
                        .priority(NotificationPriority.HIGH)
                        .title("Đặt bàn mới #" + saved.getId() + " - " + saved.getCustomerName())
                        .message("Khách " + saved.getCustomerName() + " đặt " + saved.getNumberOfGuests()
                                + " khách vào " + saved.getReservationDate() + " lúc " + saved.getReservationTime() + ".")
                        .targetRoles(List.of("RECEPTIONIST"))
                        .referenceType("RESERVATION")
                        .referenceId(saved.getId())
                        .actionUrl("/staff/reservations")
                        .build()
        );

        // Gửi email (sau WS event, bọc try-catch để không ảnh hưởng response)
        try {
            String email    = saved.getCustomerEmail();
            String name     = saved.getCustomerName();
            String tableStr = (saved.getTable() != null && saved.getTable().getTableNumber() != null)
                    ? String.valueOf(saved.getTable().getTableNumber()) : null;
            String date     = saved.getReservationDate()  != null ? saved.getReservationDate().toString()  : "";
            String time     = saved.getReservationTime()  != null ? saved.getReservationTime().toString()  : "";
            int    guests   = saved.getNumberOfGuests()   != null ? saved.getNumberOfGuests()              : 1;

            if (email != null && !email.isBlank()) {
                if ("CONFIRMED".equals(initialStatus)) {
                    emailService.sendReservationConfirmed(email, name, tableStr, date, time, guests);
                } else {
                    emailService.sendReservationPending(email, name, tableStr, date, time, guests);
                }
                log.info("[RESERVATION] Đã gọi gửi email tới {}", email);
            }
        } catch (Exception emailEx) {
            log.error("[RESERVATION] ✗ Lỗi gửi email (không ảnh hưởng đặt bàn): {}", emailEx.getMessage());
        }

        return resp;
    }

    // ── Cập nhật đặt bàn (admin / staff) ──────────────────────────
    @Transactional
    public ReservationResponse updateReservation(Long id, ReservationRequest request) {
        Reservation r = reservationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đặt bàn với ID: " + id));

        String oldStatus = r.getStatus();
        RestaurantTable oldTable = r.getTable();

        buildReservation(r, request);

        // Có thể cập nhật trạng thái
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            r.setStatus(request.getStatus());
        }

        String newStatus = r.getStatus();
        RestaurantTable newTable = r.getTable();
        if (newTable != null && List.of("PENDING", "CONFIRMED").contains(newStatus.toUpperCase())) {
            validateNoTableConflict(newTable, r.getReservationDate(), r.getReservationTime(), r.getId());
        }

        // Đồng bộ trạng thái bàn nếu bàn cũ thay đổi
        if (oldTable != null && (newTable == null || !oldTable.getId().equals(newTable.getId()))) {
            if (List.of("PENDING", "CONFIRMED").contains(oldStatus)) {
                oldTable.setStatus("AVAILABLE");
                restaurantTableRepository.save(oldTable);
            }
        }
        if (newTable != null) {
            if ("CONFIRMED".equals(newStatus)) {
                newTable.setStatus("RESERVED");
                restaurantTableRepository.save(newTable);
            } else if (List.of("CANCELLED", "COMPLETED", "NO_SHOW").contains(newStatus)) {
                newTable.setStatus("AVAILABLE");
                restaurantTableRepository.save(newTable);
            }
        }

        r.setUpdatedAt(LocalDateTime.now());
        Reservation updated = reservationRepository.save(r);
        ReservationResponse resp = toResponse(updated);
        wsEventService.sendReservationEvent("RESERVATION_UPDATED",
                "Đơn đặt bàn của " + updated.getCustomerName() + " đã được cập nhật",
                resp);
        return resp;
    }

    // ── Cập nhật nhanh trạng thái ─────────────────────────────────
    @Transactional
    public ReservationResponse updateStatus(Long id, ReservationStatusRequest request) {
        Reservation r = reservationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đặt bàn với ID: " + id));

        String newStatus = request.getStatus();
        if ("CONFIRMED".equalsIgnoreCase(newStatus) && r.getTable() != null) {
            RestaurantTable lockedTable = restaurantTableRepository.findByIdWithLock(r.getTable().getId())
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy bàn với ID: " + r.getTable().getId()));
            validateNoTableConflict(lockedTable, r.getReservationDate(), r.getReservationTime(), r.getId());
            r.setTable(lockedTable);
        }
        r.setStatus(newStatus);
        r.setUpdatedAt(LocalDateTime.now());

        // Trích xuất toàn bộ dữ liệu cần thiết TRƯỚC khi gọi @Async
        // (JPA session đóng sau transaction; lazy-load trên async thread sẽ fail)
        String email    = r.getCustomerEmail();
        String name     = r.getCustomerName();
        String tableStr = (r.getTable() != null && r.getTable().getTableNumber() != null)
                ? String.valueOf(r.getTable().getTableNumber()) : null;
        String date     = r.getReservationDate() != null ? r.getReservationDate().toString() : "";
        String time     = r.getReservationTime() != null ? r.getReservationTime().toString() : "";
        int    guests   = r.getNumberOfGuests()  != null ? r.getNumberOfGuests()             : 1;

        // Nếu CONFIRMED → cập nhật bàn sang RESERVED (nếu là lịch hôm nay chưa quá giờ) + gửi mail xác nhận
        if ("CONFIRMED".equals(newStatus)) {
            if (r.getTable() != null && isReservationForTodayActive(r)) {
                RestaurantTable table = r.getTable();
                if ("AVAILABLE".equalsIgnoreCase(table.getStatus())) {
                    table.setStatus("RESERVED");
                    restaurantTableRepository.save(table);
                }
            }
            if (email != null && !email.isBlank()) {
                emailService.sendReservationConfirmed(email, name, tableStr, date, time, guests);
            }
        }

        // Nếu CANCELLED → trả bàn về AVAILABLE + gửi mail từ chối
        if ("CANCELLED".equals(newStatus)) {
            if (r.getTable() != null) {
                RestaurantTable table = r.getTable();
                table.setStatus("AVAILABLE");
                restaurantTableRepository.save(table);
            }
            if (email != null && !email.isBlank()) {
                emailService.sendReservationCancelled(email, name, date, time);
            }
        }

        // Nếu NO_SHOW / COMPLETED => trả bàn về AVAILABLE (không gửi mail)
        if (List.of("NO_SHOW", "COMPLETED").contains(newStatus) && r.getTable() != null) {
            RestaurantTable table = r.getTable();
            table.setStatus("AVAILABLE");
            restaurantTableRepository.save(table);
        }

        Reservation updated = reservationRepository.save(r);
        ReservationResponse resp = toResponse(updated);
        wsEventService.sendReservationEvent("RESERVATION_STATUS_CHANGED",
                "Đơn đặt bàn của " + updated.getCustomerName() + " chuyển sang " + newStatus,
                resp);
        return resp;
    }

    // ── Xoá đặt bàn (admin) ───────────────────────────────────────
    @Transactional
    public void deleteReservation(Long id) {
        Reservation r = reservationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đặt bàn với ID: " + id));
        // Trả bàn về AVAILABLE nếu đang CONFIRMED/PENDING
        if (r.getTable() != null && List.of("PENDING", "CONFIRMED").contains(r.getStatus())) {
            RestaurantTable table = r.getTable();
            table.setStatus("AVAILABLE");
            restaurantTableRepository.save(table);
        }
        reservationRepository.delete(r);
        wsEventService.sendReservationEvent("RESERVATION_DELETED",
                "Đơn đặt bàn #" + id + " của " + r.getCustomerName() + " đã được xóa",
                toResponse(r));
    }

    // ── Gửi event thử nghiệm (để kiểm tra chuông realtime từ server) ──
    public void sendTestNotification() {
        ReservationResponse mock = new ReservationResponse();
        mock.setId(999L);
        mock.setCustomerName("Nguyễn Khách Thử");
        mock.setCustomerPhone("0901234567");
        mock.setNumberOfGuests(4);
        mock.setReservationDate(LocalDate.now());
        mock.setReservationTime(LocalTime.now());
        mock.setStatus("PENDING");
        mock.setNote("Đơn kiểm tra chuông realtime từ máy chủ");
        wsEventService.sendReservationEvent("RESERVATION_CREATED",
                "Khách Nguyễn Khách Thử vừa đặt bàn (4 khách) [TEST]",
                mock);
    }

    // ── Thống kê hôm nay ──────────────────────────────────────────
    public long countTodayReservations() {
        return reservationRepository.countTodayReservations(LocalDate.now());
    }

    // ── Helper: parse + fill entity ───────────────────────────────
    private Reservation buildReservation(Reservation r, ReservationRequest request) {
        r.setCustomerName(request.getCustomerName() != null ? request.getCustomerName().trim() : "");
        r.setCustomerPhone(request.getCustomerPhone() != null ? request.getCustomerPhone().trim() : "");
        r.setCustomerEmail(request.getCustomerEmail() != null && !request.getCustomerEmail().isBlank()
                ? request.getCustomerEmail().trim() : null);
        r.setNumberOfGuests(request.getNumberOfGuests());
        r.setNote(request.getNote() != null && !request.getNote().isBlank() ? request.getNote().trim() : null);

        // Parse date
        r.setReservationDate(LocalDate.parse(request.getReservationDate()));

        // Parse time (HH:mm hoặc HH:mm:ss)
        String timeStr = request.getReservationTime().trim();
        if (timeStr.length() == 5) {
            r.setReservationTime(LocalTime.parse(timeStr, DateTimeFormatter.ofPattern("HH:mm")));
        } else {
            r.setReservationTime(LocalTime.parse(timeStr));
        }

        // Gán bàn (tuỳ chọn) - dùng Pessimistic Write Lock để tránh 2 người đặt trùng 1 bàn cùng lúc
        if (request.getTableId() != null) {
            RestaurantTable table = restaurantTableRepository.findByIdWithLock(request.getTableId())
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy bàn với ID: " + request.getTableId()));
            r.setTable(table);
        } else {
            r.setTable(null);
        }

        // Tự động gắn customerId nếu SĐT trùng khách hàng thành viên hoặc đang đăng nhập tài khoản CUSTOMER
        if (r.getCustomerPhone() != null && !r.getCustomerPhone().isBlank()) {
            customerRepository.findByPhone(r.getCustomerPhone().trim())
                    .map(Customer::getId)
                    .ifPresent(r::setCustomerId);
        }
        if (r.getCustomerId() == null) {
            try {
                var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
                if (auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                        .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {
                    customerRepository.findByUserUsername(auth.getName())
                            .map(Customer::getId)
                            .ifPresent(r::setCustomerId);
                }
            } catch (Exception ignored) {}
        }

        return r;
    }

    private void validateNoTableConflict(RestaurantTable table, LocalDate date, LocalTime time, Long excludeReservationId) {
        if (table == null || date == null || time == null) {
            return;
        }
        List<Reservation> existingList = reservationRepository.findConflictingReservations(table.getId(), date);
        for (Reservation existing : existingList) {
            if (excludeReservationId != null && excludeReservationId.equals(existing.getId())) {
                continue;
            }
            if (existing.getReservationTime() != null) {
                long diffMinutes = Math.abs(Duration.between(existing.getReservationTime(), time).toMinutes());
                if (diffMinutes < 120) {
                    throw new IllegalStateException(
                            "Bàn số " + table.getTableNumber() + " đã có lịch đặt trước vào lúc "
                                    + existing.getReservationTime() + " ngày " + date
                                    + ". Vui lòng chọn bàn hoặc khung giờ khác."
                    );
                }
            }
        }
    }

    private boolean isReservationForTodayActive(Reservation r) {
        if (r == null || r.getReservationDate() == null) {
            return false;
        }
        LocalDate today = LocalDate.now();
        if (!r.getReservationDate().equals(today)) {
            return false;
        }
        if (r.getReservationTime() == null) {
            return true;
        }
        // Giữ trạng thái đặt trước cho đến sau giờ hẹn tối đa 60 phút
        return r.getReservationTime().plusMinutes(60).isAfter(LocalTime.now());
    }
}
