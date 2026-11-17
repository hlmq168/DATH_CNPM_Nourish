package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.foodrecord.FoodRecordComparisonResponse;
import com.dath.nourish.dto.response.foodrecord.FoodRecordResponse;
import com.dath.nourish.dto.response.foodrecord.FoodSummaryResponse;
import com.dath.nourish.dto.response.foodrecord.NutritionResponse;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import com.dath.nourish.service.nutrition.NutritionValues;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
@RequiredArgsConstructor
public class FoodRecordMapper {

    private final NutritionCalculator calculator;

    public FoodRecordResponse toResponse(FoodRecord record) {
        Long foodId = record.getFood() != null ? record.getFood().getFoodId() : null;
        return new FoodRecordResponse(
                record.getRecordId(),
                record.getMealType(),
                new FoodSummaryResponse(foodId, record.getFoodName()),
                record.getFood() == null,
                record.getServings(),
                toNutrition(calculator.ofRecord(record)),
                record.getConsumedAt(),
                toComparison(record));
    }

    public NutritionResponse toNutrition(NutritionValues values) {
        return new NutritionResponse(values.calories(), values.protein(), values.carb(), values.fat());
    }

    /** Planned vs. actual calories when the record is linked to a planned meal (FR-14). */
    private FoodRecordComparisonResponse toComparison(FoodRecord record) {
        PlannedMeal planned = record.getPlannedMeal();
        if (planned == null) {
            return null;
        }
        BigDecimal actual = calculator.round(calculator.ofRecord(record).calories());
        BigDecimal servings = planned.getServings() != null ? planned.getServings() : BigDecimal.ONE;
        NutritionValues plannedValues = null;
        if (planned.getFood() != null && planned.getFood().getEnergy() != null) {
            plannedValues = calculator.forServings(calculator.perServing(planned.getFood()), servings);
        }
        BigDecimal plannedCalories = plannedValues != null ? plannedValues.calories() : null;
        return new FoodRecordComparisonResponse(
                planned.getPlanItemId(),
                planned.getFood() != null ? planned.getFood().getFoodName() : null,
                plannedCalories,
                actual,
                plannedCalories != null ? actual.subtract(plannedCalories) : null,
                servings,
                plannedValues != null ? plannedValues.protein() : null,
                plannedValues != null ? plannedValues.carb() : null,
                plannedValues != null ? plannedValues.fat() : null,
                planned.getFood() != null ? planned.getFood().getFoodId() : null);
    }
}
