package com.dath.nourish.repository;

import com.dath.nourish.entity.Food;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FoodRepository extends JpaRepository<Food, Long> {
    Page<Food> findByIsActiveTrue(Pageable pageable);
    Page<Food> findByIsActiveTrueAndFoodNameContainingIgnoreCase(String name, Pageable pageable);
    Optional<Food> findByFoodIdAndIsActiveTrue(Long foodId);

    /** All active foods, used as candidates for meal recommendations. */
    List<Food> findByIsActiveTrueOrderByFoodIdAsc();

    /** Admin food list (active and inactive). */
    Page<Food> findByFoodNameContainingIgnoreCase(String name, Pageable pageable);
}
