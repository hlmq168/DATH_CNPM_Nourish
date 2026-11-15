package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.response.food.FoodResponse;
import com.dath.nourish.dto.response.food.FoodSearchResponse;
import com.dath.nourish.entity.Food;
import com.dath.nourish.mapper.FoodMapper;
import com.dath.nourish.repository.FoodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FoodServiceTest {

    private static final Long FOOD_ID = 17L;

    @Mock private FoodRepository foodRepository;

    private FoodService service;

    @BeforeEach
    void setUp() {
        service = new FoodService(foodRepository, new FoodMapper());
    }

    @Test
    void searchWithoutQueryListsActiveFoodsAndMapsPageDetails() {
        when(foodRepository.findByIsActiveTrue(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(food()), PageRequest.of(1, 5), 6));

        FoodSearchResponse response = service.searchFoods(null, 1, 5);

        assertThat(response.items()).extracting(FoodResponse::id).containsExactly(FOOD_ID);
        assertThat(response.items().get(0).name()).isEqualTo("Apple");
        assertThat(response.page()).isEqualTo(1);
        assertThat(response.size()).isEqualTo(5);
        assertThat(response.totalElements()).isEqualTo(6);
        assertThat(response.totalPages()).isEqualTo(2);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(foodRepository).findByIsActiveTrue(pageable.capture());
        assertThat(pageable.getValue().getSort().getOrderFor("foodName").getDirection())
                .isEqualTo(Sort.Direction.ASC);
        verify(foodRepository, never()).findByIsActiveTrueAndFoodNameContainingIgnoreCase(
                anyString(), any(Pageable.class));
    }

    @Test
    void searchWithBlankQueryUsesActiveFoodList() {
        when(foodRepository.findByIsActiveTrue(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        FoodSearchResponse response = service.searchFoods("   ", 0, 10);

        assertThat(response.items()).isEmpty();
        verify(foodRepository).findByIsActiveTrue(any(Pageable.class));
        verify(foodRepository, never()).findByIsActiveTrueAndFoodNameContainingIgnoreCase(
                anyString(), any(Pageable.class));
    }

    @Test
    void searchTrimsQueryBeforeSearchingActiveFoods() {
        when(foodRepository.findByIsActiveTrueAndFoodNameContainingIgnoreCase(
                eq("apple"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(food())));

        FoodSearchResponse response = service.searchFoods("  apple  ", 0, 10);

        assertThat(response.items()).extracting(FoodResponse::name).containsExactly("Apple");
        verify(foodRepository).findByIsActiveTrueAndFoodNameContainingIgnoreCase(
                eq("apple"), any(Pageable.class));
        verify(foodRepository, never()).findByIsActiveTrue(any(Pageable.class));
    }

    @Test
    void getFoodMapsAnActiveFood() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(FOOD_ID)).thenReturn(Optional.of(food()));

        FoodResponse response = service.getFood(FOOD_ID);

        assertThat(response.id()).isEqualTo(FOOD_ID);
        assertThat(response.name()).isEqualTo("Apple");
        assertThat(response.calories()).isEqualByComparingTo("95");
        assertThat(response.proteinGrams()).isEqualByComparingTo("2");
    }

    @Test
    void getFoodForUnknownOrInactiveFoodIsNotFound() {
        when(foodRepository.findByFoodIdAndIsActiveTrue(FOOD_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getFood(FOOD_ID))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FOOD_NOT_FOUND));
    }

    private static Food food() {
        Food food = new Food();
        food.setFoodId(FOOD_ID);
        food.setFoodName("Apple");
        food.setIsActive(true);
        food.setServingSize(new BigDecimal("100"));
        food.setServingUnit("g");
        food.setEnergy(new BigDecimal("95"));
        food.setProtein(new BigDecimal("2"));
        food.setCarb(new BigDecimal("25"));
        food.setFat(new BigDecimal("0.3"));
        return food;
    }
}
