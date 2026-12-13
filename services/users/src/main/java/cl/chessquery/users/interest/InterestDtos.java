package cl.chessquery.users.interest;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Contrato del formulario de interés de la portada. */
public final class InterestDtos {

    private InterestDtos() {}

    /**
     * Lo que envía la portada. {@code consent} debe ser {@code true}: sin consentimiento explícito no se guarda nada.
     * {@code website} es una trampa para bots: el formulario lo oculta y una persona lo deja vacío.
     */
    public record InterestRequest(@NotNull InterestSignup.Kind kind,
                          @NotBlank @Size(max = 120) String organizationName,
                          @Size(max = 80) String commune,
                          @NotBlank @Email @Size(max = 254) String email,
                          boolean consent,
                          @Size(max = 200) String website) {}
}
