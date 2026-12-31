package com.restaurant.restaurant_management.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_logs", indexes = {
        @Index(name = "idx_chat_logs_created_at", columnList = "created_at"),
        @Index(name = "idx_chat_logs_intent", columnList = "intent_category")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "customer_id")
    private Long customerId;

    @Column(name = "client_ip", length = 64)
    private String clientIp;

    @Column(name = "user_message", nullable = false, columnDefinition = "TEXT")
    private String userMessage;

    @Column(name = "bot_reply", columnDefinition = "TEXT")
    private String botReply;

    /**
     * MENU, RESERVATION, PROMOTION, ORDER_STATUS, HANDOFF, GENERAL
     */
    @Column(name = "intent_category", nullable = false, length = 30)
    private String intentCategory;

    @Column(name = "used_gemini", nullable = false)
    private Boolean usedGemini = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (intentCategory == null) intentCategory = "GENERAL";
        if (usedGemini == null) usedGemini = false;
    }
}
