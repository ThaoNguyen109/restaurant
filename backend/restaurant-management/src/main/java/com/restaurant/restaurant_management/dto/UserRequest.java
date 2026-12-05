package com.restaurant.restaurant_management.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserRequest {

    private String username;

    private String password;

    private String fullName;

    private String email;

    private String phone;

    private String avatar;

    private String role; // ADMIN, MANAGER, CHEF, WAITER, CASHIER, RECEPTIONIST, STAFF

    private String status; // ACTIVE, INACTIVE, LOCKED
}
