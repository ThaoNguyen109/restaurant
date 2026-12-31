package com.restaurant.restaurant_management.controller;

import com.restaurant.restaurant_management.dto.RestaurantSettingsDto;
import com.restaurant.restaurant_management.service.GeminiService;
import com.restaurant.restaurant_management.service.RestaurantSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class RestaurantSettingsController {

    private final RestaurantSettingsService settingsService;
    private final GeminiService geminiService;

    @GetMapping
    public ResponseEntity<RestaurantSettingsDto> getSettings() {
        return ResponseEntity.ok(settingsService.getSettings());
    }

    @PutMapping
    public ResponseEntity<RestaurantSettingsDto> updateSettings(@RequestBody RestaurantSettingsDto dto) {
        RestaurantSettingsDto updated = settingsService.updateSettings(dto);
        geminiService.evictPromptCache();
        return ResponseEntity.ok(updated);
    }
}
