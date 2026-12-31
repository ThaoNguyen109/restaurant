package com.restaurant.restaurant_management.repository;

import com.restaurant.restaurant_management.entity.ChatLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ChatLogRepository extends JpaRepository<ChatLog, Long> {

    long countByCreatedAtAfter(LocalDateTime since);

    long countByUsedGeminiTrue();

    @Query("SELECT c.intentCategory, COUNT(c) FROM ChatLog c GROUP BY c.intentCategory ORDER BY COUNT(c) DESC")
    List<Object[]> countByIntentCategory();

    @Query("SELECT FUNCTION('HOUR', c.createdAt), COUNT(c) FROM ChatLog c WHERE c.createdAt >= :since GROUP BY FUNCTION('HOUR', c.createdAt) ORDER BY FUNCTION('HOUR', c.createdAt) ASC")
    List<Object[]> countHourlyDistributionSince(@Param("since") LocalDateTime since);

    @Query("SELECT c FROM ChatLog c ORDER BY c.createdAt DESC")
    List<ChatLog> findRecentLogs(Pageable pageable);
}
