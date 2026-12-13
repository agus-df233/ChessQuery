package cl.chessquery.users.interest;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/**
 * Formulario de interés de la portada, sin login ({@code /api/public/**}). Responde 202 sin eco de los datos, igual
 * si el correo ya estaba o si un bot llenó la trampa, para no revelar quién se inscribió. La tasa de envíos la acota
 * {@link InterestRateLimiter} (y, en la nube, además API Gateway).
 */
@Tag(name = "Público · interés", description = "Sin login: lista de interés del lanzamiento (clubes, colegios y jugadores)")
@RestController
@RequestMapping("/api/public/interest")
@RequiredArgsConstructor
public class InterestController {

    private final InterestService interest;
    private final InterestRateLimiter limiter;

    @Operation(summary = "Dejar el interés de un club, colegio o jugador (con consentimiento explícito)")
    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void register(@Valid @RequestBody InterestDtos.InterestRequest req, HttpServletRequest http) {
        limiter.acquire(http.getRemoteAddr());
        interest.register(req);
    }
}
