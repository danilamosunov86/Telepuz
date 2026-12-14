"""Prepare a beta APK in the disposable Actions checkout only."""
from pathlib import Path
import os
assert os.environ.get('GITHUB_REF') == 'refs/heads/beta'
root=Path('android/app/src/main')
java=root/'java/com/telepuz/app'
def edit(path, old, new):
    data=path.read_text()
    assert old in data, old
    path.write_text(data.replace(old,new))
edit(root/'AndroidManifest.xml','android:label="Telepuz"','android:label="Telepuz Beta"')
for p in java.glob('*.java'):
    edit(p,'package com.telepuz.app;', 'package com.telepuz.beta;')
edit(java/'Site.java','danilamosunov86.github.io','appassets.androidplatform.net')
edit(java/'MainActivity.java','web.setWebViewClient(new WebViewClient() {','''web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!"appassets.androidplatform.net".equals(u.getHost())) return null;
                String path = u.getPath();
                String file, mime;
                if (Site.trusted(u.toString(), false)) {
                    file="index.html"; mime="text/html";
                } else if ("/Telepuz/vendor/supabase-2.49.4.js".equals(path)) {
                    file="vendor/supabase-2.49.4.js"; mime="application/javascript";
                } else if ("/Telepuz/IMG_0755.png".equals(path)) {
                    file="IMG_0755.png"; mime="image/png";
                } else return new WebResourceResponse("text/plain","utf-8",null);
                try { return new WebResourceResponse(mime, file.endsWith(".png") ? null : "utf-8", getAssets().open(file)); }
                catch (java.io.IOException e) { return new WebResourceResponse("text/plain","utf-8",null); }
            }''')
build=Path('android/build-sdk.sh')
edit(build,'package="com.telepuz.app"', 'package="com.telepuz.beta"')
edit(build,'link -I "$platform"', 'link -A ../beta-assets -I "$platform"')
assets=Path('beta-assets')
(assets/'vendor').mkdir(parents=True)
for path in ['IMG_0755.png','vendor/supabase-2.49.4.js']:
    (assets/path).write_bytes(Path(path).read_bytes())
html=Path('index.html').read_text()
html=html.replace("if('serviceWorker' in navigator){","if(false){").replace('./downloads/Telepuz.apk','https://danilamosunov86.github.io/Telepuz/downloads/Telepuz.apk')
html=html.replace('<link rel="manifest" href="./manifest.webmanifest">','').replace('href="logo.svg"','href="IMG_0755.png"')
html=html.replace('<div id="snow"', '<span style="position:fixed;top:2px;right:4px;z-index:2147483647;pointer-events:none;background:#6025a9;color:white;font:10px sans-serif;padding:3px 7px;border-radius:10px">BETA · общая база</span><div id="snow"')
assert 'BETA · общая база' in html
(assets/'index.html').write_text(html)
