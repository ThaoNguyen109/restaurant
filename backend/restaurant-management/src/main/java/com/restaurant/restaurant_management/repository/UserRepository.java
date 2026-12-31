package com.restaurant.restaurant_management.repository;

import com.restaurant.restaurant_management.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    Optional<User> findByPhone(String phone);

    List<User> findByRoleInAndStatus(Collection<String> roles, String status);

    List<User> findByStatus(String status);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    boolean existsByPhone(String phone);

    long countByStatus(String status);

    long countByRole(String role);

    long countByRoleNot(String role);

    long countByStatusAndRole(String status, String role);

    long countByStatusAndRoleNot(String status, String role);

    @Query("SELECT u FROM User u WHERE " +
           "(:group IS NULL OR :group = '' OR " +
           " (:group = 'STAFF' AND u.role <> 'CUSTOMER') OR " +
           " (:group = 'CUSTOMER' AND u.role = 'CUSTOMER')) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           " LOWER(u.username) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " (u.phone IS NOT NULL AND u.phone LIKE CONCAT('%', :keyword, '%')) OR " +
           " (u.email IS NOT NULL AND LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')))) " +
           "AND (:role IS NULL OR :role = '' OR u.role = :role) " +
           "AND (:status IS NULL OR :status = '' OR u.status = :status) " +
           "ORDER BY u.createdAt DESC")
    Page<User> searchUsers(
            @Param("keyword") String keyword,
            @Param("role") String role,
            @Param("status") String status,
            @Param("group") String group,
            Pageable pageable
    );

    @Query("SELECT u FROM User u WHERE " +
           "(:group IS NULL OR :group = '' OR " +
           " (:group = 'STAFF' AND u.role <> 'CUSTOMER') OR " +
           " (:group = 'CUSTOMER' AND u.role = 'CUSTOMER')) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           " LOWER(u.username) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " (u.phone IS NOT NULL AND u.phone LIKE CONCAT('%', :keyword, '%')) OR " +
           " (u.email IS NOT NULL AND LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')))) " +
           "AND (:role IS NULL OR :role = '' OR u.role = :role) " +
           "AND (:status IS NULL OR :status = '' OR u.status = :status) " +
           "ORDER BY u.createdAt DESC")
    List<User> searchUsersAll(
            @Param("keyword") String keyword,
            @Param("role") String role,
            @Param("status") String status,
            @Param("group") String group
    );
}
