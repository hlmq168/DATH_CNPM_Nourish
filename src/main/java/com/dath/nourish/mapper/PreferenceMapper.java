package com.dath.nourish.mapper;

import com.dath.nourish.dto.response.user.PreferenceResponse;
import com.dath.nourish.dto.response.user.PreferenceResponse.FoodRef;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.enums.PreferenceType;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

@Component
public class PreferenceMapper {

    public PreferenceResponse toResponse(List<FoodPreference> preferences) {
        return new PreferenceResponse(
                refs(preferences, PreferenceType.PREFERRED_FOOD),
                refs(preferences, PreferenceType.ALLERGY),
                refs(preferences, PreferenceType.DISLIKED_FOOD));
    }

    private List<FoodRef> refs(List<FoodPreference> preferences, PreferenceType type) {
        return preferences.stream()
                .filter(p -> type.name().equals(p.getType()))
                .map(FoodPreference::getFood)
                .sorted(Comparator.comparing(Food::getFoodName, String.CASE_INSENSITIVE_ORDER))
                .map(f -> new FoodRef(f.getFoodId(), f.getFoodName()))
                .toList();
    }
}