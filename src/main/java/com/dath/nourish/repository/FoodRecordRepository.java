package com.dath.nourish.repository;

import com.dath.nourish.entity.FoodRecord;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
