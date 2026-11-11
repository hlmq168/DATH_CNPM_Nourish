package com.dath.nourish.dto.request.mealplan;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PATCH /api/meal-plans/{planId}. Omitted (null) fields stay unchanged. When {@code meals}
 * is sent it replaces the plan's contents: items with an {@code id} are kept/updated, items without
 * one are added, and existing items that are not listed are removed.
 */
public record UpdateMealPlanRequest(
        @Size(min = 1, max = 100, message = "Plan name must be between 1 and 100 characters.")
        @Pattern(regexp = ".*\\S.*", message = "Plan name must not be blank.")
        String name,

        LocalDate date,

        @Size(max = 30, message = "A plan can contain at most 30 foods.")
        List<@Valid @NotNull PlannedMealInput> meals) {
}
