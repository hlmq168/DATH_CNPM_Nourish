package com.dath.nourish.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.admin.UpdateUserStatusRequest;
import com.dath.nourish.dto.response.admin.AdminUserResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.entity.User;
import com.dath.nourish.enums.Status;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.UserRepository;

import lombok.RequiredArgsConstructor;

/**
 * UC-10 Manage User Accounts (FR-20). Accounts are deactivated rather than deleted, so a user's
 * records and plans are kept; an inactive account can no longer log in.
 */
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    @Transactional(readOnly = true)
    public PageResponse<AdminUserResponse> listUsers(String query, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("userId").ascending());
        Page<User> result = (query == null || query.isBlank())
                ? userRepository.findAll(pageable)
                : userRepository.findByUserNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
                        query.trim(), query.trim(), pageable);
        return PageResponse.of(result, userMapper::toAdminResponse);
    }

    @Transactional(readOnly = true)
    public AdminUserResponse getUser(Long userId) {
        return userMapper.toAdminResponse(findUser(userId));
    }

    @Transactional
    public AdminUserResponse updateStatus(Long adminId, Long userId, UpdateUserStatusRequest request) {
        if (adminId.equals(userId)) {
            throw new ApiException(ErrorCode.CANNOT_CHANGE_OWN_STATUS);
        }
        User user = findUser(userId);
        user.setIsActive(request.status() == Status.ACTIVE);
        return userMapper.toAdminResponse(userRepository.save(user));
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.USER_NOT_FOUND));
    }
}
