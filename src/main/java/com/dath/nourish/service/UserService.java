package com.dath.nourish.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.UpdateProfileRequest;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;

import lombok.RequiredArgsConstructor;

/** UC-03 Manage Personal Profile (FR-03). */
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final EndUserRepository endUserRepository;
    private final UserMapper userMapper;

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        return userMapper.toProfile(findUser(userId));
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = findUser(userId);

        boolean bodyFieldsSent = request.name() != null || request.gender() != null || request.dateOfBirth() != null
                || request.heightCm() != null || request.weightKg() != null;
        if (bodyFieldsSent) {
            EndUser endUser = user.getEndUser();
            if (endUser == null) {
                // Administrators have no end-user profile to store these values in.
                throw new ApiException(ErrorCode.FORBIDDEN);
            }
            if (request.name() != null) {
                endUser.setName(request.name().trim());
            }
            if (request.gender() != null) {
                endUser.setGender(request.gender().name());
            }
            if (request.dateOfBirth() != null) {
                endUser.setBirthDate(request.dateOfBirth());
            }
            if (request.heightCm() != null) {
                endUser.setHeight(request.heightCm());
            }
            if (request.weightKg() != null) {
                endUser.setWeight(request.weightKg());
            }
            endUserRepository.save(endUser);
        }
        return userMapper.toProfile(userRepository.save(user));
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.USER_NOT_FOUND));
    }
}
