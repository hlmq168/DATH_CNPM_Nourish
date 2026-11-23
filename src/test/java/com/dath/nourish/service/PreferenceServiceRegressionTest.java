package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.UpdatePreferenceRequest;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.mapper.PreferenceMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodPreferenceRepository;
import com.dath.nourish.repository.FoodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Regression tests for Profile -> Dietary Preferences and recommendation constraints. */
@ExtendWith(MockitoExtension.class)
class PreferenceServiceRegressionTest {
    private static final Long USER = 2L;
    @Mock FoodPreferenceRepository preferences;
    @Mock FoodRepository foods;
    @Mock EndUserRepository users;
    private PreferenceService service;

    @BeforeEach void setUp() {
        service = new PreferenceService(preferences, foods, users, new PreferenceMapper());
    }

    @Test void conflictBetweenAllergyAndDislikeIsRejectedBeforeDatabaseMutation() {
        when(preferences.findByEndUser_EndUserId(USER)).thenReturn(List.of());
        assertThatThrownBy(() -> service.updatePreferences(USER,
                new UpdatePreferenceRequest(null, List.of(11L), List.of(11L))))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(preferences, never()).saveAll(any());
        verify(preferences, never()).deleteAll(any());
    }

    @Test void omittedListsRemainUnchangedWhenDislikesAreCleared() {
        FoodPreference allergy = pref(1L, "Peanut", "ALLERGY");
        FoodPreference dislike = pref(2L, "Spring roll", "DISLIKED_FOOD");
        when(preferences.findByEndUser_EndUserId(USER)).thenReturn(List.of(allergy, dislike));
        when(users.getReferenceById(USER)).thenReturn(new EndUser());

        service.updatePreferences(USER, new UpdatePreferenceRequest(null, null, List.of()));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<FoodPreference>> removed = ArgumentCaptor.forClass(List.class);
        verify(preferences).deleteAll(removed.capture());
        assertThat(removed.getValue()).containsExactly(dislike);
        assertThat(allergy.getType()).isEqualTo("ALLERGY");
    }

    @Test void movingAFoodBetweenPreferenceTypesKeepsOneRow() {
        FoodPreference peanut = pref(1L, "Peanut", "ALLERGY");
        when(preferences.findByEndUser_EndUserId(USER)).thenReturn(List.of(peanut));
        when(users.getReferenceById(USER)).thenReturn(new EndUser());

        service.updatePreferences(USER, new UpdatePreferenceRequest(null, List.of(), List.of(1L)));

        assertThat(peanut.getType()).isEqualTo("DISLIKED_FOOD");
        verify(preferences).saveAll(List.of());
        verify(preferences).deleteAll(List.of());
    }

    @Test void inactiveOrMissingFoodCannotBeAddedAsPreference() {
        when(preferences.findByEndUser_EndUserId(USER)).thenReturn(List.of());
        when(users.getReferenceById(USER)).thenReturn(new EndUser());
        when(foods.findByFoodIdAndIsActiveTrue(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updatePreferences(USER,
                new UpdatePreferenceRequest(List.of(999L), null, null)))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.FOOD_NOT_FOUND));
        verify(preferences, never()).saveAll(any());
    }

    @Test void repeatedFoodIdsDoNotProduceDuplicatePreferenceRows() {
        when(preferences.findByEndUser_EndUserId(USER)).thenReturn(List.of());
        when(users.getReferenceById(USER)).thenReturn(new EndUser());
        when(foods.findByFoodIdAndIsActiveTrue(1L)).thenReturn(Optional.of(food(1L, "Apple")));

        service.updatePreferences(USER, new UpdatePreferenceRequest(List.of(1L, 1L), null, null));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<FoodPreference>> inserted = ArgumentCaptor.forClass(List.class);
        verify(preferences).saveAll(inserted.capture());
        assertThat(inserted.getValue()).hasSize(1);
        assertThat(inserted.getValue().get(0).getType()).isEqualTo("PREFERRED_FOOD");
    }

    private static Food food(Long id, String name) {
        Food f = new Food();
        f.setFoodId(id);
        f.setFoodName(name);
        f.setIsActive(true);
        return f;
    }

    private static FoodPreference pref(Long id, String name, String type) {
        FoodPreference p = new FoodPreference();
        p.setFood(food(id, name));
        p.setType(type);
        return p;
    }
}
