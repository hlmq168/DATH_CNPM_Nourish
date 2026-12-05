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
import com.dath.nourish.entity.NutritionProfile;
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
 * UC-08 Track Daily Meals (FR-12 to FR-15). A record stores a snapshot of the
 * nutrition it
 * contributed, so later edits to the food database do not change past intake.
 * Every lookup is scoped to the authenticated user, so other users' records are
 * reported as 404.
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

    /**
     * Records of one day (oldest first), or all records (newest first) when
     * {@code date} is null.
     */
    @Transactional(readOnly = true)
    public List<FoodRecordResponse> getRecords(Long userId, LocalDate date) {
        List<FoodRecord> records = date == null
                ? recordRepository.findByEndUser_EndUserIdAndIsDeletedFalseOrderByConsumedAtDesc(userId)
                : recordRepository
                        .findByEndUser_EndUserIdAndIsDeletedFalseAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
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
        PlannedMeal planned = findOwnedPlannedMeal(userId, request.plannedMealId());
        LocalDateTime consumedAt = consumedAtOrNow(request.consumedAt());
        validatePlannedRecord(userId, planned, consumedAt);
        record.setPlannedMeal(planned);
        record.setMealType(request.mealType().name());
        record.setConsumedAt(consumedAt);
        record.setEaten(Boolean.TRUE.equals(request.eaten()));
        validateEatenDate(record);
        record.setServings(request.servings());

        return recordMapper.toResponse(recordRepository.save(record));
    }

    @Transactional
    public FoodRecordResponse createManualRecord(Long userId, ManualFoodRecordRequest request) {
        FoodRecord record = new FoodRecord();
        record.setEndUser(endUserRepository.getReferenceById(userId));
        record.setFood(null);
        record.setFoodName(request.customFoodName().trim());
        PlannedMeal planned = findOwnedPlannedMeal(userId, request.plannedMealId());
        LocalDateTime consumedAt = consumedAtOrNow(request.consumedAt());
        validatePlannedRecord(userId, planned, consumedAt);
        record.setPlannedMeal(planned);
        record.setMealType(request.mealType().name());
        record.setConsumedAt(consumedAt);
        record.setEaten(Boolean.TRUE.equals(request.eaten()));
        validateEatenDate(record);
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
            LocalDateTime newDate = request.consumedAt().truncatedTo(ChronoUnit.SECONDS);
            if (record.getPlannedMeal() != null
                    && !record.getConsumedAt().toLocalDate().equals(newDate.toLocalDate())) {
                record.setPlannedMeal(null);
            }
            record.setConsumedAt(newDate);
            if (record.isEaten() && newDate.toLocalDate().isAfter(LocalDate.now())) {
                record.setEaten(false);
            }
            validateEatenDate(record);
        }

        BigDecimal servings = request.servings() != null ? request.servings() : record.getServings();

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

        if (perServing != null) {
            applyNutrition(record, perServing, servings);
        }
        record.setEdited(true);
        return recordMapper.toResponse(recordRepository.save(record));
    }

    /** Ticking/unticking must never delete or overwrite the user's edited meal. */
    @Transactional
    public FoodRecordResponse setEaten(Long userId, Long recordId, boolean eaten) {
        FoodRecord record = findOwnedRecord(userId, recordId);
        record.setEaten(eaten);
        validateEatenDate(record);
        return recordMapper.toResponse(recordRepository.save(record));
    }

    private static void validateEatenDate(FoodRecord record) {
        if (record.isEaten() && record.getConsumedAt().toLocalDate().isAfter(LocalDate.now())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(
                    new ValidationErrorDetail("eaten", "Future meals cannot be marked as eaten.")));
        }
    }

    @Transactional
    public void deleteRecord(Long userId, Long recordId) {
        FoodRecord record = findOwnedRecord(userId, recordId);
        record.setDeleted(true);
        recordRepository.save(record);
    }

    @Transactional(readOnly = true)
    public List<Long> getDeletedPlannedMealIds(Long userId, LocalDate date) {
        return recordRepository.findDeletedPlannedMealIds(
                userId,
                date.atStartOfDay(),
                date.plusDays(1).atStartOfDay());
    }

    private void applyNutrition(FoodRecord record, NutritionValues perServing, BigDecimal servings) {

        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(BigDecimal.ONE);
        profile.setServingUnit("serving");

        profile.setEnergy(perServing.calories());
        profile.setProtein(perServing.protein());
        profile.setCarb(perServing.carb());
        profile.setFat(perServing.fat());

        record.setNutritionProfile(profile);
        record.setServings(servings);
    }
    private void renameManualRecord(FoodRecord record, String name) {
        if (record.getFood() != null) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                    "customFoodName",
                    "Only manually entered records can be renamed; send foodId to change the food.")));
        }
        if (name.isBlank()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                    "customFoodName", "Food name must not be blank.")));
        }
        record.setFoodName(name.trim());
    }

    private FoodRecord findOwnedRecord(Long userId, Long recordId) {
        return recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(recordId, userId)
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

    private void validatePlannedRecord(Long userId, PlannedMeal planned, LocalDateTime consumedAt) {
        if (planned == null)
            return;
        validatePlannedDate(planned, consumedAt);
        if (recordRepository.existsByPlannedMeal_PlanItemIdAndEndUser_EndUserIdAndIsDeletedFalse(
                planned.getPlanItemId(), userId)) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(
                    new ValidationErrorDetail("plannedMealId", "This planned meal has already been recorded.")));
        }
    }

    private static void validatePlannedDate(PlannedMeal planned, LocalDateTime consumedAt) {
        LocalDate scheduled = planned.getMealPlan() != null
                ? planned.getMealPlan().getPlanDate()
                : null;
        if (scheduled != null && !scheduled.equals(consumedAt.toLocalDate())) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(
                    new ValidationErrorDetail("consumedAt", "Record date must match the applied meal plan date.")));
        }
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
