package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.dto.NotificationResponse;
import com.restaurant.restaurant_management.entity.Notification;
import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.service.WebSocketEventService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Strategy đẩy thông báo realtime qua WebSocket STOMP (/topic/notifications).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketNotificationStrategy implements NotificationChannelStrategy {

    private final WebSocketEventService webSocketEventService;

    @Override
    public NotificationChannel getChannel() {
        return NotificationChannel.WEBSOCKET;
    }

    @Override
    public void send(NotificationContext context) {
        NotificationEvent event = context.getEvent();
        List<Notification> saved = context.getSavedNotifications();

        if (saved != null && !saved.isEmpty()) {
            for (Notification n : saved) {
                webSocketEventService.sendNotificationEvent(
                        event.getType().name(),
                        event.getMessage(),
                        NotificationResponse.fromEntity(n)
                );
            }
            return;
        }

        // Fallback nếu không chạy kênh IN_APP trước đó
        NotificationResponse payload = NotificationResponse.builder()
                .type(event.getType().name())
                .channel(NotificationChannel.WEBSOCKET.name())
                .priority(event.getPriority() != null ? event.getPriority().name() : "NORMAL")
                .title(event.getTitle())
                .message(event.getMessage())
                .referenceType(event.getReferenceType())
                .referenceId(event.getReferenceId())
                .actionUrl(event.getActionUrl())
                .isRead(false)
                .build();

        webSocketEventService.sendNotificationEvent(
                event.getType().name(),
                event.getMessage(),
                payload
        );
    }
}
