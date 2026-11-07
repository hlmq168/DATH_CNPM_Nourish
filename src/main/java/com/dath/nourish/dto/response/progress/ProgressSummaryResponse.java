package com.dath.nourish.dto.response.progress;

import java.math.BigDecimal;

/**
 * Averages are taken over the days that have at least one food record ({@code daysLogged}),
 * so days the user did not log do not drag the averages down.
 * Percentages compare the averages with the current goal and are null when no goal is set.
 */
public record ProgressSummaryResponse(
        int daysLogged,
        BigDecimal averageCalories,
        BigDecimal averageProteinGrams,
        BigDecimal averageCarbohydrateGrams,
        BigDecimal averageFatGrams,
        BigDecimal caloriePercentage,
        BigDecimal proteinPercentage,
        BigDecimal carbohydratePercentage,
        BigDecimal fatPercentage) {
}
