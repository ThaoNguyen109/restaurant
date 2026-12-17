package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.NotificationChannel;

/**
 * Strategy Pattern: Interface định nghĩa chiến lược gửi thông báo theo từng kênh.
 */
public interface NotificationChannelStrategy {

    NotificationChannel getChannel();

    void send(NotificationContext context);
}
