package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.ChangePasswordRequest;
import com.dath.nourish.dto.request.user.ChangeUsernameRequest;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.entity.User;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserSecurityService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;

    @Transactional
    public UserProfileResponse changeUsername(Long userId, ChangeUsernameRequest request) {
        User user = findUser(userId);
        verifyCurrentPassword(user, request.currentPassword());

        String username = request.username().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByUserNameIgnoreCaseAndUserIdNot(username, userId)) {
            throw new ApiException(ErrorCode.USERNAME_ALREADY_EXISTS);
        }

        user.setUserName(username);
        return userMapper.toProfile(userRepository.save(user));
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = findUser(userId);
        verifyCurrentPassword(user, request.currentPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.USER_NOT_FOUND));
    }

    private void verifyCurrentPassword(User user, String currentPassword) {
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(ErrorCode.INVALID_CURRENT_PASSWORD);
        }
    }
}
