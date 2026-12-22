package cl.chessquery.game;

import java.security.SecureRandom;
import java.util.Base64;

/** Tokens de los enlaces que se comparten: 128 bits aleatorios en base64url, imposibles de adivinar. */
public final class ShareTokens {

    private static final SecureRandom RANDOM = new SecureRandom();

    private ShareTokens() {}

    public static String next() {
        byte[] bytes = new byte[16];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
