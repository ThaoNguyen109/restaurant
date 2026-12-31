package com.restaurant.restaurant_management.dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RestaurantSettingsDto {
    private String restaurantName;
    private String address;
    private String phone;
    private String openingHours;
    private String specialOffers;
    private String chatbotName;
    private String chatbotTone;
    private String chatbotInstructions;
    private LocalDateTime updatedAt;
}
