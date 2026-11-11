package com.dath.nourish.dto.response.mealplan;

import java.util.List;

public record MealAlternativesResponse(
        CurrentMealResponse currentMeal,
        List<MealAlternativeResponse> alternatives) {
}
