package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.mealplan.MealPlanResponse;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class MealPlanMapperTest {

    @Test
    void summaryCountsFoodItemsRatherThanOccupiedMealSlots() {
        MealPlan plan = new MealPlan();
        plan.setPlanId(1L);
        plan.setName("Saved plan");
        plan.setCreationType("MANUAL");
        plan.setStatus("INACTIVE");

        MealPlanResponse response = new MealPlanMapper(new NutritionCalculator()).toSummary(
                plan,
                List.of(plannedMeal("LUNCH"), plannedMeal("LUNCH"), plannedMeal("DINNER")));

        assertThat(response.mealCount()).isEqualTo(3);
    }

    private static PlannedMeal plannedMeal(String type) {
        PlannedMeal meal = new PlannedMeal();
        meal.setMealType(type);
        meal.setServings(BigDecimal.ONE);
        meal.setManualEnergy(BigDecimal.ZERO);
        meal.setManualProtein(BigDecimal.ZERO);
        meal.setManualCarb(BigDecimal.ZERO);
        meal.setManualFat(BigDecimal.ZERO);
        return meal;
    }
}
