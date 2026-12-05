package com.restaurant.restaurant_management.controller;

import com.restaurant.restaurant_management.dto.CustomerPortalResponse;
import com.restaurant.restaurant_management.dto.CustomerRequest;
import com.restaurant.restaurant_management.service.CustomerPortalService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/customer-portal")
@RequiredArgsConstructor
public class CustomerPortalController {

    private final CustomerPortalService customerPortalService;

    @GetMapping("/me")
    public ResponseEntity<CustomerPortalResponse> getMyProfile(Authentication authentication) {
        return ResponseEntity.ok(customerPortalService.getMyProfile(authentication.getName()));
    }

    @PutMapping("/me")
    public ResponseEntity<CustomerPortalResponse> updateMyProfile(
            Authentication authentication,
            @RequestBody CustomerRequest request
    ) {
        return ResponseEntity.ok(customerPortalService.updateMyProfile(authentication.getName(), request));
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, String>> changeMyPassword(
            Authentication authentication,
            @RequestBody Map<String, String> body
    ) {
        customerPortalService.changeMyPassword(
                authentication.getName(),
                body.get("currentPassword"),
                body.get("newPassword")
        );
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công"));
    }
}
