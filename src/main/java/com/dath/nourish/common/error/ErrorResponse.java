package com.dath.nourish.common.error;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ErrorResponse(
        Instant timestamp,
        int status,
        String code,
        String message,
        String path,
        List<?> details
) {
    public static ErrorResponse of(ErrorCode code, String path) {
        return of(code, path, null);
    }

    public static ErrorResponse of(ErrorCode code, String path, List<?> details) {
        return new ErrorResponse(Instant.now(), code.getStatus().value(), code.name(),
                code.getMessage(), path, details);
    }
}