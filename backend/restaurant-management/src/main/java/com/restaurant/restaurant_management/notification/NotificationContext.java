package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.Notification;
import com.restaurant.restaurant_management.entity.User;
import lombok.Builder;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * Ngữ cảnh thực thi được truyền qua các NotificationChannelStrategy.
 */
@Data
@Builder
public class NotificationContext {

    private NotificationEvent event;

    @Builder.Default
    private List<User> recipients = new ArrayList<>();

    @Builder.Default
    private List<Notification> savedNotifications = new ArrayList<>();
}
