package com.fofoqueiro.camera.controller;

import com.fofoqueiro.camera.dto.request.CreateLocationRequest;
import com.fofoqueiro.camera.dto.response.LocationResponse;
import com.fofoqueiro.shared.security.OrgContext;
import com.fofoqueiro.camera.service.LocationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/locations")
@RequiredArgsConstructor
public class LocationController {

    private final LocationService locationService;

    @GetMapping
    public ResponseEntity<List<LocationResponse>> list() {
        return ResponseEntity.ok(locationService.list(OrgContext.get()));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public ResponseEntity<LocationResponse> create(@Valid @RequestBody CreateLocationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(locationService.create(OrgContext.get(), req));
    }
}
