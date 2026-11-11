package com.dath.nourish.dto.response.goal;

import java.math.BigDecimal;

/**
 * Recommended daily targets. Nothing is saved: the user reviews (and may customise) the values,
 * then creates or updates the goal with POST/PATCH /api/nutrition-goals.
 * {@code bmr} and {@code tdee} are returned so the client can explain how the targets were derived.
 */
public record GoalRecommendationResponse(
        BigDecimal dailyCalories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        BigDecimal bmr,
        BigDecimal tdee,
        int age,
        String gender) {
}
