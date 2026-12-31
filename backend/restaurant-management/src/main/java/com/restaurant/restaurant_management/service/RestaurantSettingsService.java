package com.restaurant.restaurant_management.service;

import com.restaurant.restaurant_management.dto.RestaurantSettingsDto;
import com.restaurant.restaurant_management.entity.RestaurantSettings;
import com.restaurant.restaurant_management.repository.RestaurantSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class RestaurantSettingsService {

    public static final Long DEFAULT_ID = 1L;

    private final RestaurantSettingsRepository settingsRepository;

    @Transactional(readOnly = true)
    public RestaurantSettingsDto getSettings() {
        RestaurantSettings entity = settingsRepository.findById(DEFAULT_ID)
                .orElseGet(this::buildDefaultEntity);
        return toDto(entity);
    }

    @Transactional
    public RestaurantSettingsDto updateSettings(RestaurantSettingsDto dto) {
        RestaurantSettings entity = settingsRepository.findById(DEFAULT_ID)
                .orElseGet(this::buildDefaultEntity);

        if (dto.getRestaurantName() != null) {
            String trimmed = dto.getRestaurantName().trim();
            if (!trimmed.isEmpty()) {
                entity.setRestaurantName(trimmed);
            }
        }
        if (dto.getAddress() != null) {
            entity.setAddress(dto.getAddress().trim());
        }
        if (dto.getPhone() != null) {
            entity.setPhone(dto.getPhone().trim());
        }
        if (dto.getOpeningHours() != null) {
            entity.setOpeningHours(dto.getOpeningHours().trim());
        }
        if (dto.getSpecialOffers() != null) {
            entity.setSpecialOffers(dto.getSpecialOffers().trim());
        }
        if (dto.getChatbotName() != null) {
            entity.setChatbotName(dto.getChatbotName().trim());
        }
        if (dto.getChatbotTone() != null) {
            entity.setChatbotTone(dto.getChatbotTone().trim());
        }
        if (dto.getChatbotInstructions() != null) {
            entity.setChatbotInstructions(dto.getChatbotInstructions().trim());
        }

        RestaurantSettings saved = settingsRepository.save(entity);
        return toDto(saved);
    }

    private RestaurantSettings buildDefaultEntity() {
        return RestaurantSettings.builder()
                .id(DEFAULT_ID)
                .restaurantName("Nhà hàng Hoa Sen")
                .address("Trung tâm TP. Hồ Chí Minh")
                .phone("(028) 3822 1234")
                .openingHours("10:00 - 22:30 mỗi ngày (cả Thứ 7, Chủ nhật và Lễ Tết)")
                .specialOffers("Tặng món tráng miệng cho bàn từ 4 khách; Giảm 10% dịp sinh nhật khi đặt trước.")
                .chatbotName("Trợ lý Hoa Sen 🌸")
                .chatbotTone("Thân thiện, niềm nở, hiếu khách, xưng hô 'Em' và gọi khách là 'Quý khách'.")
                .chatbotInstructions("Nhà hàng có bãi đỗ xe rộng rãi miễn phí cho khách dùng bữa. Hỗ trợ phòng riêng VIP cho tiệc gia đình và tiếp khách.")
                .build();
    }

    private RestaurantSettingsDto toDto(RestaurantSettings entity) {
        return RestaurantSettingsDto.builder()
                .restaurantName(entity.getRestaurantName())
                .address(entity.getAddress())
                .phone(entity.getPhone())
                .openingHours(entity.getOpeningHours())
                .specialOffers(entity.getSpecialOffers())
                .chatbotName(entity.getChatbotName())
                .chatbotTone(entity.getChatbotTone())
                .chatbotInstructions(entity.getChatbotInstructions())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }
}
