package ma.olivesmart.gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import ma.olivesmart.gateway.config.GatewayProperties;
import ma.olivesmart.gateway.web.GatewayErrorWriter;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

/**
 * Valide le JWT RS256 en peripherie et propage les claims utilisateur vers les services aval.
 */
@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    public static final String USER_ID_HEADER = "X-User-Id";
    public static final String USER_NAME_HEADER = "X-User-Name";
    public static final String USER_ROLE_HEADER = "X-User-Role";

    private static final String BEARER_PREFIX = "Bearer ";

    private final GatewayProperties properties;
    private final GatewayErrorWriter errorWriter;
    private final AntPathMatcher pathMatcher = new AntPathMatcher();
    private volatile PublicKey publicKey;

    public JwtAuthenticationFilter(GatewayProperties properties, GatewayErrorWriter errorWriter) {
        this.properties = properties;
        this.errorWriter = errorWriter;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();

        // Toujours supprimer les en-tetes internes injectes par un client externe
        ServerHttpRequest sanitized = request.mutate()
                .headers(headers -> {
                    headers.remove(USER_ID_HEADER);
                    headers.remove(USER_NAME_HEADER);
                    headers.remove(USER_ROLE_HEADER);
                })
                .build();
        ServerWebExchange cleanExchange = exchange.mutate().request(sanitized).build();

        if (!properties.jwt().enabled() || HttpMethod.OPTIONS.equals(request.getMethod())) {
            return chain.filter(cleanExchange);
        }

        String path = request.getPath().value();
        if (isPublicPath(path)) {
            return chain.filter(cleanExchange);
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            return errorWriter.write(cleanExchange, HttpStatus.UNAUTHORIZED, "Missing or invalid Authorization header");
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (token.isEmpty()) {
            return errorWriter.write(cleanExchange, HttpStatus.UNAUTHORIZED, "Empty Bearer token");
        }

        try {
            Claims claims = Jwts.parser()
                    .verifyWith(getOrLoadPublicKey())
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            String userId = claims.getSubject() != null ? claims.getSubject() : "";
            String username = claims.get("username", String.class);
            String role = claims.get("role", String.class);

            ServerHttpRequest enriched = sanitized.mutate()
                    .header(USER_ID_HEADER, userId)
                    .header(USER_NAME_HEADER, username != null ? username : "")
                    .header(USER_ROLE_HEADER, role != null ? role : "")
                    .build();

            return chain.filter(cleanExchange.mutate().request(enriched).build());
        } catch (JwtException | IllegalArgumentException e) {
            return errorWriter.write(cleanExchange, HttpStatus.UNAUTHORIZED, "Invalid or expired JWT token");
        }
    }

    private boolean isPublicPath(String path) {
        return properties.jwt().publicPaths().stream()
                .anyMatch(pattern -> pathMatcher.match(pattern, path));
    }

    private PublicKey getOrLoadPublicKey() {
        PublicKey cached = this.publicKey;
        if (cached != null) {
            return cached;
        }
        synchronized (this) {
            if (this.publicKey == null) {
                this.publicKey = loadPublicKey(Path.of(properties.jwt().publicKeyPath()));
            }
            return this.publicKey;
        }
    }

    private static PublicKey loadPublicKey(Path path) {
        try {
            String pem = Files.readString(path)
                    .replace("-----BEGIN PUBLIC KEY-----", "")
                    .replace("-----END PUBLIC KEY-----", "")
                    .replaceAll("\\s+", "");
            byte[] decoded = Base64.getDecoder().decode(pem);
            return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(decoded));
        } catch (IOException | GeneralSecurityException e) {
            throw new IllegalStateException("Impossible de charger la cle publique RSA: " + path, e);
        }
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }
}
