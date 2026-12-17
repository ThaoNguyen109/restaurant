package com.restaurant.restaurant_management.repository;

import com.restaurant.restaurant_management.entity.Notification;
import com.restaurant.restaurant_management.entity.NotificationChannel;
import com.restaurant.restaurant_management.entity.NotificationType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    @Query("SELECT n FROM Notification n WHERE n.recipientUser.id = :userId " +
           "AND (:unreadOnly = false OR n.isRead = false) " +
           "ORDER BY n.createdAt DESC")
    Page<Notification> findByRecipientUserId(
            @Param("userId") Long userId,
            @Param("unreadOnly") boolean unreadOnly,
            Pageable pageable
    );

    long countByRecipientUserIdAndIsReadFalse(Long userId);

    @Modifying
    @Query("UPDATE Notification n SET n.isRead = true, n.readAt = :readAt " +
           "WHERE n.recipientUser.id = :userId AND n.isRead = false")
    int markAllAsReadByUserId(@Param("userId") Long userId, @Param("readAt") LocalDateTime readAt);

    @Query("SELECT n FROM Notification n LEFT JOIN n.recipientUser u WHERE " +
           "(:type IS NULL OR n.type = :type) " +
           "AND (:channel IS NULL OR n.channel = :channel) " +
           "AND (:keyword IS NULL OR :keyword = '' OR " +
           " LOWER(n.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " LOWER(n.message) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           " (u IS NOT NULL AND (LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(u.username) LIKE LOWER(CONCAT('%', :keyword, '%'))))) " +
           "ORDER BY n.createdAt DESC")
    Page<Notification> searchAllNotifications(
            @Param("type") NotificationType type,
            @Param("channel") NotificationChannel channel,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    long countByIsReadFalse();

    long countByTargetRole(String targetRole);
}
