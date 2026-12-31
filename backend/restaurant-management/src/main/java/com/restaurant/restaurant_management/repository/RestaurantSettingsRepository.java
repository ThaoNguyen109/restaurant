package com.restaurant.restaurant_management.repository;

import com.restaurant.restaurant_management.entity.RestaurantSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RestaurantSettingsRepository extends JpaRepository<RestaurantSettings, Long> {
}
