// @path backend/src/main/java/com/fofoqueiro/camera/service/RtspAddress.java
// @owner backend/camera
// @responsibility Valida o endereço de uma câmera antes de o servidor se conectar a ele
// @see docs/SECURITY_LGPD.md
package com.fofoqueiro.camera.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;

public record RtspAddress(URI uri) {

    public static RtspAddress parse(String url) {
        URI uri;
        try {
            uri = URI.create(url.trim());
        } catch (IllegalArgumentException e) {
            throw invalid();
        }
        if (!"rtsp".equalsIgnoreCase(uri.getScheme()) && !"rtsps".equalsIgnoreCase(uri.getScheme())) {
            throw badRequest("O endereço precisa começar com rtsp:// ou rtsps://");
        }
        // Senha com # sem codificar corta o endereço e o resto vira "fragmento"
        if (uri.getHost() == null || uri.getRawFragment() != null) throw invalid();
        rejectServerAddresses(uri.getHost());
        return new RtspAddress(uri);
    }

    public boolean secure() {
        return "rtsps".equalsIgnoreCase(uri.getScheme());
    }

    public int port() {
        return uri.getPort() != -1 ? uri.getPort() : secure() ? 322 : 554;
    }

    /** Endereço sem usuário e senha, como a câmera espera receber. */
    public String withoutCredentials() {
        String text = uri.toString();
        return uri.getRawUserInfo() == null ? text : text.replaceFirst("//[^/]*@", "//");
    }

    /** Sem isto, o servidor aceitaria se conectar a ele mesmo ou ao serviço de credenciais da nuvem (169.254.169.254). */
    private static void rejectServerAddresses(String host) {
        try {
            for (InetAddress address : InetAddress.getAllByName(host)) {
                if (address.isLoopbackAddress() || address.isLinkLocalAddress()
                        || address.isAnyLocalAddress() || address.isMulticastAddress()) {
                    throw badRequest("Este endereço não é de uma câmera da rede");
                }
            }
        } catch (UnknownHostException e) {
            // Câmera pode ser cadastrada antes de estar na rede; o teste de conexão avisa
        }
    }

    private static ResponseStatusException invalid() {
        return badRequest("Endereço RTSP inválido. Se a senha tem @, #, / ou :, troque por %40, %23, %2F ou %3A");
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
