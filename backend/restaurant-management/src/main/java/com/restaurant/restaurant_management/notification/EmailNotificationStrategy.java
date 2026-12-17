package com.restaurant.restaurant_management.notification;

import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Strategy gửi thông báo qua Email (hỗ trợ 1 hoặc nhiều người nhận).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailNotificationStrategy implements NotificationChannelStrategy {

    private final EmailService emailService;

    @Override
    public NotificationChannel getChannel() {
        return NotificationChannel.EMAIL;
    }

    @Override
    public void send(NotificationContext context) {
        NotificationEvent event = context.getEvent();
        Set<String> emails = new LinkedHashSet<>();

        if (event.getEmailTo() != null && !event.getEmailTo().isBlank()) {
            emails.add(event.getEmailTo().trim());
        }
        if (event.getEmailRecipients() != null) {
            for (String email : event.getEmailRecipients()) {
                if (email != null && !email.isBlank()) {
                    emails.add(email.trim());
                }
            }
        }
        if (emails.isEmpty() && context.getRecipients() != null) {
            for (User u : context.getRecipients()) {
                if (u.getEmail() != null && !u.getEmail().isBlank()) {
                    emails.add(u.getEmail().trim());
                }
            }
        }

        if (emails.isEmpty()) {
            log.debug("[NOTIFICATION] Bỏ qua kênh EMAIL vì không có địa chỉ email người nhận");
            return;
        }

        String subject = (event.getEmailSubject() != null && !event.getEmailSubject().isBlank())
                ? event.getEmailSubject()
                : event.getTitle();

        for (String to : emails) {
            emailService.sendNotificationHtmlEmail(to, subject, event.getMessage());
        }
        log.info("[NOTIFICATION] Đã gửi EMAIL tới {} người nhận (type={})", emails.size(), event.getType());
    }
}
