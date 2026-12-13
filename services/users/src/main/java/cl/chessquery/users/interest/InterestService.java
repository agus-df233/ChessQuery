package cl.chessquery.users.interest;

import cl.chessquery.common.api.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

/**
 * Registra el interés de la portada. Es idempotente por correo y tipo: repetir el envío actualiza el nombre, la
 * comuna y la fecha del consentimiento, sin duplicar filas ni revelar si el correo ya estaba.
 */
@Service
@RequiredArgsConstructor
public class InterestService {

    private final InterestSignupRepository signups;

    /** Guarda el interés y devuelve {@code true}; con la trampa para bots llena, lo ignora y devuelve {@code false}. */
    @Transactional
    public boolean register(InterestDtos.InterestRequest req) {
        if (req.website() != null && !req.website().isBlank()) return false;
        if (!req.consent()) {
            throw ApiException.badRequest("CONSENT_REQUIRED",
                    "Para guardar tu correo necesitamos que aceptes que te contactemos");
        }
        String name = clean(req.organizationName());
        if (name.isEmpty()) throw ApiException.badRequest("VALIDATION_ERROR", "Escribe el nombre para saber a quién contactar");
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        InterestSignup signup = signups.findByEmailAndKind(email, req.kind()).orElseGet(InterestSignup::new);
        signup.setKind(req.kind());
        signup.setEmail(email);
        signup.setOrganizationName(name);
        signup.setCommune(blankToNull(clean(req.commune())));
        signup.setConsentAt(Instant.now());
        // Dos envíos simultáneos del mismo correo chocan en el índice único: el segundo recibe 409 y el dato ya quedó
        signups.save(signup);
        return true;
    }

    /** Quita caracteres de control (saltos de línea, tabulaciones…): el texto termina en un CSV y en pantallas. */
    static String clean(String s) {
        return s == null ? null : s.replaceAll("\\p{Cntrl}", " ").replaceAll("\\s+", " ").trim();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
