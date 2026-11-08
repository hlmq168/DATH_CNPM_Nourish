package com.dath.nourish.dto.response.progress;

import java.math.BigDecimal;

public record CurrentGoalResponse(
        BigDecimal dailyCalories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
