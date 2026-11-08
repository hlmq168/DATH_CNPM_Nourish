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
import com.dath.nourish.service.nutrition.NutritionCalculator;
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
 * UC-08 Track Daily Meals (FR-12 to FR-15). A record stores a snapshot of the nutrition it
 * contributed, so later edits to the food database do not change past intake.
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
    private final NutritionCalculator calculator;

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
        record.setFoodName(food.getFoodName());
        record.setPlannedMeal(findOwnedPlannedMeal(userId, request.plannedMealId()));
        record.setMealType(request.mealType().name());
        record.setConsumedAt(consumedAtOrNow(request.consumedAt()));
        applyNutrition(record, calculator.perServing(food), request.servings());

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
        applyNutrition(record, toValues(request.manualNutrition()), request.servings());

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

        BigDecimal servings = request.servings() != null ? request.servings() : record.getServings();
        NutritionValues perServing = null;

        if (request.foodId() != null) {
            // Switch to another food from the database.
            Food food = findActiveFood(request.foodId());
            record.setFood(food);
            record.setFoodName(food.getFoodName());
            perServing = calculator.perServing(food);
        } else if (request.manualNutrition() != null) {
            // Switch to (or correct) manually entered nutrition.
            record.setFood(null);
            if (request.customFoodName() != null && !request.customFoodName().isBlank()) {
                record.setFoodName(request.customFoodName().trim());
            }
            perServing = toValues(request.manualNutrition());
        } else {
            if (request.customFoodName() != null) {
                renameManualRecord(record, request.customFoodName());
            }
            if (request.servings() != null) {
                // Only the portion changed: rescale the values stored for one serving.
                perServing = calculator.perServingOfRecord(record);
            }
        }

        if (perServing != null) {
            applyNutrition(record, perServing, servings);
        }
        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public void deleteRecord(Long userId, Long recordId) {
        recordRepository.delete(findOwnedRecord(userId, recordId));
    }

    private void applyNutrition(FoodRecord record, NutritionValues perServing, BigDecimal servings) {
        NutritionValues total = calculator.forServings(perServing, servings);
        record.setServings(servings);
        record.setEnergy(total.calories());
        record.setProtein(total.protein());
        record.setCarb(total.carb());
        record.setFat(total.fat());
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
