package cl.chessquery.game.live;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

public interface WsConnectionRepository extends JpaRepository<WsConnection, String> {

    List<WsConnection> findByGameId(Long gameId);

    List<WsConnection> findByRoomId(Long roomId);

    /**
     * Borra una conexión si todavía existe. Es un delete directo y no {@code deleteById}: la conexión puede haberse
     * borrado en paralelo (el cliente cerró el socket), y entonces {@code deleteById} lanza
     * StaleObjectStateException y corta el envío a las demás conexiones.
     */
    @Transactional
    @Modifying
    @Query("delete from WsConnection c where c.connectionId = :id")
    int deleteIfPresent(@Param("id") String connectionId);

    @Modifying
    @Query("delete from WsConnection c where c.lastSeenAt < :before")
    int deleteSeenBefore(@Param("before") Instant before);
}
