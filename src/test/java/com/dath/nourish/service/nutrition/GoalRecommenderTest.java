package com.dath.nourish.service.nutrition;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import com.dath.nourish.enums.ActivityLevel;
import com.dath.nourish.enums.Gender;
import com.dath.nourish.enums.GoalType;

class GoalRecommenderTest {

    private final GoalRecommender recommender = new GoalRecommender();

    @Test
    void maintainUsesMifflinStJeorTimesActivityFactor() {
        // BMR = 10*65 + 6.25*170 - 5*21 + 5 = 1612.5; TDEE = 1612.5 * 1.55 = 2499.4 -> 2500 kcal
        GoalRecommender.Result r = recommender.recommend(Gender.MALE, 21, bd("65"), bd("170"),
                ActivityLevel.MODERATE, GoalType.MAINTAIN);

        assertThat(r.bmr()).isEqualByComparingTo("1613");
        assertThat(r.calories()).isEqualByComparingTo("2500");
        assertThat(r.protein()).isEqualByComparingTo("91");      // 1.4 g/kg
        assertThat(r.fat()).isEqualByComparingTo("69");          // 25% of kcal / 9
        assertThat(r.carb()).isEqualByComparingTo("379");        // remaining kcal / 4
    }

    @Test
    void loseSubtractsFiveHundredAndGainAddsThreeHundred() {
        GoalRecommender.Result maintain = recommender.recommend(Gender.MALE, 21, bd("65"), bd("170"),
                ActivityLevel.MODERATE, GoalType.MAINTAIN);
        GoalRecommender.Result lose = recommender.recommend(Gender.MALE, 21, bd("65"), bd("170"),
                ActivityLevel.MODERATE, GoalType.LOSE);
        GoalRecommender.Result gain = recommender.recommend(Gender.MALE, 21, bd("65"), bd("170"),
                ActivityLevel.MODERATE, GoalType.GAIN);

        assertThat(lose.calories()).isEqualByComparingTo(maintain.calories().subtract(bd("500")));
        assertThat(gain.calories()).isEqualByComparingTo(maintain.calories().add(bd("300")));
        assertThat(lose.protein()).isEqualByComparingTo("117");  // 1.8 g/kg
    }

    @Test
    void weightLossNeverGoesBelowTheSafeFloor() {
        // BMR = 10*45 + 6.25*150 - 5*60 - 161 = 926.5; TDEE = 1111.8, already below 1200
        GoalRecommender.Result r = recommender.recommend(Gender.FEMALE, 60, bd("45"), bd("150"),
                ActivityLevel.LOW, GoalType.LOSE);

        assertThat(r.calories()).isEqualByComparingTo("1110");
    }

    @Test
    void macrosAreConsistentWithCalories() {
        GoalRecommender.Result r = recommender.recommend(Gender.OTHER, 35, bd("120"), bd("180"),
                ActivityLevel.VERY_HIGH, GoalType.LOSE);

        BigDecimal macroCalories = r.protein().multiply(bd("4"))
                .add(r.carb().multiply(bd("4")))
                .add(r.fat().multiply(bd("9")));
        assertThat(macroCalories.subtract(r.calories()).abs()).isLessThanOrEqualTo(bd("10"));
        assertThat(r.carb().signum()).isPositive();
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
