
package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.UpdatePreferenceRequest;
import com.dath.nourish.dto.response.user.PreferenceResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.FoodPreferenceId;
import com.dath.nourish.mapper.PreferenceMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodPreferenceRepository;
import com.dath.nourish.repository.FoodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PreferenceServiceTest {

    private static final Long USER_ID = 2L;

    @Mock
    private FoodPreferenceRepository preferenceRepository;

    @Mock
    private FoodRepository foodRepository;

    @Mock
    private EndUserRepository endUserRepository;

    private PreferenceService service;

    @BeforeEach
    void setUp() {
        service = new PreferenceService(
                preferenceRepository,
                foodRepository,
                endUserRepository,
                new PreferenceMapper()
        );
    }

    @Test
    void getPreferencesSeparatesAndSortsPreferenceTypes() {
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(
                        preference(5L, "Zucchini", "PREFERRED_FOOD"),
                        preference(3L, "Apple", "PREFERRED_FOOD"),
                        preference(8L, "Peanuts", "ALLERGY"),
                        preference(9L, "Olives", "DISLIKED_FOOD")
                ));

        PreferenceResponse response = service.getPreferences(USER_ID);

        assertThat(response.preferredFoods())
                .extracting(PreferenceResponse.FoodRef::name)
                .containsExactly("Apple", "Zucchini");

        assertThat(response.allergies())
                .extracting(PreferenceResponse.FoodRef::name)
                .containsExactly("Peanuts");

        assertThat(response.dislikedFoods())
                .extracting(PreferenceResponse.FoodRef::name)
                .containsExactly("Olives");
    }

    @Test
    void updateReplacesSubmittedTypeAndPreservesOmittedTypes() {
        FoodPreference oldPreferred = preference(1L, "Old favorite", "PREFERRED_FOOD");
        FoodPreference allergy = preference(3L, "Peanuts", "ALLERGY");
        Food newFavorite = food(2L, "Apple");
        FoodPreference inserted = preference(newFavorite, "PREFERRED_FOOD");

        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(oldPreferred, allergy), List.of(allergy, inserted));

        when(endUserRepository.getReferenceById(USER_ID))
                .thenReturn(new EndUser());

        when(foodRepository.findByFoodIdAndIsActiveTrue(2L))
                .thenReturn(Optional.of(newFavorite));

        PreferenceResponse response = service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(List.of(2L, 2L), null, List.of())
        );

        assertThat(response.preferredFoods())
                .extracting(PreferenceResponse.FoodRef::id)
                .containsExactly(2L);

        assertThat(response.allergies())
                .extracting(PreferenceResponse.FoodRef::id)
                .containsExactly(3L);

        assertThat(response.dislikedFoods()).isEmpty();

        verify(preferenceRepository).deleteAll(List.of(oldPreferred));
        verify(preferenceRepository).saveAll(anyList());
        verify(preferenceRepository).flush();
    }

    @Test
    void updateCanMoveExistingFoodToAnotherType() {
        FoodPreference favorite = preference(1L, "Apple", "PREFERRED_FOOD");

        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(favorite));

        PreferenceResponse response = service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(List.of(), List.of(1L), null)
        );

        assertThat(favorite.getType()).isEqualTo("ALLERGY");
        assertThat(response.preferredFoods()).isEmpty();

        assertThat(response.allergies())
                .extracting(PreferenceResponse.FoodRef::id)
                .containsExactly(1L);

        verify(foodRepository, never()).findByFoodIdAndIsActiveTrue(1L);
        verify(preferenceRepository).flush();
    }

    @Test
    void updateRejectsFoodListedInTwoPreferenceTypes() {
        FoodPreference allergy = preference(1L, "Peanuts", "ALLERGY");

        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(allergy));

        assertThatThrownBy(() -> service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(List.of(1L), null, null)
        ))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement().satisfies(detail ->
                            assertThat(((ValidationErrorDetail) detail).field())
                                    .isEqualTo("preferredFoodIds"));
                });

        verify(preferenceRepository, never()).deleteAll(anyList());
        verify(preferenceRepository, never()).saveAll(anyList());
        verify(endUserRepository, never()).getReferenceById(USER_ID);
    }

    @Test
    void updateReportsAllergyFieldWhenFoodIsAlreadyDisliked() {
        FoodPreference disliked = preference(1L, "Olives", "DISLIKED_FOOD");
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(disliked));

        assertThatThrownBy(() -> service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(null, List.of(1L), null)
        ))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement().satisfies(detail ->
                            assertThat(((ValidationErrorDetail) detail).field())
                                    .isEqualTo("allergyFoodIds"));
                });
    }

    @Test
    void updateReportsDislikedFieldWhenFoodIsAlreadyAnAllergy() {
        FoodPreference allergy = preference(1L, "Peanuts", "ALLERGY");
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of(allergy));

        assertThatThrownBy(() -> service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(null, null, List.of(1L))
        ))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(ex.getDetails()).singleElement().satisfies(detail ->
                            assertThat(((ValidationErrorDetail) detail).field())
                                    .isEqualTo("dislikedFoodIds"));
                });
    }

    @Test
    void updateRejectsUnknownOrInactiveFood() {
        when(preferenceRepository.findByEndUser_EndUserId(USER_ID))
                .thenReturn(List.of());

        when(endUserRepository.getReferenceById(USER_ID))
                .thenReturn(new EndUser());

        when(foodRepository.findByFoodIdAndIsActiveTrue(99L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updatePreferences(
                USER_ID,
                new UpdatePreferenceRequest(List.of(99L), null, null)
        ))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode())
                                .isEqualTo(ErrorCode.FOOD_NOT_FOUND));

        verify(preferenceRepository, never()).saveAll(anyList());
    }

    private static FoodPreference preference(
            Long foodId, String name, String type) {
        return preference(food(foodId, name), type);
    }

    private static FoodPreference preference(Food food, String type) {
        FoodPreference preference = new FoodPreference();
        preference.setId(new FoodPreferenceId(USER_ID, food.getFoodId()));
        preference.setFood(food);
        preference.setType(type);
        return preference;
    }

    private static Food food(Long id, String name) {
        Food food = new Food();
        food.setFoodId(id);
        food.setFoodName(name);
        food.setIsActive(true);
        return food;
    }
}
