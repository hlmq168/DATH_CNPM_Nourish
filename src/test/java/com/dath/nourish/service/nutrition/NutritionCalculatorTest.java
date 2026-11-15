package com.dath.nourish.service.nutrition;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.NutritionProfile;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class NutritionCalculatorTest {

    private final NutritionCalculator calculator = new NutritionCalculator();

    @Test
    void forServingsMultipliesEveryValueAndRounds() {
        NutritionValues perServing = values("620", "38", "80", "14");

        NutritionValues total = calculator.forServings(perServing, new BigDecimal("1.5"));

        assertThat(total).isEqualTo(values("930.0", "57.0", "120.0", "21.0"));
    }

    @Test
    void perServingTreatsMissingMacrosAsZero() {
        Food food = new Food();
        food.setNutritionProfile(profile("105", null, null, null));

        NutritionValues values = calculator.perServing(food);

        assertThat(values.calories()).isEqualByComparingTo("105");
        assertThat(values.protein()).isEqualByComparingTo("0");
    }

    @Test
    void perServingFailsWhenFoodHasNoCalories() {
        Food food = new Food();
        food.setNutritionProfile(profile(null, "0", "0", "0"));

        assertThatThrownBy(() -> calculator.perServing(food))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.NUTRITION_INFO_UNAVAILABLE);
    }

    @Test
    void recordNutritionUsesCapturedProfileAndServings() {
        FoodRecord record = record("620", "38", "80", "14");
        record.setServings(new BigDecimal("1.5"));

        assertThat(calculator.perServing(record.getNutritionProfile()).calories()).isEqualByComparingTo("620");
        assertThat(calculator.ofRecord(record).calories()).isEqualByComparingTo("930.0");
    }

    @Test
    void sumOfRecordsAddsUpAllRecords() {
        NutritionValues total = calculator.sumOfRecords(List.of(
                record("300", "8", "54", "6"),
                record("650", "30", "80", "22.5")));

        assertThat(total).isEqualTo(values("950.0", "38.0", "134.0", "28.5"));
    }

    @Test
    void averageOfZeroDaysIsZero() {
        assertThat(calculator.average(values("100", "1", "1", "1"), 0)).isEqualTo(NutritionValues.ZERO);
    }

    @Test
    void percentageIsActualOverTarget() {
        assertThat(calculator.percentage(new BigDecimal("2080"), new BigDecimal("2150")))
                .isEqualByComparingTo("96.7");
    }

    @Test
    void percentageIsNullWithoutTarget() {
        assertThat(calculator.percentage(new BigDecimal("2080"), null)).isNull();
        assertThat(calculator.percentage(new BigDecimal("2080"), BigDecimal.ZERO)).isNull();
    }

    @Test
    void caloriesFromMacrosUses449Rule() {
        // 120*4 + 250*4 + 70*9 = 2110
        assertThat(calculator.caloriesFromMacros(new BigDecimal("120"), new BigDecimal("250"), new BigDecimal("70")))
                .isEqualByComparingTo("2110");
    }

    private static NutritionValues values(String kcal, String p, String c, String f) {
        return new NutritionValues(new BigDecimal(kcal), new BigDecimal(p), new BigDecimal(c), new BigDecimal(f));
    }

    private static FoodRecord record(String kcal, String p, String c, String f) {
        FoodRecord record = new FoodRecord();
        record.setNutritionProfile(profile(kcal, p, c, f));
        record.setServings(BigDecimal.ONE);
        return record;
    }

    private static NutritionProfile profile(String kcal, String p, String c, String f) {
        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(BigDecimal.ONE);
        profile.setServingUnit("serving");
        profile.setEnergy(kcal == null ? null : new BigDecimal(kcal));
        profile.setProtein(p == null ? null : new BigDecimal(p));
        profile.setCarb(c == null ? null : new BigDecimal(c));
        profile.setFat(f == null ? null : new BigDecimal(f));
        return profile;
    }
}
