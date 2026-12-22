package cl.chessquery.game.analysis;

import cl.chessquery.game.analysis.AnalysisDtos.AnalysisSummary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface AnalysisRepository extends JpaRepository<Analysis, Long> {

    /** Sin el PGN: la lista no necesita traer hasta 100 KB por fila. */
    @Query("""
            select new cl.chessquery.game.analysis.AnalysisDtos$AnalysisSummary(a.id, a.title, a.shareToken, a.updatedAt)
            from Analysis a where a.ownerId = :ownerId order by a.updatedAt desc, a.id desc""")
    List<AnalysisSummary> summariesOf(Long ownerId);

    List<Analysis> findByOwnerIdOrderByUpdatedAtDescIdDesc(Long ownerId);

    Optional<Analysis> findByIdAndOwnerId(Long id, Long ownerId);

    Optional<Analysis> findByShareToken(String shareToken);

    /** Serializa los guardados de una misma persona: dos a la vez no pueden pasar juntos el tope. */
    @Query(value = "select 1 from (select pg_advisory_xact_lock(hashtextextended('game.analysis:' || :ownerId, 0))) l", nativeQuery = true)
    Integer lockOwner(long ownerId);

    long countByOwnerId(Long ownerId);

    @Modifying
    @Query("delete from Analysis a where a.ownerId = :ownerId")
    int deleteAllOf(Long ownerId);

    @Modifying
    @Query("update Analysis a set a.ownerId = :into where a.ownerId = :from")
    int reassign(Long from, Long into);
}
