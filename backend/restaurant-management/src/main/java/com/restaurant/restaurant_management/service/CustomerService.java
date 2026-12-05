package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.*;
import com.restaurant.restaurant_management.entity.Customer;
import com.restaurant.restaurant_management.entity.Order;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional
public class CustomerService {

    private static final Set<String> VALID_ACCOUNT_STATUSES = Set.of("ACTIVE", "INACTIVE", "LOCKED");

    private final CustomerRepository customerRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public CustomerService(CustomerRepository customerRepository,
                           OrderRepository orderRepository,
                           UserRepository userRepository,
                           PasswordEncoder passwordEncoder) {
        this.customerRepository = customerRepository;
        this.orderRepository    = orderRepository;
        this.userRepository     = userRepository;
        this.passwordEncoder    = passwordEncoder;
    }

    // ── CRUD ───────────────────────────────────────────────────────

    public CustomerResponse createCustomer(CustomerRequest req) {
        // Kiểm tra trùng SĐT
        if (req.getPhone() != null && !req.getPhone().isBlank()) {
            customerRepository.findByPhone(req.getPhone().trim()).ifPresent(c -> {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Số điện thoại đã tồn tại: " + req.getPhone());
            });
        }
        // Kiểm tra trùng email
        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            customerRepository.findByEmail(req.getEmail().trim().toLowerCase()).ifPresent(c -> {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Email đã tồn tại: " + req.getEmail());
            });
        }

        Customer customer = new Customer();
        mapRequestToEntity(req, customer);
        if (req.getTier() != null && !req.getTier().isBlank()) {
            customer.setTier(req.getTier());
        } else {
            customer.recalculateTier();
        }

        // Nếu Admin nhập thông tin tạo luôn tài khoản đăng nhập cho khách
        if (req.getUsername() != null && !req.getUsername().isBlank()) {
            User createdUser = createLinkedUser(
                    req.getUsername(),
                    req.getPassword(),
                    customer.getName(),
                    customer.getEmail(),
                    customer.getPhone(),
                    req.getAccountStatus()
            );
            customer.setUser(createdUser);
        }

        Customer saved = customerRepository.save(customer);
        return CustomerResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public CustomerResponse getCustomer(Long id) {
        Customer c = findById(id);
        CustomerResponse resp = CustomerResponse.from(c);
        // Lấy 10 đơn gần nhất
        List<Order> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(c.getId(), PageRequest.of(0, 10));
        resp.setRecentOrders(orders.stream().map(this::toOrderSummary).collect(Collectors.toList()));
        resp.setTotalOrders((long) orderRepository.countByCustomerId(c.getId()));
        return resp;
    }

    @Transactional(readOnly = true)
    public List<CustomerResponse> getAllCustomers() {
        return customerRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream().map(CustomerResponse::from).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Page<CustomerResponse> searchCustomers(String keyword, String tier, String status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return customerRepository.searchCustomers(keyword, tier, status, pageable)
                .map(CustomerResponse::from);
    }

    @Transactional(readOnly = true)
    public List<CustomerResponse> searchCustomersAll(String keyword, String tier, String status) {
        return customerRepository.searchCustomersAll(keyword, tier, status)
                .stream().map(CustomerResponse::from).collect(Collectors.toList());
    }

    public CustomerResponse updateCustomer(Long id, CustomerRequest req) {
        Customer customer = findById(id);

        // Kiểm tra trùng SĐT (ngoại trừ chính khách hàng này)
        if (req.getPhone() != null && !req.getPhone().isBlank()) {
            String phone = req.getPhone().trim();
            customerRepository.findByPhone(phone).ifPresent(c -> {
                if (!c.getId().equals(id)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Số điện thoại đã tồn tại: " + phone);
                }
            });
        }
        // Kiểm tra trùng email
        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            String email = req.getEmail().trim().toLowerCase();
            customerRepository.findByEmail(email).ifPresent(c -> {
                if (!c.getId().equals(id)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Email đã tồn tại: " + email);
                }
            });
        }

        mapRequestToEntity(req, customer);
        if (req.getTier() != null && !req.getTier().isBlank()) {
            customer.setTier(req.getTier());
        } else {
            customer.recalculateTier();
        }

        // Đồng bộ với tài khoản đăng nhập liên kết nếu có
        User linkedUser = customer.getUser();
        if (linkedUser != null) {
            syncUserFromCustomer(linkedUser, customer, req.getAccountStatus(), req.getPassword());
        } else if (req.getUsername() != null && !req.getUsername().isBlank()) {
            User createdUser = createLinkedUser(
                    req.getUsername(),
                    req.getPassword(),
                    customer.getName(),
                    customer.getEmail(),
                    customer.getPhone(),
                    req.getAccountStatus()
            );
            customer.setUser(createdUser);
        }

        return CustomerResponse.from(customerRepository.save(customer));
    }

    public void deleteCustomer(Long id) {
        Customer customer = findById(id);
        User linkedUser = customer.getUser();

        // Tách liên kết orders (đặt customer_id = null) trước khi xóa
        orderRepository.clearCustomerIdByCustomerId(customer.getId());
        customer.setUser(null);
        customerRepository.delete(customer);

        // Nếu user liên kết chỉ là tài khoản CUSTOMER thì xóa luôn để tránh tài khoản mồ côi
        if (linkedUser != null && "CUSTOMER".equalsIgnoreCase(linkedUser.getRole())) {
            userRepository.delete(linkedUser);
        }
    }

    // ── Quản lý tài khoản đăng nhập của khách hàng (Admin) ─────────

    public CustomerResponse createAccountForCustomer(Long customerId, CustomerAccountRequest req) {
        Customer customer = findById(customerId);
        if (customer.getUser() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Khách hàng này đã có tài khoản đăng nhập (@" + customer.getUser().getUsername() + ")");
        }

        User user = createLinkedUser(
                req.getUsername(),
                req.getPassword(),
                customer.getName(),
                customer.getEmail(),
                customer.getPhone(),
                req.getStatus()
        );
        customer.setUser(user);
        Customer saved = customerRepository.save(customer);
        return getCustomer(saved.getId());
    }

    public CustomerResponse updateCustomerAccountStatus(Long customerId, String status) {
        Customer customer = findById(customerId);
        User user = customer.getUser();
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khách hàng chưa có tài khoản đăng nhập");
        }
        String normalized = status != null ? status.trim().toUpperCase() : "";
        if (!VALID_ACCOUNT_STATUSES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái tài khoản không hợp lệ: " + status);
        }
        user.setStatus(normalized);
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        return getCustomer(customer.getId());
    }

    public void resetCustomerAccountPassword(Long customerId, String newPassword) {
        Customer customer = findById(customerId);
        User user = customer.getUser();
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khách hàng chưa có tài khoản đăng nhập");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    // ── Tra cứu theo SĐT (dùng cho cashier / staff) ───────────────

    @Transactional(readOnly = true)
    public CustomerResponse findByPhone(String phone) {
        Customer c = customerRepository.findByPhone(phone != null ? phone.trim() : "")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy khách hàng với SĐT: " + phone));
        return CustomerResponse.from(c);
    }

    // ── Stats ──────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public CustomerStatsResponse getStats() {
        CustomerStatsResponse stats = new CustomerStatsResponse();
        stats.setTotalCustomers(customerRepository.count());
        stats.setBronzeCount(customerRepository.countByTier("BRONZE"));
        stats.setSilverCount(customerRepository.countByTier("SILVER"));
        stats.setGoldCount(customerRepository.countByTier("GOLD"));
        stats.setVipCount(customerRepository.countByTier("VIP"));
        stats.setActiveCount(customerRepository.countByStatus("ACTIVE"));
        stats.setInactiveCount(customerRepository.countByStatus("INACTIVE") + customerRepository.countByStatus("BLOCKED"));
        BigDecimal revenue = customerRepository.sumTotalSpent();
        stats.setTotalRevenue(revenue != null ? revenue : BigDecimal.ZERO);
        Long points = customerRepository.sumLoyaltyPoints();
        stats.setTotalLoyaltyPoints(points != null ? points : 0L);
        return stats;
    }

    // ── Thêm điểm tích lũy & cập nhật tổng chi tiêu ──────────────

    public int addLoyaltyPoints(Long customerId, BigDecimal orderAmount) {
        if (customerId == null || orderAmount == null || orderAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        return customerRepository.findById(customerId).map(c -> {
            // 1 điểm mỗi 10,000đ
            int pointsEarned = orderAmount.divide(new BigDecimal("10000"), 0, java.math.RoundingMode.FLOOR).intValue();
            c.setLoyaltyPoints((c.getLoyaltyPoints() != null ? c.getLoyaltyPoints() : 0) + pointsEarned);
            c.setTotalSpent((c.getTotalSpent() != null ? c.getTotalSpent() : BigDecimal.ZERO).add(orderAmount));
            c.setVisitCount((c.getVisitCount() != null ? c.getVisitCount() : 0) + 1);
            c.recalculateTier();
            customerRepository.save(c);
            return pointsEarned;
        }).orElse(0);
    }

    // ── Private helpers ────────────────────────────────────────────

    private Customer findById(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy khách hàng #" + id));
    }

    private User createLinkedUser(String rawUsername, String rawPassword,
                                  String fullName, String email, String phone, String rawStatus) {
        if (rawUsername == null || rawUsername.trim().length() < 3) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên đăng nhập phải có ít nhất 3 ký tự");
        }
        String username = rawUsername.trim().toLowerCase();
        if (userRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập '" + username + "' đã tồn tại");
        }
        if (rawPassword == null || rawPassword.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
        }

        String normalizedEmail = (email != null && !email.isBlank()) ? email.trim().toLowerCase() : null;
        if (normalizedEmail != null && userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email '" + normalizedEmail + "' đã được dùng cho tài khoản khác");
        }

        String normalizedPhone = (phone != null && !phone.isBlank()) ? phone.trim() : null;
        if (normalizedPhone != null && userRepository.existsByPhone(normalizedPhone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SĐT '" + normalizedPhone + "' đã được dùng cho tài khoản khác");
        }

        String status = (rawStatus != null && !rawStatus.isBlank()) ? rawStatus.trim().toUpperCase() : "ACTIVE";
        if (!VALID_ACCOUNT_STATUSES.contains(status)) {
            status = "ACTIVE";
        }

        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setFullName(fullName != null ? fullName.trim() : username);
        user.setEmail(normalizedEmail);
        user.setPhone(normalizedPhone);
        user.setRole("CUSTOMER");
        user.setStatus(status);
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());
        return userRepository.save(user);
    }

    private void syncUserFromCustomer(User user, Customer customer, String accountStatus, String newPassword) {
        if (customer.getName() != null && !customer.getName().isBlank()) {
            user.setFullName(customer.getName().trim());
        }
        if (customer.getEmail() != null && !customer.getEmail().isBlank()) {
            String email = customer.getEmail().trim().toLowerCase();
            userRepository.findByEmail(email).ifPresent(existing -> {
                if (!existing.getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Email '" + email + "' đã được dùng bởi tài khoản khác");
                }
            });
            user.setEmail(email);
        } else {
            user.setEmail(null);
        }
        if (customer.getPhone() != null && !customer.getPhone().isBlank()) {
            String phone = customer.getPhone().trim();
            userRepository.findByPhone(phone).ifPresent(existing -> {
                if (!existing.getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Số điện thoại '" + phone + "' đã được dùng bởi tài khoản khác");
                }
            });
            user.setPhone(phone);
        } else {
            user.setPhone(null);
        }
        if (accountStatus != null && !accountStatus.isBlank()) {
            String normalized = accountStatus.trim().toUpperCase();
            if (VALID_ACCOUNT_STATUSES.contains(normalized)) {
                user.setStatus(normalized);
            }
        }
        if (newPassword != null && !newPassword.isBlank()) {
            if (newPassword.length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
            }
            user.setPassword(passwordEncoder.encode(newPassword));
        }
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    private void mapRequestToEntity(CustomerRequest req, Customer c) {
        if (req.getName() != null)          c.setName(req.getName().trim());
        if (req.getPhone() != null)         c.setPhone(req.getPhone().isBlank() ? null : req.getPhone().trim());
        if (req.getEmail() != null)         c.setEmail(req.getEmail().isBlank() ? null : req.getEmail().trim().toLowerCase());
        if (req.getBirthday() != null)      c.setBirthday(req.getBirthday());
        if (req.getGender() != null)        c.setGender(req.getGender());
        if (req.getAddress() != null)       c.setAddress(req.getAddress());
        if (req.getNote() != null)          c.setNote(req.getNote());
        if (req.getStatus() != null)        c.setStatus(req.getStatus());
        if (req.getLoyaltyPoints() != null) c.setLoyaltyPoints(req.getLoyaltyPoints());
    }

    private CustomerResponse.CustomerOrderSummary toOrderSummary(Order o) {
        CustomerResponse.CustomerOrderSummary s = new CustomerResponse.CustomerOrderSummary();
        s.setOrderId(o.getId());
        s.setTableNumber(o.getTable() != null ? String.valueOf(o.getTable().getTableNumber()) : "?");
        s.setFinalAmount(o.getFinalAmount());
        s.setPointsEarned(o.getPointsEarned());
        s.setStatus(o.getStatus());
        s.setCreatedAt(o.getCreatedAt());
        return s;
    }
}
