package com.fofoqueiro.tenant.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;

/** O que a tela de login de qualquer visitante pode ver. */
public record OrgBrandingResponse(
        String slug,
        String name,
        @JsonProperty("logo_url") String logoUrl,
        @JsonProperty("css_override") String cssOverride
) {
    public static OrgBrandingResponse from(TenantResponse t) {
        return new OrgBrandingResponse(t.slug(), t.name(), t.logoUrl(), t.cssOverride());
    }
}
