package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.response.progress.DailyProgressResponse;
import com.dath.nourish.dto.response.progress.ProgressResponse;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.mapper.ProgressMapper;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgressServiceTest {

    private static final Long USER_ID = 2L;
    private static final LocalDate DAY1 = LocalDate.of(2026, 10, 13);
    private static final LocalDate DAY3 = LocalDate.of(2026, 10, 15);

    @Mock private FoodRecordRepository recordRepository;
    @Mock private NutritionGoalRepository goalRepository;

    private ProgressService service;

    @BeforeEach
    void setUp() {
        service = new ProgressService(recordRepository, goalRepository, new ProgressMapper(), new NutritionCalculator());
    }

        private static NutritionGoal goal() {
        NutritionGoal goal = new NutritionGoal();
        goal.setEnergyTarget(new BigDecimal("2150"));
        goal.setProteinTarget(new BigDecimal("120"));
        goal.setCarbTarget(new BigDecimal("250"));
        goal.setFatTarget(new BigDecimal("70"));
        return goal;
    }

    private static FoodRecord record(LocalDateTime at, String kcal, String p, String c, String f) {
        FoodRecord record = new FoodRecord();
        record.setConsumedAt(at);
        record.setServings(BigDecimal.ONE);
        record.setEnergy(new BigDecimal(kcal));
        record.setProtein(new BigDecimal(p));
        record.setCarb(new BigDecimal(c));
        record.setFat(new BigDecimal(f));
        return record;
    }

    @Test
    void progressHasOneEntryPerDayAndAveragesOverLoggedDays() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(goal()));
        when(recordRepository.findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                USER_ID, DAY1.atStartOfDay(), DAY3.plusDays(1).atStartOfDay()))
                .thenReturn(List.of(
                        record(DAY1.atTime(8, 0), "1000", "50", "120", "30"),
                        record(DAY1.atTime(19, 0), "1150", "70", "130", "40"),
                        // DAY2 has no records
                        record(DAY3.atTime(12, 0), "1935", "110", "225", "63")));

        ProgressResponse progress = service.getProgress(USER_ID, DAY1, DAY3);

        assertThat(progress.period().totalDays()).isEqualTo(3);
        assertThat(progress.dailyProgress()).extracting(DailyProgressResponse::date)
                .containsExactly(DAY1, DAY1.plusDays(1), DAY3);

        DailyProgressResponse day1 = progress.dailyProgress().get(0);
        assertThat(day1.recordCount()).isEqualTo(2);
        assertThat(day1.calories()).isEqualByComparingTo("2150");
        assertThat(day1.percentage()).isEqualByComparingTo("100.0");

        DailyProgressResponse day2 = progress.dailyProgress().get(1);
        assertThat(day2.recordCount()).isZero();
        assertThat(day2.calories()).isEqualByComparingTo("0");

        // Average over the 2 logged days, not over all 3 days.
        assertThat(progress.summary().daysLogged()).isEqualTo(2);
        assertThat(progress.summary().averageCalories()).isEqualByComparingTo("2042.5");
        assertThat(progress.summary().averageProteinGrams()).isEqualByComparingTo("115");
        assertThat(progress.summary().caloriePercentage()).isEqualByComparingTo("95.0");
        assertThat(progress.currentGoal().dailyCalories()).isEqualByComparingTo("2150");
    }

    @Test
    void progressWithoutGoalHasNoTargetsOrPercentages() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());
        when(recordRepository.findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                eq(USER_ID), any(), any()))
                .thenReturn(List.of(record(DAY3.atTime(12, 0), "500", "20", "60", "10")));

        ProgressResponse progress = service.getProgress(USER_ID, DAY3, DAY3);

        assertThat(progress.currentGoal()).isNull();
        assertThat(progress.dailyProgress().get(0).targetCalories()).isNull();
        assertThat(progress.dailyProgress().get(0).percentage()).isNull();
        assertThat(progress.summary().caloriePercentage()).isNull();
        assertThat(progress.summary().averageCalories()).isEqualByComparingTo("500");
    }

    @Test
    void defaultPeriodIsTheLastSevenDays() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());
        when(recordRepository.findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                eq(USER_ID), any(), any()))
                .thenReturn(List.of());

        ProgressResponse progress = service.getProgress(USER_ID, null, null);

        assertThat(progress.period().to()).isEqualTo(LocalDate.now());
        assertThat(progress.period().from()).isEqualTo(LocalDate.now().minusDays(6));
        assertThat(progress.dailyProgress()).hasSize(7);
        assertThat(progress.summary().daysLogged()).isZero();
        assertThat(progress.summary().averageCalories()).isEqualByComparingTo("0");
    }

    @Test
    void fromAfterToIsRejected() {
        assertThatThrownBy(() -> service.getProgress(USER_ID, DAY3, DAY1))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_DATE_RANGE);
    }

    @Test
    void periodLongerThanOneYearIsRejected() {
        assertThatThrownBy(() -> service.getProgress(USER_ID, DAY1.minusYears(2), DAY1))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_DATE_RANGE);
    }

    @Test
    void progressWithGoalButNoLoggedDaysHasNoPercentages() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(goal()));
        when(recordRepository.findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                eq(USER_ID), any(), any()))
                .thenReturn(List.of());

        ProgressResponse progress = service.getProgress(USER_ID, DAY1, DAY3);

        assertThat(progress.currentGoal().dailyCalories()).isEqualByComparingTo("2150");

        assertThat(progress.summary().daysLogged()).isZero();
        assertThat(progress.summary().averageCalories()).isEqualByComparingTo("0");
        assertThat(progress.summary().averageProteinGrams()).isEqualByComparingTo("0");

        assertThat(progress.summary().caloriePercentage()).isNull();
        assertThat(progress.summary().proteinPercentage()).isNull();
        assertThat(progress.summary().carbohydratePercentage()).isNull();
        assertThat(progress.summary().fatPercentage()).isNull();

        assertThat(progress.dailyProgress()).hasSize(3);
        assertThat(progress.dailyProgress())
                .allSatisfy(day -> {
                    assertThat(day.targetCalories()).isEqualByComparingTo("2150");
                    assertThat(day.calories()).isEqualByComparingTo("0");
                    assertThat(day.percentage()).isEqualByComparingTo("0.0");
                });
    }
}
