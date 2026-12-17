package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Observer Pattern: Lắng nghe NotificationEvent bất đồng bộ,
 * xác định danh sách người nhận và điều phối qua NotificationChannelFactory.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationEventListener {

    private final UserRepository userRepository;
    private final NotificationChannelFactory channelFactory;

    @Async("taskExecutor")
    @EventListener
    @Transactional
    public void handleNotificationEvent(NotificationEvent event) {
        try {
            List<User> recipients = resolveRecipients(event);

            NotificationContext context = NotificationContext.builder()
                    .event(event)
                    .recipients(recipients)
                    .build();

            Set<NotificationChannel> channels = event.getChannels();
            if (channels == null || channels.isEmpty()) {
                channels = Set.of(NotificationChannel.IN_APP, NotificationChannel.WEBSOCKET);
            }

            // Thực thi IN_APP trước để có Notification ID & createdAt cho WEBSOCKET
            if (channels.contains(NotificationChannel.IN_APP)) {
                channelFactory.getStrategy(NotificationChannel.IN_APP).send(context);
            }
            for (NotificationChannel channel : channels) {
                if (channel != NotificationChannel.IN_APP) {
                    channelFactory.getStrategy(channel).send(context);
                }
            }
        } catch (Exception e) {
            log.error("[NOTIFICATION] Lỗi xử lý NotificationEvent (type={}): {}",
                    event.getType(), e.getMessage(), e);
        }
    }

    private List<User> resolveRecipients(NotificationEvent event) {
        Map<Long, User> uniqueUsers = new LinkedHashMap<>();

        if (event.getTargetUserIds() != null && !event.getTargetUserIds().isEmpty()) {
            List<User> specificUsers = userRepository.findAllById(event.getTargetUserIds());
            for (User u : specificUsers) {
                if ("ACTIVE".equalsIgnoreCase(u.getStatus())) {
                    uniqueUsers.put(u.getId(), u);
                }
            }
        }

        if (event.getTargetRoles() != null && !event.getTargetRoles().isEmpty()) {
            boolean isAll = event.getTargetRoles().stream()
                    .anyMatch(r -> "ALL".equalsIgnoreCase(r));
            List<User> roleUsers = isAll
                    ? userRepository.findByStatus("ACTIVE")
                    : userRepository.findByRoleInAndStatus(
                            event.getTargetRoles().stream().map(String::toUpperCase).toList(),
                            "ACTIVE"
                    );
            for (User u : roleUsers) {
                uniqueUsers.put(u.getId(), u);
            }
        }

        return new ArrayList<>(uniqueUsers.values());
    }
}
