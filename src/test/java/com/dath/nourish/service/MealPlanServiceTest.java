package com.dath.nourish.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.mealplan.CreateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.GenerateRecommendationRequest;
import com.dath.nourish.dto.request.mealplan.PlannedMealInput;
import com.dath.nourish.dto.response.mealplan.MealPlanConstraintDetail;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.RecommendationResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.entity.NutritionProfile;
import com.dath.nourish.enums.CreationType;
import com.dath.nourish.enums.MealType;
import com.dath.nourish.mapper.MealPlanMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodPreferenceRepository;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.FoodRepository;
import com.dath.nourish.repository.MealPlanRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.repository.PlannedMealRepository;
import com.dath.nourish.service.nutrition.MealRecommender;
import com.dath.nourish.service.nutrition.NutritionCalculator;

@ExtendWith(MockitoExtension.class)
class MealPlanServiceTest {

    private static final Long USER_ID = 2L;
    private static final LocalDate DATE = LocalDate.of(2026, 11, 11);

    @Mock private MealPlanRepository planRepository;
    @Mock private PlannedMealRepository plannedMealRepository;
    @Mock private FoodRepository foodRepository;
    @Mock private FoodRecordRepository recordRepository;
    @Mock private FoodPreferenceRepository preferenceRepository;
    @Mock private NutritionGoalRepository goalRepository;
    @Mock private EndUserRepository endUserRepository;

    private MealPlanService service;

    private final Food pho = food(1, "Beef pho", 450, 25, 60, 12);
    private final Food rice = food(2, "Broken rice with grilled pork", 650, 30, 80, 22);
    private final Food egg = food(8, "Boiled egg", 78, 6.3, 0.6, 5.3);

    @BeforeEach
    void setUp() {
        NutritionCalculator calculator = new NutritionCalculator();
        service = new MealPlanService(planRepository, plannedMealRepository, foodRepository, recordRepository,
                preferenceRepository, goalRepository, endUserRepository, new MealPlanMapper(calculator),
                new MealRecommender(calculator));
        lenient().when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(goal(2150)));
        lenient().when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(egg, "ALLERGY")));
        lenient().when(foodRepository.findByFoodIdAndIsActiveTrue(1L)).thenReturn(Optional.of(pho));
        lenient().when(foodRepository.findByFoodIdAndIsActiveTrue(2L)).thenReturn(Optional.of(rice));
        lenient().when(foodRepository.findByFoodIdAndIsActiveTrue(8L)).thenReturn(Optional.of(egg));
    }

    @Test
    void createPlanSavesItemsAndMakesThePlanActive() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan p = inv.getArgument(0);
            p.setPlanId(35L);
            return p;
        });

        MealPlanDetailResponse response = service.createPlan(USER_ID, new CreateMealPlanRequest(
                null, DATE, CreationType.MANUAL, List.of(input(MealType.BREAKFAST, 1L), input(MealType.LUNCH, 2L))));

        assertThat(response.id()).isEqualTo(35L);
        assertThat(response.name()).isEqualTo("My meal plan");
        assertThat(response.status()).isEqualTo("ACTIVE");
        verify(plannedMealRepository).saveAll(anyList());
    }

    @Test
    void createPlanRejectsAllergyFoods() {
        assertThatThrownBy(() -> service.createPlan(USER_ID, new CreateMealPlanRequest(
                "Plan", DATE, CreationType.MANUAL, List.of(input(MealType.BREAKFAST, 8L)))))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.MEAL_PLAN_CONSTRAINT_VIOLATION);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(d -> ((MealPlanConstraintDetail) d).type()).isEqualTo("ALLERGY");
                });
        verify(planRepository, never()).save(any());
    }

    @Test
    void createPlanRejectsPlansFarAboveTheCalorieTarget() {
        // 4 x 650 kcal = 2600 kcal > 2150 + 10%
        List<PlannedMealInput> meals = List.of(
                new PlannedMealInput(null, MealType.BREAKFAST, 2L, BigDecimal.ONE),
                new PlannedMealInput(null, MealType.LUNCH, 2L, BigDecimal.ONE),
                new PlannedMealInput(null, MealType.DINNER, 2L, new BigDecimal("2")));

        assertThatThrownBy(() -> service.createPlan(USER_ID,
                new CreateMealPlanRequest("Plan", DATE, CreationType.MANUAL, meals)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getDetails()).singleElement()
                                .extracting(d -> ((MealPlanConstraintDetail) d).type()).isEqualTo("CALORIE_LIMIT"));
    }

    @Test
    void recommendationNeverContainsAllergyFoods() {
        when(foodRepository.findByIsActiveTrueOrderByFoodIdAsc()).thenReturn(List.of(pho, rice, egg));

        RecommendationResponse response = service.recommend(USER_ID,
                new GenerateRecommendationRequest(DATE, List.of(MealType.BREAKFAST, MealType.LUNCH)));

        assertThat(response.meals()).extracting(m -> m.foodId()).doesNotContain(8L);
        assertThat(response.target().calories()).isEqualByComparingTo("2150");
    }

    @Test
    void recommendationRequiresANutritionGoal() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.recommend(USER_ID, new GenerateRecommendationRequest(DATE, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.NUTRITION_GOAL_NOT_FOUND));
    }

    @Test
    void otherUsersPlansAreNotFound() {
        when(planRepository.findByPlanIdAndEndUser_EndUserId(anyLong(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getPlan(USER_ID, 99L))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.MEAL_PLAN_NOT_FOUND));
    }

    private static PlannedMealInput input(MealType slot, Long foodId) {
        return new PlannedMealInput(null, slot, foodId, BigDecimal.ONE);
    }

    private static NutritionGoal goal(int calories) {
        NutritionGoal g = new NutritionGoal();
        g.setEnergyTarget(BigDecimal.valueOf(calories));
        g.setProteinTarget(BigDecimal.valueOf(120));
        g.setCarbTarget(BigDecimal.valueOf(250));
        g.setFatTarget(BigDecimal.valueOf(70));
        return g;
    }

    private static FoodPreference preference(Food food, String type) {
        FoodPreference p = new FoodPreference();
        p.setFood(food);
        p.setType(type);
        return p;
    }

    private static Food food(long id, String name, double kcal, double protein, double carb, double fat) {
        Food f = new Food();
        f.setFoodId(id);
        f.setFoodName(name);
        f.setIsActive(true);
        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(BigDecimal.ONE);
        profile.setServingUnit("serving");
        profile.setEnergy(BigDecimal.valueOf(kcal));
        profile.setProtein(BigDecimal.valueOf(protein));
        profile.setCarb(BigDecimal.valueOf(carb));
        profile.setFat(BigDecimal.valueOf(fat));
        f.setNutritionProfile(profile);
        return f;
    }
}
