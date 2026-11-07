package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.food.FoodResponse;
import com.dath.nourish.dto.response.food.FoodSearchResponse;
import com.dath.nourish.entity.Food;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

@Component
public class FoodMapper {

    public FoodResponse toResponse(Food food) {
        return new FoodResponse(
                food.getFoodId(),
                food.getFoodName(),
                food.getServingSize(),
                food.getServingUnit(),
                food.getEnergy(),
                food.getProtein(),
                food.getCarb(),
                food.getFat());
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
