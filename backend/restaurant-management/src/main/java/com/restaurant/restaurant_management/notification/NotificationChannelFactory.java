package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.NotificationChannel;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Factory Pattern kết hợp Strategy Pattern:
 * Tự động đăng ký và cung cấp NotificationChannelStrategy theo NotificationChannel.
 */
@Component
public class NotificationChannelFactory {

    private final Map<NotificationChannel, NotificationChannelStrategy> strategies =
            new EnumMap<>(NotificationChannel.class);

    public NotificationChannelFactory(List<NotificationChannelStrategy> strategyList) {
        for (NotificationChannelStrategy strategy : strategyList) {
            strategies.put(strategy.getChannel(), strategy);
        }
    }

    public NotificationChannelStrategy getStrategy(NotificationChannel channel) {
        NotificationChannelStrategy strategy = strategies.get(channel);
        if (strategy == null) {
            throw new UnsupportedOperationException("Chưa hỗ trợ kênh thông báo: " + channel);
        }
        return strategy;
    }
}
