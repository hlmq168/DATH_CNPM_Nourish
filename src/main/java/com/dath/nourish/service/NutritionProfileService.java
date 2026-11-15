package com.dath.nourish.service;

import com.dath.nourish.entity.NutritionProfile;
import com.dath.nourish.repository.NutritionProfileRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NutritionProfileService {

    private final NutritionProfileRepository profileRepository;

    @Transactional
    public NutritionProfile getOrCreate(
            BigDecimal servingSize,
            String servingUnit,
            BigDecimal energy,
            BigDecimal protein,
            BigDecimal carb,
            BigDecimal fat) {
        BigDecimal normalizedSize = normalize(servingSize);
        BigDecimal normalizedEnergy = normalize(energy);
        BigDecimal normalizedProtein = normalize(protein);
        BigDecimal normalizedCarb = normalize(carb);
        BigDecimal normalizedFat = normalize(fat);
        String normalizedUnit = servingUnit.trim();
        return profileRepository
                .findFirstByServingSizeAndServingUnitAndEnergyAndProteinAndCarbAndFat(
                        normalizedSize, normalizedUnit, normalizedEnergy,
                        normalizedProtein, normalizedCarb, normalizedFat)
                .orElseGet(() -> profileRepository.save(newProfile(
                        normalizedSize, normalizedUnit, normalizedEnergy,
                        normalizedProtein, normalizedCarb, normalizedFat)));
    }

    private static NutritionProfile newProfile(
            BigDecimal servingSize,
            String servingUnit,
            BigDecimal energy,
            BigDecimal protein,
            BigDecimal carb,
            BigDecimal fat) {
        NutritionProfile profile = new NutritionProfile();
        profile.setServingSize(servingSize);
        profile.setServingUnit(servingUnit);
        profile.setEnergy(energy);
        profile.setProtein(protein);
        profile.setCarb(carb);
        profile.setFat(fat);
        return profile;
    }

    private static BigDecimal normalize(BigDecimal value) {
        return value == null ? null : value.setScale(6, RoundingMode.HALF_UP);
    }
}
