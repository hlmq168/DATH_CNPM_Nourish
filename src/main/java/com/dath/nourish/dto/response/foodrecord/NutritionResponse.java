package com.dath.nourish.dto.response.foodrecord;

import java.math.BigDecimal;

public record NutritionResponse(
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
