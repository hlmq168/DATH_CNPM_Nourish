package com.dath.nourish.dto.request.admin;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Body of POST /api/admin/foods. Nutrition values are for ONE serving. */
public record CreateFoodRequest(
        @NotBlank(message = "Food name is required.")
        @Size(max = 255, message = "Food name must not exceed 255 characters.")
        String name,

        @NotNull(message = "Serving size is required.")
        @Positive(message = "Serving size must be greater than zero.")
        @DecimalMax(value = "5000", message = "Serving size must not exceed 5000.")
        BigDecimal servingSize,

        @NotBlank(message = "Serving unit is required.")
        @Size(max = 20, message = "Serving unit must not exceed 20 characters.")
        String servingUnit,

        @NotNull(message = "Calories are required.")
        @PositiveOrZero(message = "Calories must not be negative.")
        @DecimalMax(value = "5000", message = "Calories per serving must not exceed 5000 kcal.")
        BigDecimal calories,

        @NotNull(message = "Protein is required.")
        @PositiveOrZero(message = "Protein must not be negative.")
        @DecimalMax(value = "500", message = "Protein per serving must not exceed 500 g.")
        BigDecimal proteinGrams,

        @NotNull(message = "Carbohydrate is required.")
        @PositiveOrZero(message = "Carbohydrate must not be negative.")
        @DecimalMax(value = "1000", message = "Carbohydrate per serving must not exceed 1000 g.")
        BigDecimal carbohydrateGrams,

        @NotNull(message = "Fat is required.")
        @PositiveOrZero(message = "Fat must not be negative.")
        @DecimalMax(value = "500", message = "Fat per serving must not exceed 500 g.")
        BigDecimal fatGrams) {
}
