package com.receiptsfromthefuture;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.OctetSequenceKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.proc.SecurityContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "supabase.url=https://project-test.supabase.co",
        "supabase.jwt-secret=test-secret-for-auth-security-tests-32-bytes"
})
@AutoConfigureMockMvc
class AuthSecurityTest {
    private static final String ISSUER = "https://project-test.supabase.co/auth/v1";
    private static final String SECRET = "test-secret-for-auth-security-tests-32-bytes";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void privateIdentityEndpointRejectsRequestsWithoutAToken() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void privateIdentityEndpointAcceptsAValidSupabaseStyleToken() throws Exception {
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token(SECRET)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("user-123"))
                .andExpect(jsonPath("$.email").value("student@example.com"));
    }

    @Test
    void privateIdentityEndpointRejectsATokenSignedByAnotherSecret() throws Exception {
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token("wrong-secret-that-is-long-enough-123")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void receiptCalculationStillWorksWithoutSigningIn() throws Exception {
        mockMvc.perform(post("/api/receipt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"item\":\"Notebook\",\"price\":\"20.00\",\"workHoursPerDay\":\"5\",\"currentBalance\":\"50\",\"billsBeforePayday\":\"10\",\"savingsGoal\":\"100\",\"currentSavings\":\"20\",\"weeklySavings\":\"20\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.item").value("Notebook"))
                .andExpect(jsonPath("$.workHours").value(1.176471))
                .andExpect(jsonPath("$.workDays").value(0.24))
                .andExpect(jsonPath("$.status").value("TIGHT"))
                .andExpect(jsonPath("$.remainingAfterBillsAndPurchase").value(20.00))
                .andExpect(jsonPath("$.goalDaysWithoutPurchase").value(28))
                .andExpect(jsonPath("$.goalDaysWithPurchase").value(35))
                .andExpect(jsonPath("$.goalDelayDays").value(7));
    }

    private String token(String signingSecret) {
        var jwk = new OctetSequenceKey.Builder(signingSecret.getBytes(StandardCharsets.UTF_8))
                .keyID("test-key")
                .algorithm(com.nimbusds.jose.JWSAlgorithm.HS256)
                .build();
        var encoder = new NimbusJwtEncoder(new ImmutableJWKSet<SecurityContext>(new JWKSet(jwk)));
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject("user-123")
                .audience(List.of("authenticated"))
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim("email", "student@example.com")
                .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).keyId("test-key").build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
