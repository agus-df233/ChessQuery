package cl.chessquery.users.interest;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface InterestSignupRepository extends JpaRepository<InterestSignup, Long> {

    /** La fila del correo para ese tipo, sin distinguir mayúsculas (hay a lo más una: índice único). */
    @Query("select s from InterestSignup s where lower(s.email) = lower(:email) and s.kind = :kind")
    Optional<InterestSignup> findByEmailAndKind(@Param("email") String email, @Param("kind") InterestSignup.Kind kind);
}
