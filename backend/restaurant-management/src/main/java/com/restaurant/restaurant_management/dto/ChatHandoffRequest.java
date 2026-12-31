package com.restaurant.restaurant_management.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatHandoffRequest {

    private String customerName;
    private String customerPhone;

    @NotBlank(message = "Nội dung yêu cầu hỗ trợ không được để trống")
    private String summary;
}
