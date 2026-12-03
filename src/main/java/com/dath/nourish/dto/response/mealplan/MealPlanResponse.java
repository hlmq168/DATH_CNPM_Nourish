package com.dath.nourish.dto.response.mealplan;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Summary of a meal plan. {@code status} is ACTIVE for the plan currently followed on its date and
 * INACTIVE for older plans of the same date; {@code mealCount} counts planned food items.
 */
public record MealPlanResponse(
        Long id,
        String name,
        LocalDate date,
        String creationType,
        String status,
        BigDecimal totalCalories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        int mealCount) {
}
