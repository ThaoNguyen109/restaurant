package com.restaurant.restaurant_management.service;

import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Rate Limiter theo IP (Sliding Window) cho các endpoint Chatbot public
 * nhằm chống spam và bảo vệ quota Gemini API.
 */
@Service
public class ChatRateLimiterService {

    private static final int CHAT_MAX_REQUESTS = 20;
    private static final long CHAT_WINDOW_MS = 60_000L; // 1 phút

    private static final int HANDOFF_MAX_REQUESTS = 5;
    private static final long HANDOFF_WINDOW_MS = 300_000L; // 5 phút

    private final Map<String, Deque<Long>> chatBuckets = new ConcurrentHashMap<>();
    private final Map<String, Deque<Long>> handoffBuckets = new ConcurrentHashMap<>();
    private volatile long lastCleanupMs = System.currentTimeMillis();

    public boolean allowChat(String clientIp) {
        return allowRequest(chatBuckets, clientIp, CHAT_MAX_REQUESTS, CHAT_WINDOW_MS);
    }

    public boolean allowHandoff(String clientIp) {
        return allowRequest(handoffBuckets, clientIp, HANDOFF_MAX_REQUESTS, HANDOFF_WINDOW_MS);
    }

    private boolean allowRequest(Map<String, Deque<Long>> buckets, String key, int maxRequests, long windowMs) {
        long now = System.currentTimeMillis();
        cleanupIfNeeded(now);

        String safeKey = (key == null || key.isBlank()) ? "unknown" : key;
        Deque<Long> timestamps = buckets.computeIfAbsent(safeKey, k -> new ArrayDeque<>());

        synchronized (timestamps) {
            while (!timestamps.isEmpty() && (now - timestamps.peekFirst()) >= windowMs) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                return false;
            }
            timestamps.addLast(now);
            return true;
        }
    }

    private void cleanupIfNeeded(long now) {
        if (now - lastCleanupMs < 300_000L) {
            return;
        }
        lastCleanupMs = now;
        pruneMap(chatBuckets, CHAT_WINDOW_MS, now);
        pruneMap(handoffBuckets, HANDOFF_WINDOW_MS, now);
    }

    private void pruneMap(Map<String, Deque<Long>> map, long windowMs, long now) {
        Iterator<Map.Entry<String, Deque<Long>>> it = map.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Deque<Long>> entry = it.next();
            Deque<Long> dq = entry.getValue();
            synchronized (dq) {
                while (!dq.isEmpty() && (now - dq.peekFirst()) >= windowMs) {
                    dq.pollFirst();
                }
                if (dq.isEmpty()) {
                    it.remove();
                }
            }
        }
    }
}
