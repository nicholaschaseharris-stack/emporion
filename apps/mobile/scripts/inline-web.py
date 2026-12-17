"""Turn `expo export --platform web` output into one self-contained HTML file (for a hosted preview).
Inlines the JS bundle, the fonts we use and small PNG assets as data URIs; pins the router to "/"."""
import base64, pathlib, re, sys
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
html = (src / "index.html").read_text()
scripts = re.findall(r'<script src="(/_expo/[^"]+)" defer></script>', html)
js = "\n".join((src / s.lstrip("/")).read_text() for s in scripts)
USED = ("Cinzel_500Medium", "Cinzel_700Bold", "CormorantGaramond_700Bold.")
def data_uri(m):
    path = m.group(1)
    f = src / path.lstrip("/")
    if path.endswith(".ttf") and not any(u in path for u in USED):
        return '""'
    if not f.exists() or f.stat().st_size > 400_000 and not path.endswith(".ttf"):
        return m.group(0)
    mime = "font/ttf" if path.endswith(".ttf") else "image/png"
    return '"data:%s;base64,%s"' % (mime, base64.b64encode(f.read_bytes()).decode())
js = re.sub(r'"(/assets/[^"]+)"', data_uri, js)
js = js.replace("</script", "<\\/script")
boot = "<script>try{history.replaceState(null,'','/')}catch(e){}</script>"
html = re.sub(r'<script src="/_expo/[^"]+" defer></script>', "", html)
html = html.replace('<link rel="icon" href="/favicon.ico"/>', "")
meta = ('<meta name="claude:search" content="Emporion app preview: a marble and gold mobile trading app for finance-only event contracts '
        '(S&P 500, Nasdaq, Bitcoin, Ether, Fed, CPI) on Kalshi. Browse markets with live-style charts, open a contract, see the order book '
        'and an order ticket with all-in cost, and try safeguards like a kill switch. Real Kalshi demo prices; orders are simulated.">')
html = html.replace("<title>Emporion</title>", "<title>Emporion app preview</title>" + meta)
html = html.replace("</body>", boot + "<script>" + js + "</script></body>")
out.write_text(html)
print(out, len(html))
