package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.goal.GoalResponse;
import com.dath.nourish.entity.NutritionGoal;
import org.springframework.stereotype.Component;

@Component
public class NutritionGoalMapper {

    public GoalResponse toResponse(NutritionGoal goal) {
        return new GoalResponse(
                goal.getGoalId(),
                goal.getEnergyTarget(),
                goal.getProteinTarget(),
                goal.getCarbTarget(),
                goal.getFatTarget(),
                goal.getStartDate(),
                goal.getUpdatedAt());
    }
}
