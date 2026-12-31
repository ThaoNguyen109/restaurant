package com.restaurant.restaurant_management.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "restaurant_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RestaurantSettings {

    @Id
    private Long id;

    @Column(name = "restaurant_name", nullable = false)
    private String restaurantName;

    @Column(length = 500)
    private String address;

    @Column(length = 50)
    private String phone;

    @Column(name = "opening_hours")
    private String openingHours;

    @Column(name = "special_offers", columnDefinition = "TEXT")
    private String specialOffers;

    @Column(name = "chatbot_name", length = 120)
    private String chatbotName;

    @Column(name = "chatbot_tone")
    private String chatbotTone;

    @Column(name = "chatbot_instructions", columnDefinition = "TEXT")
    private String chatbotInstructions;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    public void onSave() {
        if (this.id == null) {
            this.id = 1L;
        }
        this.updatedAt = LocalDateTime.now();
    }
}
