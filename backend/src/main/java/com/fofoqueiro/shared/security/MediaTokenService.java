// @path backend/src/main/java/com/fofoqueiro/shared/security/MediaTokenService.java
// @owner backend/shared
// @responsibility Assina o acesso ao vídeo e publica a chave com que o MediaMTX confere a assinatura sem consultar o backend
// @see docs/ARCHITECTURE.md#adr-015
package com.fofoqueiro.shared.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Jwks;
import io.jsonwebtoken.security.OctetPrivateJwk;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Date;
import java.util.List;
import java.util.Map;

@Service
public class MediaTokenService {

    /** Longo de propósito: é por quanto tempo uma tela aberta consegue reconectar o vídeo com o backend parado. */
    private static final Duration LIVE = Duration.ofHours(12);
    private static final Duration PLAYBACK = Duration.ofHours(1);

    private final OctetPrivateJwk<PrivateKey, PublicKey> key;

    public record MediaToken(String value, OffsetDateTime expiresAt) {}

    public MediaTokenService(@Value("${jwt.secret}") String secret, @Value("${mediamtx.jwks-file}") Path jwksFile)
            throws GeneralSecurityException, IOException {
        KeyPair pair = keyPairFrom(secret);
        key = Jwks.builder().octetKey(pair.getPrivate()).publicKey(pair.getPublic()).idFromThumbprint().build();
        publish(jwksFile);
    }

    public MediaToken live(String mediaPath) {
        return sign("read", mediaPath, LIVE);
    }

    public MediaToken playback(String mediaPath) {
        return sign("playback", mediaPath, PLAYBACK);
    }

    private MediaToken sign(String action, String mediaPath, Duration validity) {
        OffsetDateTime expiresAt = OffsetDateTime.now().plus(validity);
        String token = Jwts.builder()
                .header().keyId(key.getId()).and()
                .issuer("fofoqueiro")
                .expiration(Date.from(expiresAt.toInstant()))
                .claim("mediamtx_permissions", List.of(Map.of("action", action, "path", mediaPath)))
                .signWith(key.toKey(), Jwts.SIG.EdDSA)
                .compact();
        return new MediaToken(token, expiresAt);
    }

    /** Troca o arquivo de uma vez, para ninguém ler pela metade. */
    private void publish(Path jwksFile) throws IOException {
        Path target = jwksFile.toAbsolutePath();
        Files.createDirectories(target.getParent());
        Path draft = target.resolveSibling(target.getFileName() + ".tmp");
        Files.writeString(draft, "{\"keys\":[" + Jwks.json(key.toPublicJwk()) + "]}");
        Files.move(draft, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** O mesmo JWT_SECRET gera sempre o mesmo par: um token emitido antes de reiniciar continua valendo. */
    private static KeyPair keyPairFrom(String secret) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] seed = mac.doFinal("media-token".getBytes(StandardCharsets.UTF_8));
        KeyPairGenerator generator = KeyPairGenerator.getInstance("Ed25519");
        generator.initialize(255, new SecureRandom() {
            @Override
            public void nextBytes(byte[] bytes) {
                System.arraycopy(seed, 0, bytes, 0, bytes.length);
            }
        });
        return generator.generateKeyPair();
    }
}
