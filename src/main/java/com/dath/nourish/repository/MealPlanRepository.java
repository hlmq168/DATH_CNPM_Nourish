package com.dath.nourish.repository;

import com.dath.nourish.entity.MealPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MealPlanRepository extends JpaRepository<MealPlan, Long> {
    /** Looks a plan up only if it belongs to the given user (ownership check). */
    Optional<MealPlan> findByPlanIdAndEndUser_EndUserId(Long planId, Long endUserId);

    List<MealPlan> findByEndUser_EndUserIdOrderByPlanDateDescPlanIdDesc(Long endUserId);

    List<MealPlan> findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
            Long endUserId, LocalDate from, LocalDate to);

    List<MealPlan> findByEndUser_EndUserIdAndPlanDateAndStatus(Long endUserId, LocalDate planDate, String status);

    List<MealPlan> findByTemplatePlan_PlanIdAndEndUser_EndUserId(Long templatePlanId, Long endUserId);

    Optional<MealPlan> findFirstByEndUser_EndUserIdAndTemplatePlan_PlanIdAndPlanDateOrderByPlanIdDesc(
            Long endUserId, Long templatePlanId, LocalDate planDate);

    /** Names starting with a default name, used to number new ones ("Recommended plan 3"). */
    @Query("select p.name from MealPlan p where p.endUser.endUserId = :userId and p.name like concat(:prefix, '%')")
    List<String> findNamesStartingWith(@Param("userId") Long endUserId, @Param("prefix") String prefix);
}
