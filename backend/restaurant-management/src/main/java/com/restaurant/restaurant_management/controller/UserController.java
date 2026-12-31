package com.restaurant.restaurant_management.controller;

import com.restaurant.restaurant_management.dto.ResetPasswordRequest;
import com.restaurant.restaurant_management.dto.UserRequest;
import com.restaurant.restaurant_management.dto.UserResponse;
import com.restaurant.restaurant_management.dto.UserStatsResponse;
import com.restaurant.restaurant_management.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    /**
     * Danh sách người dùng phân trang & tìm kiếm theo từ khóa, role, status
     */
    @GetMapping
    public ResponseEntity<Page<UserResponse>> getUsers(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String group,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(userService.searchUsers(keyword, role, status, group, page, size));
    }

    /**
     * Lấy toàn bộ danh sách người dùng (không phân trang)
     */
    @GetMapping("/all")
    public ResponseEntity<List<UserResponse>> getAllUsers(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String group
    ) {
        return ResponseEntity.ok(userService.getAllUsers(keyword, role, status, group));
    }

    /**
     * Thống kê tổng quan tài khoản người dùng
     */
    @GetMapping("/stats")
    public ResponseEntity<UserStatsResponse> getStats(
            @RequestParam(required = false) String group
    ) {
        return ResponseEntity.ok(userService.getUserStats(group));
    }

    /**
     * Lấy chi tiết thông tin 1 người dùng theo ID
     */
    @GetMapping("/{id}")
    public ResponseEntity<UserResponse> getUserById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.getUserById(id));
    }

    /**
     * Tạo tài khoản người dùng mới
     */
    @PostMapping
    public ResponseEntity<UserResponse> createUser(@RequestBody UserRequest request) {
        UserResponse created = userService.createUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /**
     * Cập nhật thông tin tài khoản người dùng
     */
    @PutMapping("/{id}")
    public ResponseEntity<UserResponse> updateUser(
            @PathVariable Long id,
            @RequestBody UserRequest request
    ) {
        return ResponseEntity.ok(userService.updateUser(id, request));
    }

    /**
     * Cập nhật trạng thái (ACTIVE, INACTIVE, LOCKED)
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<UserResponse> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication
    ) {
        String status = body.get("status");
        String currentUsername = authentication != null ? authentication.getName() : "";
        return ResponseEntity.ok(userService.updateStatus(id, status, currentUsername));
    }

    /**
     * Đặt lại mật khẩu (reset password)
     */
    @PatchMapping("/{id}/password")
    public ResponseEntity<Map<String, String>> resetPassword(
            @PathVariable Long id,
            @RequestBody ResetPasswordRequest request
    ) {
        userService.resetPassword(id, request);
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công"));
    }

    /**
     * Xóa tài khoản người dùng
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteUser(
            @PathVariable Long id,
            Authentication authentication
    ) {
        String currentUsername = authentication != null ? authentication.getName() : "";
        userService.deleteUser(id, currentUsername);
        return ResponseEntity.ok(Map.of("message", "Đã xóa tài khoản thành công"));
    }
}
