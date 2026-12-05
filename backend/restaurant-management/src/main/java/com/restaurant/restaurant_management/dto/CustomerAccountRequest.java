package com.restaurant.restaurant_management.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CustomerAccountRequest {
    private String username;
    private String password;
    private String status; // ACTIVE / LOCKED / INACTIVE
}
