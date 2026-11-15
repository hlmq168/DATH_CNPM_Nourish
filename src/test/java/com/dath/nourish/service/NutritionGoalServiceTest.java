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
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.enums.ActivityLevel;
import com.dath.nourish.enums.GoalType;
import com.dath.nourish.mapper.NutritionGoalMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.service.nutrition.GoalRecommender;
import com.dath.nourish.service.nutrition.NutritionCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Period;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NutritionGoalServiceTest {

    private static final Long USER_ID = 2L;

    @Mock private NutritionGoalRepository goalRepository;
    @Mock private EndUserRepository endUserRepository;

    private NutritionGoalService service;

    @BeforeEach
    void setUp() {
        service = new NutritionGoalService(goalRepository, endUserRepository,
                new NutritionGoalMapper(), new NutritionCalculator(), new GoalRecommender());
    }

    @Test
    void createGoalSavesActiveGoalForUser() {
        when(goalRepository.existsByEndUser_EndUserIdAndIsActiveTrue(USER_ID)).thenReturn(false);
        when(endUserRepository.getReferenceById(USER_ID)).thenReturn(new EndUser());
        when(goalRepository.save(any(NutritionGoal.class))).thenAnswer(inv -> inv.getArgument(0));

        GoalResponse response = service.createGoal(USER_ID, new CreateGoalRequest(
                bd("2150"), bd("120"), bd("250"), bd("70")));

        assertThat(response.dailyCalories()).isEqualByComparingTo("2150");
        assertThat(response.proteinGrams()).isEqualByComparingTo("120");
        assertThat(response.startDate()).isNotNull();
        assertThat(response.updatedAt()).isNotNull();
    }

    @Test
    void createGoalRejectsSecondGoalWithConflict() {
        when(goalRepository.existsByEndUser_EndUserIdAndIsActiveTrue(USER_ID)).thenReturn(true);

        assertThatThrownBy(() -> service.createGoal(USER_ID, new CreateGoalRequest(
                bd("2150"), bd("120"), bd("250"), bd("70"))))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.NUTRITION_GOAL_ALREADY_EXISTS);
        verify(goalRepository, never()).save(any());
    }

    @Test
    void createGoalRejectsMacrosThatContradictCalories() {
        when(goalRepository.existsByEndUser_EndUserIdAndIsActiveTrue(USER_ID)).thenReturn(false);

        // 200*4 + 400*4 + 150*9 = 3750 kcal, far above the 2000 kcal target.
        assertThatThrownBy(() -> service.createGoal(USER_ID, new CreateGoalRequest(
                bd("2000"), bd("200"), bd("400"), bd("150"))))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_NUTRITION_GOAL);
        verify(goalRepository, never()).save(any());
    }

    @Test
    void updateGoalChangesOnlyProvidedFields() {
        NutritionGoal goal = existingGoal();
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(goal));
        when(goalRepository.save(goal)).thenReturn(goal);

        GoalResponse response = service.updateGoal(USER_ID, new UpdateGoalRequest(bd("2200"), null, null, null));

        assertThat(response.id()).isEqualTo(8L);
        assertThat(response.dailyCalories()).isEqualByComparingTo("2200");
        assertThat(response.proteinGrams()).isEqualByComparingTo("120");
        assertThat(response.fatGrams()).isEqualByComparingTo("70");
    }

    @Test
    void updateGoalValidatesMergedValues() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(existingGoal()));

        // Lowering calories alone to 1000 leaves macros (2110 kcal) inconsistent.
        assertThatThrownBy(() -> service.updateGoal(USER_ID, new UpdateGoalRequest(bd("1000"), null, null, null)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_NUTRITION_GOAL);
    }

    @Test
    void updateGoalWithoutExistingGoalIsNotFound() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updateGoal(USER_ID, new UpdateGoalRequest(bd("2200"), null, null, null)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.NUTRITION_GOAL_NOT_FOUND);
    }

    @Test
    void getCurrentGoalWithoutGoalIsNotFound() {
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getCurrentGoal(USER_ID))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.NUTRITION_GOAL_NOT_FOUND);
    }

    @Test
    void getCurrentGoalMapsTheActiveGoal() {
        NutritionGoal goal = existingGoal();
        when(goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(USER_ID))
                .thenReturn(Optional.of(goal));

        GoalResponse response = service.getCurrentGoal(USER_ID);

        assertThat(response.id()).isEqualTo(8L);
        assertThat(response.dailyCalories()).isEqualByComparingTo("2150");
        assertThat(response.proteinGrams()).isEqualByComparingTo("120");
        assertThat(response.carbohydrateGrams()).isEqualByComparingTo("250");
        assertThat(response.fatGrams()).isEqualByComparingTo("70");
    }

    @Test
    void recommendGoalUpdatesProfileAndSupportsEachGoalDirection() {
        LocalDate birthDate = LocalDate.of(1990, 4, 12);
        EndUser endUser = endUser("FEMALE", birthDate);
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.of(endUser));

        GoalRecommendationResponse lose = service.recommendGoal(USER_ID,
                recommendation(GoalType.LOSE, "70", "65"));
        GoalRecommendationResponse gain = service.recommendGoal(USER_ID,
                recommendation(GoalType.GAIN, "70", "75"));
        GoalRecommendationResponse maintain = service.recommendGoal(USER_ID,
                recommendation(GoalType.MAINTAIN, "70", "70"));

        assertThat(lose.gender()).isEqualTo("FEMALE");
        assertThat(lose.age()).isEqualTo(Period.between(birthDate, LocalDate.now()).getYears());
        assertThat(lose.dailyCalories()).isGreaterThan(BigDecimal.ZERO);
        assertThat(gain.dailyCalories()).isGreaterThan(BigDecimal.ZERO);
        assertThat(maintain.dailyCalories()).isGreaterThan(BigDecimal.ZERO);
        assertThat(endUser.getWeight()).isEqualTo(70.0);
        assertThat(endUser.getHeight()).isEqualTo(170.0);
        verify(endUserRepository, times(3)).save(endUser);
        verify(goalRepository, never()).save(any(NutritionGoal.class));
    }

    @Test
    void recommendGoalRequiresProfileGender() {
        EndUser endUser = endUser(null, LocalDate.of(1990, 4, 12));
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.of(endUser));

        assertThatThrownBy(() -> service.recommendGoal(USER_ID,
                recommendation(GoalType.LOSE, "70", "65")))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PROFILE_INCOMPLETE);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .isEqualTo("gender");
                });

        verify(endUserRepository, never()).save(endUser);
    }

    @Test
    void recommendGoalRejectsBlankProfileGender() {
        EndUser endUser = endUser("  ", LocalDate.of(1990, 4, 12));
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.of(endUser));

        assertThatThrownBy(() -> service.recommendGoal(USER_ID,
                recommendation(GoalType.LOSE, "70", "65")))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PROFILE_INCOMPLETE);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .isEqualTo("gender");
                });

        verify(endUserRepository, never()).save(endUser);
    }

    @Test
    void recommendGoalRequiresProfileBirthDate() {
        EndUser endUser = endUser("FEMALE", null);
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.of(endUser));

        assertThatThrownBy(() -> service.recommendGoal(USER_ID,
                recommendation(GoalType.LOSE, "70", "65")))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PROFILE_INCOMPLETE);
                    assertThat(ex.getDetails()).singleElement()
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .isEqualTo("dateOfBirth");
                });

        verify(endUserRepository, never()).save(endUser);
    }

    @Test
    void recommendGoalReportsBothMissingProfileFields() {
        EndUser endUser = endUser(null, null);
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.of(endUser));

        assertThatThrownBy(() -> service.recommendGoal(USER_ID,
                recommendation(GoalType.MAINTAIN, "70", "70")))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PROFILE_INCOMPLETE);
                    assertThat(ex.getDetails())
                            .extracting(detail -> ((ValidationErrorDetail) detail).field())
                            .containsExactly("gender", "dateOfBirth");
                });
    }

    @Test
    void recommendGoalRejectsMissingUser() {
        when(endUserRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.recommendGoal(USER_ID,
                recommendation(GoalType.LOSE, "70", "65")))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.USER_NOT_FOUND));
    }

    @Test
    void recommendGoalRejectsTargetsInTheWrongDirection() {
        assertTargetWeightError(GoalType.LOSE, "70", "70",
                "Target weight must be lower than current weight.");
        assertTargetWeightError(GoalType.GAIN, "70", "65",
                "Target weight must be higher than current weight.");
        assertTargetWeightError(GoalType.MAINTAIN, "70", "75",
                "Target weight should match your current weight.");

        verify(endUserRepository, never()).findById(USER_ID);
    }

    private static NutritionGoal existingGoal() {
        NutritionGoal goal = new NutritionGoal();
        goal.setGoalId(8L);
        goal.setEnergyTarget(bd("2150"));
        goal.setProteinTarget(bd("120"));
        goal.setCarbTarget(bd("250"));
        goal.setFatTarget(bd("70"));
        goal.setIsActive(true);
        return goal;
    }

    private static EndUser endUser(String gender, LocalDate birthDate) {
        EndUser endUser = new EndUser();
        endUser.setGender(gender);
        endUser.setBirthDate(birthDate);
        return endUser;
    }

    private static GoalRecommendationRequest recommendation(GoalType goal, String current, String target) {
        return new GoalRecommendationRequest(goal, bd(current), bd(target), bd("170"), ActivityLevel.MODERATE);
    }

    private void assertTargetWeightError(GoalType goal, String current, String target, String message) {
        assertThatThrownBy(() -> service.recommendGoal(USER_ID, recommendation(goal, current, target)))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement().satisfies(detail -> {
                        ValidationErrorDetail validation = (ValidationErrorDetail) detail;
                        assertThat(validation.field()).isEqualTo("targetWeightKg");
                        assertThat(validation.message()).isEqualTo(message);
                    });
                });
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
