package com.dath.nourish.entity;

import jakarta.persistence.*;
import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class FoodPreferenceId implements Serializable {
    @Column(name = "end_user_id")
    private Long endUserId;

    @Column(name = "food_id")
    private Long foodId;

    public FoodPreferenceId() {}

    public FoodPreferenceId(Long endUserId, Long foodId) {
        this.endUserId = endUserId;
        this.foodId = foodId;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof FoodPreferenceId)) return false;

        FoodPreferenceId that = (FoodPreferenceId) obj;
        return Objects.equals(endUserId, that.endUserId)
                && Objects.equals(foodId, that.foodId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(endUserId, foodId);
    }
}