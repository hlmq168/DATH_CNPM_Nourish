package com.dath.nourish.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.dath.nourish.dto.request.admin.CreateFoodRequest;
import com.dath.nourish.dto.request.admin.UpdateFoodRequest;
import com.dath.nourish.dto.response.admin.AdminFoodResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.AdminFoodService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;

@Tag(name = "Admin - foods", description = "UC-11 Manage Food and Nutrition Data")
@RestController
@RequestMapping("/api/admin/foods")
@PreAuthorize("hasRole('ADMIN')")
@Validated
@RequiredArgsConstructor
public class AdminFoodController {

    private final AdminFoodService adminFoodService;

    @Operation(summary = "List foods (active and removed), optionally filtered by name")
    @GetMapping
    public PageResponse<AdminFoodResponse> listFoods(
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return adminFoodService.listFoods(query, page, size);
    }

    @Operation(summary = "Get one food")
    @GetMapping("/{foodId}")
    public AdminFoodResponse getFood(@PathVariable Long foodId) {
        return adminFoodService.getFood(foodId);
    }

    @Operation(summary = "Create a food (nutrition per serving)")
    @PostMapping
    public ResponseEntity<AdminFoodResponse> createFood(@AuthenticationPrincipal CustomUserDetails admin,
                                                        @Valid @RequestBody CreateFoodRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminFoodService.createFood(admin.getId(), request));
    }

    @Operation(summary = "Update a food; omitted fields stay unchanged")
    @PatchMapping("/{foodId}")
    public AdminFoodResponse updateFood(@PathVariable Long foodId, @Valid @RequestBody UpdateFoodRequest request) {
        return adminFoodService.updateFood(foodId, request);
    }

    @Operation(summary = "Remove a food (it is deactivated so existing records keep their data)")
    @DeleteMapping("/{foodId}")
    public ResponseEntity<Void> deleteFood(@PathVariable Long foodId) {
        adminFoodService.deleteFood(foodId);
        return ResponseEntity.noContent().build();
    }
}
