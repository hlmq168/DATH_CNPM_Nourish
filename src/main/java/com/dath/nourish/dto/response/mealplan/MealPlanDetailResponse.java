package com.dath.nourish.dto.response.mealplan;

import java.time.LocalDate;
import java.util.List;

import com.dath.nourish.dto.response.foodrecord.NutritionResponse;

/** A meal plan with its foods; {@code target} is the current nutrition goal (null if none is set). */
public record MealPlanDetailResponse(
        Long id,
        String name,
        LocalDate date,
        String creationType,
        String status,
        NutritionResponse dailyTotal,
        NutritionResponse target,
        List<PlannedMealResponse> meals,
        Long sourceTemplateId,
        boolean templateModified,
        boolean templateDeleted) {
}
