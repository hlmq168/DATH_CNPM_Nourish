package com.dath.nourish.dto.response.foodrecord;

/** The food of a record. {@code id} is null for manually entered foods. */
public record FoodSummaryResponse(Long id, String name) {
}
