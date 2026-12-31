package com.restaurant.restaurant_management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpsellRequest {

    private List<CartItemDto> items = new ArrayList<>();

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CartItemDto {
        private String itemType; // MENU_ITEM or COMBO
        private Long id;
        private String name;
        private Integer quantity;
    }
}
