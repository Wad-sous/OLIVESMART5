package ma.olivesmart.gateway.filter;

import ma.olivesmart.gateway.config.GatewayProperties;
import ma.olivesmart.gateway.web.GatewayErrorWriter;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Rate limiter token-bucket en memoire par client (utilisateur ou IP) et par profil de route.
 */
@Component
public class RateLimitFilter implements GlobalFilter, Ordered {

    public static final String RATE_LIMIT_REMAINING_HEADER = "X-RateLimit-Remaining";

    private final GatewayProperties properties;
    private final GatewayErrorWriter errorWriter;
    private final ConcurrentMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();

    public RateLimitFilter(GatewayProperties properties, GatewayErrorWriter errorWriter) {
        this.properties = properties;
        this.errorWriter = errorWriter;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!properties.rateLimit().enabled() || HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod())) {
            return chain.filter(exchange);
        }

        String path = exchange.getRequest().getPath().value();
        if (path.startsWith("/actuator/") || path.startsWith("/fallback/")) {
            return chain.filter(exchange);
        }

        boolean isMlRoute = path.startsWith("/ml/");
        int capacity = isMlRoute ? properties.rateLimit().mlCapacity() : properties.rateLimit().defaultCapacity();
        int refillPerMinute = isMlRoute
                ? properties.rateLimit().mlRefillPerMinute()
                : properties.rateLimit().defaultRefillPerMinute();

        String clientKey = resolveClientKey(exchange) + (isMlRoute ? ":ml" : ":std");
        TokenBucket bucket = buckets.computeIfAbsent(clientKey, k -> new TokenBucket(capacity, refillPerMinute));

        int remaining = bucket.tryConsume();
        if (remaining < 0) {
            exchange.getResponse().getHeaders().set(RATE_LIMIT_REMAINING_HEADER, "0");
            return errorWriter.write(exchange, HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded");
        }

        exchange.getResponse().getHeaders().set(RATE_LIMIT_REMAINING_HEADER, String.valueOf(remaining));
        return chain.filter(exchange);
    }

    private String resolveClientKey(ServerWebExchange exchange) {
        String userId = exchange.getRequest().getHeaders().getFirst(JwtAuthenticationFilter.USER_ID_HEADER);
        if (userId != null && !userId.isBlank()) {
            return "user:" + userId;
        }
        String forwardedFor = exchange.getRequest().getHeaders().getFirst("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return "ip:" + forwardedFor.split(",")[0].trim();
        }
        InetSocketAddress remote = exchange.getRequest().getRemoteAddress();
        return "ip:" + (remote != null && remote.getAddress() != null ? remote.getAddress().getHostAddress() : "unknown");
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 20;
    }

    private static final class TokenBucket {
        private final int capacity;
        private final double refillPerNano;
        private double tokens;
        private long lastRefillNanos;

        private TokenBucket(int capacity, int refillPerMinute) {
            this.capacity = capacity;
            this.refillPerNano = refillPerMinute / 60_000_000_000.0;
            this.tokens = capacity;
            this.lastRefillNanos = System.nanoTime();
        }

        private synchronized int tryConsume() {
            long now = System.nanoTime();
            double elapsed = (now - lastRefillNanos) * refillPerNano;
            if (elapsed > 0) {
                tokens = Math.min(capacity, tokens + elapsed);
                lastRefillNanos = now;
            }
            if (tokens < 1.0) {
                return -1;
            }
            tokens -= 1.0;
            return (int) Math.floor(tokens);
        }
    }
}
