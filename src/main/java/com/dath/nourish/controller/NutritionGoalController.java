package com.dath.nourish.controller;

import com.dath.nourish.dto.request.goal.CreateGoalRequest;
import com.dath.nourish.dto.request.goal.GoalRecommendationRequest;
import com.dath.nourish.dto.request.goal.UpdateGoalRequest;
import com.dath.nourish.dto.response.goal.GoalRecommendationResponse;
import com.dath.nourish.dto.response.goal.GoalResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.NutritionGoalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Nutrition goals", description = "UC-05 Manage Nutrition Goals")
@RestController
@RequestMapping("/api/nutrition-goals")
@PreAuthorize("hasRole('USER')")
@RequiredArgsConstructor
public class NutritionGoalController {

    private final NutritionGoalService goalService;

    @Operation(summary = "Get the current nutrition goals (404 if none have been set)")
    @GetMapping
    public GoalResponse getGoal(@AuthenticationPrincipal CustomUserDetails user) {
        return goalService.getCurrentGoal(user.getId());
    }

    @Operation(summary = "Create nutrition goals (409 if goals already exist)")
    @PostMapping
    public ResponseEntity<GoalResponse> createGoal(@AuthenticationPrincipal CustomUserDetails user,
                                                   @Valid @RequestBody CreateGoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(goalService.createGoal(user.getId(), request));
    }

    @Operation(summary = "Recommend daily targets from the profile (age, gender) and the submitted weight, "
            + "height, activity level and main goal; nothing is saved except weight and height on the profile")
    @PostMapping("/recommendations")
    public GoalRecommendationResponse recommendGoal(@AuthenticationPrincipal CustomUserDetails user,
                                                    @Valid @RequestBody GoalRecommendationRequest request) {
        return goalService.recommendGoal(user.getId(), request);
    }

    @Operation(summary = "Update some or all nutrition goal values")
    @PatchMapping
    public GoalResponse updateGoal(@AuthenticationPrincipal CustomUserDetails user,
                                   @Valid @RequestBody UpdateGoalRequest request) {
        return goalService.updateGoal(user.getId(), request);
    }
}
