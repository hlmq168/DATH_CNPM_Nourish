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
import com.dath.nourish.enums.PreferenceType;
import com.dath.nourish.mapper.PreferenceMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodPreferenceRepository;
import com.dath.nourish.repository.FoodRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Preferred foods, allergies and disliked foods of the authenticated user.
 * A food can have only one type per user (the table key is user + food).
 */
@Service
@RequiredArgsConstructor
public class PreferenceService {

    private final FoodPreferenceRepository preferenceRepository;
    private final FoodRepository foodRepository;
    private final EndUserRepository endUserRepository;
    private final PreferenceMapper mapper;

    @Transactional(readOnly = true)
    public PreferenceResponse getPreferences(Long userId) {
        return mapper.toResponse(preferenceRepository.findByEndUser_EndUserId(userId));
    }

    @Transactional
    public PreferenceResponse updatePreferences(Long userId, UpdatePreferenceRequest request) {
        List<FoodPreference> current = preferenceRepository.findByEndUser_EndUserId(userId);
        Map<Long, FoodPreference> currentByFood = new HashMap<>();
        for (FoodPreference p : current) {
            currentByFood.put(p.getFood().getFoodId(), p);
        }

        // Only the lists that were sent; each replaces that type's list.
        Map<PreferenceType, List<Long>> submitted = new EnumMap<>(PreferenceType.class);
        putIfSent(submitted, PreferenceType.PREFERRED_FOOD, request.preferredFoodIds());
        putIfSent(submitted, PreferenceType.ALLERGY, request.allergyFoodIds());
        putIfSent(submitted, PreferenceType.DISLIKED_FOOD, request.dislikedFoodIds());

        // 1. Final state: untouched types stay as they are, sent types are replaced.
        Map<Long, PreferenceType> target = new LinkedHashMap<>();
        for (FoodPreference p : current) {
            PreferenceType type = typeOf(p);
            if (!submitted.containsKey(type)) {
                target.put(p.getFood().getFoodId(), type);
            }
        }
        List<ValidationErrorDetail> conflicts = new ArrayList<>();
        for (Map.Entry<PreferenceType, List<Long>> entry : submitted.entrySet()) {
            for (Long foodId : entry.getValue()) {
                PreferenceType existing = target.putIfAbsent(foodId, entry.getKey());
                if (existing != null) {
                    conflicts.add(new ValidationErrorDetail(fieldOf(entry.getKey()),
                            "Food " + foodId + " is already listed as " + existing.name()
                                    + "; a food can have only one preference type."));
                }
            }
        }
        if (!conflicts.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, conflicts);
        }

        // 2. New rows (foods not in the user's list yet), checking each food exists and is active.
        EndUser endUser = endUserRepository.getReferenceById(userId);
        List<FoodPreference> toInsert = new ArrayList<>();
        for (Map.Entry<Long, PreferenceType> entry : target.entrySet()) {
            Long foodId = entry.getKey();
            PreferenceType type = entry.getValue();
            if (currentByFood.containsKey(foodId)) {
                continue;
            }
            Food food = foodRepository.findByFoodIdAndIsActiveTrue(foodId)
                    .orElseThrow(() -> new ApiException(ErrorCode.FOOD_NOT_FOUND, List.of(
                            new ValidationErrorDetail(fieldOf(type), "Food " + foodId + " was not found."))));
            FoodPreference preference = new FoodPreference();
            preference.setId(new FoodPreferenceId(userId, foodId));
            preference.setEndUser(endUser);
            preference.setFood(food);
            preference.setType(type.name());
            toInsert.add(preference);
        }

        // 3. Existing rows: delete the ones no longer wanted, retype the ones that changed.
        List<FoodPreference> toDelete = new ArrayList<>();
        for (FoodPreference p : current) {
            PreferenceType wanted = target.get(p.getFood().getFoodId());
            if (wanted == null) {
                toDelete.add(p);
            } else if (wanted != typeOf(p)) {
                p.setType(wanted.name());   // managed entity, saved on flush
            }
        }

        preferenceRepository.deleteAll(toDelete);
        preferenceRepository.saveAll(toInsert);
        preferenceRepository.flush();
        return mapper.toResponse(preferenceRepository.findByEndUser_EndUserId(userId));
    }

    private static void putIfSent(Map<PreferenceType, List<Long>> submitted, PreferenceType type, List<Long> ids) {
        if (ids != null) {
            submitted.put(type, ids.stream().distinct().toList());
        }
    }

    private static PreferenceType typeOf(FoodPreference preference) {
        return PreferenceType.valueOf(preference.getType());
    }

    private static String fieldOf(PreferenceType type) {
        return switch (type) {
            case PREFERRED_FOOD -> "preferredFoodIds";
            case ALLERGY -> "allergyFoodIds";
            case DISLIKED_FOOD -> "dislikedFoodIds";
        };
    }
}