package com.dath.nourish.validation;

import com.dath.nourish.dto.request.foodrecord.CreateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.ManualFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.NutritionInput;
import com.dath.nourish.dto.request.foodrecord.SetEatenRequest;
import com.dath.nourish.dto.request.mealplan.CreateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.PlannedMealInput;
import com.dath.nourish.dto.request.user.UpdatePreferenceRequest;
import com.dath.nourish.enums.CreationType;
import com.dath.nourish.enums.MealType;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

/** Actual Bean Validation constraints used by the controllers (no database required). */
class RequestValidationRegressionTest {
    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }
    @AfterAll static void tearDown() { factory.close(); }

    @Test void recordNeedsFoodTypeAndPositivePortions() {
        var invalid = new CreateFoodRecordRequest(null, null, null, BigDecimal.ZERO, null);
        assertThat(paths(invalid)).contains("mealType", "foodId", "servings");
    }

    @Test void recordRejectsPortionAboveTwenty() {
        var invalid = new CreateFoodRecordRequest(MealType.LUNCH, 1L, null,
                new BigDecimal("20.01"), null);
        assertThat(paths(invalid)).contains("servings");
    }

    @Test void manualNutritionChecksNestedNegativeCalories() {
        var invalid = new ManualFoodRecordRequest(MealType.DINNER, "Custom meal", null,
                BigDecimal.ONE, new NutritionInput(new BigDecimal("-1"), BigDecimal.ONE,
                        BigDecimal.ZERO, BigDecimal.ZERO), null);
        assertThat(paths(invalid)).contains("manualNutrition.calories");
    }

    @Test void manualRecordCannotUseBlankName() {
        var invalid = new ManualFoodRecordRequest(MealType.DINNER, "  ", null,
                BigDecimal.ONE, new NutritionInput(BigDecimal.ONE, null, null, null), null);
        assertThat(paths(invalid)).contains("customFoodName");
    }

    @Test void checkRequiresExplicitBooleanState() {
        assertThat(paths(new SetEatenRequest(null))).contains("eaten");
        assertThat(paths(new SetEatenRequest(false))).isEmpty();
    }

    @Test void manualPlanItemRequiresMealSlotAndPositiveServings() {
        var invalid = new CreateMealPlanRequest("My plan", null, CreationType.MANUAL,
                List.of(new PlannedMealInput(null, null, null, BigDecimal.ZERO,
                        "Egg salad", new NutritionInput(BigDecimal.ONE, null, null, null))));
        assertThat(paths(invalid)).contains("meals[0].slot", "meals[0].servings");
    }

    @Test void cannotSubmitMoreThanThirtyPlanFoods() {
        var meals = IntStream.range(0, 31).mapToObj(i ->
                new PlannedMealInput(null, MealType.LUNCH, (long) i + 1, BigDecimal.ONE)).toList();
        assertThat(paths(new CreateMealPlanRequest("Big plan", null, CreationType.MANUAL, meals)))
                .contains("meals");
    }

    @Test void preferenceIdsMustBePositiveAndNonNull() {
        assertThat(paths(new UpdatePreferenceRequest(List.of(0L), null, null)))
                .anyMatch(path -> path.startsWith("preferredFoodIds"));
        assertThat(paths(new UpdatePreferenceRequest(List.of(1L), null, null))).isEmpty();
    }

    private static <T> List<String> paths(T request) {
        return validator.validate(request).stream()
                .map(v -> v.getPropertyPath().toString())
                .collect(Collectors.toList());
    }
}
