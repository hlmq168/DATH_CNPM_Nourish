package com.dath.nourish.repository;

import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.FoodPreferenceId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FoodPreferenceRepository extends JpaRepository<FoodPreference, FoodPreferenceId> {

}
