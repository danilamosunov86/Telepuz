package com.telepuz.app;

import java.net.URI;

final class Site {
    static final String HOME = "https://danilamosunov86.github.io/Telepuz/";
    private static final String HOST = URI.create(HOME).getHost();

    static boolean trusted(String url, boolean origin) {
        if (url == null) return false;
        try {
            URI u = URI.create(url);
            if (!"https".equals(u.getScheme()) || !HOST.equals(u.getRawAuthority())) return false;
            String path = u.getRawPath();
            if (origin) return path.isEmpty() || path.equals("/");
            return path.equals("/Telepuz/") || path.equals("/Telepuz/index.html");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
