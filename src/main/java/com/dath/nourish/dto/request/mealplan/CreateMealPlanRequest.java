package com.dath.nourish.dto.request.mealplan;

import java.time.LocalDate;
import java.util.List;

import com.dath.nourish.enums.CreationType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/meal-plans: a recommended plan accepted by the user or a manual plan.
 * A manual plan may start empty and be filled in later with PATCH. With a {@code date} the new
 * plan becomes the active plan of that day; without one it is only saved to the user's list and
 * can be applied to a day later (POST /api/meal-plans/{planId}/apply). Without a {@code name}
 * a numbered default name is used.
 */
public record CreateMealPlanRequest(
        @Size(max = 100, message = "Plan name must not exceed 100 characters.")
        String name,

        LocalDate date,

        @NotNull(message = "Creation type is required.")
        CreationType creationType,

        @NotNull(message = "Meals are required (use an empty list for an empty plan).")
        @Size(max = 30, message = "A plan can contain at most 30 foods.")
        List<@Valid @NotNull PlannedMealInput> meals) {
}
