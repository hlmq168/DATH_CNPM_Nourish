package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.food.FoodResponse;
import com.dath.nourish.dto.response.food.FoodSearchResponse;
import com.dath.nourish.entity.Food;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

@Component
public class FoodMapper {

    public FoodResponse toResponse(Food food) {
        var profile = food.getNutritionProfile();
        return new FoodResponse(
                food.getFoodId(),
                food.getFoodName(),
                profile.getServingSize(),
                profile.getServingUnit(),
                profile.getEnergy(),
                profile.getProtein(),
                profile.getCarb(),
                profile.getFat());
    }

    public FoodSearchResponse toSearchResponse(Page<Food> page) {
        return new FoodSearchResponse(
                page.getContent().stream().map(this::toResponse).toList(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages());
    }
}
