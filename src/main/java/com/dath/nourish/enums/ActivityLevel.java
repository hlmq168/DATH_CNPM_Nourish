package com.dath.nourish.enums;

import java.math.BigDecimal;

/** Activity level with its TDEE multiplier (Harris-Benedict activity factors). */
public enum ActivityLevel {
    LOW("1.2"),
    MODERATE("1.55"),
    HIGH("1.725"),
    VERY_HIGH("1.9");

    private final BigDecimal factor;

    ActivityLevel(String factor) {
        this.factor = new BigDecimal(factor);
    }

    public BigDecimal getFactor() {
        return factor;
    }
}
