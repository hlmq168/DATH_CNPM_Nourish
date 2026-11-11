package com.dath.nourish.dto.response.mealplan;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * One reason why a meal plan was rejected with MEAL_PLAN_CONSTRAINT_VIOLATION.
 * {@code type} is ALLERGY, DISLIKED_FOOD or CALORIE_LIMIT; {@code foodId} is set for food rules.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record MealPlanConstraintDetail(String type, Long foodId, String message) {
}
