package cl.chessquery.users.catalog;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;

/** Catálogos de solo lectura para formularios (país, club federativo). Requieren sesión. */
@Tag(name = "Catálogo", description = "Países y clubes federativos")
@RestController
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class CatalogController {

    private final CountryRepository countries;
    private final ClubRepository clubs;

    @GetMapping("/countries")
    public List<Country.Dto> countries() {
        return countries.findAllByOrderByNameAsc().stream().map(Country.Dto::of).toList();
    }

    @GetMapping("/clubs")
    public List<Club.Dto> clubs() {
        return clubs.findAllByOrderByNameAsc().stream().map(Club.Dto::of).toList();
    }
}
