package com.dath.nourish.repository;

import com.dath.nourish.entity.FoodRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.dath.nourish.entity.PlannedMeal;
import java.util.Collection;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface FoodRecordRepository extends JpaRepository<FoodRecord, Long> {

    /** Records consumed in [from, to), oldest first. */
    List<FoodRecord> findByEndUser_EndUserIdAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
            Long endUserId, LocalDateTime from, LocalDateTime to);

    List<FoodRecord> findByEndUser_EndUserIdOrderByConsumedAtDesc(Long endUserId);

    /** Looks a record up only if it belongs to the given user (ownership check). */
    Optional<FoodRecord> findByRecordIdAndEndUser_EndUserId(Long recordId, Long endUserId);

    /**
     * A planned meal can have only one actual Food Record in the normal checkbox
     * workflow.
     */
    boolean existsByPlannedMeal_PlanItemIdAndEndUser_EndUserId(Long plannedMealId, Long endUserId);

    // Only retrieve records that have not been deleted.
    List<FoodRecord> findByEndUser_EndUserIdAndIsDeletedFalseOrderByConsumedAtDesc(
            Long endUserId);

    List<FoodRecord> findByEndUser_EndUserIdAndIsDeletedFalseAndConsumedAtGreaterThanEqualAndConsumedAtLessThanOrderByConsumedAtAsc(
            Long endUserId, LocalDateTime from, LocalDateTime to);

    List<FoodRecord> findByPlannedMeal_MealPlan_PlanIdAndEndUser_EndUserIdAndIsDeletedFalse(
            Long planId, Long endUserId);

    // Only find records that have not been deleted.
    Optional<FoodRecord> findByRecordIdAndEndUser_EndUserIdAndIsDeletedFalse(
            Long recordId, Long endUserId);

    // Deleted records should not prevent a planned meal from being recorded again.
    boolean existsByPlannedMeal_PlanItemIdAndEndUser_EndUserIdAndIsDeletedFalse(
            Long plannedMealId, Long endUserId);

    /**
     * Soft-deletes the unchecked records of planned meals that are about to be
     * deleted: they were only placeholders for meals that no longer exist.
     */
    @Modifying(flushAutomatically = true)
    @Query("""
            update FoodRecord r set r.isDeleted = true
            where r.plannedMeal in :meals and r.eaten = false and r.isDeleted = false
            """)
    int deleteUncheckedRecordsOfPlannedMeals(@Param("meals") Collection<PlannedMeal> meals);

    /**
     * Keeps records but unlinks them from planned meals that are about to be
     * deleted.
     */
    @Modifying(flushAutomatically = true)
    @Query("update FoodRecord r set r.plannedMeal = null where r.plannedMeal in :meals")
    int unlinkPlannedMeals(@Param("meals") Collection<PlannedMeal> meals);

    @Query("""
            SELECT r.plannedMeal.planItemId
            FROM FoodRecord r
            WHERE r.endUser.endUserId = :userId
              AND r.isDeleted = true
              AND r.plannedMeal IS NOT NULL
              AND r.consumedAt >= :from
              AND r.consumedAt < :to
            """)
    List<Long> findDeletedPlannedMealIds(
            @Param("userId") Long userId,
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to);
}
