package cl.chessquery.users.interest;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Una organización (club o colegio) o un jugador que dejó su correo en la portada para que lo contacten. Es la
 * lista de interés del lanzamiento, no una cuenta: no tiene relación con {@code player}.
 */
@Entity
@Table(name = "interest_signup")
@Getter @Setter
@NoArgsConstructor
public class InterestSignup {

    /** Quién deja su interés: un club, un colegio o liceo (taller extraprogramático) o un jugador. */
    public enum Kind { CLUB, SCHOOL, PLAYER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Kind kind;

    @Column(name = "organization_name", nullable = false, length = 120)
    private String organizationName;

    @Column(length = 80)
    private String commune;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(name = "consent_at", nullable = false)
    private Instant consentAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
