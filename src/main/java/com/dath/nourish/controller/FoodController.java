package com.dath.nourish.controller;

import com.dath.nourish.dto.response.food.FoodResponse;
import com.dath.nourish.dto.response.food.FoodSearchResponse;
import com.dath.nourish.service.FoodService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Foods", description = "Food search for meal planning and tracking")
@RestController
@RequestMapping("/api/foods")
@Validated
@RequiredArgsConstructor
public class FoodController {

    private final FoodService foodService;

    @Operation(summary = "Search active foods by name (query is optional), paginated")
    @GetMapping
    public FoodSearchResponse searchFoods(
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "Page must not be negative.") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "Size must be at least 1.")
            @Max(value = 100, message = "Size must not exceed 100.") int size) {
        return foodService.searchFoods(query, page, size);
    }

    @Operation(summary = "Get the nutrition of one food")
    @GetMapping("/{foodId}")
    public FoodResponse getFood(@PathVariable Long foodId) {
        return foodService.getFood(foodId);
    }
}
