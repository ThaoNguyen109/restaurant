package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.CustomerPortalResponse;
import com.restaurant.restaurant_management.dto.CustomerRequest;
import com.restaurant.restaurant_management.dto.OrderResponse;
import com.restaurant.restaurant_management.dto.ReservationResponse;
import com.restaurant.restaurant_management.entity.Customer;
import com.restaurant.restaurant_management.entity.Order;
import com.restaurant.restaurant_management.entity.Reservation;
import com.restaurant.restaurant_management.entity.User;
import com.restaurant.restaurant_management.repository.CustomerRepository;
import com.restaurant.restaurant_management.repository.OrderRepository;
import com.restaurant.restaurant_management.repository.ReservationRepository;
import com.restaurant.restaurant_management.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CustomerPortalService {

    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final OrderRepository orderRepository;
    private final ReservationRepository reservationRepository;
    private final OrderService orderService;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public CustomerPortalResponse getMyProfile(String username) {
        User user = findUserByUsername(username);
        Customer customer = customerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Tài khoản này chưa được liên kết hồ sơ khách hàng"));

        CustomerPortalResponse resp = new CustomerPortalResponse();
        resp.setId(customer.getId());
        resp.setName(customer.getName());
        resp.setPhone(customer.getPhone());
        resp.setEmail(customer.getEmail());
        resp.setBirthday(customer.getBirthday());
        resp.setGender(customer.getGender());
        resp.setAddress(customer.getAddress());
        resp.setTier(customer.getTier());
        resp.setLoyaltyPoints(customer.getLoyaltyPoints());
        resp.setTotalSpent(customer.getTotalSpent());
        resp.setVisitCount(customer.getVisitCount());
        resp.setNote(customer.getNote());
        resp.setStatus(customer.getStatus());
        resp.setCreatedAt(customer.getCreatedAt());

        resp.setUserId(user.getId());
        resp.setUsername(user.getUsername());
        resp.setAccountStatus(user.getStatus());
        resp.setLastLogin(user.getLastLogin());

        // Tính tiến độ lên hạng tiếp theo
        computeTierProgress(customer, resp);

        // Lịch sử đơn hàng (tối đa 50 đơn gần nhất)
        List<Order> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(customer.getId(), PageRequest.of(0, 50));
        List<OrderResponse> orderResponses = orders.stream()
                .map(orderService::toOrderResponse)
                .collect(Collectors.toList());
        resp.setOrders(orderResponses);

        // Lịch sử đặt bàn theo customerId hoặc SĐT
        List<Reservation> reservations = reservationRepository.findByCustomerIdOrPhone(customer.getId(), customer.getPhone());
        resp.setReservations(reservations.stream().map(this::toReservationResponse).collect(Collectors.toList()));

        return resp;
    }

    public CustomerPortalResponse updateMyProfile(String username, CustomerRequest req) {
        User user = findUserByUsername(username);
        Customer customer = customerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Tài khoản này chưa được liên kết hồ sơ khách hàng"));

        if (req.getName() != null && !req.getName().isBlank()) {
            customer.setName(req.getName().trim());
            user.setFullName(req.getName().trim());
        }

        if (req.getPhone() != null && !req.getPhone().isBlank()) {
            String phone = req.getPhone().trim();
            customerRepository.findByPhone(phone).ifPresent(existing -> {
                if (!existing.getId().equals(customer.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại đã được sử dụng: " + phone);
                }
            });
            userRepository.findByPhone(phone).ifPresent(existing -> {
                if (!existing.getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại đã gắn với tài khoản khác");
                }
            });
            customer.setPhone(phone);
            user.setPhone(phone);
        }

        if (req.getEmail() != null) {
            String email = req.getEmail().isBlank() ? null : req.getEmail().trim().toLowerCase();
            if (email != null) {
                customerRepository.findByEmail(email).ifPresent(existing -> {
                    if (!existing.getId().equals(customer.getId())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được sử dụng: " + email);
                    }
                });
                userRepository.findByEmail(email).ifPresent(existing -> {
                    if (!existing.getId().equals(user.getId())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã gắn với tài khoản khác");
                    }
                });
            }
            customer.setEmail(email);
            user.setEmail(email);
        }

        if (req.getBirthday() != null) customer.setBirthday(req.getBirthday());
        if (req.getGender() != null && !req.getGender().isBlank()) customer.setGender(req.getGender());
        if (req.getAddress() != null) customer.setAddress(req.getAddress().trim());

        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        customerRepository.save(customer);

        return getMyProfile(username);
    }

    public void changeMyPassword(String username, String currentPassword, String newPassword) {
        User user = findUserByUsername(username);
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không đúng");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    private User findUserByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }

    private void computeTierProgress(Customer c, CustomerPortalResponse resp) {
        BigDecimal spent = c.getTotalSpent() != null ? c.getTotalSpent() : BigDecimal.ZERO;
        int visits = c.getVisitCount() != null ? c.getVisitCount() : 0;
        String tier = c.getTier() != null ? c.getTier() : "BRONZE";

        switch (tier) {
            case "BRONZE" -> {
                resp.setNextTier("SILVER");
                resp.setAmountToNextTier(new BigDecimal("2000000").subtract(spent).max(BigDecimal.ZERO));
                resp.setVisitsToNextTier(Math.max(0, 10 - visits));
            }
            case "SILVER" -> {
                resp.setNextTier("GOLD");
                resp.setAmountToNextTier(new BigDecimal("10000000").subtract(spent).max(BigDecimal.ZERO));
                resp.setVisitsToNextTier(Math.max(0, 30 - visits));
            }
            case "GOLD" -> {
                resp.setNextTier("VIP");
                resp.setAmountToNextTier(new BigDecimal("50000000").subtract(spent).max(BigDecimal.ZERO));
                resp.setVisitsToNextTier(null);
            }
            default -> {
                resp.setNextTier(null);
                resp.setAmountToNextTier(BigDecimal.ZERO);
                resp.setVisitsToNextTier(0);
            }
        }
    }

    private ReservationResponse toReservationResponse(Reservation r) {
        ReservationResponse res = new ReservationResponse();
        res.setId(r.getId());
        res.setCustomerName(r.getCustomerName());
        res.setCustomerPhone(r.getCustomerPhone());
        res.setCustomerEmail(r.getCustomerEmail());
        res.setReservationDate(r.getReservationDate());
        res.setReservationTime(r.getReservationTime());
        res.setNumberOfGuests(r.getNumberOfGuests());
        res.setStatus(r.getStatus());
        res.setNote(r.getNote());
        res.setCreatedAt(r.getCreatedAt());
        res.setUpdatedAt(r.getUpdatedAt());
        if (r.getTable() != null) {
            res.setTableId(r.getTable().getId());
            res.setTableNumber(r.getTable().getTableNumber());
        }
        return res;
    }
}
