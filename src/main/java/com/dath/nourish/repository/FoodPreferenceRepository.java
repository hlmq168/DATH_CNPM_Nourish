package com.dath.nourish.repository;

import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.FoodPreferenceId;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.EntityGraph;
import java.util.List;

public interface FoodPreferenceRepository extends JpaRepository<FoodPreference, FoodPreferenceId> {    
    @EntityGraph(attributePaths = "food")
    List<FoodPreference> findByEndUser_EndUserId(Long endUserId);
}
