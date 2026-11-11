package com.dath.nourish.dto.request.goal;

import java.math.BigDecimal;

import com.dath.nourish.enums.ActivityLevel;
import com.dath.nourish.enums.GoalType;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/**
 * Body of POST /api/nutrition-goals/recommendations (UC-05, first screen of the goal setup).
 * Age and gender are read from the user's profile; weight and height are saved to the profile.
 */
public record GoalRecommendationRequest(
        @NotNull(message = "Main goal is required.")
        GoalType mainGoal,

        @NotNull(message = "Current weight is required.")
        @DecimalMin(value = "20", message = "Current weight must be at least 20 kg.")
        @DecimalMax(value = "400", message = "Current weight must not exceed 400 kg.")
        BigDecimal currentWeightKg,

        @NotNull(message = "Target weight is required.")
        @DecimalMin(value = "20", message = "Target weight must be at least 20 kg.")
        @DecimalMax(value = "400", message = "Target weight must not exceed 400 kg.")
        BigDecimal targetWeightKg,

        @NotNull(message = "Height is required.")
        @DecimalMin(value = "50", message = "Height must be at least 50 cm.")
        @DecimalMax(value = "250", message = "Height must not exceed 250 cm.")
        BigDecimal heightCm,

        @NotNull(message = "Activity level is required.")
        ActivityLevel activityLevel) {
}
