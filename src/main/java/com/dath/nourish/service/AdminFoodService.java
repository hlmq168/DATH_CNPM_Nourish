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
import com.dath.nourish.entity.NutritionProfile;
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
    private final NutritionProfileService profileService;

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
        food.setNutritionProfile(profileService.getOrCreate(
                request.servingSize(),
                request.servingUnit().trim(),
                scale(request.calories()),
                scale(request.proteinGrams()),
                scale(request.carbohydrateGrams()),
                scale(request.fatGrams())));
        food.setIsActive(true);
        return toResponse(foodRepository.save(food));
    }

    @Transactional
    public AdminFoodResponse updateFood(Long foodId, UpdateFoodRequest request) {
        Food food = findFood(foodId);
        if (request.name() != null) {
            food.setFoodName(request.name().trim());
        }
        NutritionProfile current = food.getNutritionProfile();
        BigDecimal servingSize = request.servingSize() != null
                ? request.servingSize() : current.getServingSize();
        String servingUnit = request.servingUnit() != null
                ? request.servingUnit().trim() : current.getServingUnit();
        BigDecimal energy = request.calories() != null
                ? scale(request.calories()) : current.getEnergy();
        BigDecimal protein = request.proteinGrams() != null
                ? scale(request.proteinGrams()) : current.getProtein();
        BigDecimal carb = request.carbohydrateGrams() != null
                ? scale(request.carbohydrateGrams()) : current.getCarb();
        BigDecimal fat = request.fatGrams() != null
                ? scale(request.fatGrams()) : current.getFat();
        if (request.servingSize() != null || request.servingUnit() != null
                || request.calories() != null || request.proteinGrams() != null
                || request.carbohydrateGrams() != null || request.fatGrams() != null) {
            food.setNutritionProfile(profileService.getOrCreate(
                    servingSize, servingUnit, energy, protein, carb, fat));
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
        NutritionProfile profile = food.getNutritionProfile();
        return new AdminFoodResponse(
                food.getFoodId(),
                food.getFoodName(),
                profile.getServingSize(),
                profile.getServingUnit(),
                profile.getEnergy(),
                profile.getProtein(),
                profile.getCarb(),
                profile.getFat(),
                Boolean.TRUE.equals(food.getIsActive()));
    }
}
