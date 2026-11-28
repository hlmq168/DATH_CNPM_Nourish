package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.foodrecord.CreateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.ManualFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.NutritionInput;
import com.dath.nourish.dto.request.foodrecord.UpdateFoodRecordRequest;
import com.dath.nourish.dto.response.foodrecord.FoodRecordResponse;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.mapper.FoodRecordMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.FoodRepository;
import com.dath.nourish.repository.PlannedMealRepository;
import com.dath.nourish.service.nutrition.NutritionValues;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * UC-08 Track Daily Meals (FR-12 to FR-15). A record references the immutable nutrition profile
 * used when it was logged, so later catalog changes do not rewrite past intake.
 * Every lookup is scoped to the authenticated user, so other users' records are reported as 404.
 */
@Service
@RequiredArgsConstructor
public class FoodRecordService {

    private final FoodRecordRepository recordRepository;
    private final FoodRepository foodRepository;
    private final PlannedMealRepository plannedMealRepository;
    private final EndUserRepository endUserRepository;
    private final FoodRecordMapper recordMapper;
    private final NutritionProfileService profileService;

    /** Records of one day (oldest first), or all records (newest first) when {@code date} is null. */
    @Transactional(readOnly = true)
    public List<FoodRecordResponse> getRecords(Long userId, LocalDate date) {
        List<FoodRecord> records = date == null
                ? recordRepository.findByEndUser_EndUserIdOrderByConsumedAtDesc(userId)
                : recordRepository.findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                        userId, date.atStartOfDay(), date.plusDays(1).atStartOfDay());
        return records.stream().map(recordMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public FoodRecordResponse getRecord(Long userId, Long recordId) {
        return recordMapper.toResponse(findOwnedRecord(userId, recordId));
    }

    @Transactional
    public FoodRecordResponse createRecord(Long userId, CreateFoodRecordRequest request) {
        Food food = findActiveFood(request.foodId());

        FoodRecord record = new FoodRecord();
        record.setEndUser(endUserRepository.getReferenceById(userId));
        record.setFood(food);
        record.setNutritionProfile(food.getNutritionProfile());
        record.setFoodName(food.getFoodName());
        record.setPlannedMeal(findOwnedPlannedMeal(userId, request.plannedMealId()));
        record.setMealType(request.mealType().name());
        record.setConsumedAt(consumedAtOrNow(request.consumedAt()));
        record.setServings(request.servings());

        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public FoodRecordResponse createManualRecord(Long userId, ManualFoodRecordRequest request) {
        FoodRecord record = new FoodRecord();
        record.setEndUser(endUserRepository.getReferenceById(userId));
        record.setFood(null);
        record.setFoodName(request.customFoodName().trim());
        record.setPlannedMeal(findOwnedPlannedMeal(userId, request.plannedMealId()));
        record.setMealType(request.mealType().name());
        record.setConsumedAt(consumedAtOrNow(request.consumedAt()));
        NutritionValues perServing = toValues(request.manualNutrition());
        record.setNutritionProfile(profileService.getOrCreate(
                BigDecimal.ONE, "serving", perServing.calories(), perServing.protein(),
                perServing.carb(), perServing.fat()));
        record.setServings(request.servings());

        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public FoodRecordResponse updateRecord(Long userId, Long recordId, UpdateFoodRecordRequest request) {
        if (request.foodId() != null && request.manualNutrition() != null) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                    "foodId", "Send either foodId or manualNutrition, not both.")));
        }
        FoodRecord record = findOwnedRecord(userId, recordId);

        if (request.mealType() != null) {
            record.setMealType(request.mealType().name());
        }
        if (request.consumedAt() != null) {
            record.setConsumedAt(request.consumedAt().truncatedTo(ChronoUnit.SECONDS));
        }

        if (request.servings() != null) {
            record.setServings(request.servings());
        }

        if (request.foodId() != null) {
            // Switch to another food from the database.
            Food food = findActiveFood(request.foodId());
            record.setFood(food);
            record.setNutritionProfile(food.getNutritionProfile());
            record.setFoodName(food.getFoodName());
        } else if (request.manualNutrition() != null) {
            // Switch to (or correct) manually entered nutrition.
            record.setFood(null);
            if (request.customFoodName() != null && !request.customFoodName().isBlank()) {
                record.setFoodName(request.customFoodName().trim());
            }
            NutritionValues perServing = toValues(request.manualNutrition());
            record.setNutritionProfile(profileService.getOrCreate(
                    BigDecimal.ONE, "serving", perServing.calories(), perServing.protein(),
                    perServing.carb(), perServing.fat()));
        } else {
            if (request.customFoodName() != null) {
                renameManualRecord(record, request.customFoodName());
            }
        }
        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public FoodRecordResponse setEaten(Long userId, Long recordId, boolean eaten) {
        FoodRecord record = findOwnedRecord(userId, recordId);
        record.setEaten(eaten);
        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public void deleteRecord(Long userId, Long recordId) {
        recordRepository.delete(findOwnedRecord(userId, recordId));
    }

    private void renameManualRecord(FoodRecord record, String name) {
        if (record.getFood() != null) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                    "customFoodName", "Only manually entered records can be renamed; send foodId to change the food.")));
        }
        if (name.isBlank()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                    "customFoodName", "Food name must not be blank.")));
        }
        record.setFoodName(name.trim());
    }

    private FoodRecord findOwnedRecord(Long userId, Long recordId) {
        return recordRepository.findByRecordIdAndEndUser_EndUserId(recordId, userId)
                .orElseThrow(() -> new ApiException(ErrorCode.FOOD_RECORD_NOT_FOUND));
    }

    private Food findActiveFood(Long foodId) {
        return foodRepository.findByFoodIdAndIsActiveTrue(foodId)
                .orElseThrow(() -> new ApiException(ErrorCode.FOOD_NOT_FOUND));
    }

    private PlannedMeal findOwnedPlannedMeal(Long userId, Long plannedMealId) {
        if (plannedMealId == null) {
            return null;
        }
        return plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(plannedMealId, userId)
                .orElseThrow(() -> new ApiException(ErrorCode.PLANNED_MEAL_NOT_FOUND));
    }

    private static LocalDateTime consumedAtOrNow(LocalDateTime consumedAt) {
        return (consumedAt != null ? consumedAt : LocalDateTime.now()).truncatedTo(ChronoUnit.SECONDS);
    }

    private static NutritionValues toValues(NutritionInput input) {
        return new NutritionValues(input.calories(), orZero(input.proteinGrams()),
                orZero(input.carbohydrateGrams()), orZero(input.fatGrams()));
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
