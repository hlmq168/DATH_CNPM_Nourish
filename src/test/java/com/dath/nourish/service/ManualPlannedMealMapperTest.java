package com.dath.nourish.service;

import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.mapper.MealPlanMapper;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class ManualPlannedMealMapperTest {
    @Test
    void customFoodHasCorrectNutritionAndNoCatalogId() {
        PlannedMeal meal = new PlannedMeal();
        meal.setPlanItemId(11L);
        meal.setMealType("LUNCH");
        meal.setCustomFoodName("Custom chicken bowl");
        meal.setManualEnergy(new BigDecimal("200"));
        meal.setManualProtein(new BigDecimal("15"));
        meal.setManualCarb(new BigDecimal("20"));
        meal.setManualFat(new BigDecimal("8"));
        meal.setServings(new BigDecimal("2"));

        var output = new MealPlanMapper(new NutritionCalculator()).toPlannedMeal(meal);
        assertThat(output.foodId()).isNull();
        assertThat(output.foodName()).isEqualTo("Custom chicken bowl");
        assertThat(output.calories()).isEqualByComparingTo("400");
        assertThat(output.proteinGrams()).isEqualByComparingTo("30");
    }
}
