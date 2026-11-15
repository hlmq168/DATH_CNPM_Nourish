package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.admin.CreateFoodRequest;
import com.dath.nourish.dto.request.admin.UpdateFoodRequest;
import com.dath.nourish.dto.response.admin.AdminFoodResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.entity.Admin;
import com.dath.nourish.entity.Food;
import com.dath.nourish.repository.AdminRepository;
import com.dath.nourish.repository.FoodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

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
class AdminFoodServiceTest {

    private static final Long FOOD_ID = 51L;

    @Mock private FoodRepository foodRepository;
    @Mock private AdminRepository adminRepository;

    private AdminFoodService service;

    @BeforeEach
    void setUp() {
        service = new AdminFoodService(foodRepository, adminRepository);
    }

    @Test
    void createFoodTrimsTextRoundsNutritionAndSetsActive() {
        when(adminRepository.getReferenceById(7L)).thenReturn(new Admin());
        when(foodRepository.save(any(Food.class))).thenAnswer(invocation -> {
            Food food = invocation.getArgument(0);
            food.setFoodId(FOOD_ID);
            return food;
        });

        AdminFoodResponse response = service.createFood(7L, new CreateFoodRequest(
                "  Apple  ", bd("1.5"), "  piece ", bd("95.25"), bd("0.54"), bd("25.06"), bd("0.31")));

        assertThat(response.id()).isEqualTo(FOOD_ID);
        assertThat(response.name()).isEqualTo("Apple");
        assertThat(response.servingUnit()).isEqualTo("piece");
        assertThat(response.calories()).isEqualByComparingTo("95.3");
        assertThat(response.proteinGrams()).isEqualByComparingTo("0.5");
        assertThat(response.carbohydrateGrams()).isEqualByComparingTo("25.1");
        assertThat(response.fatGrams()).isEqualByComparingTo("0.3");
        assertThat(response.active()).isTrue();
    }

    @Test
    void updateFoodChangesOnlyFieldsThatWereProvided() {
        Food food = food();
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.of(food));
        when(foodRepository.save(food)).thenReturn(food);

        AdminFoodResponse response = service.updateFood(FOOD_ID, new UpdateFoodRequest(
                "  New name ", null, null, bd("101.25"), null, null, null, false));

        assertThat(response.name()).isEqualTo("New name");
        assertThat(response.servingSize()).isEqualByComparingTo("100");
        assertThat(response.servingUnit()).isEqualTo("serving");
        assertThat(response.calories()).isEqualByComparingTo("101.3");
        assertThat(response.proteinGrams()).isEqualByComparingTo("2.0");
        assertThat(response.active()).isFalse();
    }

    @Test
    void updateFoodUpdatesEveryProvidedField() {
        Food food = food();
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.of(food));
        when(foodRepository.save(food)).thenReturn(food);

        AdminFoodResponse response = service.updateFood(FOOD_ID, new UpdateFoodRequest(
                "  Pear  ", bd("150.5"), "  g  ", bd("120.25"),
                bd("0.75"), bd("25.55"), bd("0.25"), true));

        assertThat(response.name()).isEqualTo("Pear");
        assertThat(response.servingSize()).isEqualByComparingTo("150.5");
        assertThat(response.servingUnit()).isEqualTo("g");
        assertThat(response.calories()).isEqualByComparingTo("120.3");
        assertThat(response.proteinGrams()).isEqualByComparingTo("0.8");
        assertThat(response.carbohydrateGrams()).isEqualByComparingTo("25.6");
        assertThat(response.fatGrams()).isEqualByComparingTo("0.3");
        assertThat(response.active()).isTrue();
    }

    @Test
    void updateFoodWithNoProvidedFieldsPreservesExistingValues() {
        Food food = food();
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.of(food));
        when(foodRepository.save(food)).thenReturn(food);

        AdminFoodResponse response = service.updateFood(FOOD_ID,
                new UpdateFoodRequest(null, null, null, null, null, null, null, null));

        assertThat(response.name()).isEqualTo("Apple");
        assertThat(response.servingSize()).isEqualByComparingTo("100");
        assertThat(response.servingUnit()).isEqualTo("serving");
        assertThat(response.calories()).isEqualByComparingTo("95.0");
        assertThat(response.proteinGrams()).isEqualByComparingTo("2.0");
        assertThat(response.carbohydrateGrams()).isEqualByComparingTo("25.0");
        assertThat(response.fatGrams()).isEqualByComparingTo("0.3");
        assertThat(response.active()).isTrue();
    }

    @Test
    void deleteFoodDeactivatesInsteadOfRemovingIt() {
        Food food = food();
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.of(food));
        when(foodRepository.save(food)).thenReturn(food);

        service.deleteFood(FOOD_ID);

        assertThat(food.getIsActive()).isFalse();
        verify(foodRepository).save(food);
        verify(foodRepository, never()).delete(any(Food.class));
    }

    @Test
    void listFoodsTrimsSearchQueryAndMapsPageMetadata() {
        Food food = food();
        PageRequest pageRequest = PageRequest.of(1, 5,
                org.springframework.data.domain.Sort.by("foodId").ascending());
        when(foodRepository.findByFoodNameContainingIgnoreCase(eq("apple"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(food), pageRequest, 6));

        PageResponse<AdminFoodResponse> response = service.listFoods("  apple  ", 1, 5);

        assertThat(response.page()).isEqualTo(1);
        assertThat(response.size()).isEqualTo(5);
        assertThat(response.totalElements()).isEqualTo(6);
        assertThat(response.totalPages()).isEqualTo(2);
        assertThat(response.items()).extracting(AdminFoodResponse::id).containsExactly(FOOD_ID);
        verify(foodRepository, never()).findAll(any(Pageable.class));
    }

    @Test
    void listFoodsUsesUnfilteredRepositoryWhenQueryIsNull() {
        Food food = food();
        when(foodRepository.findAll(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(food), PageRequest.of(0, 10), 1));

        PageResponse<AdminFoodResponse> response = service.listFoods(null, 0, 10);

        assertThat(response.items()).extracting(AdminFoodResponse::id).containsExactly(FOOD_ID);
        verify(foodRepository).findAll(any(Pageable.class));
        verify(foodRepository, never()).findByFoodNameContainingIgnoreCase(anyString(), any(Pageable.class));
    }

    @Test
    void listFoodsUsesUnfilteredRepositoryWhenQueryIsBlank() {
        when(foodRepository.findAll(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        PageResponse<AdminFoodResponse> response = service.listFoods("   ", 0, 10);

        assertThat(response.items()).isEmpty();
        verify(foodRepository).findAll(any(Pageable.class));
        verify(foodRepository, never()).findByFoodNameContainingIgnoreCase(anyString(), any(Pageable.class));
    }

    @Test
    void getFoodMapsAnExistingFood() {
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.of(food()));

        AdminFoodResponse response = service.getFood(FOOD_ID);

        assertThat(response.id()).isEqualTo(FOOD_ID);
        assertThat(response.name()).isEqualTo("Apple");
        assertThat(response.calories()).isEqualByComparingTo("95.0");
        assertThat(response.active()).isTrue();
    }

    @Test
    void getFoodForUnknownIdIsNotFound() {
        when(foodRepository.findById(FOOD_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getFood(FOOD_ID))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FOOD_NOT_FOUND));
    }

    private static Food food() {
        Food food = new Food();
        food.setFoodId(FOOD_ID);
        food.setFoodName("Apple");
        food.setServingSize(bd("100"));
        food.setServingUnit("serving");
        food.setEnergy(bd("95.0"));
        food.setProtein(bd("2.0"));
        food.setCarb(bd("25.0"));
        food.setFat(bd("0.3"));
        food.setIsActive(true);
        return food;
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
