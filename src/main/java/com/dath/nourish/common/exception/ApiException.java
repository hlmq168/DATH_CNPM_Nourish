package com.dath.nourish.common.exception;

import com.dath.nourish.common.error.ErrorCode;

import java.util.List;

public class ApiException extends RuntimeException {
    private final ErrorCode errorCode;
    private final List<?> details;

    public ApiException(ErrorCode errorCode) { this(errorCode, null); }

    public ApiException(ErrorCode errorCode, List<?> details) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
        this.details = details;
    }

    public ErrorCode getErrorCode() { return errorCode; }
    public List<?> getDetails() { return details; }
}