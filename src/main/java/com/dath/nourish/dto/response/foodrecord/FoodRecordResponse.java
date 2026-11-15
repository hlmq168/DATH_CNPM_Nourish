package com.dath.nourish.dto.response.foodrecord;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** A food record; {@code comparison} is present only when the record is linked to a planned meal. */
public record FoodRecordResponse(
        Long id,
        String mealType,
        FoodSummaryResponse food,
        boolean manualEntry,
        BigDecimal servings,
        NutritionPerServingResponse nutritionPerServing,
        NutritionResponse nutrition,
        LocalDateTime consumedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        FoodRecordComparisonResponse comparison,
        boolean eaten,
        boolean isEdited) {
}
