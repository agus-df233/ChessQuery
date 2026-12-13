package cl.chessquery.users.interest;

import cl.chessquery.common.api.ApiException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Límite de envíos del formulario público de interés, por ventanas fijas de 10 minutos: uno global (protege la tabla
 * aunque los envíos vengan de muchas direcciones) y uno por dirección remota. No se confía en {@code X-Forwarded-For}
 * (se puede falsificar sin un proxy de confianza configurado): detrás del ALB la dirección remota es la del balanceador
 * y manda el límite global. En la nube, el throttling de API Gateway es la primera barrera.
 */
@Component
public class InterestRateLimiter {

    static final Duration WINDOW = Duration.ofMinutes(10);
    static final int MAX_GLOBAL = 200;
    static final int MAX_PER_ADDRESS = 10;
    /** Tope de direcciones distintas en memoria por ventana: más allá, se rechaza en vez de crecer sin límite. */
    static final int MAX_ADDRESSES = 10_000;

    private final Clock clock;
    private final Map<String, Integer> perAddress = new HashMap<>();
    private Instant windowStart;
    private int global;

    public InterestRateLimiter() {
        this(Clock.systemUTC());
    }

    InterestRateLimiter(Clock clock) {
        this.clock = clock;
        this.windowStart = clock.instant();
    }

    /** Cuenta un envío de esa dirección o lanza 429 si la ventana ya se llenó. */
    public synchronized void acquire(String address) {
        Instant now = clock.instant();
        if (!now.isBefore(windowStart.plus(WINDOW))) {
            windowStart = now;
            global = 0;
            perAddress.clear();
        }
        String key = address == null ? "?" : address;
        int count = perAddress.getOrDefault(key, 0);
        boolean full = global >= MAX_GLOBAL || count >= MAX_PER_ADDRESS
                || (count == 0 && perAddress.size() >= MAX_ADDRESSES);
        if (full) {
            throw new ApiException(429, "TOO_MANY_REQUESTS",
                    "Recibimos muchos envíos en poco tiempo. Inténtalo de nuevo en unos minutos.");
        }
        global++;
        perAddress.put(key, count + 1);
    }
}
