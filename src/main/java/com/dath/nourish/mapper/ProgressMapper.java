package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.progress.CurrentGoalResponse;
import com.dath.nourish.dto.response.progress.DailyProgressResponse;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.service.nutrition.NutritionValues;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;

@Component
public class ProgressMapper {

    public CurrentGoalResponse toCurrentGoal(NutritionGoal goal) {
        if (goal == null) {
            return null;
        }
        return new CurrentGoalResponse(goal.getEnergyTarget(), goal.getProteinTarget(),
                goal.getCarbTarget(), goal.getFatTarget());
    }

    public DailyProgressResponse toDaily(LocalDate date, int recordCount, NutritionValues intake,
                                         BigDecimal targetCalories, BigDecimal percentage) {
        return new DailyProgressResponse(date, recordCount, intake.calories(), intake.protein(),
                intake.carb(), intake.fat(), targetCalories, percentage);
    }
}
