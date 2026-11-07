package com.dath.nourish.dto.request.foodrecord;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

/** Manually entered nutrition for ONE serving of a food that is not in the food database. */
public record NutritionInput(
        @NotNull(message = "Calories are required.")
        @PositiveOrZero(message = "Calories must not be negative.")
        @DecimalMax(value = "5000", message = "Calories per serving must not exceed 5000 kcal.")
        BigDecimal calories,

        @PositiveOrZero(message = "Protein must not be negative.")
        @DecimalMax(value = "500", message = "Protein per serving must not exceed 500 g.")
        BigDecimal proteinGrams,

        @PositiveOrZero(message = "Carbohydrate must not be negative.")
        @DecimalMax(value = "1000", message = "Carbohydrate per serving must not exceed 1000 g.")
        BigDecimal carbohydrateGrams,

        @PositiveOrZero(message = "Fat must not be negative.")
        @DecimalMax(value = "500", message = "Fat per serving must not exceed 500 g.")
        BigDecimal fatGrams) {
}
