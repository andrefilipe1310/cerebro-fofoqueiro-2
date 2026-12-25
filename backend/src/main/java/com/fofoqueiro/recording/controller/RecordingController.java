package com.fofoqueiro.recording.controller;

import com.fofoqueiro.recording.dto.response.DownloadUrlResponse;
import com.fofoqueiro.recording.dto.response.RecordingResponse;
import com.fofoqueiro.recording.dto.response.TimelineResponse;
import com.fofoqueiro.shared.security.OrgContext;
import com.fofoqueiro.recording.service.RecordingService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recordings")
@RequiredArgsConstructor
public class RecordingController {

    private final RecordingService recordingService;

    @GetMapping
    public ResponseEntity<Page<RecordingResponse>> list(Pageable pageable) {
        return ResponseEntity.ok(recordingService.findByOrg(OrgContext.get(), pageable));
    }

    @GetMapping("/timeline")
    public ResponseEntity<TimelineResponse> timeline(
            @RequestParam UUID cameraId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return ResponseEntity.ok(recordingService.findTimeline(cameraId, OrgContext.get(), from, to));
    }

    @GetMapping("/coverage")
    public ResponseEntity<List<TimelineResponse>> coverage(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return ResponseEntity.ok(recordingService.findCoverage(OrgContext.get(), from, to));
    }

    /** Vídeo gravado para assistir a partir de um horário. */
    @GetMapping("/play-url")
    public ResponseEntity<DownloadUrlResponse> playUrl(
            @RequestParam UUID cameraId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime start,
            @RequestParam @Min(1) @Max(3600) long seconds) {
        return ResponseEntity.ok(recordingService.findPlayUrl(cameraId, OrgContext.get(), start, Duration.ofSeconds(seconds)));
    }

    /** Trecho para baixar. Quem só visualiza não tira vídeo do sistema. */
    @GetMapping("/clip-url")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public ResponseEntity<DownloadUrlResponse> clipUrl(
            @RequestParam UUID cameraId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime start,
            @RequestParam @Min(1) long seconds) {
        return ResponseEntity.ok(recordingService.findClipUrl(cameraId, OrgContext.get(), start, Duration.ofSeconds(seconds)));
    }

    @GetMapping("/{id}/download-url")
    public ResponseEntity<DownloadUrlResponse> downloadUrl(@PathVariable UUID id) {
        return ResponseEntity.ok(recordingService.findDownloadUrl(id, OrgContext.get()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        recordingService.delete(id, OrgContext.get());
        return ResponseEntity.noContent().build();
    }
}
