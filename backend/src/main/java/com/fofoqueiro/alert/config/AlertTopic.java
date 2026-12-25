package com.fofoqueiro.alert.config;

import java.util.UUID;

public final class AlertTopic {

    private AlertTopic() {}

    public static String of(UUID orgId) {
        return "/topic/org/" + orgId + "/alerts";
    }
}
