package com.restaurant.restaurant_management.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.restaurant.restaurant_management.dto.*;
import com.restaurant.restaurant_management.entity.*;
import com.restaurant.restaurant_management.notification.NotificationEvent;
import com.restaurant.restaurant_management.notification.NotificationEventPublisher;
import com.restaurant.restaurant_management.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class GeminiService {

    private final MenuItemRepository menuItemRepository;
    private final CategoryRepository categoryRepository;
    private final ComboRepository comboRepository;
    private final PromotionRepository promotionRepository;
    private final RestaurantTableRepository restaurantTableRepository;
    private final ReservationRepository reservationRepository;
    private final ReservationService reservationService;
    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final ChatLogRepository chatLogRepository;
    private final RestaurantSettingsRepository restaurantSettingsRepository;
    private final NotificationEventPublisher notificationPublisher;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // Cache phần dữ liệu tĩnh từ DB trong System Prompt (TTL 5 phút)
    private static final long PROMPT_CACHE_TTL_MS = 5 * 60 * 1000L;
    private volatile String cachedCatalogPrompt;
    private volatile long promptCachedAtMs = 0L;

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models}")
    private String apiUrl;

    @Value("${gemini.model:gemini-3.5-flash-lite}")
    private String modelName;

    private final RestClient restClient = RestClient.builder().build();

    private static final Pattern QUICK_TAG_PATTERN = Pattern.compile("\\[QUICK:\\s*(.*?)\\]", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern HANDOFF_TAG_PATTERN = Pattern.compile("\\[SUGGEST_HANDOFF\\]", Pattern.CASE_INSENSITIVE);

    /**
     * Xử lý yêu cầu trò chuyện từ khách hàng
     */
    public ChatResponse chat(ChatRequest request) {
        return chat(request, null);
    }

    /**
     * Xử lý yêu cầu trò chuyện kèm IP để ghi log thống kê cho Admin
     */
    public ChatResponse chat(ChatRequest request, String clientIp) {
        String userMessage = request.getMessage() != null ? request.getMessage().trim() : "";
        if (userMessage.isEmpty()) {
            return ChatResponse.builder()
                    .reply("Dạ, quý khách cần em hỗ trợ tư vấn món gì, kiểm tra đơn hay đặt bàn ạ?")
                    .quickReplies(List.of("🍽️ Món ăn đặc sắc", "📅 Đặt bàn ngay", "🏷️ Tính voucher tốt nhất"))
                    .build();
        }

        Customer loggedInCustomer = resolveLoggedInCustomer();
        ChatResponse response;
        boolean usedGemini = false;

        if (apiKey == null || apiKey.trim().isEmpty() || apiKey.equals("YOUR_GEMINI_API_KEY_HERE")) {
            log.warn("Gemini API key chưa được cấu hình. Sử dụng fallback thông minh từ cơ sở dữ liệu.");
            response = generateLocalFallback(userMessage);
        } else {
            try {
                response = callGeminiApi(request);
                usedGemini = true;
            } catch (Exception e) {
                log.error("Lỗi khi gọi Gemini API: {}", e.getMessage(), e);
                response = generateLocalFallback(userMessage);
            }
        }

        saveChatLog(userMessage, response.getReply(), clientIp, loggedInCustomer, usedGemini);
        return response;
    }

    /**
     * Xóa cache System Prompt (gọi khi Admin cập nhật thực đơn/combo/khuyến mãi)
     */
    public void evictPromptCache() {
        cachedCatalogPrompt = null;
        promptCachedAtMs = 0L;
        log.info("[GEMINI-CACHE] Đã làm mới cache System Prompt.");
    }

    /**
     * Thống kê lịch sử câu hỏi & tần suất sử dụng Chatbot cho Admin
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getChatAnalytics() {
        LocalDateTime startOfToday = LocalDate.now().atStartOfDay();
        LocalDateTime last7Days = LocalDateTime.now().minusDays(7);

        long totalChats = chatLogRepository.count();
        long todayChats = chatLogRepository.countByCreatedAtAfter(startOfToday);
        long geminiCalls = chatLogRepository.countByUsedGeminiTrue();
        long fallbackCalls = Math.max(0, totalChats - geminiCalls);

        Map<String, Long> intentBreakdown = new LinkedHashMap<>();
        for (Object[] row : chatLogRepository.countByIntentCategory()) {
            intentBreakdown.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }

        Map<Integer, Long> hourlyDistribution = new LinkedHashMap<>();
        for (Object[] row : chatLogRepository.countHourlyDistributionSince(last7Days)) {
            hourlyDistribution.put(((Number) row[0]).intValue(), ((Number) row[1]).longValue());
        }

        List<Map<String, Object>> recentLogs = chatLogRepository.findRecentLogs(PageRequest.of(0, 30))
                .stream()
                .map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", c.getId());
                    m.put("userMessage", c.getUserMessage());
                    m.put("intentCategory", c.getIntentCategory());
                    m.put("usedGemini", c.getUsedGemini());
                    m.put("customerId", c.getCustomerId());
                    m.put("createdAt", c.getCreatedAt());
                    return m;
                })
                .toList();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalChats", totalChats);
        stats.put("todayChats", todayChats);
        stats.put("geminiCallsCount", geminiCalls);
        stats.put("fallbackCallsCount", fallbackCalls);
        stats.put("intentBreakdown", intentBreakdown);
        stats.put("hourlyDistributionLast7Days", hourlyDistribution);
        stats.put("recentLogs", recentLogs);
        stats.put("promptCacheActive", cachedCatalogPrompt != null && (System.currentTimeMillis() - promptCachedAtMs) < PROMPT_CACHE_TTL_MS);
        return stats;
    }

    private void saveChatLog(String userMessage, String botReply, String clientIp, Customer customer, boolean usedGemini) {
        try {
            ChatLog entry = ChatLog.builder()
                    .customerId(customer != null ? customer.getId() : null)
                    .clientIp(clientIp)
                    .userMessage(userMessage)
                    .botReply(botReply)
                    .intentCategory(classifyIntent(userMessage))
                    .usedGemini(usedGemini)
                    .createdAt(LocalDateTime.now())
                    .build();
            chatLogRepository.save(entry);
        } catch (Exception e) {
            log.warn("[CHAT-LOG] Không thể lưu lịch sử chat: {}", e.getMessage());
        }
    }

    private String classifyIntent(String message) {
        String lower = message.toLowerCase();
        if (lower.contains("khiếu nại") || lower.contains("phàn nàn") || lower.contains("lễ tân") || lower.contains("gặp nhân viên")) {
            return "HANDOFF";
        }
        if (lower.contains("đặt bàn") || lower.contains("giữ chỗ") || lower.contains("booking") || lower.contains("còn bàn")) {
            return "RESERVATION";
        }
        if (lower.contains("đơn") && (lower.contains("tới đâu") || lower.contains("trạng thái") || lower.contains("kiểm tra"))
                || lower.contains("tra cứu") || lower.contains("xác nhận chưa")) {
            return "ORDER_STATUS";
        }
        if (lower.contains("voucher") || lower.contains("khuyến mãi") || lower.contains("giảm giá")
                || lower.contains("ưu đãi") || lower.contains("lợi nhất")) {
            return "PROMOTION";
        }
        if (lower.contains("món") || lower.contains("thực đơn") || lower.contains("menu") || lower.contains("combo")
                || lower.contains("chay") || lower.contains("cay") || lower.contains("ngân sách") || lower.contains("ăn gì")) {
            return "MENU";
        }
        return "GENERAL";
    }

    /**
     * AI tự động viết mô tả món ăn hấp dẫn cho Admin trên MenuPage
     */
    public Map<String, Object> generateMenuItemDescription(String name, String mainIngredients, String categoryName) {
        String cleanName = name != null ? name.trim() : "";
        String cleanIngredients = mainIngredients != null ? mainIngredients.trim() : "";
        String cleanCategory = categoryName != null ? categoryName.trim() : "";

        if (apiKey != null && !apiKey.trim().isEmpty() && !apiKey.equals("YOUR_GEMINI_API_KEY_HERE")) {
            try {
                StringBuilder prompt = new StringBuilder();
                prompt.append("Bạn là chuyên gia ẩm thực và copywriter của Nhà hàng Hoa Sen.\n");
                prompt.append("Hãy viết một đoạn mô tả ngắn gọn (2-3 câu, khoảng 35-60 từ) bằng tiếng Việt thật hấp dẫn, tinh tế, khơi gợi vị giác cho món ăn sau để hiển thị trên thực đơn:\n");
                prompt.append("- Tên món: ").append(cleanName).append("\n");
                if (!cleanCategory.isEmpty()) {
                    prompt.append("- Danh mục: ").append(cleanCategory).append("\n");
                }
                if (!cleanIngredients.isEmpty()) {
                    prompt.append("- Thành phần chính: ").append(cleanIngredients).append("\n");
                }
                prompt.append("Yêu cầu: Không dùng markdown (**), không đặt trong dấu ngoặc kép, không mở đầu bằng 'Dưới đây là...'. Chỉ trả về đúng đoạn mô tả hoàn chỉnh.");

                Map<String, Object> body = new HashMap<>();
                body.put("contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", prompt.toString()))
                )));
                body.put("generationConfig", Map.of(
                        "temperature", 0.75,
                        "maxOutputTokens", 220
                ));

                String fullUrl = String.format("%s/%s:generateContent?key=%s", apiUrl, modelName, apiKey);
                String rawResponse = restClient.post()
                        .uri(fullUrl)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(String.class);

                JsonNode root = objectMapper.readTree(rawResponse);
                JsonNode candidates = root.path("candidates");
                String generated = null;
                if (candidates.isArray() && !candidates.isEmpty()) {
                    JsonNode parts = candidates.get(0).path("content").path("parts");
                    if (parts.isArray() && !parts.isEmpty()) {
                        generated = parts.get(0).path("text").asText();
                    }
                }
                if (generated != null && !generated.isBlank()) {
                    String sanitized = generated.replace("**", "").replaceAll("^\"|\"$", "").trim();
                    return Map.of("description", sanitized, "usedGemini", true);
                }
            } catch (Exception e) {
                log.warn("[AI-DESC] Lỗi gọi Gemini viết mô tả món '{}': {}", cleanName, e.getMessage());
            }
        }

        // Fallback thông minh khi chưa cấu hình API key hoặc lỗi mạng
        String fallback;
        if (!cleanIngredients.isEmpty()) {
            fallback = String.format(
                    "%s được chế biến tỉ mỉ từ %s tươi ngon chọn lọc, hòa quyện hương vị đậm đà đặc trưng của bếp Hoa Sen. Thưởng thức ngon nhất khi dùng nóng cùng gia đình và bạn bè.",
                    cleanName, cleanIngredients.toLowerCase());
        } else {
            fallback = String.format(
                    "%s mang hương vị tinh tế, đậm đà bản sắc ẩm thực Nhà hàng Hoa Sen với nguyên liệu tươi mới mỗi ngày. Món ăn hứa hẹn mang đến trải nghiệm tròn vị và khó quên cho thực khách.",
                    cleanName);
        }
        return Map.of("description", fallback, "usedGemini", false);
    }

    /**
     * AI bóc tách câu gọi món bằng giọng nói thành danh sách món + số lượng + ghi chú
     */
    @Transactional(readOnly = true)
    public Map<String, Object> parseVoiceOrder(String transcript) {
        String cleanTranscript = transcript != null ? transcript.trim() : "";
        List<MenuItem> availableItems = menuItemRepository.findAll().stream()
                .filter(m -> "ACTIVE".equalsIgnoreCase(m.getStatus()) || "AVAILABLE".equalsIgnoreCase(m.getStatus()))
                .toList();
        List<Combo> availableCombos = comboRepository.findAll().stream()
                .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus()) || "AVAILABLE".equalsIgnoreCase(c.getStatus()))
                .toList();

        Map<Long, MenuItem> itemMap = new HashMap<>();
        availableItems.forEach(m -> itemMap.put(m.getId(), m));
        Map<Long, Combo> comboMap = new HashMap<>();
        availableCombos.forEach(c -> comboMap.put(c.getId(), c));

        if (apiKey != null && !apiKey.trim().isEmpty() && !apiKey.equals("YOUR_GEMINI_API_KEY_HERE")) {
            try {
                StringBuilder prompt = new StringBuilder();
                prompt.append("Bạn là hệ thống bóc tách đơn hàng từ giọng nói tiếng Việt cho Nhà hàng Hoa Sen.\n");
                prompt.append("Danh sách MÓN ĂN hiện có (MENU_ITEM):\n");
                for (MenuItem m : availableItems) {
                    prompt.append(String.format("- id=%d | name=\"%s\" | price=%s\n", m.getId(), m.getName(), m.getPrice()));
                }
                if (!availableCombos.isEmpty()) {
                    prompt.append("Danh sách COMBO hiện có (COMBO):\n");
                    for (Combo c : availableCombos) {
                        prompt.append(String.format("- id=%d | name=\"%s\" | price=%s\n", c.getId(), c.getName(), c.getPrice()));
                    }
                }
                prompt.append("\nCâu nói của khách: \"").append(cleanTranscript).append("\"\n\n");
                prompt.append("Hãy khớp chính xác các món khách gọi với danh sách trên và trả về DUY NHẤT JSON hợp lệ (không markdown, không giải thích thêm) theo mẫu:\n");
                prompt.append("{\"items\":[{\"itemType\":\"MENU_ITEM\",\"id\":1,\"quantity\":2,\"note\":\"ít cay\"}],\"summary\":\"Đã nhận 2 phần ...\"}\n");
                prompt.append("Quy tắc:\n");
                prompt.append("- itemType chỉ là \"MENU_ITEM\" hoặc \"COMBO\".\n");
                prompt.append("- id phải lấy đúng từ danh sách trên; nếu không có món nào khớp thì trả về items: [].\n");
                prompt.append("- quantity là số nguyên >= 1 (nếu khách không nói số lượng thì mặc định 1).\n");
                prompt.append("- note là ghi chú riêng cho món đó (vd: ít cay, không hành, ít đá), nếu không có thì \"\".\n");

                Map<String, Object> body = new HashMap<>();
                body.put("contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt.toString())))));
                body.put("generationConfig", Map.of("temperature", 0.2, "maxOutputTokens", 500, "responseMimeType", "application/json"));

                String fullUrl = String.format("%s/%s:generateContent?key=%s", apiUrl, modelName, apiKey);
                String rawResponse = restClient.post()
                        .uri(fullUrl)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(String.class);

                String jsonText = extractFirstTextPart(rawResponse);
                if (jsonText != null && !jsonText.isBlank()) {
                    String cleanedJson = stripMarkdownJson(jsonText);
                    JsonNode parsed = objectMapper.readTree(cleanedJson);
                    List<Map<String, Object>> matchedItems = new ArrayList<>();
                    for (JsonNode node : parsed.path("items")) {
                        String type = node.path("itemType").asText("MENU_ITEM");
                        long id = node.path("id").asLong(-1);
                        int qty = Math.max(1, node.path("quantity").asInt(1));
                        String note = node.path("note").asText("").trim();
                        if ("COMBO".equalsIgnoreCase(type) && comboMap.containsKey(id)) {
                            Combo c = comboMap.get(id);
                            matchedItems.add(buildParsedOrderItem("COMBO", c.getId(), c.getName(), c.getPrice(), c.getImage(), qty, note));
                        } else if (itemMap.containsKey(id)) {
                            MenuItem m = itemMap.get(id);
                            matchedItems.add(buildParsedOrderItem("MENU_ITEM", m.getId(), m.getName(), m.getPrice(), m.getImage(), qty, note));
                        }
                    }
                    String summary = parsed.path("summary").asText("");
                    return Map.of(
                            "items", matchedItems,
                            "summary", summary.isBlank() ? (matchedItems.isEmpty() ? "Chưa tìm thấy món khớp với câu nói của quý khách." : "Đã nhận diện " + matchedItems.size() + " món từ giọng nói.") : summary,
                            "usedGemini", true
                    );
                }
            } catch (Exception e) {
                log.warn("[VOICE-ORDER] Gemini parse failed, falling back to local matcher: {}", e.getMessage());
            }
        }

        // Local fallback matcher khi chưa có API key hoặc lỗi mạng
        List<Map<String, Object>> fallbackItems = localParseVoiceOrder(cleanTranscript, availableItems, availableCombos);
        return Map.of(
                "items", fallbackItems,
                "summary", fallbackItems.isEmpty()
                        ? "Chưa tìm thấy món khớp trong thực đơn. Quý khách thử nói rõ tên món hơn nhé!"
                        : "Đã nhận diện " + fallbackItems.size() + " món từ yêu cầu của quý khách.",
                "usedGemini", false
        );
    }

    /**
     * AI gợi ý 1-2 món ăn kèm thông minh (Smart Upsell) dựa trên giỏ hàng hiện tại
     */
    @Transactional(readOnly = true)
    public Map<String, Object> suggestCartUpsell(UpsellRequest request) {
        List<UpsellRequest.CartItemDto> cartItems = request != null && request.getItems() != null
                ? request.getItems()
                : List.of();
        if (cartItems.isEmpty()) {
            return Map.of("suggestions", List.of(), "usedGemini", false);
        }

        Set<Long> inCartMenuIds = new HashSet<>();
        for (UpsellRequest.CartItemDto ci : cartItems) {
            if (!"COMBO".equalsIgnoreCase(ci.getItemType()) && ci.getId() != null) {
                inCartMenuIds.add(ci.getId());
            }
        }

        Map<Long, String> categoryMap = new HashMap<>();
        try {
            categoryRepository.findAll().forEach(c -> categoryMap.put(c.getId(), c.getName()));
        } catch (Exception ignored) {}

        List<MenuItem> candidates = menuItemRepository.findAll().stream()
                .filter(m -> ("ACTIVE".equalsIgnoreCase(m.getStatus()) || "AVAILABLE".equalsIgnoreCase(m.getStatus()))
                        && !inCartMenuIds.contains(m.getId()))
                .toList();

        if (candidates.isEmpty()) {
            return Map.of("suggestions", List.of(), "usedGemini", false);
        }

        Map<Long, MenuItem> candidateMap = new HashMap<>();
        candidates.forEach(m -> candidateMap.put(m.getId(), m));

        if (apiKey != null && !apiKey.trim().isEmpty() && !apiKey.equals("YOUR_GEMINI_API_KEY_HERE")) {
            try {
                StringBuilder prompt = new StringBuilder();
                prompt.append("Bạn là trợ lý gợi ý món ăn kèm thông minh của Nhà hàng Hoa Sen.\n");
                prompt.append("Các món khách ĐÃ CHỌN trong giỏ:\n");
                for (UpsellRequest.CartItemDto ci : cartItems) {
                    prompt.append(String.format("- %s (x%d)\n", ci.getName(), ci.getQuantity() != null ? ci.getQuantity() : 1));
                }
                prompt.append("\nCác món KHÁC còn hàng để gợi ý thêm:\n");
                for (MenuItem m : candidates) {
                    String cat = categoryMap.getOrDefault(m.getCategoryId(), "Khác");
                    prompt.append(String.format("- id=%d | [%s] %s | price=%s\n", m.getId(), cat, m.getName(), m.getPrice()));
                }
                prompt.append("\nHãy chọn tối đa 2 món hợp lý nhất để cân bằng bữa ăn (vd: thiếu đồ uống giải ngấy, thiếu rau/khai vị, hoặc tráng miệng). Trả về DUY NHẤT JSON:\n");
                prompt.append("{\"suggestions\":[{\"id\":10,\"reason\":\"Thanh mát, giúp cân bằng vị béo của món chính.\"}]}\n");

                Map<String, Object> body = new HashMap<>();
                body.put("contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt.toString())))));
                body.put("generationConfig", Map.of("temperature", 0.5, "maxOutputTokens", 350, "responseMimeType", "application/json"));

                String fullUrl = String.format("%s/%s:generateContent?key=%s", apiUrl, modelName, apiKey);
                String rawResponse = restClient.post()
                        .uri(fullUrl)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(String.class);

                String jsonText = extractFirstTextPart(rawResponse);
                if (jsonText != null && !jsonText.isBlank()) {
                    JsonNode parsed = objectMapper.readTree(stripMarkdownJson(jsonText));
                    List<Map<String, Object>> suggestions = new ArrayList<>();
                    for (JsonNode node : parsed.path("suggestions")) {
                        long id = node.path("id").asLong(-1);
                        String reason = node.path("reason").asText("Gợi ý kết hợp hoàn hảo cho bữa ăn của quý khách.").trim();
                        if (candidateMap.containsKey(id) && suggestions.size() < 2) {
                            MenuItem m = candidateMap.get(id);
                            suggestions.add(buildUpsellSuggestion(m, categoryMap.getOrDefault(m.getCategoryId(), ""), reason));
                        }
                    }
                    if (!suggestions.isEmpty()) {
                        return Map.of("suggestions", suggestions, "usedGemini", true);
                    }
                }
            } catch (Exception e) {
                log.warn("[AI-UPSELL] Gemini upsell failed, using local fallback: {}", e.getMessage());
            }
        }

        // Local fallback: ưu tiên đồ uống / tráng miệng / khai vị thanh mát
        List<Map<String, Object>> fallbackSuggestions = new ArrayList<>();
        for (MenuItem m : candidates) {
            String cat = categoryMap.getOrDefault(m.getCategoryId(), "").toLowerCase();
            String nameLower = m.getName().toLowerCase();
            if (cat.contains("uống") || cat.contains("nước") || cat.contains("tráng miệng")
                    || nameLower.contains("trà") || nameLower.contains("nước") || nameLower.contains("chè") || nameLower.contains("salad")) {
                fallbackSuggestions.add(buildUpsellSuggestion(
                        m,
                        categoryMap.getOrDefault(m.getCategoryId(), ""),
                        "Thức uống / món thanh mát giúp cân bằng hương vị bữa ăn."
                ));
                if (fallbackSuggestions.size() >= 2) break;
            }
        }
        if (fallbackSuggestions.isEmpty()) {
            for (int i = 0; i < Math.min(2, candidates.size()); i++) {
                MenuItem m = candidates.get(i);
                fallbackSuggestions.add(buildUpsellSuggestion(
                        m,
                        categoryMap.getOrDefault(m.getCategoryId(), ""),
                        "Món được nhiều thực khách gọi kèm tại Hoa Sen."
                ));
            }
        }
        return Map.of("suggestions", fallbackSuggestions, "usedGemini", false);
    }

    private String extractFirstTextPart(String rawResponse) {
        try {
            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode candidates = root.path("candidates");
            if (candidates.isArray() && !candidates.isEmpty()) {
                JsonNode parts = candidates.get(0).path("content").path("parts");
                if (parts.isArray() && !parts.isEmpty()) {
                    return parts.get(0).path("text").asText();
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String stripMarkdownJson(String text) {
        String s = text.trim();
        if (s.startsWith("```")) {
            s = s.replaceAll("^```(?:json)?\\s*", "").replaceAll("\\s*```$", "").trim();
        }
        return s;
    }

    private Map<String, Object> buildParsedOrderItem(String type, Long id, String name, BigDecimal price, String image, int qty, String note) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("itemType", type);
        m.put("id", id);
        m.put("name", name);
        m.put("price", price);
        m.put("image", image);
        m.put("quantity", qty);
        m.put("note", note != null ? note : "");
        return m;
    }

    private Map<String, Object> buildUpsellSuggestion(MenuItem m, String categoryName, String reason) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("name", m.getName());
        map.put("price", m.getPrice());
        map.put("image", m.getImage());
        map.put("categoryName", categoryName);
        map.put("reason", reason);
        return map;
    }

    private List<Map<String, Object>> localParseVoiceOrder(String transcript, List<MenuItem> items, List<Combo> combos) {
        String normalized = replaceVietnameseNumberWords(transcript.toLowerCase());
        List<Map<String, Object>> result = new ArrayList<>();

        String[] commonNotes = {"ít cay", "không cay", "không hành", "ít đá", "không đường", "ít ngọt"};
        String detectedGlobalNote = "";
        for (String n : commonNotes) {
            if (normalized.contains(n)) {
                detectedGlobalNote = n;
                break;
            }
        }

        for (MenuItem m : items) {
            String itemName = m.getName().toLowerCase();
            int idx = normalized.indexOf(itemName);
            if (idx >= 0) {
                int qty = extractPrecedingQuantity(normalized, idx);
                result.add(buildParsedOrderItem("MENU_ITEM", m.getId(), m.getName(), m.getPrice(), m.getImage(), qty, detectedGlobalNote));
            }
        }
        for (Combo c : combos) {
            String comboName = c.getName().toLowerCase();
            int idx = normalized.indexOf(comboName);
            if (idx >= 0) {
                int qty = extractPrecedingQuantity(normalized, idx);
                result.add(buildParsedOrderItem("COMBO", c.getId(), c.getName(), c.getPrice(), c.getImage(), qty, detectedGlobalNote));
            }
        }
        return result;
    }

    private String replaceVietnameseNumberWords(String text) {
        return text
                .replaceAll("\\bmột\\b", "1")
                .replaceAll("\\bhai\\b", "2")
                .replaceAll("\\bba\\b", "3")
                .replaceAll("\\bbốn\\b", "4")
                .replaceAll("\\bnăm\\b", "5")
                .replaceAll("\\bsáu\\b", "6")
                .replaceAll("\\bbảy\\b", "7")
                .replaceAll("\\btám\\b", "8")
                .replaceAll("\\bchín\\b", "9")
                .replaceAll("\\bmười\\b", "10");
    }

    private int extractPrecedingQuantity(String text, int itemIndex) {
        int start = Math.max(0, itemIndex - 22);
        String prefix = text.substring(start, itemIndex);
        Matcher m = Pattern.compile("(\\d+)\\s*(?:phần|ly|cốc|tô|đĩa|suất|chai|lon|cái)?\\s*$").matcher(prefix);
        if (m.find()) {
            try {
                return Math.max(1, Math.min(50, Integer.parseInt(m.group(1))));
            } catch (NumberFormatException ignored) {}
        }
        return 1;
    }

    /**
     * Gửi thông báo chuyển tiếp cho lễ tân / quản lý (Human Handoff)
     */
    public String createHandoffNotification(ChatHandoffRequest request) {
        Customer loggedInCustomer = resolveLoggedInCustomer();

        String name = (request.getCustomerName() != null && !request.getCustomerName().isBlank())
                ? request.getCustomerName().trim()
                : (loggedInCustomer != null ? loggedInCustomer.getName() : "Khách vãng lai");

        String phone = (request.getCustomerPhone() != null && !request.getCustomerPhone().isBlank())
                ? request.getCustomerPhone().trim()
                : (loggedInCustomer != null && loggedInCustomer.getPhone() != null ? loggedInCustomer.getPhone() : "Chưa cung cấp");

        String title = "Yêu cầu hỗ trợ từ Chatbot - " + name;
        String message = String.format("Khách %s (SĐT: %s) cần lễ tân hỗ trợ trực tiếp: %s",
                name, phone, request.getSummary().trim());

        notificationPublisher.publish(
                NotificationEvent.builder()
                        .type(NotificationType.SYSTEM_ALERT)
                        .priority(NotificationPriority.HIGH)
                        .title(title)
                        .message(message)
                        .targetRoles(List.of("ADMIN", "MANAGER", "RECEPTIONIST"))
                        .actionUrl("/staff/reservations")
                        .build()
        );

        RestaurantSettings settings = loadRestaurantSettings();
        String resName = safeText(settings.getRestaurantName(), "Nhà hàng Hoa Sen");
        String hotline = safeText(settings.getPhone(), "(028) 3822 1234");
        log.info("[CHAT-HANDOFF] Đã gửi thông báo hỗ trợ cho lễ tân: {} ({})", name, phone);
        return "Dạ em đã chuyển yêu cầu đến bộ phận Lễ tân " + resName + " rồi ạ! Nhân viên sẽ liên hệ hỗ trợ quý khách trong thời gian sớm nhất (hoặc quý khách có thể gọi Hotline **" + hotline + "**). 🌸";
    }

    /**
     * Gọi Gemini API hỗ trợ Function Calling (Tools)
     */
    private ChatResponse callGeminiApi(ChatRequest request) throws Exception {
        Customer loggedInCustomer = resolveLoggedInCustomer();
        String systemInstruction = buildSystemPrompt(loggedInCustomer);

        List<Map<String, Object>> contents = new ArrayList<>();
        if (request.getHistory() != null) {
            int start = Math.max(0, request.getHistory().size() - 10);
            for (int i = start; i < request.getHistory().size(); i++) {
                ChatMessageDto msg = request.getHistory().get(i);
                if (msg.getText() != null && !msg.getText().isBlank()) {
                    String role = "user".equalsIgnoreCase(msg.getRole()) ? "user" : "model";
                    contents.add(Map.of(
                            "role", role,
                            "parts", List.of(Map.of("text", msg.getText()))
                    ));
                }
            }
        }

        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", request.getMessage()))
        ));

        List<Map<String, Object>> tools = buildToolDeclarations();
        String fullUrl = String.format("%s/%s:generateContent?key=%s", apiUrl, modelName, apiKey);

        String rawText = null;
        // Tối đa 3 vòng gọi tool để tránh lặp vô hạn
        for (int round = 0; round < 3; round++) {
            Map<String, Object> body = new HashMap<>();
            body.put("system_instruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
            body.put("contents", contents);
            body.put("tools", tools);

            Map<String, Object> genConfig = new HashMap<>();
            genConfig.put("temperature", 0.6);
            genConfig.put("maxOutputTokens", 1200);
            body.put("generationConfig", genConfig);

            String rawResponse = restClient.post()
                    .uri(fullUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                break;
            }

            JsonNode contentNode = candidates.get(0).path("content");
            JsonNode parts = contentNode.path("parts");
            if (!parts.isArray() || parts.isEmpty()) {
                break;
            }

            List<JsonNode> functionCalls = new ArrayList<>();
            StringBuilder textBuilder = new StringBuilder();
            for (JsonNode part : parts) {
                if (part.has("functionCall")) {
                    functionCalls.add(part.get("functionCall"));
                } else if (part.has("text")) {
                    textBuilder.append(part.get("text").asText());
                }
            }

            if (functionCalls.isEmpty()) {
                rawText = textBuilder.toString();
                break;
            }

            // Thêm lượt model (chứa functionCall) vào contents
            @SuppressWarnings("unchecked")
            Map<String, Object> modelTurn = objectMapper.convertValue(contentNode, Map.class);
            contents.add(modelTurn);

            // Thực thi các functionCall và trả về functionResponse
            List<Map<String, Object>> responseParts = new ArrayList<>();
            for (JsonNode fc : functionCalls) {
                String fnName = fc.path("name").asText();
                JsonNode args = fc.path("args");
                Map<String, Object> fnResult = executeTool(fnName, args, loggedInCustomer);
                responseParts.add(Map.of(
                        "functionResponse", Map.of(
                                "name", fnName,
                                "response", fnResult
                        )
                ));
            }
            contents.add(Map.of(
                    "role", "user",
                    "parts", responseParts
            ));
        }

        if (rawText == null || rawText.isBlank()) {
            rawText = "Dạ Hoa Sen rất sẵn lòng phục vụ quý khách! Quý khách có thể xem thực đơn chi tiết hoặc đặt bàn ngay bên dưới ạ.";
        }

        return buildFinalChatResponse(request.getMessage(), rawText);
    }

    /**
     * Khai báo các Function Calling Tools cho Gemini
     */
    private List<Map<String, Object>> buildToolDeclarations() {
        Map<String, Object> checkTables = Map.of(
                "name", "check_available_tables",
                "description", "Kiểm tra số lượng bàn trống phù hợp tại nhà hàng theo ngày, giờ và số lượng khách.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "date", Map.of("type", "STRING", "description", "Ngày đặt bàn định dạng yyyy-MM-dd"),
                                "time", Map.of("type", "STRING", "description", "Giờ đặt bàn định dạng HH:mm (ví dụ 19:00)"),
                                "numberOfGuests", Map.of("type", "INTEGER", "description", "Số lượng khách")
                        ),
                        "required", List.of("date", "time", "numberOfGuests")
                )
        );

        Map<String, Object> createReservation = Map.of(
                "name", "create_reservation",
                "description", "Tạo đơn đặt bàn chính thức cho khách hàng sau khi đã thu thập đủ tên, số điện thoại, ngày, giờ, số khách.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "customerName", Map.of("type", "STRING", "description", "Tên khách hàng"),
                                "customerPhone", Map.of("type", "STRING", "description", "Số điện thoại Việt Nam (bắt đầu bằng 0 hoặc +84, 9-11 số)"),
                                "date", Map.of("type", "STRING", "description", "Ngày đặt bàn yyyy-MM-dd"),
                                "time", Map.of("type", "STRING", "description", "Giờ đặt bàn HH:mm"),
                                "numberOfGuests", Map.of("type", "INTEGER", "description", "Số lượng khách (1-100)"),
                                "note", Map.of("type", "STRING", "description", "Ghi chú thêm nếu có (ví dụ: ngồi yên tĩnh, sinh nhật, ghế trẻ em)")
                        ),
                        "required", List.of("customerName", "customerPhone", "date", "time", "numberOfGuests")
                )
        );

        Map<String, Object> lookupStatus = Map.of(
                "name", "lookup_customer_status",
                "description", "Tra cứu trạng thái đơn hàng hoặc lịch đặt bàn gần đây của khách hàng theo số điện thoại, mã đơn hàng, hoặc theo tài khoản đang đăng nhập.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "query", Map.of("type", "STRING", "description", "Số điện thoại khách hàng hoặc mã đơn hàng (có thể để trống nếu khách đã đăng nhập)")
                        )
                )
        );

        Map<String, Object> calcPromo = Map.of(
                "name", "calculate_best_promotion",
                "description", "Tính toán và tìm mã khuyến mãi/voucher có lợi nhất cho một tổng giá trị đơn hàng cụ thể.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "orderAmount", Map.of("type", "NUMBER", "description", "Tổng giá trị đơn hàng dự kiến (VNĐ)")
                        ),
                        "required", List.of("orderAmount")
                )
        );

        return List.of(Map.of("function_declarations", List.of(checkTables, createReservation, lookupStatus, calcPromo)));
    }

    /**
     * Điều phối thực thi công cụ từ Gemini
     */
    private Map<String, Object> executeTool(String fnName, JsonNode args, Customer loggedInCustomer) {
        log.info("[GEMINI-TOOL] Executing tool: {} with args: {}", fnName, args);
        try {
            return switch (fnName) {
                case "check_available_tables" -> toolCheckAvailableTables(args);
                case "create_reservation" -> toolCreateReservation(args);
                case "lookup_customer_status" -> toolLookupCustomerStatus(args, loggedInCustomer);
                case "calculate_best_promotion" -> toolCalculateBestPromotion(args);
                default -> Map.of("error", "Công cụ không được hỗ trợ: " + fnName);
            };
        } catch (Exception e) {
            log.error("[GEMINI-TOOL] Error executing {}: {}", fnName, e.getMessage(), e);
            return Map.of("error", e.getMessage() != null ? e.getMessage() : "Lỗi hệ thống khi xử lý yêu cầu");
        }
    }

    private Map<String, Object> toolCheckAvailableTables(JsonNode args) {
        String dateStr = args.path("date").asText("");
        String timeStr = args.path("time").asText("19:00");
        int guests = args.path("numberOfGuests").asInt(2);

        LocalDate date = LocalDate.parse(dateStr);
        LocalTime time = parseLocalTime(timeStr);

        List<RestaurantTable> suitableAvailable = findAvailableTablesForSlot(date, time, guests);
        Map<String, Object> res = new HashMap<>();
        res.put("date", date.toString());
        res.put("time", time.format(DateTimeFormatter.ofPattern("HH:mm")));
        res.put("numberOfGuests", guests);
        res.put("availableCount", suitableAvailable.size());
        res.put("hasAvailableTable", !suitableAvailable.isEmpty());
        if (!suitableAvailable.isEmpty()) {
            List<Map<String, Object>> preview = suitableAvailable.stream().limit(3).map(t -> {
                Map<String, Object> m = new HashMap<>();
                m.put("tableNumber", t.getTableNumber());
                m.put("capacity", t.getCapacity());
                return m;
            }).toList();
            res.put("sampleTables", preview);
        }
        return res;
    }

    private Map<String, Object> toolCreateReservation(JsonNode args) {
        String name = args.path("customerName").asText("").trim();
        String phone = args.path("customerPhone").asText("").trim();
        String dateStr = args.path("date").asText("").trim();
        String timeStr = args.path("time").asText("").trim();
        int guests = args.path("numberOfGuests").asInt(0);
        String note = args.path("note").asText("").trim();

        if (name.isEmpty() || phone.isEmpty() || dateStr.isEmpty() || timeStr.isEmpty() || guests < 1) {
            return Map.of("success", false, "error", "Thiếu thông tin bắt buộc để đặt bàn.");
        }
        if (!phone.matches("^(\\+84|0)[0-9]{8,10}$")) {
            return Map.of("success", false, "error", "Số điện thoại chưa đúng định dạng Việt Nam (VD: 0901234567).");
        }

        LocalDate date = LocalDate.parse(dateStr);
        LocalTime time = parseLocalTime(timeStr);
        if (date.isBefore(LocalDate.now())) {
            return Map.of("success", false, "error", "Không thể đặt bàn cho ngày trong quá khứ.");
        }

        List<RestaurantTable> availableTables = findAvailableTablesForSlot(date, time, guests);
        Long assignedTableId = availableTables.isEmpty() ? null : availableTables.get(0).getId();

        ReservationRequest req = new ReservationRequest();
        req.setCustomerName(name);
        req.setCustomerPhone(phone);
        req.setReservationDate(date.toString());
        req.setReservationTime(time.format(DateTimeFormatter.ofPattern("HH:mm")));
        req.setNumberOfGuests(guests);
        req.setTableId(assignedTableId);
        req.setNote(note.isEmpty() ? "Đặt bàn qua Trợ lý AI Hoa Sen" : note + " (Qua Trợ lý AI)");

        ReservationResponse created = reservationService.createReservation(req);

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("reservationId", created.getId());
        res.put("confirmationCode", "HS-" + created.getId());
        res.put("status", created.getStatus());
        res.put("customerName", created.getCustomerName());
        res.put("customerPhone", created.getCustomerPhone());
        res.put("date", created.getReservationDate().toString());
        res.put("time", created.getReservationTime().format(DateTimeFormatter.ofPattern("HH:mm")));
        res.put("numberOfGuests", created.getNumberOfGuests());
        if (created.getTableNumber() != null) {
            res.put("tableNumber", created.getTableNumber());
        }
        return res;
    }

    @Transactional(readOnly = true)
    protected Map<String, Object> toolLookupCustomerStatus(JsonNode args, Customer loggedInCustomer) {
        String rawQuery = args.path("query").asText("").trim();
        String cleaned = rawQuery.replace("#", "").trim();

        Map<String, Object> result = new HashMap<>();
        List<Map<String, Object>> ordersList = new ArrayList<>();
        List<Map<String, Object>> reservationsList = new ArrayList<>();

        // 1. Nếu query là mã đơn hàng dạng số ngắn (không phải SĐT)
        if (!cleaned.isEmpty() && cleaned.matches("^[0-9]{1,7}$")) {
            Long orderId = Long.parseLong(cleaned);
            orderRepository.findById(orderId).ifPresent(o -> ordersList.add(mapOrderSummary(o)));
            reservationRepository.findById(orderId).ifPresent(r -> reservationsList.add(mapReservationSummary(r)));
        }

        // 2. Nếu query là SĐT hoặc tên
        String phoneToSearch = null;
        Long customerIdToSearch = loggedInCustomer != null ? loggedInCustomer.getId() : null;

        if (!cleaned.isEmpty() && cleaned.matches("^(\\+84|0)[0-9]{8,10}$")) {
            phoneToSearch = cleaned;
            if (customerIdToSearch == null) {
                customerIdToSearch = customerRepository.findByPhone(phoneToSearch).map(Customer::getId).orElse(null);
            }
        } else if (loggedInCustomer != null && (phoneToSearch == null)) {
            phoneToSearch = loggedInCustomer.getPhone();
        }

        if (customerIdToSearch != null && ordersList.isEmpty()) {
            List<Order> customerOrders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(
                    customerIdToSearch, PageRequest.of(0, 5));
            for (Order o : customerOrders) {
                ordersList.add(mapOrderSummary(o));
            }
        }

        if ((customerIdToSearch != null || phoneToSearch != null) && reservationsList.isEmpty()) {
            List<Reservation> resList = reservationRepository.findByCustomerIdOrPhone(customerIdToSearch, phoneToSearch);
            for (int i = 0; i < Math.min(5, resList.size()); i++) {
                reservationsList.add(mapReservationSummary(resList.get(i)));
            }
        }

        result.put("loggedIn", loggedInCustomer != null);
        result.put("orders", ordersList);
        result.put("reservations", reservationsList);
        result.put("found", !ordersList.isEmpty() || !reservationsList.isEmpty());
        return result;
    }

    private Map<String, Object> toolCalculateBestPromotion(JsonNode args) {
        double amountVal = args.path("orderAmount").asDouble(0);
        BigDecimal orderAmount = BigDecimal.valueOf(amountVal);
        LocalDateTime now = LocalDateTime.now();

        List<Promotion> activePromos = promotionRepository.findByStatus("ACTIVE");
        List<Map<String, Object>> evaluated = new ArrayList<>();

        for (Promotion p : activePromos) {
            if (p.getStartDate() != null && now.isBefore(p.getStartDate())) continue;
            if (p.getEndDate() != null && now.isAfter(p.getEndDate())) continue;
            if (p.getUsageLimit() != null && p.getUsedCount() != null && p.getUsedCount() >= p.getUsageLimit()) continue;
            if (p.getMinOrderAmount() != null && orderAmount.compareTo(p.getMinOrderAmount()) < 0) continue;

            BigDecimal discount = computeDiscount(p, orderAmount);
            BigDecimal finalAmount = orderAmount.subtract(discount).max(BigDecimal.ZERO);

            Map<String, Object> item = new HashMap<>();
            item.put("code", p.getCode());
            item.put("title", p.getTitle());
            item.put("discountAmount", discount.longValue());
            item.put("finalAmount", finalAmount.longValue());
            item.put("minOrderAmount", p.getMinOrderAmount() != null ? p.getMinOrderAmount().longValue() : 0);
            evaluated.add(item);
        }

        evaluated.sort((a, b) -> Long.compare((Long) b.get("discountAmount"), (Long) a.get("discountAmount")));

        Map<String, Object> res = new HashMap<>();
        res.put("orderAmount", orderAmount.longValue());
        res.put("bestPromotion", evaluated.isEmpty() ? null : evaluated.get(0));
        res.put("allEligiblePromotions", evaluated);
        return res;
    }

    private BigDecimal computeDiscount(Promotion p, BigDecimal orderAmount) {
        if (p.getType() == PromotionType.PERCENTAGE) {
            BigDecimal discount = orderAmount.multiply(p.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
            if (p.getMaxDiscount() != null && p.getMaxDiscount().compareTo(BigDecimal.ZERO) > 0) {
                discount = discount.min(p.getMaxDiscount());
            }
            return discount.min(orderAmount);
        }
        return p.getDiscountValue().min(orderAmount);
    }

    private List<RestaurantTable> findAvailableTablesForSlot(LocalDate date, LocalTime time, int guests) {
        List<RestaurantTable> allTables = restaurantTableRepository.findAll();
        List<RestaurantTable> candidates = new ArrayList<>();

        for (RestaurantTable t : allTables) {
            if ("MAINTENANCE".equalsIgnoreCase(t.getStatus()) || "INACTIVE".equalsIgnoreCase(t.getStatus())) {
                continue;
            }
            if (t.getCapacity() == null || t.getCapacity() < guests) {
                continue;
            }
            List<Reservation> conflicts = reservationRepository.findConflictingReservations(t.getId(), date);
            boolean hasConflict = conflicts.stream().anyMatch(r -> {
                if (r.getReservationTime() == null) return true;
                long minutesDiff = Math.abs(ChronoUnit.MINUTES.between(r.getReservationTime(), time));
                return minutesDiff < 90;
            });
            if (!hasConflict) {
                candidates.add(t);
            }
        }
        // Ưu tiên bàn có sức chứa vừa vặn nhất
        candidates.sort(Comparator.comparingInt(RestaurantTable::getCapacity));
        return candidates;
    }

    private LocalTime parseLocalTime(String timeStr) {
        String clean = timeStr.trim();
        if (clean.length() == 5) {
            return LocalTime.parse(clean, DateTimeFormatter.ofPattern("HH:mm"));
        }
        return LocalTime.parse(clean);
    }

    private Map<String, Object> mapOrderSummary(Order o) {
        Map<String, Object> m = new HashMap<>();
        m.put("orderId", o.getId());
        m.put("status", o.getStatus());
        m.put("statusVi", translateOrderStatus(o.getStatus()));
        m.put("tableNumber", o.getTable() != null ? o.getTable().getTableNumber() : null);
        m.put("finalAmount", o.getFinalAmount() != null ? o.getFinalAmount().longValue() : 0);
        m.put("createdAt", o.getCreatedAt() != null ? o.getCreatedAt().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")) : "");
        return m;
    }

    private Map<String, Object> mapReservationSummary(Reservation r) {
        Map<String, Object> m = new HashMap<>();
        m.put("reservationId", r.getId());
        m.put("status", r.getStatus());
        m.put("statusVi", translateReservationStatus(r.getStatus()));
        m.put("date", r.getReservationDate() != null ? r.getReservationDate().toString() : "");
        m.put("time", r.getReservationTime() != null ? r.getReservationTime().format(DateTimeFormatter.ofPattern("HH:mm")) : "");
        m.put("guests", r.getNumberOfGuests());
        m.put("tableNumber", r.getTable() != null ? r.getTable().getTableNumber() : null);
        return m;
    }

    private String translateOrderStatus(String status) {
        if (status == null) return "Đang xử lý";
        return switch (status.toUpperCase()) {
            case "PENDING" -> "Chờ xác nhận";
            case "CONFIRMED" -> "Đã tiếp nhận đơn";
            case "PREPARING" -> "Bếp đang chế biến";
            case "SERVING" -> "Đang phục vụ tại bàn";
            case "COMPLETED" -> "Đã hoàn tất / Đã thanh toán";
            case "CANCELLED" -> "Đã hủy";
            default -> status;
        };
    }

    private String translateReservationStatus(String status) {
        if (status == null) return "Đang chờ";
        return switch (status.toUpperCase()) {
            case "PENDING" -> "Chờ lễ tân xác nhận";
            case "CONFIRMED" -> "Đã xác nhận bàn";
            case "COMPLETED" -> "Đã nhận bàn / Hoàn tất";
            case "CANCELLED" -> "Đã hủy";
            case "NO_SHOW" -> "Khách không đến";
            default -> status;
        };
    }

    private Customer resolveLoggedInCustomer() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
                return customerRepository.findByUserUsername(auth.getName()).orElse(null);
            }
        } catch (Exception ignored) {}
        return null;
    }

    private RestaurantSettings loadRestaurantSettings() {
        try {
            return restaurantSettingsRepository.findById(RestaurantSettingsService.DEFAULT_ID)
                    .orElseGet(RestaurantSettings::new);
        } catch (Exception e) {
            return new RestaurantSettings();
        }
    }

    private String safeText(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.trim() : fallback;
    }

    /**
     * Tạo System Prompt với dữ liệu thực tế từ Database + Ngữ cảnh khách hàng + Ngày giờ hiện tại
     */
    private String buildSystemPrompt(Customer loggedInCustomer) {
        RestaurantSettings settings = loadRestaurantSettings();
        String botName = safeText(settings.getChatbotName(), "Trợ lý Hoa Sen 🌸");
        String resName = safeText(settings.getRestaurantName(), "Nhà hàng Hoa Sen");
        String botTone = safeText(settings.getChatbotTone(), "Thân thiện, niềm nở, hiếu khách, xưng hô 'Em' và gọi khách là 'Quý khách'.");

        StringBuilder sb = new StringBuilder();
        sb.append("Bạn là '").append(botName).append("' - nhân viên tư vấn ảo thông minh của ").append(resName).append(".\n");
        sb.append("Phong cách: ").append(botTone).append("\n");
        sb.append("Thời gian hiện tại của hệ thống: Ngày ").append(LocalDate.now())
                .append(", Giờ ").append(LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))).append(".\n\n");

        if (loggedInCustomer != null) {
            sb.append("THÔNG TIN KHÁCH HÀNG ĐANG ĐĂNG NHẬP:\n");
            sb.append("- Họ tên: ").append(loggedInCustomer.getName()).append("\n");
            if (loggedInCustomer.getPhone() != null) sb.append("- SĐT: ").append(loggedInCustomer.getPhone()).append("\n");
            if (loggedInCustomer.getTier() != null) sb.append("- Hạng thành viên: ").append(loggedInCustomer.getTier()).append("\n");
            sb.append("- Điểm tích lũy: ").append(loggedInCustomer.getLoyaltyPoints() != null ? loggedInCustomer.getLoyaltyPoints() : 0).append(" điểm\n\n");
        }

        sb.append(getOrBuildCatalogPrompt());

        sb.append("\nQUY TẮC NGHIỆP VỤ & CÔNG CỤ:\n");
        sb.append("1. **ĐẶT BÀN TRỰC TIẾP TRONG CHAT**: Khi khách muốn đặt bàn, hãy hỏi tự nhiên và lần lượt những thông tin còn thiếu: (1) Số lượng khách, (2) Ngày & giờ đến (chú ý quy đổi 'tối nay', 'ngày mai' sang yyyy-MM-dd dựa vào ngày hiện tại), (3) Tên khách, (4) Số điện thoại, (5) Ghi chú (nếu có). Dùng `check_available_tables` khi có ngày/giờ/số khách. Khi đã đủ thông tin, gọi `create_reservation` và thông báo mã xác nhận `HS-<id>` cùng số bàn (nếu có). Tuyệt đối không tự bịa mã xác nhận.\n");
        sb.append("2. **TRA CỨU ĐƠN HÀNG / ĐẶT BÀN**: Khi khách hỏi trạng thái đơn hàng hoặc lịch đặt bàn, gọi `lookup_customer_status` (nếu khách chưa đăng nhập và chưa cung cấp SĐT/mã đơn thì lịch sự xin SĐT hoặc mã đơn).\n");
        sb.append("3. **TƯ VẤN NGÂN SÁCH & TÍNH VOUCHER**: Khi khách nêu ngân sách hoặc số người (VD: '4 người 800k'), hãy phối hợp Combo + món lẻ khớp ngân sách, sau đó gọi `calculate_best_promotion` với tổng tiền để gợi ý mã voucher lợi nhất và số tiền thực trả sau giảm.\n");
        sb.append("4. **LỌC DỊ ỨNG & CHẾ ĐỘ ĂN**: Dựa vào `Nguyên liệu chính` và `Mô tả` để lọc chính xác món cho người dị ứng hải sản, người ăn chay, trẻ em hoặc không ăn cay.\n");
        sb.append("5. **CHUYỂN TIẾP LỄ TÂN (HUMAN HANDOFF)**: Nếu khách có khiếu nại, đặt tiệc đoàn lớn (> 20 người), yêu cầu đặc biệt ngoài phạm vi bot, hoặc không hài lòng, hãy trả lời đồng cảm và thêm đúng thẻ `[SUGGEST_HANDOFF]` ở cuối câu trả lời để hệ thống hiện nút gửi yêu cầu cho lễ tân.\n");
        sb.append("6. **GỢI Ý CÂU HỎI TIẾP THEO**: Ở cuối mỗi câu trả lời, luôn thêm 1 dòng theo định dạng `[QUICK: Gợi ý 1 | Gợi ý 2 | Gợi ý 3]` gồm 2-3 câu hỏi/hành động ngắn (< 35 ký tự) phù hợp ngữ cảnh tiếp theo cho khách bấm nhanh.\n");
        sb.append("7. **In đậm tên món** kèm giá tiền. Giữ câu trả lời súc tích, dễ đọc.\n");

        return sb.toString();
    }

    /**
     * Trả về phần System Prompt chứa dữ liệu DB đã được cache (TTL 5 phút)
     */
    private String getOrBuildCatalogPrompt() {
        long now = System.currentTimeMillis();
        if (cachedCatalogPrompt != null && (now - promptCachedAtMs) < PROMPT_CACHE_TTL_MS) {
            return cachedCatalogPrompt;
        }
        synchronized (this) {
            now = System.currentTimeMillis();
            if (cachedCatalogPrompt != null && (now - promptCachedAtMs) < PROMPT_CACHE_TTL_MS) {
                return cachedCatalogPrompt;
            }
            RestaurantSettings settings = loadRestaurantSettings();
            String resName = safeText(settings.getRestaurantName(), "Nhà hàng Hoa Sen");
            String address = safeText(settings.getAddress(), "Trung tâm TP. Hồ Chí Minh");
            String phone = safeText(settings.getPhone(), "(028) 3822 1234");
            String openingHours = safeText(settings.getOpeningHours(), "10:00 - 22:30 mỗi ngày (cả Thứ 7, Chủ nhật và Lễ Tết)");
            String specialOffers = safeText(settings.getSpecialOffers(), "Tặng món tráng miệng cho bàn từ 4 khách; Giảm 10% dịp sinh nhật khi đặt trước.");

            StringBuilder sb = new StringBuilder();
            sb.append("Thông tin nhà hàng:\n");
            sb.append("- Tên nhà hàng: ").append(resName).append("\n");
            sb.append("- Địa chỉ: ").append(address).append("\n");
            sb.append("- Hotline: ").append(phone).append("\n");
            sb.append("- Giờ mở cửa: ").append(openingHours).append("\n");
            sb.append("- Ưu đãi đặc biệt: ").append(specialOffers).append("\n");
            if (settings.getChatbotInstructions() != null && !settings.getChatbotInstructions().isBlank()) {
                sb.append("\nHƯỚNG DẪN & KIẾN THỨC BỔ SUNG TỪ NHÀ HÀNG:\n")
                        .append(settings.getChatbotInstructions().trim()).append("\n");
            }
            sb.append("\n");

            sb.append("DANH SÁCH MÓN ĂN THỰC TẾ TRONG NHÀ HÀNG:\n");
            Locale vnLocale = new Locale("vi", "VN");
            NumberFormat currencyFormat = NumberFormat.getInstance(vnLocale);

            Map<Long, String> categoryMap = new HashMap<>();
            try {
                for (Category c : categoryRepository.findAll()) {
                    categoryMap.put(c.getId(), c.getName());
                }
            } catch (Exception ignored) {}

            try {
                for (MenuItem item : menuItemRepository.findAll()) {
                    String catName = categoryMap.getOrDefault(item.getCategoryId(), "Món khác");
                    String priceStr = item.getPrice() != null ? currencyFormat.format(item.getPrice()) + "đ" : "Liên hệ";
                    String statusStr = "AVAILABLE".equalsIgnoreCase(item.getStatus()) ? "Còn hàng" : "Hết hàng";

                    sb.append(String.format("- [%s] %s: %s (%s).", catName, item.getName(), priceStr, statusStr));
                    if (item.getMainIngredients() != null && !item.getMainIngredients().isBlank()) {
                        sb.append(" Nguyên liệu chính: ").append(item.getMainIngredients()).append(".");
                    }
                    if (item.getDescription() != null && !item.getDescription().isBlank()) {
                        sb.append(" Mô tả: ").append(item.getDescription());
                    }
                    sb.append("\n");
                }
            } catch (Exception e) {
                sb.append("- Đang cập nhật thêm thực đơn...\n");
            }

            try {
                List<Combo> combos = comboRepository.findAll();
                if (!combos.isEmpty()) {
                    sb.append("\nDANH SÁCH COMBO ƯU ĐÃI:\n");
                    for (Combo combo : combos) {
                        String comboPrice = combo.getPrice() != null ? currencyFormat.format(combo.getPrice()) + "đ" : "";
                        sb.append(String.format("- Combo '%s': %s. Mô tả: %s\n",
                                combo.getName(), comboPrice, combo.getDescription() != null ? combo.getDescription() : ""));
                    }
                }
            } catch (Exception ignored) {}

            try {
                List<Promotion> promotions = promotionRepository.findByStatus("ACTIVE");
                if (promotions != null && !promotions.isEmpty()) {
                    sb.append("\nDANH SÁCH MÃ KHUYẾN MÃI & VOUCHER ĐANG HOẠT ĐỘNG:\n");
                    DateTimeFormatter dtf = DateTimeFormatter.ofPattern("dd/MM/yyyy");
                    for (Promotion p : promotions) {
                        String valStr = p.getType() == PromotionType.PERCENTAGE
                                ? p.getDiscountValue().stripTrailingZeros().toPlainString() + "%"
                                : currencyFormat.format(p.getDiscountValue()) + "đ";
                        String maxDiscStr = (p.getMaxDiscount() != null && p.getMaxDiscount().doubleValue() > 0)
                                ? " (Tối đa " + currencyFormat.format(p.getMaxDiscount()) + "đ)"
                                : "";
                        String minOrderStr = (p.getMinOrderAmount() != null && p.getMinOrderAmount().doubleValue() > 0)
                                ? " cho đơn từ " + currencyFormat.format(p.getMinOrderAmount()) + "đ"
                                : " cho mọi đơn hàng";
                        String expStr = p.getEndDate() != null ? p.getEndDate().format(dtf) : "Vô thời hạn";

                        sb.append(String.format("- Mã **%s** | '%s' | Giảm %s%s%s | HSD: %s.\n",
                                p.getCode(), p.getTitle(), valStr, maxDiscStr, minOrderStr, expStr));
                    }
                }
            } catch (Exception ignored) {}

            cachedCatalogPrompt = sb.toString();
            promptCachedAtMs = System.currentTimeMillis();
            return cachedCatalogPrompt;
        }
    }

    /**
     * Xử lý phản hồi cuối cùng: tách thẻ [QUICK: ...] và [SUGGEST_HANDOFF]
     */
    private ChatResponse buildFinalChatResponse(String userMessage, String rawText) {
        boolean suggestHandoff = false;
        String cleanText = rawText;

        if (HANDOFF_TAG_PATTERN.matcher(cleanText).find()) {
            suggestHandoff = true;
            cleanText = HANDOFF_TAG_PATTERN.matcher(cleanText).replaceAll("").trim();
        }

        List<String> quickReplies = new ArrayList<>();
        Matcher quickMatcher = QUICK_TAG_PATTERN.matcher(cleanText);
        if (quickMatcher.find()) {
            String rawQuick = quickMatcher.group(1);
            for (String part : rawQuick.split("\\|")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty() && quickReplies.size() < 3) {
                    quickReplies.add(trimmed);
                }
            }
            cleanText = quickMatcher.replaceAll("").trim();
        }

        if (quickReplies.isEmpty()) {
            quickReplies = determineDefaultQuickReplies(userMessage, cleanText);
        }

        ActionSuggestion action = determineAction(userMessage, cleanText);

        return ChatResponse.builder()
                .reply(cleanText)
                .actionText(action.actionText)
                .actionUrl(action.actionUrl)
                .quickReplies(quickReplies)
                .suggestHandoff(suggestHandoff)
                .build();
    }

    /**
     * Fallback thông minh khi chưa có API key hoặc lỗi mạng
     */
    private ChatResponse generateLocalFallback(String message) {
        String lower = message.toLowerCase();

        // 0. Kiểm tra khiếu nại hoặc tiệc lớn -> gợi ý chuyển lễ tân
        if (lower.contains("khiếu nại") || lower.contains("phàn nàn") || lower.contains("gặp nhân viên")
                || lower.contains("lễ tân") || lower.contains("tiệc lớn") || lower.contains("tư vấn viên")) {
            return ChatResponse.builder()
                    .reply("Dạ em rất tiếc nếu có điều gì chưa làm quý khách hài lòng hoặc yêu cầu cần xử lý riêng ạ. Quý khách có thể bấm nút bên dưới để gửi yêu cầu trực tiếp tới **Lễ tân Hoa Sen** hỗ trợ ngay nhé! 🌸")
                    .suggestHandoff(true)
                    .quickReplies(List.of("📅 Đặt bàn ngay", "🍽️ Xem thực đơn"))
                    .build();
        }

        // 1. Tra cứu đơn hàng / đặt bàn
        if (lower.contains("đơn") && (lower.contains("tới đâu") || lower.contains("trạng thái") || lower.contains("xong chưa") || lower.contains("kiểm tra"))
                || lower.contains("tra cứu") || lower.contains("xác nhận chưa")) {
            Customer loggedIn = resolveLoggedInCustomer();
            // Thử trích xuất SĐT hoặc mã số từ câu nhắn
            Matcher phoneMatcher = Pattern.compile("(\\+84|0)[0-9]{8,10}").matcher(message);
            Matcher numMatcher = Pattern.compile("#?([0-9]{1,6})").matcher(message);
            String query = phoneMatcher.find() ? phoneMatcher.group() : (numMatcher.find() ? numMatcher.group(1) : "");

            if (loggedIn != null || !query.isEmpty()) {
                Map<String, Object> lookup = toolLookupCustomerStatus(
                        objectMapper.createObjectNode().put("query", query), loggedIn);
                if (Boolean.TRUE.equals(lookup.get("found"))) {
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> orders = (List<Map<String, Object>>) lookup.get("orders");
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> reservations = (List<Map<String, Object>>) lookup.get("reservations");
                    StringBuilder sb = new StringBuilder("Dạ em đã tra cứu thông tin cho quý khách:\n\n");
                    if (reservations != null && !reservations.isEmpty()) {
                        sb.append("📅 **Lịch đặt bàn gần nhất:**\n");
                        for (Map<String, Object> r : reservations) {
                            sb.append(String.format("• Mã **HS-%s** (%s lúc %s, %s khách): **%s**\n",
                                    r.get("reservationId"), r.get("date"), r.get("time"), r.get("guests"), r.get("statusVi")));
                        }
                    }
                    if (orders != null && !orders.isEmpty()) {
                        sb.append("\n🍽️ **Đơn hàng gần nhất:**\n");
                        Locale vnLocale = new Locale("vi", "VN");
                        NumberFormat cf = NumberFormat.getInstance(vnLocale);
                        for (Map<String, Object> o : orders) {
                            sb.append(String.format("• Đơn **#%s** (%s): **%s** — Tổng %sđ\n",
                                    o.get("orderId"), o.get("createdAt"), o.get("statusVi"), cf.format(o.get("finalAmount"))));
                        }
                    }
                    return ChatResponse.builder()
                            .reply(sb.toString())
                            .quickReplies(List.of("📅 Đặt bàn mới", "🏷️ Xem khuyến mãi", "🍽️ Xem thực đơn"))
                            .build();
                }
            }
            return ChatResponse.builder()
                    .reply("Dạ để tra cứu trạng thái đơn hàng hoặc lịch đặt bàn, quý khách vui lòng nhắn giúp em **Số điện thoại đặt bàn** hoặc **Mã đơn hàng** (ví dụ: `0901234567` hoặc `#12`) ạ! 🔍")
                    .quickReplies(List.of("📅 Đặt bàn mới", "☎️ Gặp lễ tân hỗ trợ"))
                    .build();
        }

        // 2. Hỏi về khuyến mãi / tính thử voucher tốt nhất
        if (lower.contains("khuyến mãi") || lower.contains("khuyen mai") ||
            lower.contains("voucher") || lower.contains("mã giảm") || lower.contains("ma giam") ||
            lower.contains("giảm giá") || lower.contains("giam gia") || lower.contains("ưu đãi") ||
            lower.contains("lợi nhất")) {

            // Kiểm tra xem khách có nhập số tiền không (VD: 450k, 500.000đ)
            Matcher kMatcher = Pattern.compile("(\\d+(?:[.,]\\d+)?)\\s*k\\b").matcher(lower);
            Matcher vndMatcher = Pattern.compile("(\\d{5,9})").matcher(lower.replace(".", "").replace(",", ""));
            Double detectedAmount = null;
            if (kMatcher.find()) {
                detectedAmount = Double.parseDouble(kMatcher.group(1).replace(",", ".")) * 1000;
            } else if (vndMatcher.find()) {
                detectedAmount = Double.parseDouble(vndMatcher.group(1));
            }

            if (detectedAmount != null && detectedAmount > 0) {
                Map<String, Object> calc = toolCalculateBestPromotion(
                        objectMapper.createObjectNode().put("orderAmount", detectedAmount));
                @SuppressWarnings("unchecked")
                Map<String, Object> best = (Map<String, Object>) calc.get("bestPromotion");
                Locale vnLocale = new Locale("vi", "VN");
                NumberFormat cf = NumberFormat.getInstance(vnLocale);
                if (best != null) {
                    String reply = String.format(
                            "Với đơn hàng **%sđ**, mã voucher có lợi nhất cho quý khách là **%s** (%s):\n" +
                            "• Giảm được: **%sđ**\n" +
                            "• Số tiền còn lại phải trả: **%sđ**\n\n" +
                            "Quý khách có thể nhập mã này tại bước Đặt món online ạ! 🎁",
                            cf.format(detectedAmount), best.get("code"), best.get("title"),
                            cf.format(best.get("discountAmount")), cf.format(best.get("finalAmount")));
                    return ChatResponse.builder()
                            .reply(reply)
                            .actionText("Đặt món & Dùng mã voucher")
                            .actionUrl("/order")
                            .quickReplies(List.of("🍽️ Gợi ý món theo ngân sách", "📅 Đặt bàn ngay"))
                            .build();
                }
            }

            try {
                List<Promotion> promotions = promotionRepository.findByStatus("ACTIVE");
                if (promotions != null && !promotions.isEmpty()) {
                    StringBuilder promoReply = new StringBuilder("Dạ, Nhà hàng Hoa Sen đang có các mã voucher hấp dẫn dành cho quý khách ạ! 🌸\n\n");
                    Locale vnLocale = new Locale("vi", "VN");
                    NumberFormat cf = NumberFormat.getInstance(vnLocale);
                    DateTimeFormatter dtf = DateTimeFormatter.ofPattern("dd/MM/yyyy");

                    for (Promotion p : promotions) {
                        String valStr = p.getType() == PromotionType.PERCENTAGE
                                ? p.getDiscountValue().stripTrailingZeros().toPlainString() + "%"
                                : cf.format(p.getDiscountValue()) + "đ";
                        String maxDiscStr = (p.getMaxDiscount() != null && p.getMaxDiscount().doubleValue() > 0)
                                ? " (tối đa " + cf.format(p.getMaxDiscount()) + "đ)"
                                : "";
                        String minOrderStr = (p.getMinOrderAmount() != null && p.getMinOrderAmount().doubleValue() > 0)
                                ? " cho đơn từ " + cf.format(p.getMinOrderAmount()) + "đ"
                                : " cho mọi đơn";

                        promoReply.append("🎁 Mã **").append(p.getCode()).append("**: ")
                                .append(p.getTitle()).append(" — Giảm **").append(valStr).append("**")
                                .append(maxDiscStr).append(minOrderStr);

                        if (p.getEndDate() != null) {
                            promoReply.append(" • HSD: ").append(p.getEndDate().format(dtf));
                        }
                        promoReply.append("\n");
                    }

                    promoReply.append("\n👉 Quý khách có thể nhắn thử *\"Đơn 500k áp mã nào lợi nhất?\"* để em tính giúp nhé! 🪷");

                    return ChatResponse.builder()
                            .reply(promoReply.toString())
                            .actionText("Đặt món & Dùng mã voucher")
                            .actionUrl("/order")
                            .quickReplies(List.of("Đơn 450k áp mã nào lợi nhất?", "🍽️ Món ăn đặc sắc"))
                            .build();
                }
            } catch (Exception e) {
                log.error("Lỗi lấy danh sách khuyến mãi cho chatbot fallback: {}", e.getMessage());
            }
        }

        if (lower.contains("đặt bàn") || lower.contains("giữ chỗ") || lower.contains("booking") || lower.contains("bàn")) {
            return ChatResponse.builder()
                    .reply("Dạ em có thể hỗ trợ đặt bàn trực tiếp ngay tại đây hoặc quý khách bấm nút bên dưới để chọn bàn trên sơ đồ ạ! Để em đặt giúp, quý khách cho em xin: **Số lượng khách, Ngày & Giờ đến, Tên và SĐT** nhé! 🌸")
                    .actionText("Mở trang đặt bàn")
                    .actionUrl("/customer#reservation")
                    .quickReplies(List.of("Bàn 4 người tối nay 19:00", "🕒 Giờ mở cửa & Địa chỉ"))
                    .build();
        }

        if (lower.contains("giờ") || lower.contains("mở cửa") || lower.contains("đóng cửa") || lower.contains("thời gian") || lower.contains("địa chỉ") || lower.contains("ở đâu") || lower.contains("hotline") || lower.contains("sđt")) {
            RestaurantSettings settings = loadRestaurantSettings();
            String resName = safeText(settings.getRestaurantName(), "Nhà hàng Hoa Sen");
            String address = safeText(settings.getAddress(), "Trung tâm TP. Hồ Chí Minh");
            String phone = safeText(settings.getPhone(), "(028) 3822 1234");
            String openingHours = safeText(settings.getOpeningHours(), "10:00 - 22:30 mỗi ngày (cả Thứ 7, Chủ nhật và Lễ Tết)");
            return ChatResponse.builder()
                    .reply(resName + " mở cửa phục vụ **" + openingHours + "**. Địa chỉ: **" + address + "** · Hotline: **" + phone + "** ạ! 🕒")
                    .quickReplies(List.of("📅 Đặt bàn ngay", "🍽️ Món ăn đặc sắc"))
                    .build();
        }

        if (lower.contains("chay") || lower.contains("rau") || lower.contains("thanh đạm")) {
            return ChatResponse.builder()
                    .reply("Hoa Sen có các món thanh đạm, rau củ và nấm tươi hữu cơ hảo hạng. Quý khách có thể xem mục thực đơn chi tiết để chọn món ưng ý nhé! 🥗")
                    .actionText("Xem thực đơn")
                    .actionUrl("/customer/menu")
                    .quickReplies(List.of("Nhóm 4 người tầm 800k ăn gì?", "🏷️ Khuyến mãi & Voucher"))
                    .build();
        }

        try {
            List<MenuItem> items = menuItemRepository.findByStatus("AVAILABLE");
            if (items != null && !items.isEmpty()) {
                StringBuilder menuIntro = new StringBuilder("Dạ, một số món đặc sắc được yêu thích tại Hoa Sen:\n");
                Locale vnLocale = new Locale("vi", "VN");
                NumberFormat cf = NumberFormat.getInstance(vnLocale);
                int count = 0;
                for (MenuItem item : items) {
                    menuIntro.append("• **").append(item.getName()).append("**: ")
                            .append(cf.format(item.getPrice())).append("đ\n");
                    count++;
                    if (count >= 4) break;
                }
                menuIntro.append("Quý khách có thể xem toàn bộ thực đơn kèm hình ảnh và giá chi tiết tại trang Thực đơn ạ! 🌸");
                return ChatResponse.builder()
                        .reply(menuIntro.toString())
                        .actionText("Xem toàn bộ thực đơn")
                        .actionUrl("/customer/menu")
                        .quickReplies(List.of("Đặt bàn ăn món này", "Có combo nào tiết kiệm không?", "🏷️ Khuyến mãi & Voucher"))
                        .build();
            }
        } catch (Exception ignored) {}

        return ChatResponse.builder()
                .reply("Dạ em là Trợ lý Hoa Sen 🌸. Em sẵn lòng hỗ trợ quý khách đặt bàn trực tiếp, tra cứu đơn hàng, gợi ý món theo ngân sách hoặc tìm mã voucher lợi nhất ạ!")
                .actionText("Xem thực đơn")
                .actionUrl("/customer/menu")
                .quickReplies(List.of("🍽️ Món ăn đặc sắc", "📅 Đặt bàn ngay", "🔍 Tra cứu đơn hàng"))
                .build();
    }

    private List<String> determineDefaultQuickReplies(String userMsg, String reply) {
        String combined = (userMsg + " " + reply).toLowerCase();
        if (combined.contains("đặt bàn") || combined.contains("hs-")) {
            return List.of("🍽️ Xem thực đơn trước", "🏷️ Xem mã voucher", "🔍 Kiểm tra bàn đã đặt");
        }
        if (combined.contains("voucher") || combined.contains("khuyến mãi") || combined.contains("giảm")) {
            return List.of("Nhóm 4 người 800k ăn gì?", "📅 Đặt bàn ngay", "🍽️ Xem thực đơn");
        }
        if (combined.contains("món") || combined.contains("combo")) {
            return List.of("Đặt bàn ăn món này", "Món nào ít cay cho trẻ em?", "Đơn 500k áp mã nào lợi nhất?");
        }
        return List.of("📅 Đặt bàn ngay", "🔍 Tra cứu đơn hàng", "🏷️ Khuyến mãi & Voucher");
    }

    private ActionSuggestion determineAction(String userMsg, String reply) {
        String combined = (userMsg + " " + reply).toLowerCase();
        if (combined.contains("hs-") && combined.contains("đặt bàn")) {
            return new ActionSuggestion(null, null);
        }
        if (combined.contains("khuyến mãi") || combined.contains("voucher") || combined.contains("mã giảm") || combined.contains("ưu đãi")) {
            return new ActionSuggestion("Đặt món & Dùng mã voucher", "/order");
        }
        if (combined.contains("đặt bàn") || combined.contains("đặt chỗ") || combined.contains("giữ chỗ")) {
            return new ActionSuggestion("Mở trang đặt bàn", "/customer#reservation");
        }
        if (combined.contains("món") || combined.contains("thực đơn") || combined.contains("menu") || combined.contains("combo")) {
            return new ActionSuggestion("Xem toàn bộ thực đơn", "/customer/menu");
        }
        return new ActionSuggestion(null, null);
    }

    private static class ActionSuggestion {
        final String actionText;
        final String actionUrl;
        ActionSuggestion(String actionText, String actionUrl) {
            this.actionText = actionText;
            this.actionUrl = actionUrl;
        }
    }
}
