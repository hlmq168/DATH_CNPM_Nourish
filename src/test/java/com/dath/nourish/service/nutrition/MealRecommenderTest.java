package com.dath.nourish.service.nutrition;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.NutritionProfile;
import com.dath.nourish.enums.MealType;
import com.dath.nourish.service.nutrition.MealRecommender.Pick;

class MealRecommenderTest {

    private final MealRecommender recommender = new MealRecommender(new NutritionCalculator());

    private final List<Food> foods = List.of(
            food(1, "Beef pho", 450, 25, 60, 12),
            food(2, "Broken rice with grilled pork", 650, 30, 80, 22),
            food(3, "Banh mi with pork", 420, 18, 50, 16),
            food(5, "Grilled chicken breast", 165, 31, 0, 3.6),
            food(9, "Oatmeal with banana", 300, 8, 54, 6),
            food(10, "Banana", 105, 1.3, 27, 0.4),
            food(12, "Greek yogurt", 100, 17, 6, 0.7),
            food(14, "Tofu stir-fry with rice", 520, 22, 70, 16));

    private final NutritionValues target = new NutritionValues(bd("2150"), bd("120"), bd("250"), bd("70"));

    @Test
    void fillsEverySlotOnceWithDifferentFoods() {
        List<Pick> picks = recommender.recommend(
                List.of(MealType.BREAKFAST, MealType.LUNCH, MealType.SNACK, MealType.DINNER),
                foods, Set.of(), target, 20_000);

        assertThat(picks).extracting(Pick::slot)
                .containsExactly(MealType.BREAKFAST, MealType.LUNCH, MealType.SNACK, MealType.DINNER);
        assertThat(picks).extracting(p -> p.food().getFoodId()).doesNotHaveDuplicates();
    }

    @Test
    void dailyTotalIsCloseToTheCalorieTarget() {
        List<Pick> picks = recommender.recommend(
                List.of(MealType.BREAKFAST, MealType.LUNCH, MealType.SNACK, MealType.DINNER),
                foods, Set.of(), target, 20_001);

        BigDecimal total = picks.stream().map(p -> p.nutrition().calories()).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(total.subtract(target.calories()).abs())
                .isLessThanOrEqualTo(target.calories().multiply(bd("0.10")));
    }

    @Test
    void balancesAllNutrientsWhenAFeasibleCombinationExists() {
        List<Food> available = List.of(foods.get(1), foods.get(3), foods.get(4), foods.get(5));
        NutritionValues feasible = new NutritionValues(bd("1220"), bd("70.3"), bd("161"), bd("32"));
        List<Pick> picks = recommender.recommend(
                List.of(MealType.BREAKFAST, MealType.LUNCH, MealType.SNACK, MealType.DINNER),
                available, Set.of(), feasible, 100L);
        assertThat(picks).hasSize(4);
        NutritionValues achieved = picks.stream().map(Pick::nutrition)
                .reduce(NutritionValues.ZERO, NutritionValues::plus);
        assertThat(achieved.calories().subtract(feasible.calories()).abs())
                .isLessThanOrEqualTo(feasible.calories().multiply(bd("0.05")));
        assertThat(achieved.protein().subtract(feasible.protein()).abs())
                .isLessThanOrEqualTo(feasible.protein().multiply(bd("0.15")));
        assertThat(achieved.carb().subtract(feasible.carb()).abs())
                .isLessThanOrEqualTo(feasible.carb().multiply(bd("0.15")));
        assertThat(achieved.fat().subtract(feasible.fat()).abs())
                .isLessThanOrEqualTo(feasible.fat().multiply(bd("0.15")));
    }

    @Test
    void impossibleGoalStillProducesOnlyAvailableFoods() {
        List<Pick> picks = recommender.recommend(
                List.of(MealType.BREAKFAST, MealType.LUNCH), List.of(foods.get(5)),
                Set.of(), target, 101L);
        assertThat(picks).hasSize(1);
        assertThat(picks.get(0).food().getFoodId()).isEqualTo(foods.get(5).getFoodId());
    }

    @Test
    void neverUsesFoodsThatAreNotCandidates() {
        List<Food> withoutPho = foods.stream().filter(f -> f.getFoodId() != 1L).toList();

        List<Pick> picks = recommender.recommend(List.of(MealType.BREAKFAST, MealType.LUNCH, MealType.DINNER),
                withoutPho, Set.of(), target, 20_002);

        assertThat(picks).extracting(p -> p.food().getFoodId()).doesNotContain(1L);
    }

    @Test
    void alternativesExcludeCurrentFoodsAndAreSortedByCalorieDifference() {
        NutritionValues current = new NutritionValues(bd("650"), bd("30"), bd("80"), bd("22"));

        List<Pick> picks = recommender.alternatives(MealType.LUNCH, current, foods, Set.of(2L), Set.of(), 3);

        assertThat(picks).hasSize(3);
        assertThat(picks).extracting(p -> p.food().getFoodId()).doesNotContain(2L);
        double first = Math.abs(picks.get(0).nutrition().calories().doubleValue() - 650);
        double last = Math.abs(picks.get(2).nutrition().calories().doubleValue() - 650);
        assertThat(first).isLessThanOrEqualTo(last);
    }

    private static Food food(long id, String name, double kcal, double protein, double carb, double fat) {
        Food f = new Food();
        f.setFoodId(id);
        f.setFoodName(name);
        f.setIsActive(true);
        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(BigDecimal.ONE);
        profile.setServingUnit("serving");
        profile.setEnergy(BigDecimal.valueOf(kcal));
        profile.setProtein(BigDecimal.valueOf(protein));
        profile.setCarb(BigDecimal.valueOf(carb));
        profile.setFat(BigDecimal.valueOf(fat));
        f.setNutritionProfile(profile);
        return f;
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
