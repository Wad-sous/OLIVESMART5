package ma.olivesmart.gateway;

import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.contract.wiremock.AutoConfigureWireMock;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.stubFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.client.WireMock.verify;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@AutoConfigureWireMock(port = 0)
class ApiGatewayIntegrationTest {

    private static KeyPair keyPair;
    private static Path publicKeyFile;

    @Autowired
    private WebTestClient webTestClient;

    @BeforeAll
    static void initKeys() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keyPair = generator.generateKeyPair();

        String pem = "-----BEGIN PUBLIC KEY-----\n"
                + Base64.getEncoder().encodeToString(keyPair.getPublic().getEncoded())
                + "\n-----END PUBLIC KEY-----\n";
        publicKeyFile = Files.createTempFile("gateway-test-pub", ".pem");
        publicKeyFile.toFile().deleteOnExit();
        Files.writeString(publicKeyFile, pem);
    }

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("FARM_HARVEST_URL", () -> "http://localhost:${wiremock.server.port}");
        registry.add("DATA_FEATURE_URL", () -> "http://localhost:${wiremock.server.port}");
        registry.add("FORECAST_PLANNING_URL", () -> "http://localhost:${wiremock.server.port}");
        registry.add("ML_WORKER_URL", () -> "http://localhost:${wiremock.server.port}");
        registry.add("app.gateway.jwt.enabled", () -> "true");
        registry.add("app.gateway.jwt.public-key-path", () -> publicKeyFile.toAbsolutePath().toString());
        registry.add("app.gateway.rate-limit.enabled", () -> "true");
        registry.add("app.gateway.rate-limit.default-capacity", () -> "20");
        registry.add("app.gateway.rate-limit.default-refill-per-minute", () -> "20");
        registry.add("app.gateway.rate-limit.ml-capacity", () -> "2");
        registry.add("app.gateway.rate-limit.ml-refill-per-minute", () -> "1");
        registry.add("resilience4j.timelimiter.instances.forecastPlanningCb.timeoutDuration", () -> "500ms");
    }

    private String createToken(String userId, String username, String role) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId)
                .claim("username", username)
                .claim("role", role)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(3600)))
                .signWith(keyPair.getPrivate(), Jwts.SIG.RS256)
                .compact();
    }

    @Test
    void publicAuthRoutePassesWithoutJwtAndSetsCorrelationId() {
        stubFor(post(urlEqualTo("/api/auth/login"))
                .willReturn(aResponse().withStatus(200).withBody("{\"token\":\"ok\"}")));

        webTestClient.post()
                .uri("/api/auth/login")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().exists("X-Correlation-Id")
                .expectBody().json("{\"token\":\"ok\"}");
    }

    @Test
    void protectedRouteWithoutJwtReturns401Json() {
        webTestClient.get()
                .uri("/api/farms")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().exists("X-Correlation-Id")
                .expectBody()
                .jsonPath("$.status").isEqualTo(401)
                .jsonPath("$.path").isEqualTo("/api/farms");
    }

    @Test
    void protectedRouteWithValidJwtRoutesAndPropagatesSanitizedHeaders() {
        String userId = UUID.randomUUID().toString();
        String token = createToken(userId, "admin", "ADMIN");

        stubFor(get(urlEqualTo("/api/farms"))
                .willReturn(aResponse().withStatus(200).withBody("[{\"id\":1}]")));

        webTestClient.get()
                .uri("/api/farms")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-User-Id", "spoofed-id")
                .header("X-Correlation-Id", "corr-123")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("X-Correlation-Id", "corr-123")
                .expectBody().json("[{\"id\":1}]");

        verify(getRequestedFor(urlEqualTo("/api/farms"))
                .withHeader("X-User-Id", equalTo(userId))
                .withHeader("X-User-Name", equalTo("admin"))
                .withHeader("X-User-Role", equalTo("ADMIN"))
                .withHeader("X-Correlation-Id", equalTo("corr-123")));
    }

    @Test
    void slowUpstreamTriggersTimeoutFallback503() {
        String token = createToken(UUID.randomUUID().toString(), "planner", "USER");

        stubFor(get(urlEqualTo("/api/yield-forecasts/slow"))
                .willReturn(aResponse().withStatus(200).withFixedDelay(1500).withBody("late")));

        webTestClient.get()
                .uri("/api/yield-forecasts/slow")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .exchange()
                .expectStatus().isEqualTo(HttpStatus.SERVICE_UNAVAILABLE)
                .expectBody()
                .jsonPath("$.status").isEqualTo(503);
    }

    @Test
    void exceedingMlRateLimitReturns429() {
        String token = createToken("rate-limit-user", "mluser", "USER");

        stubFor(get(urlEqualTo("/ml/metrics"))
                .willReturn(aResponse().withStatus(200).withBody("{\"r2\":0.9}")));

        webTestClient.get().uri("/ml/metrics")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .exchange().expectStatus().isOk();

        webTestClient.get().uri("/ml/metrics")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .exchange().expectStatus().isOk();

        webTestClient.get().uri("/ml/metrics")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .exchange()
                .expectStatus().isEqualTo(HttpStatus.TOO_MANY_REQUESTS)
                .expectBody()
                .jsonPath("$.status").isEqualTo(429);
    }
}
