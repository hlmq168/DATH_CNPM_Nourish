package com.dath.nourish.repository;

import com.dath.nourish.entity.NutritionGoal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NutritionGoalRepository extends JpaRepository<NutritionGoal, Long> {

    /** The user's current (active) nutrition goal, if one has been set. */
    Optional<NutritionGoal> findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(Long endUserId);

    boolean existsByEndUser_EndUserIdAndIsActiveTrue(Long endUserId);
}
