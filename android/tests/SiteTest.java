package com.telepuz.app;

public class SiteTest {
    public static void main(String[] args) {
        assert Site.trusted(Site.HOME, false);
        assert Site.trusted(Site.HOME + "index.html?invite=abc#chat", false);
        assert Site.trusted("https://danilamosunov86.github.io/", true);
        assert !Site.trusted(null, false);
        for (String url : new String[] {
                "http://danilamosunov86.github.io/Telepuz/",
                "https://danilamosunov86.github.io.evil.test/Telepuz/",
                "https://danilamosunov86.github.io@other.test/Telepuz/",
                "https://danilamosunov86.github.io:8080/Telepuz/",
                Site.HOME + "../other/", Site.HOME + "%2e%2e/",
                "https://danilamosunov86.github.io/other/",
                "file:///Telepuz/", "javascript:alert(1)", "data:text/html,test"
        }) {
            assert !Site.trusted(url, false) : url;
            assert !Site.trusted(url, true) : url;
        }
    }
}
