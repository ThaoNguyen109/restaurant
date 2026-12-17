package com.restaurant.restaurant_management.dto;

import com.restaurant.restaurant_management.entity.Notification;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationResponse {

    private Long id;
    private Long recipientUserId;
    private String recipientUsername;
    private String targetRole;
    private String type;
    private String channel;
    private String priority;
    private String title;
    private String message;
    private String referenceType;
    private Long referenceId;
    private String actionUrl;
    private Boolean isRead;
    private LocalDateTime readAt;
    private LocalDateTime createdAt;

    public static NotificationResponse fromEntity(Notification n) {
        return NotificationResponse.builder()
                .id(n.getId())
                .recipientUserId(n.getRecipientUser() != null ? n.getRecipientUser().getId() : null)
                .recipientUsername(n.getRecipientUser() != null ? n.getRecipientUser().getUsername() : null)
                .targetRole(n.getTargetRole())
                .type(n.getType() != null ? n.getType().name() : null)
                .channel(n.getChannel() != null ? n.getChannel().name() : null)
                .priority(n.getPriority() != null ? n.getPriority().name() : null)
                .title(n.getTitle())
                .message(n.getMessage())
                .referenceType(n.getReferenceType())
                .referenceId(n.getReferenceId())
                .actionUrl(n.getActionUrl())
                .isRead(Boolean.TRUE.equals(n.getIsRead()))
                .readAt(n.getReadAt())
                .createdAt(n.getCreatedAt())
                .build();
    }
}
