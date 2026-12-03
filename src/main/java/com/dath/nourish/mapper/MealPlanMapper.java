package com.dath.nourish.mapper;

import java.util.Comparator;
import java.util.List;

import org.springframework.stereotype.Component;

import com.dath.nourish.dto.response.foodrecord.NutritionResponse;
import com.dath.nourish.dto.response.mealplan.CurrentMealResponse;
import com.dath.nourish.dto.response.mealplan.MealAlternativeResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanResponse;
import com.dath.nourish.dto.response.mealplan.PlannedMealResponse;
import com.dath.nourish.dto.response.mealplan.RecommendedMealResponse;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.enums.MealType;
import com.dath.nourish.service.nutrition.MealRecommender.Pick;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import com.dath.nourish.service.nutrition.NutritionValues;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class MealPlanMapper {

    /** Slots in the order of a day; items of the same slot keep their creation order. */
    public static final Comparator<PlannedMeal> DAY_ORDER = Comparator
            .comparing((PlannedMeal m) -> MealType.valueOf(m.getMealType()))
            .thenComparing(PlannedMeal::getPlanItemId, Comparator.nullsLast(Comparator.naturalOrder()));

    private final NutritionCalculator calculator;

    /** Nutrition of a planned meal: the food's values for one serving times the planned servings. */
    public NutritionValues nutritionOf(PlannedMeal meal) {
        NutritionValues perServing = meal.getFood() != null
                ? calculator.perServing(meal.getFood())
                : new NutritionValues(meal.getManualEnergy(), zero(meal.getManualProtein()),
                        zero(meal.getManualCarb()), zero(meal.getManualFat()));
        return calculator.forServings(perServing, meal.getServings());
    }

    private static java.math.BigDecimal zero(java.math.BigDecimal value) {
        return value == null ? java.math.BigDecimal.ZERO : value;
    }

    public NutritionValues totalOf(List<PlannedMeal> meals) {
        NutritionValues total = NutritionValues.ZERO;
        for (PlannedMeal meal : meals) {
            total = total.plus(nutritionOf(meal));
        }
        return total;
    }

    public MealPlanResponse toSummary(MealPlan plan, List<PlannedMeal> meals) {
        NutritionValues total = totalOf(meals);
        int mealCount = meals.size();
        return new MealPlanResponse(
                plan.getPlanId(),
                plan.getName(),
                plan.getPlanDate(),
                plan.getCreationType(),
                plan.getStatus(),
                calculator.round(total.calories()),
                calculator.round(total.protein()),
                calculator.round(total.carb()),
                calculator.round(total.fat()),
                mealCount);
    }

    public MealPlanDetailResponse toDetail(
            MealPlan plan,
            List<PlannedMeal> meals,
            NutritionGoal goal,
            Long sourceTemplateId,
            boolean templateModified,
            boolean templateDeleted) {
        List<PlannedMealResponse> items = meals.stream().sorted(DAY_ORDER).map(this::toPlannedMeal).toList();
        return new MealPlanDetailResponse(
                plan.getPlanId(),
                plan.getName(),
                plan.getPlanDate(),
                plan.getCreationType(),
                plan.getStatus(),
                toNutrition(totalOf(meals)),
                toTarget(goal),
                items,
                sourceTemplateId,
                templateModified,
                templateDeleted);
    }

    public PlannedMealResponse toPlannedMeal(PlannedMeal meal) {
        NutritionValues n = nutritionOf(meal);
        return new PlannedMealResponse(
                meal.getPlanItemId(),
                meal.getMealType(),
                meal.getFood() != null ? meal.getFood().getFoodId() : null,
                meal.getFood() != null ? meal.getFood().getFoodName() : meal.getCustomFoodName(),
                meal.getServings(),
                n.calories(), n.protein(), n.carb(), n.fat());
    }

    public CurrentMealResponse toCurrentMeal(PlannedMeal meal) {
        NutritionValues n = nutritionOf(meal);
        return new CurrentMealResponse(
                meal.getPlanItemId(),
                meal.getMealType(),
                meal.getFood() != null ? meal.getFood().getFoodId() : null,
                meal.getFood() != null ? meal.getFood().getFoodName() : meal.getCustomFoodName(),
                meal.getServings(),
                n.calories(), n.protein(), n.carb(), n.fat());
    }

    public RecommendedMealResponse toRecommended(Pick pick) {
        NutritionValues n = pick.nutrition();
        return new RecommendedMealResponse(
                pick.slot().name(),
                pick.food().getFoodId(),
                pick.food().getFoodName(),
                pick.servings(),
                n.calories(), n.protein(), n.carb(), n.fat());
    }

    public MealAlternativeResponse toAlternative(Pick pick, NutritionValues current, boolean preferred) {
        NutritionValues n = pick.nutrition();
        return new MealAlternativeResponse(
                pick.food().getFoodId(),
                pick.food().getFoodName(),
                pick.servings(),
                n.calories(), n.protein(), n.carb(), n.fat(),
                calculator.round(n.calories().subtract(current.calories())),
                preferred);
    }

    public NutritionResponse toNutrition(NutritionValues v) {
        return new NutritionResponse(calculator.round(v.calories()), calculator.round(v.protein()),
                calculator.round(v.carb()), calculator.round(v.fat()));
    }

    public NutritionResponse toTarget(NutritionGoal goal) {
        if (goal == null) {
            return null;
        }
        return new NutritionResponse(goal.getEnergyTarget(), goal.getProteinTarget(),
                goal.getCarbTarget(), goal.getFatTarget());
    }

    public static NutritionValues targetValues(NutritionGoal goal) {
        return new NutritionValues(goal.getEnergyTarget(), goal.getProteinTarget(),
                goal.getCarbTarget(), goal.getFatTarget());
    }
}
