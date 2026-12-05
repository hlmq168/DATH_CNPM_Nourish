package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.foodrecord.CreateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.ManualFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.NutritionInput;
import com.dath.nourish.dto.request.foodrecord.UpdateFoodRecordRequest;
import com.dath.nourish.dto.response.foodrecord.FoodRecordResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionProfile;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.enums.MealType;
import com.dath.nourish.mapper.FoodRecordMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.FoodRepository;
import com.dath.nourish.repository.PlannedMealRepository;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FoodRecordServiceTest {

    private static final Long USER_ID = 2L;
    private static final LocalDateTime LUNCH_TIME = LocalDateTime.of(2026, 10, 15, 12, 30);

    @Mock private FoodRecordRepository recordRepository;
    @Mock private FoodRepository foodRepository;
    @Mock private PlannedMealRepository plannedMealRepository;
    @Mock private EndUserRepository endUserRepository;
    @Mock private NutritionProfileService profileService;

    private FoodRecordService service;

    @BeforeEach
    void setUp() {
        NutritionCalculator calculator = new NutritionCalculator();
        service = new FoodRecordService(recordRepository, foodRepository, plannedMealRepository,
                endUserRepository, new FoodRecordMapper(calculator), profileService);
        lenient().when(profileService.getOrCreate(any(), anyString(), any(), any(), any(), any()))
                .thenAnswer(invocation -> profile(
                        invocation.getArgument(0),
                        invocation.getArgument(1),
                        invocation.getArgument(2),
                        invocation.getArgument(3),
                        invocation.getArgument(4),
                        invocation.getArgument(5)));
    }

    @Test
    void createRecordCalculatesNutritionFromFoodAndServings() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(recordRepository.save(any(FoodRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        FoodRecordResponse response = service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, null, new BigDecimal("2"), LUNCH_TIME));

        assertThat(response.food().name()).isEqualTo("Beef pho");
        assertThat(response.manualEntry()).isFalse();
        assertThat(response.nutrition().calories()).isEqualByComparingTo("1240");
        assertThat(response.nutrition().proteinGrams()).isEqualByComparingTo("76");
        assertThat(response.consumedAt()).isEqualTo(LUNCH_TIME);
        assertThat(response.comparison()).isNull();
        assertThat(response.eaten()).isFalse();
    }

    @Test
    void createRecordLinkedToPlannedMealComparesCalories() {
        Food chickenBowl = food(205L, "Grilled chicken rice bowl", "650", "40", "70", "18");
        PlannedMeal planned = new PlannedMeal();
        planned.setPlanItemId(302L);
        planned.setFood(chickenBowl);
        planned.setServings(BigDecimal.ONE);

        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(302L, USER_ID))
                .thenReturn(Optional.of(planned));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(recordRepository.save(any(FoodRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        FoodRecordResponse response = service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, 302L, BigDecimal.ONE, LUNCH_TIME));

        assertThat(response.comparison()).isNotNull();
        assertThat(response.comparison().plannedCalories()).isEqualByComparingTo("650");
        assertThat(response.comparison().actualCalories()).isEqualByComparingTo("620");
        assertThat(response.comparison().calorieDifference()).isEqualByComparingTo("-30");
        // Planned macros are returned so the client can show planned vs. actual nutrients.
        assertThat(response.comparison().plannedServings()).isEqualByComparingTo("1");
        assertThat(response.comparison().plannedProteinGrams()).isEqualByComparingTo("40");
        assertThat(response.comparison().plannedCarbohydrateGrams()).isEqualByComparingTo("70");
        assertThat(response.comparison().plannedFatGrams()).isEqualByComparingTo("18");
    }

    @Test
    void duplicateLogOfAPlannedMealIsRejected() {
        PlannedMeal planned = new PlannedMeal();
        planned.setPlanItemId(302L);
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(302L, USER_ID))
                .thenReturn(Optional.of(planned));
        when(recordRepository.existsByPlannedMeal_PlanItemIdAndEndUser_EndUserIdAndIsDeletedFalse(302L, USER_ID))
        when(recordRepository.existsByPlannedMeal_PlanItemIdAndEndUser_EndUserIdAndIsDeletedFalse(302L, USER_ID))
                .thenReturn(true);

        assertThatThrownBy(() -> service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, 302L, BigDecimal.ONE, LUNCH_TIME)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        verify(recordRepository, never()).save(any());
    }

    @Test
    void linkedRecordMustUseAppliedPlanDate() {
        MealPlan applied = new MealPlan();
        applied.setPlanDate(LUNCH_TIME.toLocalDate().plusDays(1));
        PlannedMeal planned = new PlannedMeal();
        planned.setPlanItemId(302L);
        planned.setMealPlan(applied);
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(302L, USER_ID))
                .thenReturn(Optional.of(planned));

        assertThatThrownBy(() -> service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, 302L, BigDecimal.ONE, LUNCH_TIME)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void createRecordWithUnknownFoodIsNotFound() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 999L, null, BigDecimal.ONE, null)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.FOOD_NOT_FOUND);
        verify(recordRepository, never()).save(any());
    }

    @Test
    void createRecordWithAnotherUsersPlannedMealIsNotFound() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(77L, USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, 77L, BigDecimal.ONE, null)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.PLANNED_MEAL_NOT_FOUND);
    }

    @Test
    void createManualRecordStoresEnteredNutritionTimesServings() {
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(recordRepository.save(any(FoodRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        FoodRecordResponse response = service.createManualRecord(USER_ID, new ManualFoodRecordRequest(
                MealType.DINNER, "  Grandma's chicken soup ", null, new BigDecimal("2"),
                new NutritionInput(new BigDecimal("300"), new BigDecimal("20"), new BigDecimal("30"), null),
                null));

        assertThat(response.manualEntry()).isTrue();
        assertThat(response.food().id()).isNull();
        assertThat(response.food().name()).isEqualTo("Grandma's chicken soup");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("600");
        assertThat(response.nutrition().fatGrams()).isEqualByComparingTo("0");
        assertThat(response.consumedAt()).isNotNull();
    }

    @Test
    void uncheckRecordKeepsEditedFoodAndNutrition() {
        FoodRecord edited = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        edited.setFoodName("Edited meal");
        edited.setEaten(true);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(edited));
        when(recordRepository.save(edited)).thenReturn(edited);

        FoodRecordResponse response = service.setEaten(USER_ID, 9001L, false);

        assertThat(response.eaten()).isFalse();
        assertThat(response.food().name()).isEqualTo("Edited meal");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("620");
        verify(recordRepository).save(edited);
        verify(recordRepository, never()).delete(any());
    }

    @Test
    void futureRecordCannotBeMarkedAsEaten() {
        FoodRecord future = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        future.setConsumedAt(LocalDateTime.now().plusDays(1));
        future.setEaten(false);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(future));

        assertThatThrownBy(() -> service.setEaten(USER_ID, 9001L, true))
                .isInstanceOf(ApiException.class);
        verify(recordRepository, never()).save(any());
    }

    @Test
    void updateServingsRecalculatesNutrition() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null, null, new BigDecimal("1.5"), null));

        // Same numbers as the PATCH example in the API design (report 3.4.11).
        assertThat(response.servings()).isEqualByComparingTo("1.5");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("930");
        assertThat(response.nutrition().proteinGrams()).isEqualByComparingTo("57");
        assertThat(response.nutrition().carbohydrateGrams()).isEqualByComparingTo("120");
        assertThat(response.nutrition().fatGrams()).isEqualByComparingTo("21");
    }

    @Test
    void movingAnEatenRecordToFutureSavesItAsAnUncheckedDraft() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        record.setEaten(true);
        LocalDateTime future = LocalDateTime.now().plusDays(1).withSecond(0).withNano(0);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null, null, null, future));

        assertThat(response.consumedAt()).isEqualTo(future);
        assertThat(response.eaten()).isFalse();
        verify(recordRepository).save(record);
    }

    @Test
    void movingPlannedRecordToAnotherDateUnlinksItFromThePlanSnapshot() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        MealPlan appliedPlan = new MealPlan();
        appliedPlan.setPlanDate(LUNCH_TIME.toLocalDate());
        PlannedMeal plannedMeal = new PlannedMeal();
        plannedMeal.setPlanItemId(302L);
        plannedMeal.setMealPlan(appliedPlan);
        record.setPlannedMeal(plannedMeal);
        LocalDateTime movedDate = LUNCH_TIME.plusDays(1);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null, null, null, movedDate));

        assertThat(response.consumedAt()).isEqualTo(movedDate);
        assertThat(response.comparison()).isNull();
        assertThat(record.getPlannedMeal()).isNull();
        verify(recordRepository).save(record);
    }

    @Test
    void changingTimeOnPlannedRecordKeepsItsPlanLink() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        MealPlan appliedPlan = new MealPlan();
        appliedPlan.setPlanDate(LUNCH_TIME.toLocalDate());
        PlannedMeal plannedMeal = new PlannedMeal();
        plannedMeal.setPlanItemId(302L);
        plannedMeal.setMealPlan(appliedPlan);
        record.setPlannedMeal(plannedMeal);
        LocalDateTime changedTime = LUNCH_TIME.withHour(13);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null, null, null, changedTime));

        assertThat(response.consumedAt()).isEqualTo(changedTime);
        assertThat(response.comparison()).isNotNull();
        assertThat(record.getPlannedMeal()).isSameAs(plannedMeal);
    }

    @Test
    void updateFoodRecalculatesWithNewFoodAndCurrentServings() {
        FoodRecord record = savedRecord(beefPho(), "2", "1240", "76", "160", "28");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(foodRepository.findByFoodIdAndIsActiveTrue(11L))
                .thenReturn(Optional.of(food(11L, "Apple", "95", "0.5", "25", "0.3")));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, 11L, null, null, null, null));

        assertThat(response.food().name()).isEqualTo("Apple");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("190");
    }

    @Test
    void updateWithBothFoodAndManualNutritionIsRejected() {
        assertThatThrownBy(() -> service.updateRecord(USER_ID, 9001L, new UpdateFoodRecordRequest(
                null, 11L, null, new NutritionInput(BigDecimal.TEN, null, null, null), null, null)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void setEatenFalsePreservesTheRecordAndReturnsItsUpdatedState() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.setEaten(USER_ID, 9001L, false);

        assertThat(response.eaten()).isFalse();
        assertThat(record.isEaten()).isFalse();
        verify(recordRepository).save(record);
        verify(recordRepository, never()).delete(any());
    }

    @Test
    void anotherUsersRecordIsNotFound() {
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.empty());
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getRecord(USER_ID, 9001L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.FOOD_RECORD_NOT_FOUND);
        assertThatThrownBy(() -> service.deleteRecord(USER_ID, 9001L))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.setEaten(USER_ID, 9001L, false))
                .isInstanceOf(ApiException.class);
        verify(recordRepository, never()).delete(any());
        verify(recordRepository, never()).save(any());
    }

    @Test
    void deleteSoftDeletesOwnedRecord() {
    void deleteSoftDeletesOwnedRecord() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));

        service.deleteRecord(USER_ID, 9001L);

        // The row is kept (so Home can hide its planned meal) but flagged as deleted.
        assertThat(record.isDeleted()).isTrue();
        verify(recordRepository).save(record);
        verify(recordRepository, never()).delete(any());
    }

    @Test
    void checkingAMealOnlyMovesItsTimeAndDoesNotMarkItEdited() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L, new UpdateFoodRecordRequest(
                null, null, null, null, null, record.getConsumedAt().withHour(7)));

        assertThat(response.isEdited()).isFalse();
        assertThat(response.nutrition().calories()).isEqualByComparingTo("620");
    }

    @Test
    void changingServingsMarksTheRecordEdited() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null, null, new BigDecimal("2"), null));

        assertThat(response.isEdited()).isTrue();
    }


    @Test
    void creatingAFutureMealAsUncheckedKeepsItEditableForTomorrow() {
        LocalDateTime tomorrow = LocalDateTime.now().plusDays(1);
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(recordRepository.save(any(FoodRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        FoodRecordResponse created = service.createRecord(USER_ID,
                new CreateFoodRecordRequest(MealType.LUNCH, 510L, null, BigDecimal.ONE, tomorrow));

        assertThat(created.eaten()).isFalse();
        assertThat(created.consumedAt().toLocalDate()).isEqualTo(tomorrow.toLocalDate());
    }

    @Test
    void creatingAFutureMealAsEatenIsRejectedBeforeSaving() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(510L)).thenReturn(Optional.of(beefPho()));
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        CreateFoodRecordRequest request = new CreateFoodRecordRequest(MealType.LUNCH, 510L,
                null, BigDecimal.ONE, LocalDateTime.now().plusDays(2), true);

        assertThatThrownBy(() -> service.createRecord(USER_ID, request))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(recordRepository, never()).save(any());
    }

    @Test
    void uncheckedRecordCanBeSoftDeletedWithoutPriorCheck() {
        FoodRecord draft = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        draft.setEaten(false);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(draft));

        service.deleteRecord(USER_ID, 9001L);

        assertThat(draft.isDeleted()).isTrue();
        verify(recordRepository).save(draft);
    }

    @Test
    void manualEditPreservesConsumptionStateAndChangesNutrition() {
        FoodRecord edited = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        edited.setEaten(false);
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.of(edited));
        when(recordRepository.save(edited)).thenReturn(edited);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "Homemade soup",
                        new NutritionInput(new BigDecimal("180"), new BigDecimal("12"),
                                new BigDecimal("15"), new BigDecimal("3")),
                        new BigDecimal("2"), null));

        assertThat(response.eaten()).isFalse();
        assertThat(response.manualEntry()).isTrue();
        assertThat(response.food().name()).isEqualTo("Homemade soup");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("360");
        verify(recordRepository, never()).delete(any());
    }

    @Test
    void uncheckingSomeoneElsesRecordIsNotAllowed() {
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
        when(recordRepository.findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(9001L, USER_ID))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.setEaten(USER_ID, 9001L, false))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FOOD_RECORD_NOT_FOUND));
        verify(recordRepository, never()).save(any());
    }

    private static Food beefPho() {
        return food(510L, "Beef pho", "620", "38", "80", "14");
    }

    private static Food food(Long id, String name, String kcal, String p, String c, String f) {
        Food food = new Food();
        food.setFoodId(id);
        food.setFoodName(name);
        food.setIsActive(true);
        food.setNutritionProfile(profile(
                bd("100"), "g", new BigDecimal(kcal), new BigDecimal(p), new BigDecimal(c), new BigDecimal(f)));
        return food;
    }

    private static FoodRecord savedRecord(Food food, String servings, String kcal, String p, String c, String f) {
        FoodRecord record = new FoodRecord();
        record.setRecordId(9001L);
        record.setFood(food);
        record.setFoodName(food.getFoodName());
        record.setMealType("LUNCH");
        BigDecimal servingCount = new BigDecimal(servings);
        record.setServings(servingCount);
        record.setConsumedAt(LUNCH_TIME);
        record.setNutritionProfile(profile(
                BigDecimal.ONE, "serving",
                new BigDecimal(kcal).divide(servingCount, 6, RoundingMode.HALF_UP),
                new BigDecimal(p).divide(servingCount, 6, RoundingMode.HALF_UP),
                new BigDecimal(c).divide(servingCount, 6, RoundingMode.HALF_UP),
                new BigDecimal(f).divide(servingCount, 6, RoundingMode.HALF_UP)));
        return record;
    }

    private static NutritionProfile profile(
            BigDecimal servingSize,
            String servingUnit,
            BigDecimal calories,
            BigDecimal protein,
            BigDecimal carb,
            BigDecimal fat) {
        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(servingSize);
        profile.setServingUnit(servingUnit);
        profile.setEnergy(calories);
        profile.setProtein(protein);
        profile.setCarb(carb);
        profile.setFat(fat);
        return profile;
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
