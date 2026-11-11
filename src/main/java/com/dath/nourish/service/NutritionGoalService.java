package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.goal.CreateGoalRequest;
import com.dath.nourish.dto.request.goal.GoalRecommendationRequest;
import com.dath.nourish.dto.request.goal.UpdateGoalRequest;
import com.dath.nourish.dto.response.goal.GoalRecommendationResponse;
import com.dath.nourish.dto.response.goal.GoalResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.enums.Gender;
import com.dath.nourish.enums.GoalType;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.mapper.NutritionGoalMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.service.nutrition.GoalRecommender;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * UC-05 Manage Nutrition Goals (FR-05). A user has at most one active goal; updates are applied
 * to that goal in place.
 */
@Service
@RequiredArgsConstructor
public class NutritionGoalService {

    /** Max allowed gap between the calorie target and the energy implied by the macro targets. */
    static final BigDecimal MAX_CALORIE_MISMATCH = new BigDecimal("0.20");

    private final NutritionGoalRepository goalRepository;
    private final EndUserRepository endUserRepository;
    private final NutritionGoalMapper goalMapper;
    private final NutritionCalculator calculator;
    private final GoalRecommender recommender;

    @Transactional(readOnly = true)
    public GoalResponse getCurrentGoal(Long userId) {
        return goalMapper.toResponse(findActiveGoal(userId));
    }

    @Transactional
    public GoalResponse createGoal(Long userId, CreateGoalRequest request) {
        if (goalRepository.existsByEndUser_EndUserIdAndIsActiveTrue(userId)) {
            throw new ApiException(ErrorCode.NUTRITION_GOAL_ALREADY_EXISTS);
        }
        validateConsistency(request.dailyCalories(), request.proteinGrams(),
                request.carbohydrateGrams(), request.fatGrams());

        NutritionGoal goal = new NutritionGoal();
        goal.setEndUser(endUserRepository.getReferenceById(userId));
        goal.setEnergyTarget(calculator.round(request.dailyCalories()));
        goal.setProteinTarget(calculator.round(request.proteinGrams()));
        goal.setCarbTarget(calculator.round(request.carbohydrateGrams()));
        goal.setFatTarget(calculator.round(request.fatGrams()));
        goal.setStartDate(LocalDate.now());
        goal.setIsActive(true);
        goal.setUpdatedAt(LocalDateTime.now());

        return goalMapper.toResponse(goalRepository.save(goal));
    }

    @Transactional
    public GoalResponse updateGoal(Long userId, UpdateGoalRequest request) {
        NutritionGoal goal = findActiveGoal(userId);

        BigDecimal calories = valueOrCurrent(request.dailyCalories(), goal.getEnergyTarget());
        BigDecimal protein = valueOrCurrent(request.proteinGrams(), goal.getProteinTarget());
        BigDecimal carb = valueOrCurrent(request.carbohydrateGrams(), goal.getCarbTarget());
        BigDecimal fat = valueOrCurrent(request.fatGrams(), goal.getFatTarget());
        validateConsistency(calories, protein, carb, fat);

        goal.setEnergyTarget(calculator.round(calories));
        goal.setProteinTarget(calculator.round(protein));
        goal.setCarbTarget(calculator.round(carb));
        goal.setFatTarget(calculator.round(fat));
        goal.setUpdatedAt(LocalDateTime.now());

        return goalMapper.toResponse(goalRepository.save(goal));
    }

    /**
     * Recommended targets for the goal setup (UC-05). Age and gender come from the profile; the
     * submitted weight and height are saved to the profile so it stays up to date.
     *
     * @throws ApiException PROFILE_INCOMPLETE when gender or date of birth is missing
     */
    @Transactional
    public GoalRecommendationResponse recommendGoal(Long userId, GoalRecommendationRequest request) {
        validateTargetWeight(request);
        EndUser endUser = endUserRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.USER_NOT_FOUND));

        List<ValidationErrorDetail> missing = new ArrayList<>();
        if (endUser.getGender() == null || endUser.getGender().isBlank()) {
            missing.add(new ValidationErrorDetail("gender", "Please set your gender in Personal Information."));
        }
        if (endUser.getBirthDate() == null) {
            missing.add(new ValidationErrorDetail("dateOfBirth", "Please set your date of birth in Personal Information."));
        }
        if (!missing.isEmpty()) {
            throw new ApiException(ErrorCode.PROFILE_INCOMPLETE, missing);
        }

        endUser.setWeight(request.currentWeightKg().doubleValue());
        endUser.setHeight(request.heightCm().doubleValue());
        endUserRepository.save(endUser);

        Gender gender = Gender.valueOf(endUser.getGender().toUpperCase());
        int age = UserMapper.ageOf(endUser.getBirthDate());
        GoalRecommender.Result result = recommender.recommend(gender, age, request.currentWeightKg(),
                request.heightCm(), request.activityLevel(), request.mainGoal());
        return new GoalRecommendationResponse(result.calories(), result.protein(), result.carb(), result.fat(),
                result.bmr(), result.tdee(), age, gender.name());
    }

    /** The target weight must point in the direction of the chosen goal. */
    private static void validateTargetWeight(GoalRecommendationRequest request) {
        int cmp = request.targetWeightKg().compareTo(request.currentWeightKg());
        String message = null;
        if (request.mainGoal() == GoalType.LOSE && cmp >= 0) {
            message = "Target weight must be lower than current weight.";
        } else if (request.mainGoal() == GoalType.GAIN && cmp <= 0) {
            message = "Target weight must be higher than current weight.";
        } else if (request.mainGoal() == GoalType.MAINTAIN && cmp != 0) {
            message = "Target weight should match your current weight.";
        }
        if (message != null) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR,
                    List.of(new ValidationErrorDetail("targetWeightKg", message)));
        }
    }

    private NutritionGoal findActiveGoal(Long userId) {
        return goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.NUTRITION_GOAL_NOT_FOUND));
    }

    /**
     * Rejects targets that contradict each other (UC-05, 5a): the energy provided by the macro
     * targets (4/4/9 kcal per gram) must be within 20% of the daily calorie target.
     */
    void validateConsistency(BigDecimal calories, BigDecimal protein, BigDecimal carb, BigDecimal fat) {
        BigDecimal macroCalories = calculator.caloriesFromMacros(protein, carb, fat);
        BigDecimal mismatch = macroCalories.subtract(calories).abs()
                .divide(calories, 4, RoundingMode.HALF_UP);
        if (mismatch.compareTo(MAX_CALORIE_MISMATCH) > 0) {
            String message = "Protein, carbohydrate and fat targets provide " + macroCalories.toPlainString()
                    + " kcal, which differs from the daily calorie target of "
                    + calculator.round(calories).toPlainString() + " kcal by more than 20%.";
            throw new ApiException(ErrorCode.INVALID_NUTRITION_GOAL,
                    List.of(new ValidationErrorDetail("dailyCalories", message)));
        }
    }

    private static BigDecimal valueOrCurrent(BigDecimal value, BigDecimal current) {
        return value != null ? value : current;
    }
}
