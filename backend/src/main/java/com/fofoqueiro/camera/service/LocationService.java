package com.fofoqueiro.camera.service;

import com.fofoqueiro.camera.domain.entity.Location;
import com.fofoqueiro.camera.dto.request.CreateLocationRequest;
import com.fofoqueiro.camera.dto.response.LocationResponse;
import com.fofoqueiro.camera.repository.LocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LocationService {

    private final LocationRepository locationRepository;

    @Transactional(readOnly = true)
    public List<LocationResponse> list(UUID orgId) {
        return locationRepository.findByOrgId(orgId).stream().map(LocationResponse::from).toList();
    }

    @Transactional
    public LocationResponse create(UUID orgId, CreateLocationRequest req) {
        Location location = Location.builder()
                .orgId(orgId)
                .name(req.name())
                .address(req.address())
                .lat(req.lat())
                .lng(req.lng())
                .build();
        locationRepository.save(location);
        return LocationResponse.from(location);
    }
}
