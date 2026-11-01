package com.dath.nourish.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class FoodPreference {
    @EmbeddedId
    private FoodPreferenceId id;

    @ManyToOne
    @MapsId("endUserId")
    @JoinColumn(name = "end_user_id")
    private EndUser endUser;

    @ManyToOne
    @MapsId("foodId")
    @JoinColumn(name = "food_id")
    private Food food;

    @Column(name = "type", nullable = false)
    private String type;
}