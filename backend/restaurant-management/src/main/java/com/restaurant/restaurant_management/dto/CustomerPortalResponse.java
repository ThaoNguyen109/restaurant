package com.restaurant.restaurant_management.dto;

import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class CustomerPortalResponse {
    private Long id;
    private String name;
    private String phone;
    private String email;
    private LocalDate birthday;
    private String gender;
    private String address;
    private String tier;
    private Integer loyaltyPoints;
    private BigDecimal totalSpent;
    private Integer visitCount;
    private String note;
    private String status;
    private LocalDateTime createdAt;

    // Tài khoản đăng nhập
    private Long userId;
    private String username;
    private String accountStatus;
    private LocalDateTime lastLogin;

    // Tiến độ nâng hạng
    private String nextTier;
    private BigDecimal amountToNextTier;
    private Integer visitsToNextTier;

    // Lịch sử đơn hàng & đặt bàn
    private List<OrderResponse> orders;
    private List<ReservationResponse> reservations;
}
