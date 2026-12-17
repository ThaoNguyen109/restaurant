package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.Notification;
import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.entity.NotificationPriority;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Strategy lưu thông báo vào bảng notifications (IN_APP).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InAppNotificationStrategy implements NotificationChannelStrategy {

    private final NotificationRepository notificationRepository;

    @Override
    public NotificationChannel getChannel() {
        return NotificationChannel.IN_APP;
    }

    @Override
    public void send(NotificationContext context) {
        NotificationEvent event = context.getEvent();
        List<User> recipients = context.getRecipients();

        if (recipients == null || recipients.isEmpty()) {
            log.debug("[NOTIFICATION] Không có người nhận cho sự kiện {}", event.getType());
            return;
        }

        List<Notification> toSave = new ArrayList<>();
        for (User user : recipients) {
            Notification notification = Notification.builder()
                    .recipientUser(user)
                    .targetRole(user.getRole())
                    .type(event.getType())
                    .channel(NotificationChannel.IN_APP)
                    .priority(event.getPriority() != null ? event.getPriority() : NotificationPriority.NORMAL)
                    .title(event.getTitle())
                    .message(event.getMessage())
                    .referenceType(event.getReferenceType())
                    .referenceId(event.getReferenceId())
                    .actionUrl(event.getActionUrl())
                    .isRead(false)
                    .build();
            toSave.add(notification);
        }

        List<Notification> saved = notificationRepository.saveAll(toSave);
        context.setSavedNotifications(saved);
        log.info("[NOTIFICATION] Đã lưu {} thông báo IN_APP (type={})", saved.size(), event.getType());
    }
}
