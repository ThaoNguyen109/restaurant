package com.restaurant.restaurant_management.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class GenerateDescriptionRequest {

    @NotBlank(message = "Vui lòng nhập tên món ăn trước khi tạo mô tả")
    private String name;

    private String mainIngredients;

    private String categoryName;
}
