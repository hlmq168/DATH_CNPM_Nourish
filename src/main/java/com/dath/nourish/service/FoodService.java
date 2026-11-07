package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.response.food.FoodResponse;
import com.dath.nourish.dto.response.food.FoodSearchResponse;
import com.dath.nourish.entity.Food;
import com.dath.nourish.mapper.FoodMapper;
import com.dath.nourish.repository.FoodRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read-only access to the active foods in the food database (FR-19). */
@Service
@RequiredArgsConstructor
public class FoodService {

    private final FoodRepository foodRepository;
    private final FoodMapper foodMapper;

    @Transactional(readOnly = true)
    public FoodSearchResponse searchFoods(String query, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("foodName").ascending());
        Page<Food> result = (query == null || query.isBlank())
                ? foodRepository.findByIsActiveTrue(pageable)
                : foodRepository.findByIsActiveTrueAndFoodNameContainingIgnoreCase(query.trim(), pageable);
        return foodMapper.toSearchResponse(result);
    }

    @Transactional(readOnly = true)
    public FoodResponse getFood(Long foodId) {
        return foodRepository.findByFoodIdAndIsActiveTrue(foodId)
                .map(foodMapper::toResponse)
                .orElseThrow(() -> new ApiException(ErrorCode.FOOD_NOT_FOUND));
    }
}
