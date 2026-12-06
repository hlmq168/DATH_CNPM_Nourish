package com.dath.nourish.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.dath.nourish.dto.request.mealplan.ApplyMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.CreateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.GenerateRecommendationRequest;
import com.dath.nourish.dto.request.mealplan.UpdateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.UpdatePlannedMealRequest;
import com.dath.nourish.dto.response.mealplan.MealAlternativesResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanResponse;
import com.dath.nourish.dto.response.mealplan.RecommendationResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.MealPlanService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@Tag(name = "Meal plans", description = "UC-06 Create Meal Plan, UC-07 Manage Meal Plans")
@RestController
@RequestMapping("/api/meal-plans")
@PreAuthorize("hasRole('USER')")
@RequiredArgsConstructor
public class MealPlanController {

    private final MealPlanService mealPlanService;

    @Operation(summary = "Generate a rule-based plan from the nutrition goal and dietary preferences (not saved)")
    @PostMapping("/recommendations")
    public RecommendationResponse recommend(@AuthenticationPrincipal CustomUserDetails user,
                                            @Valid @RequestBody GenerateRecommendationRequest request) {
        return mealPlanService.recommend(user.getId(), request);
    }

    @Operation(summary = "List meal plans of a day (date), of a period (from/to) or all plans")
    @GetMapping
    public List<MealPlanResponse> getPlans(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return mealPlanService.getPlans(user.getId(), date, from, to);
    }

    @Operation(summary = "Create a meal plan (recommended or manual); it becomes the active plan of its date")
    @PostMapping
    public ResponseEntity<MealPlanDetailResponse> createPlan(@AuthenticationPrincipal CustomUserDetails user,
                                                             @Valid @RequestBody CreateMealPlanRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(mealPlanService.createPlan(user.getId(), request));
    }

    @Operation(summary = "Get a meal plan with its foods")
    @GetMapping("/{planId}")
    public MealPlanDetailResponse getPlan(@AuthenticationPrincipal CustomUserDetails user,
                                          @PathVariable Long planId) {
        return mealPlanService.getPlan(user.getId(), planId);
    }

    @Operation(summary = "Update name, date or contents of a meal plan")
    @PatchMapping("/{planId}")
    public MealPlanDetailResponse updatePlan(@AuthenticationPrincipal CustomUserDetails user,
                                             @PathVariable Long planId,
                                             @Valid @RequestBody UpdateMealPlanRequest request) {
        return mealPlanService.updatePlan(user.getId(), planId, request);
    }

    @Operation(summary = "Use a saved plan on a day (it becomes that day's active plan; "
            + "a plan already used on another day is copied)")
    @PostMapping("/{planId}/apply")
    public MealPlanDetailResponse applyPlan(@AuthenticationPrincipal CustomUserDetails user,
                                            @PathVariable Long planId,
                                            @Valid @RequestBody ApplyMealPlanRequest request) {
        return mealPlanService.applyPlan(
                user.getId(), planId, request.date(), request.confirmReplace());
    }

    @Operation(summary = "Delete a meal plan (food records linked to it are kept)")
    @DeleteMapping("/{planId}")
    public ResponseEntity<Void> deletePlan(@AuthenticationPrincipal CustomUserDetails user,
                                           @PathVariable Long planId) {
        mealPlanService.deletePlan(user.getId(), planId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Suitable replacement foods for a planned meal")
    @GetMapping("/{planId}/meals/{mealId}/alternatives")
    public MealAlternativesResponse getAlternatives(@AuthenticationPrincipal CustomUserDetails user,
                                                    @PathVariable Long planId,
                                                    @PathVariable Long mealId) {
        return mealPlanService.getAlternatives(user.getId(), planId, mealId);
    }

    @Operation(summary = "Replace or modify one meal of a plan; returns the updated plan")
    @PatchMapping("/{planId}/meals/{mealId}")
    public MealPlanDetailResponse updatePlannedMeal(@AuthenticationPrincipal CustomUserDetails user,
                                                    @PathVariable Long planId,
                                                    @PathVariable Long mealId,
                                                    @Valid @RequestBody UpdatePlannedMealRequest request) {
        return mealPlanService.updatePlannedMeal(user.getId(), planId, mealId, request);
    }
}
