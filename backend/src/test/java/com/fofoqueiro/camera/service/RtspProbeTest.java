// @path backend/src/test/java/com/fofoqueiro/camera/service/RtspProbeTest.java
// @owner backend/camera
// @responsibility Confere a conversa RTSP com uma câmera falsa que exige senha
// @see docs/MEDIA_PIPELINE.md
package com.fofoqueiro.camera.service;

import com.fofoqueiro.camera.dto.response.TestConnectionResponse;
import org.junit.jupiter.api.Test;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;

class RtspProbeTest {

    private static final String H264 = "v=0\r\nm=audio 0 RTP/AVP 0\r\na=rtpmap:0 PCMU/8000\r\nm=video 0 RTP/AVP 96\r\na=rtpmap:96 H264/90000\r\n";
    private static final String H265 = H264.replace("H264", "H265");

    @Test
    void acceptsCorrectPasswordWithSpecialCharacters() throws Exception {
        assertThat(probe("admin:p%40ss%23", "/live", H264)).isEqualTo(new TestConnectionResponse(true, null, null));
    }

    @Test
    void explainsWrongPassword() throws Exception {
        assertThat(probe("admin:errada", "/live", H264).error()).isEqualTo("Usuário ou senha da câmera incorretos");
    }

    @Test
    void explainsMissingPassword() throws Exception {
        assertThat(probe(null, "/live", H264).error()).isEqualTo("A câmera pede usuário e senha");
    }

    @Test
    void explainsWrongPath() throws Exception {
        assertThat(probe("admin:p%40ss%23", "/outro", H264).error()).contains("caminho depois do IP");
    }

    @Test
    void warnsAboutH265() throws Exception {
        TestConnectionResponse result = probe("admin:p%40ss%23", "/live", H265);
        assertThat(result.reachable()).isTrue();
        assertThat(result.warning()).contains("H.265");
    }

    @Test
    void explainsClosedPort() throws Exception {
        int port;
        try (ServerSocket free = new ServerSocket(0)) { port = free.getLocalPort(); }
        TestConnectionResponse result = new RtspProbe().test(new RtspAddress(URI.create("rtsp://127.0.0.1:" + port + "/live")));
        assertThat(result.reachable()).isFalse();
        assertThat(result.error()).contains("127.0.0.1:" + port);
    }

    private TestConnectionResponse probe(String credentials, String path, String sdp) throws Exception {
        try (ServerSocket server = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            CompletableFuture<Void> camera = CompletableFuture.runAsync(() -> serve(server, sdp));
            String user = credentials == null ? "" : credentials + "@";
            // O construtor direto evita a validação, que recusa 127.0.0.1
            TestConnectionResponse result = new RtspProbe()
                    .test(new RtspAddress(URI.create("rtsp://" + user + "127.0.0.1:" + server.getLocalPort() + path)));
            camera.join();
            return result;
        }
    }

    private void serve(ServerSocket server, String sdp) {
        try (Socket socket = server.accept()) {
            BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            String uri = "rtsp://127.0.0.1:" + server.getLocalPort() + "/live";
            for (String line = in.readLine(); line != null; line = in.readLine()) {
                String requested = line.split(" ")[1];
                String authorization = "";
                for (String header = in.readLine(); !header.isEmpty(); header = in.readLine()) {
                    if (header.startsWith("Authorization: ")) authorization = header;
                }
                String expected = md5(md5("admin:Camera:p@ss#") + ":abc123:" + md5("DESCRIBE:" + requested));
                String reply;
                if (!authorization.contains("response=\"" + expected + "\"")) {
                    reply = "RTSP/1.0 401 Unauthorized\r\nWWW-Authenticate: Digest realm=\"Camera\", nonce=\"abc123\"\r\n\r\n";
                } else if (!requested.equals(uri)) {
                    reply = "RTSP/1.0 404 Not Found\r\n\r\n";
                } else {
                    reply = "RTSP/1.0 200 OK\r\nContent-Type: application/sdp\r\nContent-Length: " + sdp.length() + "\r\n\r\n" + sdp;
                }
                socket.getOutputStream().write(reply.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static String md5(String text) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("MD5").digest(text.getBytes(StandardCharsets.UTF_8)));
    }
}
