// @path backend/src/main/java/com/fofoqueiro/recording/service/MediaMtxPlaybackClient.java
// @owner backend/recording
// @responsibility Pergunta ao MediaMTX o que está gravado em disco e monta o endereço do vídeo de um horário
// @see docs/MEDIA_PIPELINE.md#gravacao-continua
package com.fofoqueiro.recording.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.camera.service.CameraService.MediaAccess;
import com.fofoqueiro.recording.dto.response.TimelineResponse.Segment;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class MediaMtxPlaybackClient {

    private final RestTemplate restTemplate;

    @Value("${mediamtx.playback-api-url:http://mediamtx:9996}")
    private String apiUrl;

    @Value("${mediamtx.playback-url:http://localhost:9996}")
    private String publicUrl;

    /** Trechos gravados entre os dois horários, em ordem, já cortados nas pontas. */
    public List<Segment> segments(MediaAccess camera, OffsetDateTime from, OffsetDateTime to) {
        // Instant sempre escreve os segundos; OffsetDateTime os omite na hora cheia e o MediaMTX recusa
        URI uri = request(apiUrl, "/list", camera)
                .queryParam("start", "{start}").queryParam("end", "{end}")
                .encode().buildAndExpand(camera.path(), camera.token(), from.toInstant(), to.toInstant()).toUri();
        JsonNode body;
        try {
            body = restTemplate.getForObject(uri, JsonNode.class);
        } catch (HttpClientErrorException.NotFound nothingRecorded) {
            return List.of();
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "O servidor de gravações não respondeu", e);
        }
        List<Segment> segments = new ArrayList<>();
        if (body == null) return segments;
        for (JsonNode item : body) {
            OffsetDateTime start = OffsetDateTime.parse(item.get("start").asText());
            OffsetDateTime end = start.plus(Duration.ofMillis((long) (item.get("duration").asDouble() * 1000)));
            // O navegador só conta milissegundos: truncado, o início cairia antes do trecho e o MediaMTX não acharia nada
            start = start.truncatedTo(ChronoUnit.MILLIS).plus(1, ChronoUnit.MILLIS);
            if (start.isBefore(from)) start = from;
            if (end.isAfter(to)) end = to;
            if (start.isBefore(end)) segments.add(new Segment(start, end));
        }
        return segments;
    }

    /** O navegador busca o vídeo direto no MediaMTX, sem passar pelo backend. */
    public String videoUrl(MediaAccess camera, OffsetDateTime start, Duration duration, String format) {
        return request(publicUrl, "/get", camera)
                .queryParam("start", "{start}").queryParam("duration", "{duration}").queryParam("format", "{format}")
                .encode().buildAndExpand(camera.path(), camera.token(), start.toInstant(), duration.toSeconds(), format).toUriString();
    }

    private static UriComponentsBuilder request(String baseUrl, String operation, MediaAccess camera) {
        return UriComponentsBuilder.fromHttpUrl(baseUrl + operation)
                .queryParam("path", "{path}").queryParam("token", "{token}");
    }
}
