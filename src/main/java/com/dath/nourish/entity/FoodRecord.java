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

    @ManyToOne(optional = false)
    @JoinColumn(name = "nutrition_profile_id", nullable = false)
    private NutritionProfile nutritionProfile;

    @ManyToOne
    @JoinColumn(name = "planned_meal_id")
    private PlannedMeal plannedMeal;

    @Column(name = "food_name", nullable = false)
    private String foodName;

    @Column(name = "meal_type")
    private String mealType;

    @Column(name = "servings")
    private BigDecimal servings;

    // A record is an editable meal log, independent of whether it was eaten.
    // SQL DEFAULT TRUE preserves existing user history when Hibernate adds the column.
    @Column(name = "is_eaten", nullable = false, columnDefinition = "boolean default true")
    private boolean eaten = true;

    @Column(name = "is_edited", nullable = false, columnDefinition = "boolean default false")
    private boolean isEdited = false;

    @Column(name = "is_deleted", nullable = false, columnDefinition = "boolean default false")
    private boolean isDeleted = false;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;
}