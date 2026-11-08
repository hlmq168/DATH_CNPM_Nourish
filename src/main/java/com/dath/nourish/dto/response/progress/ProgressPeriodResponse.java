package com.dath.nourish.dto.response.progress;

import java.time.LocalDate;

public record ProgressPeriodResponse(LocalDate from, LocalDate to, int totalDays) {
}
