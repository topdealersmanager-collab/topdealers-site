"""Збирає сторінки сайту: _build/pages/*.html + спільні частини _build/parts/ → корінь репозиторію.
Запуск: python3 _build/build.py  (після змін — збільшити V, щоб браузери взяли нові файли)."""
import json, os, re
V = "29"
B = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(B)
part = lambda n: open(os.path.join(B, "parts", n), encoding="utf-8").read()
HEAD = """<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="assets/logo.png">
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" type="image/png" sizes="64x64" href="assets/favicon.png">
<link rel="apple-touch-icon" href="assets/icon-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Montserrat:wght@600;700;800&display=swap&subset=cyrillic" rel="stylesheet">
<link rel="stylesheet" href="site.css?v={v}">
<link rel="stylesheet" href="calm.css?v={v}">{extra_head}
</head>
<body data-page="{page}">
"""
for fn in sorted(os.listdir(os.path.join(B, "pages"))):
    src = open(os.path.join(B, "pages", fn), encoding="utf-8").read()
    m = re.match(r"<!--meta (\{.*?\})-->\n", src, re.S)
    meta = json.loads(m.group(1)); body = src[m.end():]
    header = part("header.html")
    nav = meta.get("nav")
    if nav: header = header.replace(f'<a href="{nav}">', f'<a class="on" href="{nav}" aria-current="page">', 1)
    html = HEAD.format(title=meta["title"], desc=meta["desc"], page=meta.get("page", "info"), v=V, extra_head=meta.get("head", "")) \
        + part("icons.html") + "\n" + header + "\n" + body.rstrip() + "\n\n" + part("footer.html") + "\n" \
        + (part("modals.html") if meta.get("modals", True) else "") + part("tail.html") + \
        f'\n<script src="https://worker-production-6816f790.up.railway.app/extras.js"></script>\n<script src="site.js?v={V}"></script>\n</body>\n</html>\n'
    open(os.path.join(ROOT, fn), "w", encoding="utf-8").write(html)
    print("built", fn)

# --- Тестова сторінка 3D-студії: головна, де замість відео — студія (studio.html). Після «ок» студія переїде в index.html.
home = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
a, b = home.index("  <!-- ПЕРШИЙ ЕКРАН"), home.index("  <!-- Повне відео зі звуком -->")
home = home[:a] + part("studio-hero.html").replace("{V}", V) + home[b:]
home = re.sub(r'<script src="assets/hero-videos.js[^>]*></script>', "", home).replace("</title>", "</title>\n<meta name=\"robots\" content=\"noindex\">", 1)
open(os.path.join(ROOT, "studio.html"), "w", encoding="utf-8").write(home); print("built studio.html")

# --- Окремий сайт детейлінгу: _build/detailing/{_head,_tail}.html + *.body.html → detailing/*.html
DV = "6"
DB = os.path.join(B, "detailing")
dhead = open(os.path.join(DB, "_head.html"), encoding="utf-8").read().replace("<!--ICONS-->", part("icons.html"))
dtail = open(os.path.join(DB, "_tail.html"), encoding="utf-8").read()
for fn, title, page in [("index", "Top Dealers Detailing — детейлінг-центр у Львові", "home"), ("service", "Послуга — Top Dealers Detailing", "service"), ("case", "Наша робота — Top Dealers Detailing", "case"), ("wrap", "Колір плівки у 3D — Top Dealers Detailing", "wrap")]:
    body = open(os.path.join(DB, fn + ".body.html"), encoding="utf-8").read()
    if fn == "wrap": body += '<script defer src="wrap.js?v={V}"></script>\n'
    html = (dhead.replace("{TITLE}", title).replace("{PAGE}", page) + body + dtail).replace("{V}", DV)
    open(os.path.join(ROOT, "detailing", fn + ".html"), "w", encoding="utf-8").write(html)
    print("built detailing/" + fn + ".html")
