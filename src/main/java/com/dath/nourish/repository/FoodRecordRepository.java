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

    /** A planned meal can have only one actual Food Record in the normal checkbox workflow. */
    boolean existsByPlannedMeal_PlanItemIdAndEndUser_EndUserId(Long plannedMealId, Long endUserId);

    /** Keeps records but unlinks them from planned meals that are about to be deleted. */
    @Modifying(flushAutomatically = true)
    @Query("update FoodRecord r set r.plannedMeal = null where r.plannedMeal in :meals")
    int unlinkPlannedMeals(@Param("meals") Collection<PlannedMeal> meals);
}
