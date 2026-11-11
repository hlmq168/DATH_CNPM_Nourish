package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.goal.CreateGoalRequest;
import com.dath.nourish.dto.request.goal.UpdateGoalRequest;
import com.dath.nourish.dto.response.goal.GoalResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.NutritionGoal;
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
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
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

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
