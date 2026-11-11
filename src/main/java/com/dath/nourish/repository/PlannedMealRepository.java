package com.dath.nourish.repository;

import com.dath.nourish.entity.PlannedMeal;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PlannedMealRepository extends JpaRepository<PlannedMeal, Long> {
    /** Looks a planned meal up only if its meal plan belongs to the given user. */
    Optional<PlannedMeal> findByPlanItemIdAndMealPlan_EndUser_EndUserId(Long planItemId, Long endUserId);

    @EntityGraph(attributePaths = "food")
    List<PlannedMeal> findByMealPlan_PlanIdOrderByPlanItemIdAsc(Long planId);

    @EntityGraph(attributePaths = "food")
    List<PlannedMeal> findByMealPlan_PlanIdIn(Collection<Long> planIds);
}
