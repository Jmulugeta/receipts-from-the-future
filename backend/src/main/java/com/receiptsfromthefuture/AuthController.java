package com.receiptsfromthefuture;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    @GetMapping("/me")
    public AuthIdentity currentUser(@AuthenticationPrincipal Jwt jwt) {
        return new AuthIdentity(jwt.getSubject(), jwt.getClaimAsString("email"));
    }

    public record AuthIdentity(String id, String email) {}
}
