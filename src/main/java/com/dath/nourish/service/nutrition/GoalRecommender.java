package com.dath.nourish.service.nutrition;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.stereotype.Component;

import com.dath.nourish.enums.ActivityLevel;
import com.dath.nourish.enums.Gender;
import com.dath.nourish.enums.GoalType;

/**
 * Rule-based daily targets for UC-05.
 * <ol>
 *   <li>BMR with the Mifflin-St Jeor equation:
 *       {@code 10 x weight(kg) + 6.25 x height(cm) - 5 x age + s},
 *       s = +5 (male), -161 (female), -78 (other: the average of both).</li>
 *   <li>TDEE = BMR x activity factor (1.2 / 1.55 / 1.725 / 1.9).</li>
 *   <li>Calories = TDEE - 500 (lose), + 300 (gain) or unchanged (maintain), never below a safe floor
 *       (1200 kcal for women, 1500 kcal otherwise, or the TDEE if that is lower), rounded to 10 kcal.</li>
 *   <li>Protein = 1.8 g/kg (lose, gain) or 1.4 g/kg (maintain), at most 30% of the calories;
 *       fat = 25% of the calories; carbohydrate = the remaining calories.</li>
 * </ol>
 */
@Component
public class GoalRecommender {

    static final BigDecimal LOSE_ADJUSTMENT = BigDecimal.valueOf(-500);
    static final BigDecimal GAIN_ADJUSTMENT = BigDecimal.valueOf(300);
    static final BigDecimal MIN_CALORIES = BigDecimal.valueOf(800);
    static final BigDecimal MAX_CALORIES = BigDecimal.valueOf(6000);

    private static final BigDecimal FAT_SHARE = new BigDecimal("0.25");
    private static final BigDecimal MAX_PROTEIN_SHARE = new BigDecimal("0.30");
    private static final BigDecimal FOUR = BigDecimal.valueOf(4);
    private static final BigDecimal NINE = BigDecimal.valueOf(9);
    private static final BigDecimal TEN = BigDecimal.TEN;

    public record Result(BigDecimal calories, BigDecimal protein, BigDecimal carb, BigDecimal fat,
                         BigDecimal bmr, BigDecimal tdee) {}

    public Result recommend(Gender gender, int age, BigDecimal weightKg, BigDecimal heightCm,
                            ActivityLevel activity, GoalType goal) {
        BigDecimal bmr = BigDecimal.TEN.multiply(weightKg)
                .add(new BigDecimal("6.25").multiply(heightCm))
                .subtract(BigDecimal.valueOf(5L * age))
                .add(genderConstant(gender));
        BigDecimal tdee = bmr.multiply(activity.getFactor());

        BigDecimal adjustment = switch (goal) {
            case LOSE -> LOSE_ADJUSTMENT;
            case GAIN -> GAIN_ADJUSTMENT;
            case MAINTAIN -> BigDecimal.ZERO;
        };
        BigDecimal floor = (gender == Gender.FEMALE ? BigDecimal.valueOf(1200) : BigDecimal.valueOf(1500)).min(tdee);
        BigDecimal calories = tdee.add(adjustment).max(floor);
        calories = roundToTen(calories).max(MIN_CALORIES).min(MAX_CALORIES);

        BigDecimal proteinPerKg = goal == GoalType.MAINTAIN ? new BigDecimal("1.4") : new BigDecimal("1.8");
        BigDecimal protein = weightKg.multiply(proteinPerKg)
                .min(calories.multiply(MAX_PROTEIN_SHARE).divide(FOUR, 6, RoundingMode.HALF_UP))
                .setScale(0, RoundingMode.HALF_UP);
        BigDecimal fat = calories.multiply(FAT_SHARE).divide(NINE, 0, RoundingMode.HALF_UP);
        BigDecimal carb = calories.subtract(protein.multiply(FOUR)).subtract(fat.multiply(NINE))
                .divide(FOUR, 0, RoundingMode.HALF_UP);

        return new Result(calories, protein, carb, fat,
                bmr.setScale(0, RoundingMode.HALF_UP), tdee.setScale(0, RoundingMode.HALF_UP));
    }

    private static BigDecimal genderConstant(Gender gender) {
        return switch (gender) {
            case MALE -> BigDecimal.valueOf(5);
            case FEMALE -> BigDecimal.valueOf(-161);
            case OTHER -> BigDecimal.valueOf(-78);
        };
    }

    private static BigDecimal roundToTen(BigDecimal value) {
        return value.divide(TEN, 0, RoundingMode.HALF_UP).multiply(TEN);
    }
}
