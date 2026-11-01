package com.dath.nourish.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
public class FoodRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "record_id")
    private Long recordId;

    @ManyToOne
    @JoinColumn(name = "end_user_id", nullable = false)
    private EndUser endUser;

    @ManyToOne
    @JoinColumn(name = "food_id")
    private Food food;

    @ManyToOne
    @JoinColumn(name = "planned_meal_id")
    private PlannedMeal plannedMeal;

    @Column(name = "food_name", nullable = false)
    private String foodName;

    @Column(name = "meal_type")
    private String mealType;

    @Column(name = "servings")
    private BigDecimal servings;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    @Column(name = "energy")
    private BigDecimal energy;

    @Column(name = "protein")
    private BigDecimal protein;

    @Column(name = "carb")
    private BigDecimal carb;

    @Column(name = "fat")
    private BigDecimal fat;
}