package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.BroadcastNotificationRequest;
import com.restaurant.restaurant_management.dto.NotificationResponse;
import com.restaurant.restaurant_management.dto.SendNotificationRequest;
import com.restaurant.restaurant_management.entity.*;
import com.restaurant.restaurant_management.notification.NotificationEvent;
import com.restaurant.restaurant_management.notification.NotificationEventPublisher;
import com.restaurant.restaurant_management.repository.CustomerRepository;
import com.restaurant.restaurant_management.repository.NotificationRepository;
import com.restaurant.restaurant_management.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final NotificationEventPublisher notificationEventPublisher;

    public Page<NotificationResponse> getMyNotifications(String username, boolean unreadOnly, int page, int size) {
        User user = findUserByUsername(username);
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        return notificationRepository
                .findByRecipientUserId(user.getId(), unreadOnly, pageable)
                .map(NotificationResponse::fromEntity);
    }

    public long getUnreadCount(String username) {
        User user = findUserByUsername(username);
        return notificationRepository.countByRecipientUserIdAndIsReadFalse(user.getId());
    }

    @Transactional
    public NotificationResponse markAsRead(Long notificationId, String username) {
        User user = findUserByUsername(username);
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));

        if (notification.getRecipientUser() == null
                || !notification.getRecipientUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập thông báo này");
        }

        if (!Boolean.TRUE.equals(notification.getIsRead())) {
            notification.setIsRead(true);
            notification.setReadAt(LocalDateTime.now());
            notification = notificationRepository.save(notification);
        }

        return NotificationResponse.fromEntity(notification);
    }

    @Transactional
    public int markAllAsRead(String username) {
        User user = findUserByUsername(username);
        return notificationRepository.markAllAsReadByUserId(user.getId(), LocalDateTime.now());
    }

    @Transactional
    public void deleteNotification(Long notificationId, String username) {
        User user = findUserByUsername(username);
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));

        if (notification.getRecipientUser() == null
                || !notification.getRecipientUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa thông báo này");
        }

        notificationRepository.delete(notification);
    }

    public void broadcastSystemNotification(BroadcastNotificationRequest request) {
        NotificationPriority priority = parsePriority(request.getPriority());

        List<String> targetRoles = (request.getTargetRoles() == null || request.getTargetRoles().isEmpty())
                ? List.of("ALL")
                : request.getTargetRoles();

        notificationEventPublisher.publish(
                NotificationEvent.builder()
                        .type(NotificationType.SYSTEM_ALERT)
                        .priority(priority)
                        .title(request.getTitle())
                        .message(request.getMessage())
                        .targetRoles(targetRoles)
                        .referenceType("SYSTEM")
                        .actionUrl(request.getActionUrl())
                        .build()
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> sendCustomNotification(SendNotificationRequest request) {
        Set<NotificationChannel> channels = new LinkedHashSet<>();
        if (request.getChannels() != null) {
            for (String ch : request.getChannels()) {
                if ("IN_APP".equalsIgnoreCase(ch)) {
                    channels.add(NotificationChannel.IN_APP);
                    channels.add(NotificationChannel.WEBSOCKET);
                } else if ("EMAIL".equalsIgnoreCase(ch)) {
                    channels.add(NotificationChannel.EMAIL);
                }
            }
        }
        if (channels.isEmpty()) {
            channels.add(NotificationChannel.IN_APP);
            channels.add(NotificationChannel.WEBSOCKET);
        }

        NotificationPriority priority = parsePriority(request.getPriority());
        String scope = request.getRecipientScope() != null
                ? request.getRecipientScope().toUpperCase()
                : "ALL_CUSTOMERS";

        Set<Long> targetUserIds = new LinkedHashSet<>();
        Set<String> emailRecipients = new LinkedHashSet<>();
        List<String> targetRoles = new ArrayList<>();

        if (request.getCustomEmail() != null && !request.getCustomEmail().isBlank()) {
            emailRecipients.add(request.getCustomEmail().trim());
        }

        if ("ROLE".equals(scope)) {
            targetRoles = (request.getTargetRoles() == null || request.getTargetRoles().isEmpty())
                    ? List.of("CUSTOMER")
                    : request.getTargetRoles();
        } else {
            List<Customer> customers = switch (scope) {
                case "SPECIFIC_CUSTOMERS" -> (request.getCustomerIds() != null && !request.getCustomerIds().isEmpty())
                        ? customerRepository.findAllById(request.getCustomerIds())
                        : List.of();
                case "CUSTOMER_TIER" -> (request.getCustomerTier() != null && !request.getCustomerTier().isBlank())
                        ? customerRepository.findByTier(request.getCustomerTier().toUpperCase())
                        : List.of();
                default -> customerRepository.findByStatus("ACTIVE");
            };

            for (Customer c : customers) {
                if (!"ACTIVE".equalsIgnoreCase(c.getStatus())) continue;
                if (c.getUser() != null && c.getUser().getId() != null) {
                    targetUserIds.add(c.getUser().getId());
                }
                if (c.getEmail() != null && !c.getEmail().isBlank()) {
                    emailRecipients.add(c.getEmail().trim());
                }
            }
        }

        String actionUrl = (request.getActionUrl() != null && !request.getActionUrl().isBlank())
                ? request.getActionUrl().trim()
                : "/customer/profile";

        notificationEventPublisher.publish(
                NotificationEvent.builder()
                        .type(NotificationType.SYSTEM_ALERT)
                        .priority(priority)
                        .title(request.getTitle().trim())
                        .message(request.getMessage().trim())
                        .targetRoles(targetRoles)
                        .targetUserIds(new ArrayList<>(targetUserIds))
                        .emailRecipients(new ArrayList<>(emailRecipients))
                        .referenceType("SYSTEM")
                        .actionUrl(actionUrl)
                        .channels(channels)
                        .build()
        );

        int inAppCount = channels.contains(NotificationChannel.IN_APP)
                ? (!targetRoles.isEmpty() ? -1 : targetUserIds.size())
                : 0;
        int emailCount = channels.contains(NotificationChannel.EMAIL) ? emailRecipients.size() : 0;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "Đã tiếp nhận yêu cầu gửi thông báo");
        result.put("inAppTargetCount", inAppCount);
        result.put("emailTargetCount", emailCount);
        return result;
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> getAllNotificationsForManagement(
            String type, String channel, String keyword, int page, int size) {
        NotificationType typeEnum = null;
        if (type != null && !type.isBlank()) {
            try { typeEnum = NotificationType.valueOf(type.toUpperCase()); } catch (IllegalArgumentException ignored) {}
        }
        NotificationChannel channelEnum = null;
        if (channel != null && !channel.isBlank()) {
            try { channelEnum = NotificationChannel.valueOf(channel.toUpperCase()); } catch (IllegalArgumentException ignored) {}
        }
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        return notificationRepository
                .searchAllNotifications(typeEnum, channelEnum, keyword, pageable)
                .map(NotificationResponse::fromEntity);
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getManagementStats() {
        long total = notificationRepository.count();
        long unread = notificationRepository.countByIsReadFalse();
        long read = Math.max(0, total - unread);
        long customerNotifs = notificationRepository.countByTargetRole("CUSTOMER");
        long receptionistNotifs = notificationRepository.countByTargetRole("RECEPTIONIST");

        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("total", total);
        stats.put("unread", unread);
        stats.put("read", read);
        stats.put("customerNotifs", customerNotifs);
        stats.put("receptionistNotifs", receptionistNotifs);
        return stats;
    }

    @Transactional
    public void deleteNotificationAsManager(Long notificationId) {
        if (!notificationRepository.existsById(notificationId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo");
        }
        notificationRepository.deleteById(notificationId);
    }

    private NotificationPriority parsePriority(String priorityStr) {
        if (priorityStr != null && !priorityStr.isBlank()) {
            try {
                return NotificationPriority.valueOf(priorityStr.toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }
        return NotificationPriority.NORMAL;
    }

    private User findUserByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }
}
