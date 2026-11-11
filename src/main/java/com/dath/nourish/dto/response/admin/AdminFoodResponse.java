package com.dath.nourish.dto.response.admin;

import java.math.BigDecimal;

/** A food item as seen by an administrator (UC-11); includes inactive (removed) foods. */
public record AdminFoodResponse(
        Long id,
        String name,
        BigDecimal servingSize,
        String servingUnit,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        boolean active) {
}
