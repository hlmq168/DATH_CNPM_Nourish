package com.dath.nourish.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Getter
@Setter
public class MealPlan {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "plan_id")
    private Long planId;

    @ManyToOne
    @JoinColumn(name = "end_user_id", nullable = false)
    private EndUser endUser;

    @Column(name = "name")
    private String name;

    @Column(name = "plan_date")
    private LocalDate planDate;

    // Null for a reusable template or independently created dated plan.
    // Applied copies point to the original template for stable reapplication.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_plan_id")
    private MealPlan templatePlan;

    @Column(name = "template_source_id")
    private Long templateSourceId;

    @Column(name = "creation_type")
    private String creationType;

    @Column(name = "status")
    private String status;
}