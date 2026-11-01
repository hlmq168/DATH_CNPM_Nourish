package com.dath.nourish.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Food {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "food_id")
    private Long foodId;

    @ManyToOne
    @JoinColumn(name = "admin_id")
    private Admin admin;

    @Column(name = "food_name", nullable = false)
    private String foodName;

    @Column(name = "serving_size")
    private BigDecimal servingSize;

    @Column(name = "serving_unit")
    private String servingUnit;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Column(name = "energy")
    private BigDecimal energy;

    @Column(name = "protein")
    private BigDecimal protein;

    @Column(name = "carb")
    private BigDecimal carb;

    @Column(name = "fat")
    private BigDecimal fat;
}