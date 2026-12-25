package com.fofoqueiro.auth.dto.request;

import com.fofoqueiro.auth.domain.enums.UserRole;
import jakarta.validation.constraints.NotNull;

public record ChangeRoleRequest(@NotNull UserRole role) {}
