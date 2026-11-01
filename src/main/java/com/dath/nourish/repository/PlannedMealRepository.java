package com.dath.nourish.repository;

import com.dath.nourish.entity.PlannedMeal;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlannedMealRepository extends JpaRepository<PlannedMeal, Long> {
    
}
