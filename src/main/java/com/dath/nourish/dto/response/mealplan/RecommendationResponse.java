package com.dath.nourish.dto.response.mealplan;

import java.time.LocalDate;
import java.util.List;

import com.dath.nourish.dto.response.foodrecord.NutritionResponse;

/** A generated (not yet saved) plan; save it with POST /api/meal-plans and creationType RECOMMENDED. */
public record RecommendationResponse(
        LocalDate date,
        NutritionResponse dailyTotal,
        NutritionResponse target,
        List<RecommendedMealResponse> meals) {
}
