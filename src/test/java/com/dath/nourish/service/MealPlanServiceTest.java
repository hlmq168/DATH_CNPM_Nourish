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
import com.dath.nourish.dto.request.mealplan.UpdateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.UpdatePlannedMealRequest;
import com.dath.nourish.dto.response.mealplan.MealPlanConstraintDetail;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.RecommendationResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.entity.PlannedMeal;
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
    void recommendationDefaultsNullOrEmptySlotsAndLoadsPreferredFoods() {
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(pho, "PREFERRED_FOOD")));
        when(foodRepository.findByIsActiveTrueOrderByFoodIdAsc()).thenReturn(List.of(pho, rice));

        assertThat(service.recommend(USER_ID, new GenerateRecommendationRequest(DATE, null)).meals())
                .isNotEmpty();
        assertThat(service.recommend(USER_ID, new GenerateRecommendationRequest(DATE, List.of())).meals())
                .isNotEmpty();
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
    void recommendationUsesDefaultSlotsAndRejectsWhenNoFoodsAreSuitable() {
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(pho, "ALLERGY"), preference(rice, "DISLIKED_FOOD")));
        when(foodRepository.findByIsActiveTrueOrderByFoodIdAsc()).thenReturn(List.of(pho, rice));

        assertThatThrownBy(() -> service.recommend(USER_ID, new GenerateRecommendationRequest(DATE, List.of())))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.NO_SUITABLE_FOODS));
    }

    @Test
    void getPlansSupportsDateRangeAndAllPlans() {
        MealPlan one = plan(35L, "Plan", DATE, "ACTIVE");
        when(planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE)).thenReturn(List.of(one));
        when(plannedMealRepository.findByMealPlan_PlanIdIn(List.of(35L)))
                .thenReturn(List.of(plannedMeal(101L, one, pho, MealType.BREAKFAST)));

        assertThat(service.getPlans(USER_ID, DATE, null, null))
                .singleElement()
                .satisfies(response -> {
                    assertThat(response.id()).isEqualTo(35L);
                    assertThat(response.mealCount()).isEqualTo(1);
                });

        service.getPlans(USER_ID, null, DATE, null);
        verify(planRepository).findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, LocalDate.of(9999, 12, 31));
        service.getPlans(USER_ID, null, null, DATE);
        verify(planRepository).findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, LocalDate.of(1970, 1, 1), DATE);

        when(planRepository.findByEndUser_EndUserIdOrderByPlanDateDescPlanIdDesc(USER_ID))
                .thenReturn(List.of());
        assertThat(service.getPlans(USER_ID, null, null, null)).isEmpty();
    }

    @Test
    void getPlansRejectsReversedDateRange() {
        assertThatThrownBy(() -> service.getPlans(USER_ID, null, DATE.plusDays(1), DATE))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.INVALID_DATE_RANGE));
        verify(planRepository, never()).findByEndUser_EndUserIdOrderByPlanDateDescPlanIdDesc(anyLong());
    }

    @Test
    void getPlanReturnsOwnedPlanDetails() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L))
                .thenReturn(List.of(plannedMeal(101L, plan, pho, MealType.BREAKFAST)));

        MealPlanDetailResponse response = service.getPlan(USER_ID, 35L);

        assertThat(response.id()).isEqualTo(35L);
        assertThat(response.meals()).hasSize(1);
    }

    @Test
    void alternativesExcludeFoodsAlreadyInPlanAndPreferenceExclusions() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        PlannedMeal current = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(101L, USER_ID))
                .thenReturn(Optional.of(current));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of(current));
        when(foodRepository.findByIsActiveTrueOrderByFoodIdAsc()).thenReturn(List.of(pho, rice, egg));
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(egg, "ALLERGY"), preference(rice, "PREFERRED_FOOD")));

        var response = service.getAlternatives(USER_ID, 35L, 101L);

        assertThat(response.currentMeal().foodId()).isEqualTo(1L);
        assertThat(response.alternatives()).extracting(a -> a.foodId()).containsExactly(2L);
        assertThat(response.alternatives()).allSatisfy(a -> assertThat(a.preferred()).isTrue());
    }

    @Test
    void alternativesRejectMealFromAnotherPlan() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        MealPlan otherPlan = plan(36L, "Other", DATE, "ACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(101L, USER_ID))
                .thenReturn(Optional.of(plannedMeal(101L, otherPlan, pho, MealType.BREAKFAST)));

        assertThatThrownBy(() -> service.getAlternatives(USER_ID, 35L, 101L))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLANNED_MEAL_NOT_FOUND));
    }

    @Test
    void otherUsersPlansAreNotFound() {
        when(planRepository.findByPlanIdAndEndUser_EndUserId(anyLong(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getPlan(USER_ID, 99L))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.MEAL_PLAN_NOT_FOUND));
    }

    @Test
    void createPlanDeactivatesOtherActivePlansAndTrimsTheName() {
        MealPlan old = plan(34L, "Old plan", DATE, "ACTIVE");
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.findByEndUser_EndUserIdAndPlanDateAndStatus(USER_ID, DATE, "ACTIVE"))
                .thenReturn(List.of(old));
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan saved = inv.getArgument(0);
            if (saved.getPlanId() == null) {
                saved.setPlanId(35L);
            }
            return saved;
        });

        MealPlanDetailResponse response = service.createPlan(USER_ID, new CreateMealPlanRequest(
                "  New plan  ", DATE, CreationType.RECOMMENDED, List.of()));

        assertThat(old.getStatus()).isEqualTo("INACTIVE");
        assertThat(response.name()).isEqualTo("New plan");
        verify(planRepository).save(old);
    }

    @Test
    void createPlanUsesRecommendedDefaultNameForBlankName() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID)).thenReturn(List.of());
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan saved = inv.getArgument(0);
            saved.setPlanId(35L);
            return saved;
        });

        MealPlanDetailResponse response = service.createPlan(USER_ID, new CreateMealPlanRequest(
                "   ", DATE, CreationType.RECOMMENDED, List.of()));

        assertThat(response.name()).isEqualTo("Recommended plan");
    }

    @Test
    void updatePlanReplacesMealsAndUnlinksRemovedMeals() {
        MealPlan plan = plan(35L, "Lunch plan", DATE, "ACTIVE");
        PlannedMeal kept = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        PlannedMeal removed = plannedMeal(102L, plan, egg, MealType.SNACK);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L))
                .thenReturn(List.of(kept, removed));

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest("Updated plan", null, List.of(
                new PlannedMealInput(101L, MealType.LUNCH, 1L, new BigDecimal("1.5")),
                input(MealType.DINNER, 2L))));

        assertThat(plan.getName()).isEqualTo("Updated plan");
        assertThat(kept.getMealType()).isEqualTo("LUNCH");
        assertThat(kept.getServings()).isEqualByComparingTo("1.5");
        verify(plannedMealRepository).deleteAll(List.of(removed));
        verify(recordRepository).unlinkPlannedMeals(List.of(removed));
        verify(plannedMealRepository).saveAll(anyList());
        verify(planRepository).save(plan);
    }

    @Test
    void updatePlanMovesActivePlanAndPromotesPlanAtItsPreviousDate() {
        LocalDate movedDate = DATE.plusDays(1);
        MealPlan active = plan(35L, "Active plan", DATE, "ACTIVE");
        MealPlan previous = plan(34L, "Previous plan", DATE, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(active));
        when(planRepository.findByEndUser_EndUserIdAndPlanDateAndStatus(USER_ID, movedDate, "ACTIVE"))
                .thenReturn(List.of(active));
        when(planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE)).thenReturn(List.of(previous));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest(null, movedDate, null));

        assertThat(active.getPlanDate()).isEqualTo(movedDate);
        assertThat(previous.getStatus()).isEqualTo("ACTIVE");
        verify(planRepository).save(previous);
    }

    @Test
    void updatePlanWithUnchangedDateDoesNotRunActivationLogic() {
        MealPlan inactive = plan(35L, "Plan", DATE, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(inactive));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest(null, DATE, null));

        verify(planRepository, never()).findByEndUser_EndUserIdAndPlanDateAndStatus(anyLong(), any(), any());
        verify(planRepository, never()).findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE);
    }

    @Test
    void updatePlanMovesInactivePlanWithoutPromotingItsOldDate() {
        LocalDate movedDate = DATE.plusDays(1);
        MealPlan inactive = plan(35L, "Plan", DATE, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(inactive));
        when(planRepository.findByEndUser_EndUserIdAndPlanDateAndStatus(USER_ID, movedDate, "ACTIVE"))
                .thenReturn(List.of());
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest(null, movedDate, null));

        assertThat(inactive.getPlanDate()).isEqualTo(movedDate);
        verify(planRepository, never()).findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE);
    }

    @Test
    void updatePlanRejectsMealIdNotOwnedByThatPlan() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());

        assertThatThrownBy(() -> service.updatePlan(USER_ID, 35L,
                new UpdateMealPlanRequest(null, null,
                        List.of(new PlannedMealInput(999L, MealType.LUNCH, 1L, BigDecimal.ONE)))))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLANNED_MEAL_NOT_FOUND));
    }

    @Test
    void updatePlanCanRemoveEveryMeal() {
        MealPlan plan = plan(35L, "Plan", DATE, "INACTIVE");
        PlannedMeal removed = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of(removed));

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest(null, null, List.of()));

        verify(recordRepository).unlinkPlannedMeals(List.of(removed));
        verify(plannedMealRepository).deleteAll(List.of(removed));
        verify(plannedMealRepository).saveAll(List.of());
    }

    @Test
    void updatePlanReplacesTheFoodOfAnExistingMeal() {
        MealPlan plan = plan(35L, "Plan", DATE, "INACTIVE");
        PlannedMeal existing = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of(existing));

        service.updatePlan(USER_ID, 35L, new UpdateMealPlanRequest(null, null,
                List.of(new PlannedMealInput(101L, MealType.LUNCH, 2L, BigDecimal.ONE))));

        assertThat(existing.getFood()).isSameAs(rice);
        assertThat(existing.getMealType()).isEqualTo("LUNCH");
    }

    @Test
    void updatePlannedMealChangesFoodPortionAndSlot() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        PlannedMeal meal = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        PlannedMeal other = plannedMeal(102L, plan, rice, MealType.LUNCH);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(101L, USER_ID))
                .thenReturn(Optional.of(meal));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L))
                .thenReturn(List.of(meal, other));
        when(plannedMealRepository.save(meal)).thenReturn(meal);

        MealPlanDetailResponse response = service.updatePlannedMeal(USER_ID, 35L, 101L,
                new UpdatePlannedMealRequest(2L, new BigDecimal("1.5"), MealType.DINNER));

        assertThat(meal.getFood()).isSameAs(rice);
        assertThat(meal.getServings()).isEqualByComparingTo("1.5");
        assertThat(meal.getMealType()).isEqualTo("DINNER");
        assertThat(response.meals()).hasSize(2);
    }

    @Test
    void updatePlannedMealRejectsUnavailableFoodAndMissingMeal() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        PlannedMeal meal = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(101L, USER_ID))
                .thenReturn(Optional.of(meal));

        assertThatThrownBy(() -> service.updatePlannedMeal(USER_ID, 35L, 101L,
                new UpdatePlannedMealRequest(999L, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FOOD_NOT_FOUND));

        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(102L, USER_ID))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.updatePlannedMeal(USER_ID, 35L, 102L,
                new UpdatePlannedMealRequest(null, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLANNED_MEAL_NOT_FOUND));
    }

    @Test
    void updatePlannedMealValidatesTheUpdatedPlan() {
        MealPlan plan = plan(35L, "Plan", DATE, "ACTIVE");
        PlannedMeal meal = plannedMeal(101L, plan, pho, MealType.BREAKFAST);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(plan));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(101L, USER_ID))
                .thenReturn(Optional.of(meal));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of(meal));
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(pho, "DISLIKED_FOOD")));

        assertThatThrownBy(() -> service.updatePlannedMeal(USER_ID, 35L, 101L,
                new UpdatePlannedMealRequest(null, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.MEAL_PLAN_CONSTRAINT_VIOLATION));
        verify(plannedMealRepository, never()).save(meal);
    }

    @Test
    void createPlanSkipsCalorieValidationWhenGoalOrEnergyTargetIsMissing() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan saved = inv.getArgument(0);
            saved.setPlanId(35L);
            return saved;
        });

        service.createPlan(USER_ID, new CreateMealPlanRequest("Plan", DATE, CreationType.MANUAL, List.of()));

        NutritionGoal noEnergyTarget = goal(2150);
        noEnergyTarget.setEnergyTarget(null);
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(noEnergyTarget));
        service.createPlan(USER_ID, new CreateMealPlanRequest("Plan", DATE, CreationType.MANUAL, List.of()));
    }

    @Test
    void deletingActivePlanPromotesTheNewestRemainingPlan() {
        MealPlan active = plan(35L, "Active plan", DATE, "ACTIVE");
        MealPlan previous = plan(34L, "Previous plan", DATE, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(active));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());
        when(planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE)).thenReturn(List.of(active, previous));

        service.deletePlan(USER_ID, 35L);

        verify(planRepository).delete(active);
        assertThat(previous.getStatus()).isEqualTo("ACTIVE");
        verify(planRepository).save(previous);
    }

    @Test
    void deletingInactivePlanDoesNotPromoteAnotherPlan() {
        MealPlan inactive = plan(35L, "Inactive plan", DATE, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(35L, USER_ID)).thenReturn(Optional.of(inactive));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(35L)).thenReturn(List.of());

        service.deletePlan(USER_ID, 35L);

        verify(planRepository).delete(inactive);
        verify(planRepository, never()).findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                USER_ID, DATE, DATE);
        verify(recordRepository, never()).unlinkPlannedMeals(anyList());
    }

    private static PlannedMealInput input(MealType slot, Long foodId) {
        return new PlannedMealInput(null, slot, foodId, BigDecimal.ONE);
    }

    private static MealPlan plan(Long id, String name, LocalDate date, String status) {
        MealPlan plan = new MealPlan();
        plan.setPlanId(id);
        plan.setName(name);
        plan.setPlanDate(date);
        plan.setStatus(status);
        return plan;
    }

    private static PlannedMeal plannedMeal(Long id, MealPlan plan, Food food, MealType slot) {
        PlannedMeal meal = new PlannedMeal();
        meal.setPlanItemId(id);
        meal.setMealPlan(plan);
        meal.setFood(food);
        meal.setMealType(slot.name());
        meal.setServings(BigDecimal.ONE);
        return meal;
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
        f.setEnergy(BigDecimal.valueOf(kcal));
        f.setProtein(BigDecimal.valueOf(protein));
        f.setCarb(BigDecimal.valueOf(carb));
        f.setFat(BigDecimal.valueOf(fat));
        return f;
    }
}
