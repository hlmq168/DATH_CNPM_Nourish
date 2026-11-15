package com.dath.nourish.service.nutrition;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.dath.nourish.entity.Food;
import com.dath.nourish.enums.MealType;

import lombok.RequiredArgsConstructor;

/**
 * Rule-based meal recommendations (FR-08, FR-09).
 * <ul>
 *   <li>Allergy and disliked foods are never suggested; preferred foods get a bonus.</li>
 *   <li>The daily calorie target is split over the slots (breakfast 25%, lunch 35%, snack 10%,
 *       dinner 30%, re-weighted when fewer slots are requested).</li>
 *   <li>For each slot the food and portion (0.5 to 2 servings) closest to the slot's calories and to
 *       the goal's protein ratio is chosen; a food is used at most once per day.</li>
 *   <li>Portions are then adjusted in steps of half a serving until the day is within
 *       {@value #BALANCE_TOLERANCE_PERCENT}% of the calorie target (or no step helps).</li>
 *   <li>A small date-based variation breaks near-ties, so different days get different plans.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class MealRecommender {

    static final int BALANCE_TOLERANCE_PERCENT = 5;
    static final List<BigDecimal> SERVING_OPTIONS = List.of(
            new BigDecimal("0.5"), BigDecimal.ONE, new BigDecimal("1.5"), BigDecimal.valueOf(2));
    private static final BigDecimal MIN_SERVINGS = new BigDecimal("0.5");
    private static final BigDecimal MAX_SERVINGS = new BigDecimal("3");
    private static final BigDecimal HALF = new BigDecimal("0.5");
    private static final Map<MealType, Double> SLOT_SHARES = new EnumMap<>(Map.of(
            MealType.BREAKFAST, 0.25,
            MealType.LUNCH, 0.35,
            MealType.SNACK, 0.10,
            MealType.DINNER, 0.30));
    private static final double PREFERRED_BONUS = 0.12;
    private static final double MACRO_WEIGHT = 0.5;
    private static final double VARIATION = 0.08;

    private final NutritionCalculator calculator;

    /** A chosen food and portion; nutrition is for the portion. */
    public record Pick(MealType slot, Food food, BigDecimal servings, NutritionValues nutrition) {}

    /**
     * @param candidates active foods that are allowed (allergies and disliked foods already removed)
     * @param preferred  ids of the user's preferred foods
     * @param seed       varies the choice between near-equal options (e.g. the plan date)
     */
    public List<Pick> recommend(List<MealType> slots, Collection<Food> candidates, Set<Long> preferred,
                                NutritionValues target, long seed) {
        List<MealType> ordered = slots.stream().distinct().sorted().toList();
        double shareSum = ordered.stream().mapToDouble(SLOT_SHARES::get).sum();
        double targetCalories = target.calories().doubleValue();
        double proteinRatio = targetCalories > 0
                ? target.protein().doubleValue() * 4 / targetCalories : 0.2;

        List<Pick> picks = new ArrayList<>();
        Set<Long> used = new HashSet<>();
        for (MealType slot : ordered) {
            double slotCalories = targetCalories * SLOT_SHARES.get(slot) / shareSum;
            Pick best = null;
            double bestScore = Double.MAX_VALUE;
            for (Food food : candidates) {
                if (used.contains(food.getFoodId()) || !hasCalories(food)) {
                    continue;
                }
                for (BigDecimal servings : SERVING_OPTIONS) {
                    NutritionValues n = calculator.forServings(calculator.perServing(food), servings);
                    double score = score(n, slotCalories, proteinRatio)
                            - (preferred.contains(food.getFoodId()) ? PREFERRED_BONUS : 0)
                            + variation(seed, slot, food.getFoodId());
                    if (score < bestScore) {
                        bestScore = score;
                        best = new Pick(slot, food, servings, n);
                    }
                }
            }
            if (best != null) {
                picks.add(best);
                used.add(best.food().getFoodId());
            }
        }
        return balance(picks, target.calories());
    }

    /**
     * Candidates to replace one planned meal: foods not already in the plan, each with the portion
     * whose calories are closest to the current meal, ordered by calorie difference (preferred first
     * on ties).
     */
    public List<Pick> alternatives(MealType slot, NutritionValues current, Collection<Food> candidates,
                                   Set<Long> excludedFoodIds, Set<Long> preferred, int limit) {
        double currentCalories = current.calories().doubleValue();
        List<Pick> options = new ArrayList<>();
        for (Food food : candidates) {
            if (excludedFoodIds.contains(food.getFoodId()) || !hasCalories(food)) {
                continue;
            }
            Pick best = null;
            double bestDiff = Double.MAX_VALUE;
            for (BigDecimal servings : SERVING_OPTIONS) {
                NutritionValues n = calculator.forServings(calculator.perServing(food), servings);
                double diff = Math.abs(n.calories().doubleValue() - currentCalories);
                if (diff < bestDiff) {
                    bestDiff = diff;
                    best = new Pick(slot, food, servings, n);
                }
            }
            options.add(best);
        }
        options.sort(Comparator
                .comparingDouble((Pick p) -> Math.abs(p.nutrition().calories().doubleValue() - currentCalories)
                        - (preferred.contains(p.food().getFoodId()) ? 20 : 0))
                .thenComparing(p -> p.food().getFoodName(), String.CASE_INSENSITIVE_ORDER));
        return options.stream().limit(limit).toList();
    }

    private List<Pick> balance(List<Pick> picks, BigDecimal targetCalories) {
        if (picks.isEmpty() || targetCalories.signum() <= 0) {
            return picks;
        }
        List<Pick> result = new ArrayList<>(picks);
        BigDecimal tolerance = targetCalories.multiply(BigDecimal.valueOf(BALANCE_TOLERANCE_PERCENT))
                .divide(BigDecimal.valueOf(100), 1, RoundingMode.HALF_UP);
        for (int step = 0; step < 12; step++) {
            BigDecimal gap = targetCalories.subtract(total(result));
            if (gap.abs().compareTo(tolerance) <= 0) {
                break;
            }
            BigDecimal delta = gap.signum() > 0 ? HALF : HALF.negate();
            int bestIndex = -1;
            BigDecimal bestGap = gap.abs();
            Pick bestPick = null;
            for (int i = 0; i < result.size(); i++) {
                Pick p = result.get(i);
                BigDecimal servings = p.servings().add(delta);
                if (servings.compareTo(MIN_SERVINGS) < 0 || servings.compareTo(MAX_SERVINGS) > 0) {
                    continue;
                }
                NutritionValues n = calculator.forServings(calculator.perServing(p.food()), servings);
                BigDecimal newGap = gap.subtract(n.calories().subtract(p.nutrition().calories())).abs();
                if (newGap.compareTo(bestGap) < 0) {
                    bestGap = newGap;
                    bestIndex = i;
                    bestPick = new Pick(p.slot(), p.food(), servings, n);
                }
            }
            if (bestIndex < 0) {
                break;
            }
            result.set(bestIndex, bestPick);
        }
        return result;
    }

    private static BigDecimal total(List<Pick> picks) {
        return picks.stream().map(p -> p.nutrition().calories()).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static double score(NutritionValues n, double slotCalories, double proteinRatio) {
        double calories = n.calories().doubleValue();
        double calorieScore = slotCalories > 0 ? Math.abs(calories - slotCalories) / slotCalories : 0;
        double foodProteinRatio = calories > 0 ? n.protein().doubleValue() * 4 / calories : 0;
        return calorieScore + MACRO_WEIGHT * Math.abs(foodProteinRatio - proteinRatio);
    }

    private static double variation(long seed, MealType slot, Long foodId) {
        int hash = Objects.hash(seed, slot.ordinal(), foodId);
        return Math.floorMod(hash * 2654435761L, 1000) / 1000.0 * VARIATION;
    }

    private static boolean hasCalories(Food food) {
        return food.getNutritionProfile().getEnergy() != null
                && food.getNutritionProfile().getEnergy().signum() > 0;
    }
}
