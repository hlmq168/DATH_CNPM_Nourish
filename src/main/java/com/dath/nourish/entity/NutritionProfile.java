package com.dath.nourish.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.Setter;

/** Immutable-by-convention per-serving nutrition values and the serving basis they describe. */
@Entity
@Table(
        name = "nutrition_profile",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_nutrition_profile_values",
                columnNames = {"serving_size", "serving_unit", "energy", "protein", "carb", "fat"}))
@Getter
@Setter
public class NutritionProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "nutrition_profile_id")
    private Long nutritionProfileId;

    @Column(name = "serving_size", nullable = false, precision = 19, scale = 6)
    private BigDecimal servingSize;

    @Column(name = "serving_unit", nullable = false, length = 20)
    private String servingUnit;

    @Column(name = "energy", precision = 19, scale = 6)
    private BigDecimal energy;

    @Column(name = "protein", nullable = false, precision = 19, scale = 6)
    private BigDecimal protein;

    @Column(name = "carb", nullable = false, precision = 19, scale = 6)
    private BigDecimal carb;

    @Column(name = "fat", nullable = false, precision = 19, scale = 6)
    private BigDecimal fat;
}
