package cl.chessquery.tournament.scoresheet;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Elige el lector de planillas: con {@code chessquery.ocr.api-key} (de {@code ANTHROPIC_API_KEY}), Claude; sin llave,
 * ninguno (la web ofrece solo la carga manual de las jugadas).
 */
@Configuration
public class ScoresheetConfig {

    @Bean
    @ConditionalOnMissingBean(ScoresheetReader.class)
    ScoresheetReader scoresheetReader(@Value("${chessquery.ocr.api-key:}") String apiKey,
                                      @Value("${chessquery.ocr.model:claude-opus-5-5}") String model) {
        return apiKey.isBlank() ? new Disabled() : new ClaudeScoresheetReader(apiKey, model);
    }

    /** Sin proveedor configurado. */
    static final class Disabled implements ScoresheetReader {
        @Override
        public boolean enabled() {
            return false;
        }

        @Override
        public Planilla read(byte[] image, String mediaType) {
            throw new Unreadable("La lectura de planillas no está configurada en este servidor", null);
        }
    }
}
