package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.AuthRequest;
import com.restaurant.restaurant_management.dto.AuthResponse;
import com.restaurant.restaurant_management.dto.CustomerRegisterRequest;
import com.restaurant.restaurant_management.entity.Customer;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.CustomerRepository;
import com.restaurant.restaurant_management.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class AuthService {
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthResponse login(AuthRequest request) {
        String identifier = request.getUsername() != null ? request.getUsername().trim() : "";
        if (identifier.isEmpty() || request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập tên đăng nhập và mật khẩu");
        }

        Optional<User> userOpt = userRepository.findByUsername(identifier.toLowerCase());
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByUsername(identifier);
        }
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByPhone(identifier);
        }
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByEmail(identifier.toLowerCase());
        }
        if (userOpt.isEmpty()) {
            throw new IllegalArgumentException("Tên đăng nhập hoặc mật khẩu không đúng");
        }

        User user = userOpt.get();
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Tên đăng nhập hoặc mật khẩu không đúng");
        }

        if ("LOCKED".equalsIgnoreCase(user.getStatus())) {
            throw new IllegalArgumentException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }
        if ("INACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new IllegalArgumentException("Tài khoản của bạn hiện đang tạm ngừng hoạt động.");
        }

        user.setLastLogin(LocalDateTime.now());
        userRepository.save(user);

        Long customerId = null;
        if ("CUSTOMER".equalsIgnoreCase(user.getRole())) {
            customerId = customerRepository.findByUserId(user.getId())
                    .map(Customer::getId)
                    .orElse(null);
        }

        String token = jwtService.generateToken(user.getUsername(), user.getRole());
        return new AuthResponse(token, user.getUsername(), user.getRole(), user.getFullName(), customerId);
    }

    public AuthResponse registerCustomer(CustomerRegisterRequest req) {
        if (req.getName() == null || req.getName().trim().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập họ và tên");
        }
        if (req.getPhone() == null || req.getPhone().trim().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập số điện thoại");
        }
        if (req.getPassword() == null || req.getPassword().length() < 6) {
            throw new IllegalArgumentException("Mật khẩu phải có ít nhất 6 ký tự");
        }

        String phone = req.getPhone().trim();
        String name = req.getName().trim();
        String email = (req.getEmail() != null && !req.getEmail().isBlank())
                ? req.getEmail().trim().toLowerCase()
                : null;
        String username = (req.getUsername() != null && !req.getUsername().isBlank())
                ? req.getUsername().trim().toLowerCase()
                : phone;

        if (username.length() < 3) {
            throw new IllegalArgumentException("Tên đăng nhập phải có ít nhất 3 ký tự");
        }
        if (userRepository.existsByUsername(username)) {
            throw new IllegalArgumentException("Tên đăng nhập '" + username + "' đã tồn tại");
        }
        if (email != null && userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email '" + email + "' đã được đăng ký");
        }

        Optional<Customer> existingByPhone = customerRepository.findByPhone(phone);
        if (existingByPhone.isPresent() && existingByPhone.get().getUser() != null) {
            throw new IllegalArgumentException("Số điện thoại này đã có tài khoản. Vui lòng đăng nhập.");
        }

        if (email != null) {
            Optional<Customer> existingByEmail = customerRepository.findByEmail(email);
            if (existingByEmail.isPresent() &&
                    (existingByPhone.isEmpty() || !existingByEmail.get().getId().equals(existingByPhone.get().getId()))) {
                throw new IllegalArgumentException("Email '" + email + "' đã thuộc về một khách hàng khác");
            }
        }

        if (userRepository.existsByPhone(phone)) {
            throw new IllegalArgumentException("Số điện thoại '" + phone + "' đã được sử dụng bởi tài khoản khác");
        }

        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setFullName(name);
        user.setEmail(email);
        user.setPhone(phone);
        user.setRole("CUSTOMER");
        user.setStatus("ACTIVE");
        user.setLastLogin(LocalDateTime.now());
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());
        User savedUser = userRepository.save(user);

        // Nếu khách đã từng ăn tại quán (có hồ sơ khách hàng theo SĐT) -> liên kết giữ nguyên điểm & lịch sử!
        Customer customer = existingByPhone.orElseGet(Customer::new);
        if (customer.getId() == null) {
            customer.setName(name);
            customer.setPhone(phone);
            customer.setEmail(email);
            customer.setBirthday(req.getBirthday());
            customer.setGender(req.getGender() != null && !req.getGender().isBlank() ? req.getGender() : "OTHER");
            customer.setAddress(req.getAddress());
            customer.setTier("BRONZE");
            customer.setLoyaltyPoints(0);
            customer.setStatus("ACTIVE");
        } else {
            // Giữ lại hạng thẻ, điểm tích lũy, tổng chi tiêu; bổ sung thông tin còn thiếu
            if (customer.getName() == null || customer.getName().isBlank()) customer.setName(name);
            if (email != null && (customer.getEmail() == null || customer.getEmail().isBlank())) customer.setEmail(email);
            if (req.getBirthday() != null && customer.getBirthday() == null) customer.setBirthday(req.getBirthday());
            if (req.getGender() != null && !req.getGender().isBlank() && customer.getGender() == null) customer.setGender(req.getGender());
            if (req.getAddress() != null && !req.getAddress().isBlank() && customer.getAddress() == null) customer.setAddress(req.getAddress());
        }
        customer.setUser(savedUser);
        Customer savedCustomer = customerRepository.save(customer);

        String token = jwtService.generateToken(savedUser.getUsername(), savedUser.getRole());
        return new AuthResponse(token, savedUser.getUsername(), savedUser.getRole(), savedCustomer.getName(), savedCustomer.getId());
    }
}
