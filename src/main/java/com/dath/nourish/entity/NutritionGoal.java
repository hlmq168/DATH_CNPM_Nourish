package com.dath.nourish.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
public class NutritionGoal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "goal_id")
    private Long goalId;

    @ManyToOne
    @JoinColumn(name = "end_user_id", nullable = false)
    private EndUser endUser;

    @Column(name = "energy_target")
    private BigDecimal energyTarget;

    @Column(name = "protein_target")
    private BigDecimal proteinTarget;

    @Column(name = "carb_target")
    private BigDecimal carbTarget;

    @Column(name = "fat_target")
    private BigDecimal fatTarget;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "is_active")
    private Boolean isActive;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}