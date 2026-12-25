package com.fofoqueiro.shared.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtAuthenticator jwtAuthenticator;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        jwtAuthenticator.authenticate(request.getHeader(HttpHeaders.AUTHORIZATION)).ifPresent(authentication -> {
            OrgContext.set(JwtAuthenticator.orgIdOf(authentication));
            SecurityContextHolder.getContext().setAuthentication(authentication);
        });
        try {
            chain.doFilter(request, response);
        } finally {
            OrgContext.clear();
        }
    }
}
