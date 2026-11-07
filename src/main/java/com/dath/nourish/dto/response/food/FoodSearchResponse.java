package com.dath.nourish.dto.response.food;

import java.util.List;

public record FoodSearchResponse(
        List<FoodResponse> items,
        int page,
        int size,
        long totalElements,
        int totalPages) {
}
