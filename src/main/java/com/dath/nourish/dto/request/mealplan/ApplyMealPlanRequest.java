package com.dath.nourish.dto.request.mealplan;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;

/** Body of POST /api/meal-plans/{planId}/apply: the day the saved plan should be followed on. */
public record ApplyMealPlanRequest(
        @NotNull(message = "Date is required.")
        LocalDate date,
        boolean confirmReplace) {
    public ApplyMealPlanRequest(LocalDate date) {
        this(date, false);
    }
}
