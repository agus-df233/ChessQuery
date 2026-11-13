package cl.chessquery.tournament.scoresheet;

import cl.chessquery.auth.CurrentUser;
import cl.chessquery.auth.UserPrincipal;
import cl.chessquery.common.api.ApiException;
import cl.chessquery.tournament.scoresheet.ScoresheetDtos.*;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

/**
 * Partidas anotadas (ADR-0003): el organizador del torneo sube la foto de la planilla de una mesa, corrige lo que la
 * validación marcó y publica, o carga las jugadas a mano. La vista pública está en {@link PublicGamesController}.
 */
@Tag(name = "Partidas anotadas", description = "Foto de la planilla → jugadas validadas → revisión → publicación (organizador)")
@RestController
@RequiredArgsConstructor
public class ScoresheetController {

    private static final String BOARD = "/api/tournaments/{id}/rounds/{round}/boards/{board}/game";

    private final ScoresheetService scoresheets;

    /** Si este servidor puede leer fotos de planillas (si no, la web ofrece solo la carga manual). */
    @GetMapping("/api/tournaments/ocr")
    public OcrConfig config() {
        return scoresheets.config();
    }

    @GetMapping(BOARD)
    public DraftView draft(@CurrentUser UserPrincipal me, @PathVariable long id, @PathVariable int round, @PathVariable int board) {
        return scoresheets.draft(me, id, round, board);
    }

    /** Foto de la planilla (JPG, PNG o WEBP, hasta 8 MB): se lee, se valida y queda como borrador. No se guarda. */
    @PostMapping(value = BOARD + "/scoresheet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DraftView upload(@CurrentUser UserPrincipal me, @PathVariable long id, @PathVariable int round,
                            @PathVariable int board, @RequestParam("photo") MultipartFile photo) {
        try {
            return scoresheets.upload(me, id, round, board, photo.getBytes(), photo.getContentType());
        } catch (IOException e) {
            throw ApiException.badRequest("EMPTY_IMAGE", "No se pudo leer la foto subida");
        }
    }

    @PutMapping(BOARD + "/fix")
    public DraftView fix(@CurrentUser UserPrincipal me, @PathVariable long id, @PathVariable int round, @PathVariable int board,
                         @Valid @RequestBody FixRequest req) {
        return scoresheets.fix(me, id, round, board, req);
    }

    @PostMapping(BOARD + "/publish")
    public AnnotatedView publish(@CurrentUser UserPrincipal me, @PathVariable long id, @PathVariable int round,
                                 @PathVariable int board, @Valid @RequestBody PublishRequest req) {
        return scoresheets.publish(me, id, round, board, req);
    }

    @DeleteMapping(BOARD)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentUser UserPrincipal me, @PathVariable long id, @PathVariable int round, @PathVariable int board) {
        scoresheets.delete(me, id, round, board);
    }

    /** Sin login: partidas publicadas del torneo (para la sala, los apoderados y el perfil de cada jugador). */
    @Tag(name = "Público · torneos")
    @RestController
    @RequestMapping("/api/public/tournaments/{id}/games")
    @RequiredArgsConstructor
    public static class PublicGamesController {

        private final ScoresheetService scoresheets;

        @GetMapping
        public List<AnnotatedSummary> list(@PathVariable long id) {
            return scoresheets.list(id);
        }

        @GetMapping("/{round}/{board}")
        public AnnotatedView game(@PathVariable long id, @PathVariable int round, @PathVariable int board) {
            return scoresheets.published(id, round, board);
        }
    }
}
