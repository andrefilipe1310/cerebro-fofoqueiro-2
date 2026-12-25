// @path backend/src/main/java/com/fofoqueiro/camera/service/RtspProbe.java
// @owner backend/camera
// @responsibility Testa uma câmera de verdade: conecta, autentica e confere se há vídeo
// @see docs/MEDIA_PIPELINE.md
package com.fofoqueiro.camera.service;

import com.fofoqueiro.camera.dto.response.TestConnectionResponse;
import org.springframework.stereotype.Component;

import javax.net.ssl.SSLException;
import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class RtspProbe {

    private static final int TIMEOUT_MS = 5000;
    private static final int MAX_BODY_BYTES = 64 * 1024;
    private static final Pattern CHALLENGE_PARAM = Pattern.compile("(\\w+)=(?:\"([^\"]*)\"|([^,\\s]+))");
    private static final Pattern VIDEO_CODEC = Pattern.compile("m=video.*?a=rtpmap:\\d+ ([\\w-]+)/", Pattern.DOTALL);

    private record Response(int status, List<String> challenges, String body) {}

    public TestConnectionResponse test(RtspAddress address) {
        try (Socket socket = connect(address)) {
            InputStream in = new BufferedInputStream(socket.getInputStream());
            Response response = describe(socket, in, address, 1, null);
            if (response.status() == 401) {
                if (address.uri().getUserInfo() == null) return failure("A câmera pede usuário e senha");
                response = describe(socket, in, address, 2, authorization(address, response.challenges()));
            }
            return interpret(response);
        } catch (UnknownHostException e) {
            return failure("Endereço não encontrado: " + address.uri().getHost());
        } catch (SocketTimeoutException e) {
            return failure("A câmera não respondeu em " + TIMEOUT_MS / 1000 + " segundos. Confira o IP, a porta e se ela está na mesma rede");
        } catch (SSLException e) {
            return failure("Falha na conexão segura (rtsps) com a câmera");
        } catch (IOException e) {
            return failure("Não foi possível falar com a câmera em " + address.uri().getHost() + ":" + address.port());
        }
    }

    private Socket connect(RtspAddress address) throws IOException {
        Socket socket = address.secure() ? SSLSocketFactory.getDefault().createSocket() : new Socket();
        try {
            socket.setSoTimeout(TIMEOUT_MS);
            socket.connect(new InetSocketAddress(address.uri().getHost(), address.port()), TIMEOUT_MS);
            return socket;
        } catch (IOException e) {
            socket.close();
            throw e;
        }
    }

    private Response describe(Socket socket, InputStream in, RtspAddress address, int sequence, String authorization) throws IOException {
        String request = "DESCRIBE " + address.withoutCredentials() + " RTSP/1.0\r\n"
                + "CSeq: " + sequence + "\r\n"
                + "Accept: application/sdp\r\n"
                + "User-Agent: Fofoqueiro\r\n"
                + (authorization == null ? "" : "Authorization: " + authorization + "\r\n")
                + "\r\n";
        socket.getOutputStream().write(request.getBytes(StandardCharsets.UTF_8));
        socket.getOutputStream().flush();

        String[] statusLine = readLine(in).split(" ", 3);
        if (statusLine.length < 2 || !statusLine[0].startsWith("RTSP/") || !statusLine[1].matches("\\d{3}")) {
            throw new IOException("Resposta não é RTSP");
        }
        List<String> challenges = new ArrayList<>();
        int length = 0;
        for (String line = readLine(in); !line.isEmpty(); line = readLine(in)) {
            int colon = line.indexOf(':');
            if (colon < 0) continue;
            String value = line.substring(colon + 1).trim();
            switch (line.substring(0, colon).toLowerCase(Locale.ROOT)) {
                case "www-authenticate" -> challenges.add(value);
                case "content-length" -> length = value.matches("\\d{1,9}") ? Integer.parseInt(value) : 0;
                default -> { }
            }
        }
        String body = new String(in.readNBytes(Math.min(length, MAX_BODY_BYTES)), StandardCharsets.UTF_8);
        return new Response(Integer.parseInt(statusLine[1]), challenges, body);
    }

    private TestConnectionResponse interpret(Response response) {
        return switch (response.status()) {
            case 200 -> {
                Matcher codec = VIDEO_CODEC.matcher(response.body());
                if (!codec.find()) yield failure("A câmera respondeu, mas este endereço não tem vídeo");
                boolean h265 = codec.group(1).equalsIgnoreCase("H265");
                yield new TestConnectionResponse(true, null, h265
                        ? "A câmera envia H.265, que nem todo navegador reproduz. Se a imagem não aparecer, mude a câmera para H.264"
                        : null);
            }
            case 401, 403 -> failure("Usuário ou senha da câmera incorretos");
            case 400, 404 -> failure("A câmera respondeu, mas o caminho depois do IP está errado. Confira no manual do modelo");
            default -> failure("A câmera recusou a conexão (código " + response.status() + ")");
        };
    }

    private String authorization(RtspAddress address, List<String> challenges) {
        String[] credentials = address.uri().getUserInfo().split(":", 2);
        String user = credentials[0];
        String password = credentials.length > 1 ? credentials[1] : "";

        String digest = challenges.stream().filter(c -> c.regionMatches(true, 0, "Digest", 0, 6)).findFirst().orElse(null);
        if (digest == null) {
            return "Basic " + Base64.getEncoder().encodeToString((user + ":" + password).getBytes(StandardCharsets.UTF_8));
        }

        Map<String, String> params = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        Matcher matcher = CHALLENGE_PARAM.matcher(digest);
        while (matcher.find()) params.put(matcher.group(1), matcher.group(2) != null ? matcher.group(2) : matcher.group(3));
        String algorithm = "SHA-256".equalsIgnoreCase(params.get("algorithm")) ? "SHA-256" : "MD5";
        String realm = params.getOrDefault("realm", "");
        String nonce = params.getOrDefault("nonce", "");
        String uri = address.withoutCredentials();

        String response = hash(algorithm, hash(algorithm, user + ":" + realm + ":" + password)
                + ":" + nonce + ":" + hash(algorithm, "DESCRIBE:" + uri));
        return "Digest username=\"" + user + "\", realm=\"" + realm + "\", nonce=\"" + nonce
                + "\", uri=\"" + uri + "\", response=\"" + response + "\""
                + (params.containsKey("algorithm") ? ", algorithm=" + algorithm : "")
                + (params.containsKey("opaque") ? ", opaque=\"" + params.get("opaque") + "\"" : "");
    }

    private static String hash(String algorithm, String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance(algorithm).digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String readLine(InputStream in) throws IOException {
        StringBuilder line = new StringBuilder();
        for (int c = in.read(); c != '\n'; c = in.read()) {
            if (c == -1) throw new EOFException("Conexão encerrada");
            if (line.length() > 8192) throw new IOException("Linha longa demais");
            if (c != '\r') line.append((char) c);
        }
        return line.toString();
    }

    private static TestConnectionResponse failure(String message) {
        return new TestConnectionResponse(false, message, null);
    }
}
