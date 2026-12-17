package com.restaurant.restaurant_management.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class BroadcastNotificationRequest {

    @NotBlank(message = "Tiêu đề thông báo không được để trống")
    private String title;

    @NotBlank(message = "Nội dung thông báo không được để trống")
    private String message;

    /**
     * Danh sách role nhận thông báo (VD: ["ALL"] hoặc ["WAITER", "KITCHEN", "CASHIER"])
     */
    private List<String> targetRoles;

    /**
     * LOW, NORMAL, HIGH, URGENT
     */
    private String priority = "NORMAL";

    private String actionUrl;
}
