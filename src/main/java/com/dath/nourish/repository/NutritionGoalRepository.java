package com.dath.nourish.repository;

import com.dath.nourish.entity.NutritionGoal;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NutritionGoalRepository extends JpaRepository<NutritionGoal, Long> {
    
}
