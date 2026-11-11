package com.dath.nourish.dto.request.admin;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * Body of PATCH /api/admin/foods/{foodId}. Omitted (null) fields stay unchanged.
 * {@code active = false} hides the food from search and meal planning; past records keep their values.
 */
public record UpdateFoodRequest(
        @Size(min = 1, max = 255, message = "Food name must be between 1 and 255 characters.")
        @Pattern(regexp = ".*\\S.*", message = "Food name must not be blank.")
        String name,

        @Positive(message = "Serving size must be greater than zero.")
        @DecimalMax(value = "5000", message = "Serving size must not exceed 5000.")
        BigDecimal servingSize,

        @Size(min = 1, max = 20, message = "Serving unit must be between 1 and 20 characters.")
        @Pattern(regexp = ".*\\S.*", message = "Serving unit must not be blank.")
        String servingUnit,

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
        BigDecimal fatGrams,

        Boolean active) {
}
