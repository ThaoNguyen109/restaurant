package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.entity.NotificationPriority;
import com.restaurant.restaurant_management.entity.NotificationType;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Set;

/**
 * Domain Event cho hệ thống thông báo (Observer Pattern + Builder Pattern).
 * Các service nghiệp vụ (OrderService, ReservationService, PaymentService...)
 * chỉ cần publish event này mà không phụ thuộc vào cách lưu trữ hay gửi thông báo.
 */
@Getter
@Builder
public class NotificationEvent {

    private final NotificationType type;
    private final String title;
    private final String message;

    @Builder.Default
    private final NotificationPriority priority = NotificationPriority.NORMAL;

    /**
     * Danh sách role nhận thông báo (VD: "ADMIN", "MANAGER", "WAITER", "KITCHEN", "CASHIER", "ALL")
     */
    private final List<String> targetRoles;

    /**
     * Danh sách userId cụ thể nhận thông báo (VD: tài khoản khách hàng đặt bàn/đặt món)
     */
    private final List<Long> targetUserIds;

    private final String referenceType;
    private final Long referenceId;
    private final String actionUrl;

    /**
     * Các kênh gửi thông báo (mặc định: lưu DB IN_APP + đẩy realtime WEBSOCKET)
     */
    @Builder.Default
    private final Set<NotificationChannel> channels = Set.of(
            NotificationChannel.IN_APP,
            NotificationChannel.WEBSOCKET
    );

    // Tùy chọn cho kênh EMAIL
    private final String emailTo;
    private final List<String> emailRecipients;
    private final String emailSubject;
}
