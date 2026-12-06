package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.response.progress.DailyProgressResponse;
import com.dath.nourish.dto.response.progress.ProgressPeriodResponse;
import com.dath.nourish.dto.response.progress.ProgressResponse;
import com.dath.nourish.dto.response.progress.ProgressSummaryResponse;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.mapper.ProgressMapper;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import com.dath.nourish.service.nutrition.NutritionValues;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * UC-09 Review Nutrition Progress (FR-16 to FR-18): daily intake and averages over a period,
 * compared with the user's current nutrition goal.
 */
@Service
@RequiredArgsConstructor
public class ProgressService {

    static final int DEFAULT_PERIOD_DAYS = 7;
    static final int MAX_PERIOD_DAYS = 366;

    private final FoodRecordRepository recordRepository;
    private final NutritionGoalRepository goalRepository;
    private final ProgressMapper progressMapper;
    private final NutritionCalculator calculator;

    /**
     * @param from first day (inclusive); defaults to 6 days before {@code to}
     * @param to   last day (inclusive); defaults to today
     */
    @Transactional(readOnly = true)
    public ProgressResponse getProgress(Long userId, LocalDate from, LocalDate to) {
        LocalDate end = to != null ? to : LocalDate.now();
        LocalDate start = from != null ? from : end.minusDays(DEFAULT_PERIOD_DAYS - 1);
        int totalDays = validatePeriod(start, end);

        NutritionGoal goal = goalRepository
                .findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(userId)
                .orElse(null);
        BigDecimal targetCalories = goal != null ? goal.getEnergyTarget() : null;

        Map<LocalDate, List<FoodRecord>> recordsByDay = recordRepository
                .findByEndUser_EndUserIdAndIsDeletedFalseAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                        userId, start.atStartOfDay(), end.plusDays(1).atStartOfDay())
                .stream()
                // Deleted records are kept in the table (soft delete) but are no longer intake.
                .filter(r -> r.isEaten() && !r.isDeleted())
                .collect(Collectors.groupingBy(r -> r.getConsumedAt().toLocalDate()));

        // One entry per day, including days without records, so the client can chart the period.
        List<DailyProgressResponse> daily = new ArrayList<>(totalDays);
        NutritionValues periodTotal = NutritionValues.ZERO;
        int daysLogged = 0;
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
            List<FoodRecord> records = recordsByDay.getOrDefault(day, List.of());
            NutritionValues intake = calculator.sumOfRecords(records);
            if (!records.isEmpty()) {
                daysLogged++;
                periodTotal = periodTotal.plus(intake);
            }
            daily.add(progressMapper.toDaily(day, records.size(), intake, targetCalories,
                    calculator.percentage(intake.calories(), targetCalories)));
        }

        return new ProgressResponse(
                new ProgressPeriodResponse(start, end, totalDays),
                progressMapper.toCurrentGoal(goal),
                buildSummary(periodTotal, daysLogged, goal),
                daily);
    }

    private ProgressSummaryResponse buildSummary(NutritionValues total, int daysLogged, NutritionGoal goal) {
        NutritionValues avg = calculator.average(total, daysLogged);
        BigDecimal calories = calculator.round(avg.calories());
        BigDecimal protein = calculator.round(avg.protein());
        BigDecimal carb = calculator.round(avg.carb());
        BigDecimal fat = calculator.round(avg.fat());

        boolean hasData = goal != null && daysLogged > 0;
        return new ProgressSummaryResponse(
                daysLogged, calories, protein, carb, fat,
                hasData ? calculator.percentage(calories, goal.getEnergyTarget()) : null,
                hasData ? calculator.percentage(protein, goal.getProteinTarget()) : null,
                hasData ? calculator.percentage(carb, goal.getCarbTarget()) : null,
                hasData ? calculator.percentage(fat, goal.getFatTarget()) : null);
    }

    private static int validatePeriod(LocalDate start, LocalDate end) {
        if (start.isAfter(end)) {
            throw new ApiException(ErrorCode.INVALID_DATE_RANGE, List.of(
                    new ValidationErrorDetail("from", "'from' must not be after 'to'.")));
        }
        long days = ChronoUnit.DAYS.between(start, end) + 1;
        if (days > MAX_PERIOD_DAYS) {
            throw new ApiException(ErrorCode.INVALID_DATE_RANGE, List.of(
                    new ValidationErrorDetail("from", "The period must not be longer than "
                            + MAX_PERIOD_DAYS + " days.")));
        }
        return (int) days;
    }
}
