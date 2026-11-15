package com.dath.nourish.repository;

import com.dath.nourish.entity.NutritionProfile;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NutritionProfileRepository extends JpaRepository<NutritionProfile, Long> {

    Optional<NutritionProfile> findFirstByServingSizeAndServingUnitAndEnergyAndProteinAndCarbAndFat(
            BigDecimal servingSize,
            String servingUnit,
            BigDecimal energy,
            BigDecimal protein,
            BigDecimal carb,
            BigDecimal fat);
}
