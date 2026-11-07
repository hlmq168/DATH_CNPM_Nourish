package com.dath.nourish.dto.response.progress;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Intake of one day; {@code targetCalories} and {@code percentage} are null without a goal. */
public record DailyProgressResponse(
        LocalDate date,
        int recordCount,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        BigDecimal targetCalories,
        BigDecimal percentage) {
}
