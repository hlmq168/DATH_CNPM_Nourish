package com.dath.nourish.dto.response.goal;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record GoalResponse(
        Long id,
        BigDecimal dailyCalories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        LocalDate startDate,
        LocalDateTime updatedAt) {
}
