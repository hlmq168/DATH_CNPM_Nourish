package com.dath.nourish.repository;

import com.dath.nourish.entity.FoodRecord;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FoodRecordRepository extends JpaRepository<FoodRecord, Long> {
    
}
