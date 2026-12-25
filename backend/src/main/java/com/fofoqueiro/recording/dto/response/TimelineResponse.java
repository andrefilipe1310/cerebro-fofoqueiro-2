package com.fofoqueiro.recording.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** O que uma câmera tem gravado em um período. O que não está em um trecho não foi gravado. */
public record TimelineResponse(
        @JsonProperty("camera_id") UUID cameraId,
        List<Segment> segments,
        @JsonProperty("recorded_seconds") long recordedSeconds
) {
    public record Segment(OffsetDateTime start, OffsetDateTime end) {}

    public static TimelineResponse of(UUID cameraId, List<Segment> segments) {
        return new TimelineResponse(cameraId, segments,
                segments.stream().mapToLong(s -> Duration.between(s.start(), s.end()).toSeconds()).sum());
    }
}
