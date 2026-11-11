package com.dath.nourish.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.admin.CreateFoodRequest;
import com.dath.nourish.dto.request.admin.UpdateFoodRequest;
import com.dath.nourish.dto.response.admin.AdminFoodResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.entity.Food;
import com.dath.nourish.repository.AdminRepository;
import com.dath.nourish.repository.FoodRepository;

import lombok.RequiredArgsConstructor;

/**
 * UC-11 Manage Food and Nutrition Data (FR-19). Removing a food deactivates it: it disappears from
 * search and recommendations, while existing records and plans that reference it keep working.
 */
@Service
@RequiredArgsConstructor
public class AdminFoodService {

    private final FoodRepository foodRepository;
    private final AdminRepository adminRepository;

    @Transactional(readOnly = true)
    public PageResponse<AdminFoodResponse> listFoods(String query, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("foodId").ascending());
        Page<Food> result = (query == null || query.isBlank())
                ? foodRepository.findAll(pageable)
                : foodRepository.findByFoodNameContainingIgnoreCase(query.trim(), pageable);
        return PageResponse.of(result, AdminFoodService::toResponse);
    }

    @Transactional(readOnly = true)
    public AdminFoodResponse getFood(Long foodId) {
        return toResponse(findFood(foodId));
    }

    @Transactional
    public AdminFoodResponse createFood(Long adminId, CreateFoodRequest request) {
        Food food = new Food();
        food.setAdmin(adminRepository.getReferenceById(adminId));
        food.setFoodName(request.name().trim());
        food.setServingSize(request.servingSize());
        food.setServingUnit(request.servingUnit().trim());
        food.setEnergy(scale(request.calories()));
        food.setProtein(scale(request.proteinGrams()));
        food.setCarb(scale(request.carbohydrateGrams()));
        food.setFat(scale(request.fatGrams()));
        food.setIsActive(true);
        return toResponse(foodRepository.save(food));
    }

    @Transactional
    public AdminFoodResponse updateFood(Long foodId, UpdateFoodRequest request) {
        Food food = findFood(foodId);
        if (request.name() != null) {
            food.setFoodName(request.name().trim());
        }
        if (request.servingSize() != null) {
            food.setServingSize(request.servingSize());
        }
        if (request.servingUnit() != null) {
            food.setServingUnit(request.servingUnit().trim());
        }
        if (request.calories() != null) {
            food.setEnergy(scale(request.calories()));
        }
        if (request.proteinGrams() != null) {
            food.setProtein(scale(request.proteinGrams()));
        }
        if (request.carbohydrateGrams() != null) {
            food.setCarb(scale(request.carbohydrateGrams()));
        }
        if (request.fatGrams() != null) {
            food.setFat(scale(request.fatGrams()));
        }
        if (request.active() != null) {
            food.setIsActive(request.active());
        }
        return toResponse(foodRepository.save(food));
    }

    /** Soft delete: the food is deactivated. */
    @Transactional
    public void deleteFood(Long foodId) {
        Food food = findFood(foodId);
        food.setIsActive(false);
        foodRepository.save(food);
    }

    private Food findFood(Long foodId) {
        return foodRepository.findById(foodId)
                .orElseThrow(() -> new ApiException(ErrorCode.FOOD_NOT_FOUND));
    }

    private static BigDecimal scale(BigDecimal value) {
        return value.setScale(1, RoundingMode.HALF_UP);
    }

    static AdminFoodResponse toResponse(Food food) {
        return new AdminFoodResponse(
                food.getFoodId(),
                food.getFoodName(),
                food.getServingSize(),
                food.getServingUnit(),
                food.getEnergy(),
                food.getProtein(),
                food.getCarb(),
                food.getFat(),
                Boolean.TRUE.equals(food.getIsActive()));
    }
}
