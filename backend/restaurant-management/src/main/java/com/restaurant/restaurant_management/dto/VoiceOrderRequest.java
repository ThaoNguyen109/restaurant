package com.restaurant.restaurant_management.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VoiceOrderRequest {

    @NotBlank(message = "Nội dung giọng nói không được để trống")
    private String transcript;
}
