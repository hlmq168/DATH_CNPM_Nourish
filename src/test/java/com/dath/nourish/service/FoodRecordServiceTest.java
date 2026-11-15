package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.foodrecord.CreateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.ManualFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.NutritionInput;
import com.dath.nourish.dto.request.foodrecord.UpdateFoodRecordRequest;
import com.dath.nourish.dto.response.foodrecord.FoodRecordResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodRecord;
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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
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

    private FoodRecordService service;

    @BeforeEach
    void setUp() {
        NutritionCalculator calculator = new NutritionCalculator();
        service = new FoodRecordService(recordRepository, foodRepository, plannedMealRepository,
                endUserRepository, new FoodRecordMapper(calculator), calculator);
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
    void getRecordsWithoutDateReturnsAllOwnedRecords() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByEndUser_EndUserIdOrderByConsumedAtDesc(USER_ID))
                .thenReturn(List.of(record));

        List<FoodRecordResponse> responses = service.getRecords(USER_ID, null);

        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).id()).isEqualTo(9001L);
        assertThat(responses.get(0).food().name()).isEqualTo("Beef pho");
    }

    @Test
    void getRecordsForDateUsesTheDayRangeAndMapsRecords() {
        LocalDate date = LocalDate.of(2026, 10, 15);
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository
                .findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                        USER_ID, date.atStartOfDay(), date.plusDays(1).atStartOfDay()))
                .thenReturn(List.of(record));

        List<FoodRecordResponse> responses = service.getRecords(USER_ID, date);

        assertThat(responses).extracting(FoodRecordResponse::id).containsExactly(9001L);
        verify(recordRepository).findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
                USER_ID, date.atStartOfDay(), date.plusDays(1).atStartOfDay());
    }

    @Test
    void getRecordMapsAnOwnedRecord() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));

        FoodRecordResponse response = service.getRecord(USER_ID, 9001L);

        assertThat(response.id()).isEqualTo(9001L);
        assertThat(response.food().name()).isEqualTo("Beef pho");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("620");
    }

    @Test
    void updateServingsRecalculatesNutrition() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID)).thenReturn(Optional.of(record));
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
    void updateFoodRecalculatesWithNewFoodAndCurrentServings() {
        FoodRecord record = savedRecord(beefPho(), "2", "1240", "76", "160", "28");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID)).thenReturn(Optional.of(record));
        when(foodRepository.findByFoodIdAndIsActiveTrue(11L))
                .thenReturn(Optional.of(food(11L, "Apple", "95", "0.5", "25", "0.3")));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, 11L, null, null, null, null));

        assertThat(response.food().name()).isEqualTo("Apple");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("190");
    }

    @Test
    void updateMealTypeAndConsumedAtTruncatesTimestampWithoutRecalculatingNutrition() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        LocalDateTime consumedAt = LocalDateTime.of(2026, 10, 15, 19, 45, 37, 987_654_321);
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(MealType.DINNER, null, null, null, null, consumedAt));

        assertThat(response.mealType()).isEqualTo("DINNER");
        assertThat(response.consumedAt()).isEqualTo(consumedAt.withNano(0));
        assertThat(response.nutrition().calories()).isEqualByComparingTo("620");
    }

    @Test
    void updateRecordCanConvertDatabaseFoodToManualNutrition() {
        FoodRecord record = savedRecord(beefPho(), "2", "1240", "76", "160", "28");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "  Custom lunch  ",
                        new NutritionInput(bd("250"), bd("10"), bd("20"), bd("5")), null, null));

        assertThat(response.manualEntry()).isTrue();
        assertThat(response.food().id()).isNull();
        assertThat(response.food().name()).isEqualTo("Custom lunch");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("500");
        assertThat(response.nutrition().proteinGrams()).isEqualByComparingTo("20");
    }

    @Test
    void updateManualNutritionWithBlankNameKeepsExistingName() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "  ",
                        new NutritionInput(bd("200"), null, null, null), null, null));

        assertThat(response.manualEntry()).isTrue();
        assertThat(response.food().name()).isEqualTo("Beef pho");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("200");
    }

    @Test
    void updateManualNutritionWithoutNameKeepsExistingName() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, null,
                        new NutritionInput(bd("200"), null, null, null), null, null));

        assertThat(response.manualEntry()).isTrue();
        assertThat(response.food().name()).isEqualTo("Beef pho");
        assertThat(response.nutrition().calories()).isEqualByComparingTo("200");
    }

    @Test
    void renameManualRecordTrimsName() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        record.setFood(null);
        record.setFoodName("Old manual name");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));
        when(recordRepository.save(record)).thenReturn(record);

        FoodRecordResponse response = service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "  New manual name  ", null, null, null));

        assertThat(response.food().name()).isEqualTo("New manual name");
        assertThat(response.manualEntry()).isTrue();
        assertThat(response.nutrition().calories()).isEqualByComparingTo("620");
    }

    @Test
    void renamingDatabaseFoodIsRejected() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));

        assertThatThrownBy(() -> service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "New name", null, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .isEqualTo("customFoodName");
                });
    }

    @Test
    void blankManualRecordNameIsRejected() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        record.setFood(null);
        record.setFoodName("Manual name");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID))
                .thenReturn(Optional.of(record));

        assertThatThrownBy(() -> service.updateRecord(USER_ID, 9001L,
                new UpdateFoodRecordRequest(null, null, "   ", null, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .isEqualTo("customFoodName");
                });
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
    void anotherUsersRecordIsNotFound() {
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getRecord(USER_ID, 9001L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.FOOD_RECORD_NOT_FOUND);
        assertThatThrownBy(() -> service.deleteRecord(USER_ID, 9001L))
                .isInstanceOf(ApiException.class);
        verify(recordRepository, never()).delete(any());
    }

    @Test
    void deleteRemovesOwnedRecord() {
        FoodRecord record = savedRecord(beefPho(), "1", "620", "38", "80", "14");
        when(recordRepository.findByRecordIdAndEndUser_EndUserId(9001L, USER_ID)).thenReturn(Optional.of(record));

        service.deleteRecord(USER_ID, 9001L);

        verify(recordRepository).delete(record);
    }

    private static Food beefPho() {
        return food(510L, "Beef pho", "620", "38", "80", "14");
    }

    private static Food food(Long id, String name, String kcal, String p, String c, String f) {
        Food food = new Food();
        food.setFoodId(id);
        food.setFoodName(name);
        food.setIsActive(true);
        food.setEnergy(new BigDecimal(kcal));
        food.setProtein(new BigDecimal(p));
        food.setCarb(new BigDecimal(c));
        food.setFat(new BigDecimal(f));
        return food;
    }

    private static FoodRecord savedRecord(Food food, String servings, String kcal, String p, String c, String f) {
        FoodRecord record = new FoodRecord();
        record.setRecordId(9001L);
        record.setFood(food);
        record.setFoodName(food.getFoodName());
        record.setMealType("LUNCH");
        record.setServings(new BigDecimal(servings));
        record.setConsumedAt(LUNCH_TIME);
        record.setEnergy(new BigDecimal(kcal));
        record.setProtein(new BigDecimal(p));
        record.setCarb(new BigDecimal(c));
        record.setFat(new BigDecimal(f));
        return record;
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
