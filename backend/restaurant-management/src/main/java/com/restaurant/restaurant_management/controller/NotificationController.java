package com.restaurant.restaurant_management.controller;

import com.restaurant.restaurant_management.dto.BroadcastNotificationRequest;
import com.restaurant.restaurant_management.dto.NotificationResponse;
import com.restaurant.restaurant_management.dto.SendNotificationRequest;
import com.restaurant.restaurant_management.service.NotificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<Page<NotificationResponse>> getMyNotifications(
            Authentication authentication,
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                notificationService.getMyNotifications(authentication.getName(), unreadOnly, page, size)
        );
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(Authentication authentication) {
        long count = notificationService.getUnreadCount(authentication.getName());
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<NotificationResponse> markAsRead(
            @PathVariable Long id,
            Authentication authentication) {
        return ResponseEntity.ok(notificationService.markAsRead(id, authentication.getName()));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Map<String, Integer>> markAllAsRead(Authentication authentication) {
        int updated = notificationService.markAllAsRead(authentication.getName());
        return ResponseEntity.ok(Map.of("updatedCount", updated));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteNotification(
            @PathVariable Long id,
            Authentication authentication) {
        notificationService.deleteNotification(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/broadcast")
    public ResponseEntity<Map<String, String>> broadcast(
            @Valid @RequestBody BroadcastNotificationRequest request) {
        notificationService.broadcastSystemNotification(request);
        return ResponseEntity.accepted().body(Map.of("message", "Đã gửi thông báo hệ thống"));
    }

    @PostMapping("/send")
    public ResponseEntity<Map<String, Object>> sendCustomNotification(
            @Valid @RequestBody SendNotificationRequest request) {
        return ResponseEntity.accepted().body(notificationService.sendCustomNotification(request));
    }

    @GetMapping("/manage")
    public ResponseEntity<Page<NotificationResponse>> getAllForManagement(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                notificationService.getAllNotificationsForManagement(type, channel, keyword, page, size)
        );
    }

    @GetMapping("/manage/stats")
    public ResponseEntity<Map<String, Long>> getManagementStats() {
        return ResponseEntity.ok(notificationService.getManagementStats());
    }

    @DeleteMapping("/manage/{id}")
    public ResponseEntity<Void> deleteAsManager(@PathVariable Long id) {
        notificationService.deleteNotificationAsManager(id);
        return ResponseEntity.noContent().build();
    }
}
