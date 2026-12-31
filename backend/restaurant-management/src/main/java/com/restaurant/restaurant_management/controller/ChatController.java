package com.restaurant.restaurant_management.controller;

import com.restaurant.restaurant_management.dto.ChatHandoffRequest;
import com.restaurant.restaurant_management.dto.ChatRequest;
import com.restaurant.restaurant_management.dto.ChatResponse;
import com.restaurant.restaurant_management.dto.UpsellRequest;
import com.restaurant.restaurant_management.dto.VoiceOrderRequest;
import com.restaurant.restaurant_management.service.ChatRateLimiterService;
import com.restaurant.restaurant_management.service.GeminiService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final GeminiService geminiService;
    private final ChatRateLimiterService rateLimiterService;

    @PostMapping
    public ResponseEntity<?> chat(@Valid @RequestBody ChatRequest request, HttpServletRequest httpRequest) {
        String clientIp = extractClientIp(httpRequest);
        if (!rateLimiterService.allowChat(clientIp)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Quý khách gửi tin nhắn quá nhanh, vui lòng chờ một lát rồi thử lại nhé! 🌸"));
        }
        ChatResponse response = geminiService.chat(request, clientIp);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/handoff")
    public ResponseEntity<Map<String, String>> requestHandoff(
            @Valid @RequestBody ChatHandoffRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = extractClientIp(httpRequest);
        if (!rateLimiterService.allowHandoff(clientIp)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Quý khách vừa gửi yêu cầu hỗ trợ rồi ạ, lễ tân sẽ liên hệ ngay trong ít phút!"));
        }
        String message = geminiService.createHandoffNotification(request);
        return ResponseEntity.ok(Map.of("message", message));
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getChatStats() {
        return ResponseEntity.ok(geminiService.getChatAnalytics());
    }

    @PostMapping("/cache/evict")
    public ResponseEntity<Map<String, String>> evictPromptCache() {
        geminiService.evictPromptCache();
        return ResponseEntity.ok(Map.of("message", "Đã làm mới cache System Prompt của Chatbot."));
    }

    @PostMapping("/voice-order")
    public ResponseEntity<?> parseVoiceOrder(
            @Valid @RequestBody VoiceOrderRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = extractClientIp(httpRequest);
        if (!rateLimiterService.allowChat(clientIp)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Quý khách thao tác quá nhanh, vui lòng chờ một lát nhé!"));
        }
        return ResponseEntity.ok(geminiService.parseVoiceOrder(request.getTranscript()));
    }

    @PostMapping("/upsell")
    public ResponseEntity<?> suggestUpsell(
            @RequestBody UpsellRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = extractClientIp(httpRequest);
        if (!rateLimiterService.allowChat(clientIp)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Quý khách thao tác quá nhanh, vui lòng chờ một lát nhé!"));
        }
        return ResponseEntity.ok(geminiService.suggestCartUpsell(request));
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
