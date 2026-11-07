package com.dath.nourish.dto.response.progress;

import java.util.List;

/** Response of GET /api/nutrition/progress. {@code currentGoal} is null if no goal is set. */
public record ProgressResponse(
        ProgressPeriodResponse period,
        CurrentGoalResponse currentGoal,
        ProgressSummaryResponse summary,
        List<DailyProgressResponse> dailyProgress) {
}
