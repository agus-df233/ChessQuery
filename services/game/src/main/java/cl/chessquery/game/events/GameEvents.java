package cl.chessquery.game.events;

/** Routing keys que produce y consume game (contratos en docs/events.md). */
public final class GameEvents {

    public static final String GAME_FINISHED = "game.finished";
    public static final String ELO_UPDATED = "elo.updated";

    /** Los publica users: la persona borró su cuenta o unió dos perfiles. */
    public static final String PLAYER_DELETED = "player.deleted";
    public static final String PLAYER_MERGED = "player.merged";

    private GameEvents() {}
}
