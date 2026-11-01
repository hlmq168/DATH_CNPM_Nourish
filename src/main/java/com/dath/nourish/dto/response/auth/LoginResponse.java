package com.dath.nourish.dto.response.auth;

import com.dath.nourish.dto.response.common.UserSummaryResponse;

public record LoginResponse(String accessToken, String tokenType, UserSummaryResponse user) {
    
}