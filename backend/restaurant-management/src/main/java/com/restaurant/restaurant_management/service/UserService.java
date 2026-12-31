package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.ResetPasswordRequest;
import com.restaurant.restaurant_management.dto.UserRequest;
import com.restaurant.restaurant_management.dto.UserResponse;
import com.restaurant.restaurant_management.dto.UserStatsResponse;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private static final Set<String> VALID_ROLES = Set.of(
            "ADMIN", "MANAGER", "CHEF", "WAITER", "CASHIER", "RECEPTIONIST", "STAFF", "CUSTOMER"
    );

    private static final Set<String> VALID_STATUSES = Set.of(
            "ACTIVE", "INACTIVE", "LOCKED"
    );

    @Transactional(readOnly = true)
    public Page<UserResponse> searchUsers(String keyword, String role, String status, String group, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        String normalizedGroup = (group != null && !group.isBlank()) ? group.trim().toUpperCase() : null;
        return userRepository.searchUsers(keyword, role, status, normalizedGroup, pageable)
                .map(UserResponse::from);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers(String keyword, String role, String status, String group) {
        String normalizedGroup = (group != null && !group.isBlank()) ? group.trim().toUpperCase() : null;
        return userRepository.searchUsersAll(keyword, role, status, normalizedGroup)
                .stream()
                .map(UserResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        User user = findUserById(id);
        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public UserStatsResponse getUserStats(String group) {
        String normalizedGroup = (group != null && !group.isBlank()) ? group.trim().toUpperCase() : null;
        long total;
        long active;
        long inactive;
        long locked;

        if ("CUSTOMER".equals(normalizedGroup)) {
            total = userRepository.countByRole("CUSTOMER");
            active = userRepository.countByStatusAndRole("ACTIVE", "CUSTOMER");
            inactive = userRepository.countByStatusAndRole("INACTIVE", "CUSTOMER");
            locked = userRepository.countByStatusAndRole("LOCKED", "CUSTOMER");
        } else if ("STAFF".equals(normalizedGroup)) {
            total = userRepository.countByRoleNot("CUSTOMER");
            active = userRepository.countByStatusAndRoleNot("ACTIVE", "CUSTOMER");
            inactive = userRepository.countByStatusAndRoleNot("INACTIVE", "CUSTOMER");
            locked = userRepository.countByStatusAndRoleNot("LOCKED", "CUSTOMER");
        } else {
            total = userRepository.count();
            active = userRepository.countByStatus("ACTIVE");
            inactive = userRepository.countByStatus("INACTIVE");
            locked = userRepository.countByStatus("LOCKED");
        }

        Map<String, Long> countByRole = new LinkedHashMap<>();
        for (String r : List.of("ADMIN", "MANAGER", "CHEF", "WAITER", "CASHIER", "RECEPTIONIST", "STAFF", "CUSTOMER")) {
            countByRole.put(r, userRepository.countByRole(r));
        }

        return new UserStatsResponse(total, active, inactive, locked, countByRole);
    }

    public UserResponse createUser(UserRequest req) {
        if (req.getUsername() == null || req.getUsername().trim().length() < 3) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên đăng nhập phải có ít nhất 3 ký tự");
        }

        String username = req.getUsername().trim().toLowerCase();
        if (userRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập '" + username + "' đã tồn tại");
        }

        if (req.getPassword() == null || req.getPassword().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
        }

        if (req.getFullName() == null || req.getFullName().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ và tên không được để trống");
        }

        if (req.getEmail() != null && !req.getEmail().trim().isEmpty()) {
            String email = req.getEmail().trim().toLowerCase();
            if (userRepository.existsByEmail(email)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email '" + email + "' đã tồn tại");
            }
        }

        if (req.getPhone() != null && !req.getPhone().trim().isEmpty()) {
            String phone = req.getPhone().trim();
            if (userRepository.existsByPhone(phone)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại '" + phone + "' đã tồn tại");
            }
        }

        String role = (req.getRole() != null && !req.getRole().trim().isEmpty())
                ? req.getRole().trim().toUpperCase()
                : "STAFF";
        if (!VALID_ROLES.contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò '" + role + "' không hợp lệ");
        }

        String status = (req.getStatus() != null && !req.getStatus().trim().isEmpty())
                ? req.getStatus().trim().toUpperCase()
                : "ACTIVE";
        if (!VALID_STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái '" + status + "' không hợp lệ");
        }

        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setFullName(req.getFullName().trim());
        user.setEmail(req.getEmail() != null && !req.getEmail().trim().isEmpty() ? req.getEmail().trim().toLowerCase() : null);
        user.setPhone(req.getPhone() != null && !req.getPhone().trim().isEmpty() ? req.getPhone().trim() : null);
        user.setAvatar(req.getAvatar());
        user.setRole(role);
        user.setStatus(status);
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());

        User saved = userRepository.save(user);
        return UserResponse.from(saved);
    }

    public UserResponse updateUser(Long id, UserRequest req) {
        User user = findUserById(id);

        if (req.getFullName() != null && !req.getFullName().trim().isEmpty()) {
            user.setFullName(req.getFullName().trim());
        }

        if (req.getEmail() != null && !req.getEmail().trim().isEmpty()) {
            String email = req.getEmail().trim().toLowerCase();
            userRepository.findByEmail(email).ifPresent(existing -> {
                if (!existing.getId().equals(id)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Email '" + email + "' đã tồn tại");
                }
            });
            user.setEmail(email);
        } else if (req.getEmail() != null && req.getEmail().trim().isEmpty()) {
            user.setEmail(null);
        }

        if (req.getPhone() != null && !req.getPhone().trim().isEmpty()) {
            String phone = req.getPhone().trim();
            userRepository.findByPhone(phone).ifPresent(existing -> {
                if (!existing.getId().equals(id)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại '" + phone + "' đã tồn tại");
                }
            });
            user.setPhone(phone);
        } else if (req.getPhone() != null && req.getPhone().trim().isEmpty()) {
            user.setPhone(null);
        }

        if (req.getRole() != null && !req.getRole().trim().isEmpty()) {
            String role = req.getRole().trim().toUpperCase();
            if (!VALID_ROLES.contains(role)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò '" + role + "' không hợp lệ");
            }
            // Không cho hạ role của tài khoản admin nếu chỉ còn duy nhất 1 admin
            if ("ADMIN".equalsIgnoreCase(user.getRole()) && !role.equals("ADMIN")) {
                long adminCount = userRepository.countByRole("ADMIN");
                if (adminCount <= 1) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể đổi vai trò của Quản trị viên duy nhất trong hệ thống");
                }
            }
            user.setRole(role);
        }

        if (req.getStatus() != null && !req.getStatus().trim().isEmpty()) {
            String status = req.getStatus().trim().toUpperCase();
            if (!VALID_STATUSES.contains(status)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái '" + status + "' không hợp lệ");
            }
            if ("ADMIN".equalsIgnoreCase(user.getRole()) && !"ACTIVE".equals(status)) {
                long activeAdminCount = userRepository.findAll().stream()
                        .filter(u -> "ADMIN".equalsIgnoreCase(u.getRole()) && "ACTIVE".equalsIgnoreCase(u.getStatus()))
                        .count();
                if (activeAdminCount <= 1) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể vô hiệu hóa Quản trị viên hoạt động duy nhất");
                }
            }
            user.setStatus(status);
        }

        if (req.getAvatar() != null) {
            user.setAvatar(req.getAvatar());
        }

        // Tùy chọn đổi mật khẩu nếu có gửi kèm trong form sửa
        if (req.getPassword() != null && !req.getPassword().trim().isEmpty()) {
            if (req.getPassword().trim().length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
            }
            user.setPassword(passwordEncoder.encode(req.getPassword().trim()));
        }

        user.setUpdatedAt(LocalDateTime.now());
        User updated = userRepository.save(user);
        return UserResponse.from(updated);
    }

    public UserResponse updateStatus(Long id, String status, String currentUsername) {
        User user = findUserById(id);

        if (status == null || !VALID_STATUSES.contains(status.trim().toUpperCase())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ: " + status);
        }

        String targetStatus = status.trim().toUpperCase();

        if (user.getUsername().equalsIgnoreCase(currentUsername) && !"ACTIVE".equals(targetStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể khóa hoặc hủy kích hoạt tài khoản của chính mình");
        }

        if ("ADMIN".equalsIgnoreCase(user.getRole()) && !"ACTIVE".equals(targetStatus)) {
            long activeAdminCount = userRepository.findAll().stream()
                    .filter(u -> "ADMIN".equalsIgnoreCase(u.getRole()) && "ACTIVE".equalsIgnoreCase(u.getStatus()))
                    .count();
            if (activeAdminCount <= 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể vô hiệu hóa Quản trị viên hoạt động duy nhất");
            }
        }

        user.setStatus(targetStatus);
        user.setUpdatedAt(LocalDateTime.now());
        return UserResponse.from(userRepository.save(user));
    }

    public void resetPassword(Long id, ResetPasswordRequest req) {
        User user = findUserById(id);

        if (req.getNewPassword() == null || req.getNewPassword().trim().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }

        user.setPassword(passwordEncoder.encode(req.getNewPassword().trim()));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    public void deleteUser(Long id, String currentUsername) {
        User user = findUserById(id);

        if (user.getUsername().equalsIgnoreCase(currentUsername)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể xóa tài khoản của chính mình");
        }

        if ("admin".equalsIgnoreCase(user.getUsername())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể xóa tài khoản Quản trị viên gốc (admin)");
        }

        if ("ADMIN".equalsIgnoreCase(user.getRole())) {
            long adminCount = userRepository.countByRole("ADMIN");
            if (adminCount <= 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể xóa Quản trị viên duy nhất trong hệ thống");
            }
        }

        userRepository.delete(user);
    }

    private User findUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng với ID: " + id));
    }
}
