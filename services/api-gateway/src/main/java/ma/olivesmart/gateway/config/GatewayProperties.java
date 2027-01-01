package ma.olivesmart.gateway.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Proprietes de configuration transverse de l'API Gateway (JWT et Rate Limiting).
 */
@ConfigurationProperties(prefix = "app.gateway")
public record GatewayProperties(Jwt jwt, RateLimit rateLimit) {

    public record Jwt(
            boolean enabled,
            String publicKeyPath,
            List<String> publicPaths
    ) {
        public Jwt {
            if (publicPaths == null) {
                publicPaths = List.of();
            }
        }
    }

    public record RateLimit(
            boolean enabled,
            int defaultCapacity,
            int defaultRefillPerMinute,
            int mlCapacity,
            int mlRefillPerMinute
    ) {
    }
}
