package com.dath.nourish.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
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
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.mealplan.CreateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.GenerateRecommendationRequest;
import com.dath.nourish.dto.request.mealplan.PlannedMealInput;
import com.dath.nourish.dto.request.mealplan.UpdateMealPlanRequest;
import com.dath.nourish.dto.response.mealplan.MealPlanConstraintDetail;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.RecommendationResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.entity.NutritionProfile;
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
        assertThat(response.name()).isEqualTo("Manual Plan");
        assertThat(response.status()).isEqualTo("ACTIVE");
        verify(plannedMealRepository).saveAll(anyList());
    }

    @Test
    void planWithoutDateIsOnlySavedAndGetsANumberedDefaultName() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.findNamesStartingWith(USER_ID, "Recommended plan"))
                .thenReturn(List.of("Recommended plan", "Recommended plan 2"));
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> inv.getArgument(0));

        MealPlanDetailResponse response = service.createPlan(USER_ID, new CreateMealPlanRequest(
                null, null, CreationType.RECOMMENDED, List.of(input(MealType.LUNCH, 1L))));

        assertThat(response.date()).isNull();
        assertThat(response.status()).isEqualTo("INACTIVE");
        assertThat(response.name()).isEqualTo("Recommended plan 3");
        verify(planRepository, never()).findByEndUser_EndUserIdAndPlanDateAndStatus(any(), any(), any());
    }

    @Test
    void defaultNameUsesTheHighestNumberSoDeletedPlansDoNotCauseDuplicates() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        // "Recommended plan 2" was deleted; a renamed plan sharing the prefix is ignored.
        when(planRepository.findNamesStartingWith(USER_ID, "Recommended plan"))
                .thenReturn(List.of("Recommended plan", "Recommended plan 3", "Recommended plan for gym"));
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> inv.getArgument(0));

        MealPlanDetailResponse response = service.createPlan(USER_ID, new CreateMealPlanRequest(
                null, null, CreationType.RECOMMENDED, List.of(input(MealType.LUNCH, 1L))));

        assertThat(response.name()).isEqualTo("Recommended plan 4");
    }

    @Test
    void applyingAnUnscheduledPlanPreservesTheTemplate() {
        MealPlan saved = plan(40L, null, "INACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(40L, USER_ID)).thenReturn(Optional.of(saved));
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan copy = inv.getArgument(0);
            copy.setPlanId(45L);
            return copy;
        });

        MealPlanDetailResponse response = service.applyPlan(USER_ID, 40L, DATE);

        assertThat(response.id()).isEqualTo(45L);
        assertThat(response.date()).isEqualTo(DATE);
        assertThat(response.status()).isEqualTo("ACTIVE");
        assertThat(saved.getPlanDate()).isNull();
        assertThat(saved.getStatus()).isEqualTo("INACTIVE");
        assertThat(saved.getTemplatePlan()).isNull();
        verify(plannedMealRepository).saveAll(anyList());
    }

    @Test
    void applyingAPlanUsedOnAnotherDayCopiesIt() {
        MealPlan used = plan(41L, DATE.minusDays(3), "ACTIVE");
        when(planRepository.findByPlanIdAndEndUser_EndUserId(41L, USER_ID)).thenReturn(Optional.of(used));
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan p = inv.getArgument(0);
            if (p.getPlanId() == null) {
                p.setPlanId(42L);
            }
            return p;
        });

        MealPlanDetailResponse response = service.applyPlan(USER_ID, 41L, DATE);

        assertThat(response.id()).isEqualTo(42L);
        assertThat(response.date()).isEqualTo(DATE);
        assertThat(used.getPlanDate()).isEqualTo(DATE.minusDays(3));   // the original day keeps its plan
        verify(plannedMealRepository).saveAll(anyList());
    }

    @Test
    void applyingTemplateToSameDateReusesItsCopy() {
        MealPlan template = plan(40L, null, "INACTIVE");
        MealPlan copy = plan(45L, DATE, "ACTIVE");
        copy.setTemplatePlan(template);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(40L, USER_ID)).thenReturn(Optional.of(template));
        when(planRepository.findFirstByEndUser_EndUserIdAndTemplatePlan_PlanIdAndPlanDateOrderByPlanIdDesc(
                USER_ID, 40L, DATE)).thenReturn(Optional.of(copy));
        when(planRepository.save(copy)).thenReturn(copy);

        MealPlanDetailResponse response = service.applyPlan(USER_ID, 40L, DATE);

        assertThat(response.id()).isEqualTo(45L);
        verify(plannedMealRepository, never()).saveAll(anyList());
    }

    @Test
    void planDetailsFlagWhenTheSavedTemplateHasChanged() {
        MealPlan template = plan(40L, null, "INACTIVE");
        MealPlan copy = plan(45L, DATE, "ACTIVE");
        copy.setTemplatePlan(template);
        copy.setName("Saved plan");
        PlannedMeal snapshotMeal = plannedMeal(101L, copy, pho);
        PlannedMeal currentMeal = plannedMeal(102L, template, rice);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(45L, USER_ID))
                .thenReturn(Optional.of(copy));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(45L))
                .thenReturn(List.of(snapshotMeal));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(40L))
                .thenReturn(List.of(currentMeal));

        MealPlanDetailResponse response = service.getPlan(USER_ID, 45L);

        assertThat(response.sourceTemplateId()).isEqualTo(40L);
        assertThat(response.templateModified()).isTrue();
        assertThat(response.templateDeleted()).isFalse();
    }

    @Test
    void planDetailsReportWhenTheSavedTemplateWasDeleted() {
        MealPlan copy = plan(45L, DATE, "ACTIVE");
        copy.setTemplateSourceId(40L);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(45L, USER_ID))
                .thenReturn(Optional.of(copy));

        MealPlanDetailResponse response = service.getPlan(USER_ID, 45L);

        assertThat(response.sourceTemplateId()).isEqualTo(40L);
        assertThat(response.templateModified()).isFalse();
        assertThat(response.templateDeleted()).isTrue();
    }

    @Test
    void applyingPlanWithNoCheckedMealsDeletesOldPlanRecordsAutomatically() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal oldMeal = plannedMeal(101L, oldPlan, pho);
        FoodRecord uncheckedRecord = foodRecord(oldMeal, false);
        stubPlanSwitch(template, oldPlan, List.of(oldMeal), List.of(uncheckedRecord));

        service.applyPlan(USER_ID, 40L, DATE);

        assertThat(uncheckedRecord.isDeleted()).isTrue();
        verify(recordRepository).saveAll(List.of(uncheckedRecord));
    }

    @Test
    void applyingPlanWithSomeCheckedMealsRequiresConfirmation() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal checkedMeal = plannedMeal(101L, oldPlan, pho);
        PlannedMeal uncheckedMeal = plannedMeal(102L, oldPlan, rice);
        stubPlanSwitch(template, oldPlan, List.of(checkedMeal, uncheckedMeal), List.of(
                foodRecord(checkedMeal, true), foodRecord(uncheckedMeal, false)));

        assertThatThrownBy(() -> service.applyPlan(USER_ID, 40L, DATE))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode())
                                .isEqualTo(ErrorCode.PLAN_REPLACEMENT_CONFIRMATION_REQUIRED));
        verify(planRepository, never()).save(any());
        verify(recordRepository, never()).saveAll(anyList());
    }

    @Test
    void confirmedPlanSwitchKeepsCheckedRecordsAndDeletesUncheckedRecords() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal checkedMeal = plannedMeal(101L, oldPlan, pho);
        PlannedMeal uncheckedMeal = plannedMeal(102L, oldPlan, rice);
        FoodRecord checkedRecord = foodRecord(checkedMeal, true);
        FoodRecord uncheckedRecord = foodRecord(uncheckedMeal, false);
        stubPlanSwitch(template, oldPlan, List.of(checkedMeal, uncheckedMeal),
                List.of(checkedRecord, uncheckedRecord));

        service.applyPlan(USER_ID, 40L, DATE, true);

        assertThat(checkedRecord.isDeleted()).isFalse();
        assertThat(uncheckedRecord.isDeleted()).isTrue();
        verify(recordRepository).saveAll(List.of(uncheckedRecord));
    }

    @Test
    void confirmedPlanSwitchMovesEatenMealsOntoTheSameMealOfTheNewPlan() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal checkedMeal = plannedMeal(101L, oldPlan, pho);
        PlannedMeal uncheckedMeal = plannedMeal(102L, oldPlan, rice);
        FoodRecord eatenPho = foodRecord(checkedMeal, true);
        eatenPho.setFood(pho);
        FoodRecord uncheckedRecord = foodRecord(uncheckedMeal, false);
        stubPlanSwitch(template, oldPlan, List.of(checkedMeal, uncheckedMeal),
                List.of(eatenPho, uncheckedRecord));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(40L)).thenReturn(List.of(
                plannedMeal(201L, template, rice), plannedMeal(202L, template, pho)));

        service.applyPlan(USER_ID, 40L, DATE, true);

        // The new plan's breakfast pho is already eaten, so it must show as logged, not pending.
        assertThat(eatenPho.getPlannedMeal().getMealPlan().getPlanId()).isEqualTo(60L);
        assertThat(eatenPho.getPlannedMeal().getFood()).isSameAs(pho);
        assertThat(eatenPho.isDeleted()).isFalse();
        verify(recordRepository).saveAll(List.of(eatenPho));
    }

    @Test
    void eatenMealWithoutAMatchInTheNewPlanIsKeptAsItWas() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal checkedMeal = plannedMeal(101L, oldPlan, pho);
        PlannedMeal uncheckedMeal = plannedMeal(102L, oldPlan, rice);
        FoodRecord eatenPho = foodRecord(checkedMeal, true);
        eatenPho.setFood(pho);
        PlannedMeal lunchPho = plannedMeal(202L, template, pho);
        lunchPho.setMealType("LUNCH");
        stubPlanSwitch(template, oldPlan, List.of(checkedMeal, uncheckedMeal),
                List.of(eatenPho, foodRecord(uncheckedMeal, false)));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(40L)).thenReturn(List.of(
                plannedMeal(201L, template, rice), lunchPho));

        service.applyPlan(USER_ID, 40L, DATE, true);

        // Same food in another meal slot is a different meal: the record is not moved or deleted.
        assertThat(eatenPho.getPlannedMeal()).isSameAs(checkedMeal);
        assertThat(eatenPho.isDeleted()).isFalse();
        verify(recordRepository, never()).saveAll(List.of(eatenPho));
    }

    @Test
    void reapplyingAnExistingCopyDoesNotLinkTwoRecordsToOneMeal() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        MealPlan copy = plan(45L, DATE, "INACTIVE");
        copy.setTemplatePlan(template);
        PlannedMeal checkedMeal = plannedMeal(101L, oldPlan, pho);
        PlannedMeal uncheckedMeal = plannedMeal(102L, oldPlan, rice);
        FoodRecord eatenPho = foodRecord(checkedMeal, true);
        eatenPho.setFood(pho);
        PlannedMeal copyPho = plannedMeal(301L, copy, pho);
        stubPlanSwitch(template, oldPlan, List.of(checkedMeal, uncheckedMeal),
                List.of(eatenPho, foodRecord(uncheckedMeal, false)));
        when(planRepository.findFirstByEndUser_EndUserIdAndTemplatePlan_PlanIdAndPlanDateOrderByPlanIdDesc(
                USER_ID, 40L, DATE)).thenReturn(Optional.of(copy));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(45L)).thenReturn(List.of(copyPho));
        when(recordRepository.findByPlannedMeal_MealPlan_PlanIdAndEndUser_EndUserIdAndIsDeletedFalse(45L, USER_ID))
                .thenReturn(List.of(foodRecord(copyPho, true)));

        service.applyPlan(USER_ID, 40L, DATE, true);

        // The copy's pho already has its own record, so the old one is left where it was.
        assertThat(eatenPho.getPlannedMeal()).isSameAs(checkedMeal);
    }

    @Test
    void deletingAPlanDeletesItsUncheckedRecordsBeforeUnlinkingTheEatenOnes() {
        MealPlan applied = plan(45L, DATE, "ACTIVE");
        List<PlannedMeal> meals = List.of(plannedMeal(70L, applied, pho), plannedMeal(71L, applied, rice));
        when(planRepository.findByPlanIdAndEndUser_EndUserId(45L, USER_ID)).thenReturn(Optional.of(applied));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(45L)).thenReturn(meals);

        service.deletePlan(USER_ID, 45L);

        InOrder order = inOrder(recordRepository, plannedMealRepository);
        order.verify(recordRepository).deleteUncheckedRecordsOfPlannedMeals(meals);
        order.verify(recordRepository).unlinkPlannedMeals(meals);
        order.verify(plannedMealRepository).deleteAll(meals);
    }

    @Test
    void removingAMealFromAPlanDeletesOnlyThatMealsUncheckedRecords() {
        MealPlan applied = plan(45L, DATE, "ACTIVE");
        PlannedMeal kept = plannedMeal(70L, applied, pho);
        PlannedMeal removed = plannedMeal(71L, applied, rice);
        when(planRepository.findByPlanIdAndEndUser_EndUserId(45L, USER_ID)).thenReturn(Optional.of(applied));
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(45L))
                .thenReturn(List.of(kept, removed));

        service.updatePlan(USER_ID, 45L, new UpdateMealPlanRequest(null, null,
                List.of(new PlannedMealInput(70L, MealType.BREAKFAST, 1L, BigDecimal.ONE))));

        verify(recordRepository).deleteUncheckedRecordsOfPlannedMeals(List.of(removed));
        verify(recordRepository).unlinkPlannedMeals(List.of(removed));
        verify(plannedMealRepository).deleteAll(List.of(removed));
    }

    @Test
    void applyingAnotherPlanIsBlockedWhenEveryOldMealIsChecked() {
        MealPlan oldPlan = plan(50L, DATE, "ACTIVE");
        MealPlan template = plan(40L, null, "INACTIVE");
        PlannedMeal first = plannedMeal(101L, oldPlan, pho);
        PlannedMeal second = plannedMeal(102L, oldPlan, rice);
        stubPlanSwitch(template, oldPlan, List.of(first, second), List.of(
                foodRecord(first, true), foodRecord(second, true)));

        assertThatThrownBy(() -> service.applyPlan(USER_ID, 40L, DATE))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLAN_ALREADY_RECORDED));
        verify(planRepository, never()).save(any());
        verify(recordRepository, never()).saveAll(anyList());
    }

    @Test
    void manualPlanAllowsDislikedFoodButStillBlocksAllergies() {
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(preference(pho, "DISLIKED_FOOD"), preference(egg, "ALLERGY")));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan plan = inv.getArgument(0);
            plan.setPlanId(46L);
            return plan;
        });

        MealPlanDetailResponse created = service.createPlan(USER_ID, new CreateMealPlanRequest(
                "Plan", null, CreationType.MANUAL, List.of(input(MealType.BREAKFAST, 1L))));

        assertThat(created.id()).isEqualTo(46L);
        assertThat(created.date()).isNull();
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


    @Test
    void manualPlanCanContainCustomFoodWithoutCreatingCatalogEntry() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan p = inv.getArgument(0);
            p.setPlanId(70L);
            return p;
        });
        var custom = new PlannedMealInput(null, MealType.DINNER, null, new BigDecimal("2"),
                "Homemade noodles", new com.dath.nourish.dto.request.foodrecord.NutritionInput(
                        new BigDecimal("210"), new BigDecimal("12"),
                        new BigDecimal("30"), new BigDecimal("5")));

        MealPlanDetailResponse saved = service.createPlan(USER_ID,
                new CreateMealPlanRequest("My custom plan", null, CreationType.MANUAL, List.of(custom)));

        assertThat(saved.id()).isEqualTo(70L);
        assertThat(saved.status()).isEqualTo("INACTIVE");
        verify(plannedMealRepository).saveAll(anyList());
        verify(foodRepository, never()).save(any());
    }

    @Test
    void manualPlanWithoutFoodNameOrNutritionFailsBeforeSave() {
        var invalid = new PlannedMealInput(null, MealType.DINNER, null,
                BigDecimal.ONE, "", null);
        assertThatThrownBy(() -> service.createPlan(USER_ID,
                new CreateMealPlanRequest("Draft", null, CreationType.MANUAL, List.of(invalid))))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(planRepository, never()).save(any());
    }

    @Test
    void manualPlanCannotSpecifyBothCatalogIdAndManualFood() {
        var invalid = new PlannedMealInput(null, MealType.DINNER, 1L,
                BigDecimal.ONE, "My noodles", new com.dath.nourish.dto.request.foodrecord.NutritionInput(
                        BigDecimal.ONE, null, null, null));
        assertThatThrownBy(() -> service.createPlan(USER_ID,
                new CreateMealPlanRequest("Draft", null, CreationType.MANUAL, List.of(invalid))))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(planRepository, never()).save(any());
    }

    private static MealPlan plan(Long id, LocalDate date, String status) {
        MealPlan p = new MealPlan();
        p.setPlanId(id);
        p.setName("Saved plan");
        p.setPlanDate(date);
        p.setStatus(status);
        p.setCreationType("MANUAL");
        p.setEndUser(new EndUser());
        return p;
    }

    private void stubPlanSwitch(
            MealPlan template, MealPlan oldPlan, List<PlannedMeal> oldMeals, List<FoodRecord> oldRecords) {
        when(planRepository.findByPlanIdAndEndUser_EndUserId(40L, USER_ID))
                .thenReturn(Optional.of(template));
        when(planRepository.findFirstByEndUser_EndUserIdAndTemplatePlan_PlanIdAndPlanDateOrderByPlanIdDesc(
                USER_ID, 40L, DATE)).thenReturn(Optional.empty());
        when(planRepository.findByEndUser_EndUserIdAndPlanDateAndStatus(USER_ID, DATE, "ACTIVE"))
                .thenReturn(List.of(oldPlan));
        lenient().when(planRepository.save(any(MealPlan.class))).thenAnswer(inv -> {
            MealPlan saved = inv.getArgument(0);
            if (saved.getPlanId() == null) {
                saved.setPlanId(60L);
            }
            return saved;
        });
        when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(50L))
                .thenReturn(oldMeals);
        lenient().when(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(40L))
                .thenReturn(List.of());
        when(recordRepository
                .findByPlannedMeal_MealPlan_PlanIdAndEndUser_EndUserIdAndIsDeletedFalse(50L, USER_ID))
                .thenReturn(oldRecords);
    }

    private static PlannedMeal plannedMeal(Long id, MealPlan plan, Food food) {
        PlannedMeal meal = new PlannedMeal();
        meal.setPlanItemId(id);
        meal.setMealPlan(plan);
        meal.setFood(food);
        meal.setMealType("BREAKFAST");
        meal.setServings(BigDecimal.ONE);
        return meal;
    }

    private static FoodRecord foodRecord(PlannedMeal meal, boolean eaten) {
        FoodRecord record = new FoodRecord();
        record.setPlannedMeal(meal);
        record.setEaten(eaten);
        return record;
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
