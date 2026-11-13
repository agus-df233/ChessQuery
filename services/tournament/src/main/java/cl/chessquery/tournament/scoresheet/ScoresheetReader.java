package cl.chessquery.tournament.scoresheet;

/**
 * Puerto de lectura de planillas (ADR-0003). Hoy lo implementa Claude por la API de Anthropic; en la nube pasaría a
 * una Lambda del ETL sin tocar el resto. Sin llave configurada no hay lectura y la web ofrece solo la carga manual.
 */
public interface ScoresheetReader {

    /** Hay con qué leer planillas (por ejemplo, la llave del proveedor está configurada). */
    boolean enabled();

    /**
     * Lee la foto de una planilla. Lanza {@link Unreadable} si el proveedor no la pudo leer (foto ilegible, rechazo o
     * error del servicio): el árbitro puede volver a intentar o cargar las jugadas a mano.
     */
    Planilla read(byte[] image, String mediaType);

    class Unreadable extends RuntimeException {
        public Unreadable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
