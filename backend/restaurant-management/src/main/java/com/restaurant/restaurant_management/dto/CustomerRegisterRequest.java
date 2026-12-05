package com.restaurant.restaurant_management.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class CustomerRegisterRequest {
    private String name;
    private String phone;
    private String email;
    private String username;
    private String password;
    private LocalDate birthday;
    private String gender;
    private String address;
}
