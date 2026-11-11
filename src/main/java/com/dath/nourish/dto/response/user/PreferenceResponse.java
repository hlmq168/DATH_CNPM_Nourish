package com.dath.nourish.dto.response.user;

import java.util.List;

public record PreferenceResponse(
        List<FoodRef> preferredFoods,
        List<FoodRef> allergies,
        List<FoodRef> dislikedFoods) {

    public record FoodRef(Long id, String name) {}
}