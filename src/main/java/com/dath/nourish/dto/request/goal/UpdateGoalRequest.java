package com.dath.nourish.dto.request.goal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

/** Body of PATCH /api/nutrition-goals. Omitted (null) fields keep their current value. */
public record UpdateGoalRequest(
        @DecimalMin(value = "800", message = "Daily calories must be at least 800 kcal.")
        @DecimalMax(value = "6000", message = "Daily calories must not exceed 6000 kcal.")
        BigDecimal dailyCalories,

        @Positive(message = "Protein target must be greater than zero.")
        @DecimalMax(value = "500", message = "Protein target must not exceed 500 g.")
        BigDecimal proteinGrams,

        @Positive(message = "Carbohydrate target must be greater than zero.")
        @DecimalMax(value = "1000", message = "Carbohydrate target must not exceed 1000 g.")
        BigDecimal carbohydrateGrams,

        @Positive(message = "Fat target must be greater than zero.")
        @DecimalMax(value = "400", message = "Fat target must not exceed 400 g.")
        BigDecimal fatGrams) {
}
