package com.dath.nourish.service.nutrition;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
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
 *   <li>A bounded beam search chooses distinct foods and serving sizes for all slots together.</li>
 *   <li>A short local search refines the plan's daily calories, protein, carbohydrate and fat.</li>
 *   <li>5% calories and 15% macronutrient deviations are optimization targets, not guarantees;
 *       insufficient candidate foods may make them unattainable.</li>
 *   <li>Small seeded variation breaks near-ties without overriding nutritional fit.</li>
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
    private static final int BEAM_WIDTH = 48;
    private static final int SLOT_CANDIDATES = 32;
    private static final double MACRO_TOLERANCE = 0.15;
    private static final Map<MealType, Double> SLOT_SHARES = new EnumMap<>(Map.of(
            MealType.BREAKFAST, 0.25,
            MealType.LUNCH, 0.35,
            MealType.SNACK, 0.10,
            MealType.DINNER, 0.30));
    private static final double PREFERRED_BONUS = 0.015;
    private static final double VARIATION = 0.008;

    private final NutritionCalculator calculator;

    /** A chosen food and portion; nutrition is for the portion. */
    public record Pick(MealType slot, Food food, BigDecimal servings, NutritionValues nutrition) {}

    /**
     * @param candidates active foods that are allowed (allergies and disliked foods already removed)
     * @param preferred  ids of the user's preferred foods
     * @param seed       varies the choice between near-equal options (e.g. the plan date)
     */
    private record Candidate(Pick pick, double initialScore) {}
    private record Beam(List<Pick> picks, NutritionValues total, double rating) {}

    public List<Pick> recommend(List<MealType> slots, Collection<Food> candidates, Set<Long> preferred,
                                NutritionValues target, long seed) {
        List<MealType> ordered = slots.stream().distinct().sorted().toList();
        if (ordered.isEmpty() || candidates.isEmpty()) return List.of();
        double shareSum = ordered.stream().mapToDouble(SLOT_SHARES::get).sum();
        List<Beam> beam = List.of(new Beam(List.of(), NutritionValues.ZERO, 0));
        double processedShare = 0;
        for (MealType slot : ordered) {
            double slotShare = SLOT_SHARES.get(slot) / shareSum;
            processedShare += slotShare;
            NutritionValues slotTarget = scale(target, slotShare);
            NutritionValues partialTarget = scale(target, processedShare);
            List<Candidate> options = new ArrayList<>();
            for (Food food : candidates) {
                if (!hasCalories(food)) continue;
                NutritionValues unit = calculator.perServing(food);
                for (BigDecimal serving : SERVING_OPTIONS) {
                    NutritionValues n = calculator.forServings(unit, serving);
                    Pick pick = new Pick(slot, food, serving, n);
                    options.add(new Candidate(pick,
                            objective(n, slotTarget) + preferenceTieBreak(pick, preferred, seed)));
                }
            }
            options.sort(Comparator.comparingDouble(Candidate::initialScore));
            // Retain multiple foods, not only several servings of the same food.
            List<Pick> top = new ArrayList<>();
            Map<Long, Integer> portionsPerFood = new java.util.HashMap<>();
            for (Candidate option : options) {
                long id = option.pick().food().getFoodId();
                if (portionsPerFood.getOrDefault(id, 0) >= 2) continue;
                top.add(option.pick());
                portionsPerFood.merge(id, 1, Integer::sum);
                if (top.size() >= SLOT_CANDIDATES) break;
            }
            List<Beam> next = new ArrayList<>();
            for (Beam state : beam) {
                for (Pick pick : top) {
                    if (state.picks().stream().anyMatch(p -> p.food().getFoodId().equals(pick.food().getFoodId()))) {
                        continue;
                    }
                    List<Pick> used = new ArrayList<>(state.picks());
                    used.add(pick);
                    NutritionValues total = state.total().plus(pick.nutrition());
                    double bonus = used.stream().mapToDouble(p -> preferenceTieBreak(p, preferred, seed)).sum();
                    next.add(new Beam(used, total, objective(total, partialTarget) + bonus));
                }
            }
            if (next.isEmpty()) break;
            next.sort(Comparator.comparingDouble(Beam::rating));
            beam = new ArrayList<>(next.subList(0, Math.min(BEAM_WIDTH, next.size())));
        }
        if (beam.isEmpty()) return List.of();
        // Select using the full-day target, including when the catalog is too small.
        Beam best = beam.stream().min(Comparator.comparingDouble(b -> objective(b.total(), target)
                + b.picks().stream().mapToDouble(p -> preferenceTieBreak(p, preferred, seed)).sum()))
                .orElseThrow();
        return refine(best.picks(), candidates, preferred, target, seed);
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

    /** Coordinate-descent food/portion replacements; fixed iteration budget. */
    private List<Pick> refine(List<Pick> picks, Collection<Food> candidates, Set<Long> preferred,
                              NutritionValues target, long seed) {
        List<Pick> result = new ArrayList<>(picks);
        NutritionValues total = sum(result);
        double best = totalScore(result, total, preferred, target, seed);
        for (int pass = 0; pass < 3; pass++) {
            boolean improved = false;
            for (int i = 0; i < result.size(); i++) {
                Pick old = result.get(i);
                Pick better = old;
                NutritionValues nextTotal = total;
                double nextScore = best;
                for (Food food : candidates) {
                    if (!hasCalories(food)) continue;
                    long id = food.getFoodId();
                    boolean usedElsewhere = false;
                    for (int j = 0; j < result.size(); j++) {
                        if (i != j && result.get(j).food().getFoodId().equals(id)) {
                            usedElsewhere = true;
                            break;
                        }
                    }
                    if (usedElsewhere) continue;
                    NutritionValues unit = calculator.perServing(food);
                    for (BigDecimal amount = MIN_SERVINGS; amount.compareTo(MAX_SERVINGS) <= 0;
                         amount = amount.add(HALF)) {
                        NutritionValues nutrition = calculator.forServings(unit, amount);
                        Pick replacement = new Pick(old.slot(), food, amount, nutrition);
                        NutritionValues updatedTotal = subtract(total, old.nutrition()).plus(nutrition);
                        double rating = objective(updatedTotal, target)
                                + totalTieBreak(result, preferred, seed)
                                - preferenceTieBreak(old, preferred, seed)
                                + preferenceTieBreak(replacement, preferred, seed);
                        if (rating + 1e-9 < nextScore) {
                            better = replacement;
                            nextTotal = updatedTotal;
                            nextScore = rating;
                        }
                    }
                }
                if (better != old) {
                    result.set(i, better);
                    total = nextTotal;
                    best = nextScore;
                    improved = true;
                }
            }
            if (!improved) break;
        }
        return result;
    }

    private static NutritionValues sum(List<Pick> picks) {
        NutritionValues total = NutritionValues.ZERO;
        for (Pick pick : picks) total = total.plus(pick.nutrition());
        return total;
    }

    private static NutritionValues subtract(NutritionValues a, NutritionValues b) {
        return new NutritionValues(a.calories().subtract(b.calories()),
                a.protein().subtract(b.protein()), a.carb().subtract(b.carb()), a.fat().subtract(b.fat()));
    }

    private static NutritionValues scale(NutritionValues v, double factor) {
        BigDecimal amount = BigDecimal.valueOf(factor);
        return new NutritionValues(v.calories().multiply(amount), v.protein().multiply(amount),
                v.carb().multiply(amount), v.fat().multiply(amount));
    }

    /** Strongly penalize deviations beyond calorie ±5% / macro ±15%. */
    private static double objective(NutritionValues actual, NutritionValues target) {
        return deviation(actual.calories(), target.calories(), 0.05, 4)
                + deviation(actual.protein(), target.protein(), MACRO_TOLERANCE, 1)
                + deviation(actual.carb(), target.carb(), MACRO_TOLERANCE, 1)
                + deviation(actual.fat(), target.fat(), MACRO_TOLERANCE, 1);
    }

    private static double deviation(BigDecimal actual, BigDecimal target, double tolerance, double weight) {
        if (target == null || target.signum() <= 0) return 0;
        double delta = Math.abs(actual.doubleValue() / target.doubleValue() - 1);
        double excessive = Math.max(0, delta - tolerance);
        return weight * (delta * delta + 30 * excessive * excessive);
    }

    private static double preferenceTieBreak(Pick pick, Set<Long> preferred, long seed) {
        return variation(seed, pick.slot(), pick.food().getFoodId())
                - (preferred.contains(pick.food().getFoodId()) ? PREFERRED_BONUS : 0);
    }

    private static double totalTieBreak(List<Pick> picks, Set<Long> preferred, long seed) {
        return picks.stream().mapToDouble(p -> preferenceTieBreak(p, preferred, seed)).sum();
    }

    private static double totalScore(List<Pick> picks, NutritionValues sum, Set<Long> preferred,
                                     NutritionValues target, long seed) {
        return objective(sum, target) + totalTieBreak(picks, preferred, seed);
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
