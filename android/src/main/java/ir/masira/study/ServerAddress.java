package ir.masira.study;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Objects;

final class ServerAddress {
    static final String USB_PREVIEW = "http://127.0.0.1:5188";

    private ServerAddress() {}

    static String normalize(String input) {
        String address = input.trim();
        if (address.isEmpty()) throw new IllegalArgumentException();
        URI uri = URI.create(address.contains("://") ? address : "https://" + address);
        String origin = originOf(uri);
        String path = uri.getRawPath();
        if (origin == null || uri.getRawQuery() != null || uri.getRawFragment() != null
                || !(path == null || path.isEmpty() || path.equals("/"))) {
            throw new IllegalArgumentException();
        }
        return origin;
    }

    static boolean sameOrigin(String expected, String url) {
        if (expected == null || url == null) return false;
        try {
            return Objects.equals(expected, originOf(URI.create(url)));
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static String originOf(URI uri) {
        String host = uri.getHost(), protocol = uri.getScheme();
        if (host == null || protocol == null || uri.getRawUserInfo() != null
                || uri.getRawAuthority().endsWith(":")) return null;
        host = host.toLowerCase(Locale.ROOT);
        protocol = protocol.toLowerCase(Locale.ROOT);
        boolean local = host.equals("127.0.0.1") || host.equals("localhost");
        if (!(protocol.equals("https") || protocol.equals("http") && local)) return null;
        int port = uri.getPort();
        if (port < -1 || port == 0 || port > 65535) return null;
        if (protocol.equals("https") && port == 443 || protocol.equals("http") && port == 80) port = -1;
        try {
            return new URI(protocol, null, host, port, null, null, null).toASCIIString();
        } catch (URISyntaxException ex) {
            return null;
        }
    }
}
