package com.restaurant.restaurant_management.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class SendNotificationRequest {

    @NotBlank(message = "Tiêu đề thông báo không được để trống")
    private String title;

    @NotBlank(message = "Nội dung thông báo không được để trống")
    private String message;

    /**
     * Kênh gửi: ["IN_APP"], ["EMAIL"], hoặc ["IN_APP", "EMAIL"]
     */
    private List<String> channels;

    /**
     * Mức độ: LOW, NORMAL, HIGH, URGENT
     */
    private String priority = "NORMAL";

    /**
     * Phạm vi người nhận:
     * - SPECIFIC_CUSTOMERS: danh sách customerIds
     * - CUSTOMER_TIER: hạng thành viên (BRONZE, SILVER, GOLD, VIP)
     * - ALL_CUSTOMERS: toàn bộ khách hàng
     * - ROLE: theo vai trò (targetRoles)
     */
    private String recipientScope = "ALL_CUSTOMERS";

    private List<Long> customerIds;

    private String customerTier;

    private List<String> targetRoles;

    /**
     * Email nhập tay (tùy chọn cho khách chưa lưu hồ sơ)
     */
    private String customEmail;

    private String actionUrl;
}
