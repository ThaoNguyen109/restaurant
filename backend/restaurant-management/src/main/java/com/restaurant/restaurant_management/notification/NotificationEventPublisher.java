package com.restaurant.restaurant_management.notification;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Publisher (Subject trong Observer Pattern) để các service nghiệp vụ phát sự kiện thông báo.
 */
@Component
@RequiredArgsConstructor
public class NotificationEventPublisher {

    private final ApplicationEventPublisher applicationEventPublisher;

    public void publish(NotificationEvent event) {
        if (event != null) {
            applicationEventPublisher.publishEvent(event);
        }
    }
}
