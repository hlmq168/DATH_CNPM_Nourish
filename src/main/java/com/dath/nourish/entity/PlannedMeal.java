package com.dath.nourish.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Getter
@Setter
public class PlannedMeal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "plan_item_id")
    private Long planItemId;

    @ManyToOne
    @JoinColumn(name = "plan_id", nullable = false)
    private MealPlan mealPlan;

    @ManyToOne
    @JoinColumn(name = "food_id")
    private Food food;

    @Column(name = "meal_type")
    private String mealType;

    @Column(name = "servings")
    private BigDecimal servings;

    // User-defined food is scoped to this plan (not inserted into global Food).
    @Column(name = "custom_food_name")
    private String customFoodName;
    @Column(name = "manual_energy")
    private BigDecimal manualEnergy;
    @Column(name = "manual_protein")
    private BigDecimal manualProtein;
    @Column(name = "manual_carb")
    private BigDecimal manualCarb;
    @Column(name = "manual_fat")
    private BigDecimal manualFat;
}