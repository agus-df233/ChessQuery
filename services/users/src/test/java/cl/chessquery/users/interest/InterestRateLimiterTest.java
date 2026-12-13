package cl.chessquery.users.interest;

import cl.chessquery.common.api.ApiException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class InterestRateLimiterTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-13T12:00:00Z"));
    private final Clock clock = new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now.get(); }
    };
    private final InterestRateLimiter limiter = new InterestRateLimiter(clock);

    @Test
    void unaMismaDireccionTieneUnTopePorVentanaYSeLiberaAlPasarLaVentana() {
        for (int i = 0; i < InterestRateLimiter.MAX_PER_ADDRESS; i++) limiter.acquire("10.0.0.1");
        assertThatThrownBy(() -> limiter.acquire("10.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(429));
        assertThatCode(() -> limiter.acquire("10.0.0.2")).doesNotThrowAnyException();

        now.set(now.get().plus(InterestRateLimiter.WINDOW));
        assertThatCode(() -> limiter.acquire("10.0.0.1")).doesNotThrowAnyException();
    }

    @Test
    void elTopeGlobalProtegeLaTablaAunqueCambieLaDireccion() {
        for (int i = 0; i < InterestRateLimiter.MAX_GLOBAL; i++) limiter.acquire("ip-" + i);
        assertThatThrownBy(() -> limiter.acquire("otra")).isInstanceOf(ApiException.class);
    }

    @Test
    void sinDireccionCuentaComoUnaSola() {
        for (int i = 0; i < InterestRateLimiter.MAX_PER_ADDRESS; i++) limiter.acquire(null);
        assertThatThrownBy(() -> limiter.acquire(null)).isInstanceOf(ApiException.class);
    }

    @Test
    void elConstructorPorOmisionUsaElRelojDelSistema() {
        assertThatCode(() -> new InterestRateLimiter().acquire("127.0.0.1")).doesNotThrowAnyException();
    }
}
