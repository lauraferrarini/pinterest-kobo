"""Gera o site leve (pra Kobo) a partir das fotos em site/fotos/.

Todas as páginas são pastas com index.html (endereços terminando em /),
porque o navegador da Kobo não segue o redirecionamento que o Cloudflare
faz em endereços terminados em .html.
As versões pra Kobo (mini, tela, zoom) recebem um realce de cor; as fotos
originais em site/fotos/ não são alteradas.
"""
import hashlib
import html
import json
import os
import re
import shutil
import sys
import unicodedata
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageEnhance, ImageOps

try:  # fotos HEIC (formato do iPhone)
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

RAIZ = Path(__file__).resolve().parent.parent
SITE = RAIZ / "site"
FOTOS = SITE / "fotos"

CARREGA_JA = 15                 # quantas miniaturas carregam de cara (as outras vão carregando ao rolar)
MINI = (360, 1440)              # miniatura sem corte: 360 de largura (no máximo 4x mais alta que larga)
COLUNAS = 3                     # colunas da grade (estilo Pinterest)
TELA = (1264, 1680)             # tela da Kobo Libra Colour
ZOOM = (2000, 2000)             # versão ampliada (só criada se a original for maior que a tela)
EXTENSOES = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".heic", ".heif"}

# Realce pra tela da Kobo (só nas versões do site; a foto original não muda).
# 1.0 / 0 = sem mudança. Mudou aqui? Na próxima rodada todas as versões são refeitas.
SATURACAO = 1.35                # mais cor
PRETOS = 14                     # sombras mais escuras: tons até esse nível (0-255) viram preto
CONTRASTE = 1.08                # um pouco mais de contraste

# Carrega as miniaturas conforme você rola e descarrega as que ficaram bem pra trás,
# pra Kobo não travar com centenas de fotos numa página só.
LAZY_JS = r"""(function(){
var VAZIO='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
var imgs=document.getElementsByTagName('img'),lista=[],i;
for(i=0;i<imgs.length;i++){if(imgs[i].getAttribute('data-src'))lista.push(imgs[i]);}
function ver(){
var alt=window.innerHeight||document.documentElement.clientHeight||800;
for(var j=0;j<lista.length;j++){var im=lista[j],r=im.getBoundingClientRect();
if(r.bottom>-2*alt&&r.top<3*alt){if(im.getAttribute('data-on')!='1'){im.src=im.getAttribute('data-src');im.setAttribute('data-on','1');}}
else if(r.bottom<-6*alt||r.top>8*alt){if(im.getAttribute('data-on')=='1'){im.src=VAZIO;im.setAttribute('data-on','0');}}}
}
var t=null;function agendar(){if(t)clearTimeout(t);t=setTimeout(ver,120);}
if(window.addEventListener){window.addEventListener('scroll',agendar,false);window.addEventListener('resize',agendar,false);window.addEventListener('load',ver,false);}
ver();setTimeout(ver,600);
})();"""

CSS = """
body{margin:0;padding:10px 12px 30px;background:#fff;color:#000;font-family:sans-serif;font-size:20px}
a{color:#000}
h1{font-size:26px;margin:8px 0 12px}
.topo a,.nav a,button{display:inline-block;padding:12px 18px;margin:3px 4px 3px 0;border:2px solid #000;border-radius:8px;background:#fff;color:#000;font-size:20px;text-decoration:none}
.nav{text-align:center;margin:8px 0}
.nav span{display:inline-block;padding:12px 10px}
.pastas{font-size:0;margin:0 -5px}
.pastas a{display:inline-block;width:50%;padding:5px;box-sizing:border-box;vertical-align:top;text-decoration:none;font-size:20px}
.pastas .capa{display:block;padding-top:133%;border:2px solid #000;background-color:#eee;background-position:center;background-repeat:no-repeat;-webkit-background-size:cover;background-size:cover}
.pastas b{display:block;margin-top:4px}
.pastas i{font-style:normal;font-size:16px}
.grade{font-size:0;margin:0 -4px}
.grade .col{display:inline-block;width:33.33%;vertical-align:top}
.grade .cel{display:block;padding:4px;box-sizing:border-box;position:relative}
.grade .cel a.f{display:block;position:relative;height:0;overflow:hidden;background:#e6e6e6;outline:1px solid #000}
.grade .cel a.f img{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.foto{text-align:center}
.foto .cel{display:inline-block;position:relative;max-width:100%}
.foto img{max-width:100%;max-height:1500px;height:auto;display:block}
.mais{display:none;position:absolute;top:10px;right:10px;width:36px;padding:7px 0;background:#fff;border:2px solid #000;border-radius:18px}
.mais i{display:block;width:6px;height:6px;border-radius:3px;background:#000;margin:2px auto}
.abas{display:table;width:100%;table-layout:fixed;border:2px solid #000;border-radius:10px;margin:4px 0 14px}
.abas a{display:table-cell;text-align:center;padding:12px 4px;text-decoration:none;font-size:20px}
.abas a.ativa{background:#000;color:#fff}
.zoom{overflow:auto}
.zoom img{width:200%;max-width:none;height:auto;display:block}
.info{text-align:center;font-size:16px;margin:6px 0}
.pequeno{text-align:center;font-size:16px;margin:16px 0}
.vazio{padding:30px 0}
"""


def slugify(texto):
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    t = re.sub(r"[^a-zA-Z0-9]+", "-", t).strip("-").lower()
    return t or "pasta"


def slug_unico(texto, usados):
    base = slugify(texto)
    s, n = base, 2
    while s in usados:
        s, n = f"{base}-{n}", n + 1
    usados.add(s)
    return s


def chave_ordem(stem):
    partes = stem.split("_")
    try:
        pin = int(partes[0])
    except ValueError:
        pin = 0
    return (-pin, "_".join(partes[1:]))


def resumo(caminho):
    """Impressão digital do conteúdo do arquivo (pra achar fotos repetidas)."""
    return hashlib.md5(caminho.read_bytes()).hexdigest()


def link(de_pagina, para, pasta=False):
    rel = os.path.relpath(para, de_pagina.parent).replace(os.sep, "/")
    rel = "/".join(quote(p) for p in rel.split("/"))
    if pasta:
        rel = rel + "/" if rel != "." else "./"
    return rel


def mais(foto_id):
    """Botão de três pontinhos (só aparece quando você está logada)."""
    return (f'<a class="mais" href="/minhas/salvar?foto={quote(foto_id, safe="")}" '
            f'onclick="return pin2k(this)" data-foto="{esc(foto_id)}"><i></i><i></i><i></i></a>')


def tamanho(caminho):
    """width/height da imagem, pra página já reservar o espaço antes de carregar."""
    try:
        with Image.open(caminho) as im:
            return f' width="{im.width}" height="{im.height}"'
    except Exception:
        return ""


def link_pagina(de, alvo):
    """Link pra pasta da página (termina em /), nunca pra um .html."""
    return link(de, alvo.parent, pasta=True)


def esc(t):
    return html.escape(str(t), quote=True)


def pagina_html(titulo, corpo):
    return (
        "<!DOCTYPE html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
        f"<title>{esc(titulo)}</title><style>{CSS}</style></head>"
        f"<body>{corpo}</body></html>\n"
    )


def escrever(caminho, texto):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(texto, encoding="utf-8")


# ---------- imagens pra Kobo ----------

def abrir_rgb(origem):
    im = Image.open(origem)
    im.seek(0)
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        fundo = Image.new("RGB", im.size, (255, 255, 255))
        fundo.paste(im, mask=im.split()[-1])
        return fundo
    return im.convert("RGB")


def realce(im):
    if PRETOS:
        escala = 255 / (255 - PRETOS)
        im = im.point(lambda v: 0 if v <= PRETOS else min(255, round((v - PRETOS) * escala)))
    if CONTRASTE != 1:
        im = ImageEnhance.Contrast(im).enhance(CONTRASTE)
    if SATURACAO != 1:
        im = ImageEnhance.Color(im).enhance(SATURACAO)
    return im


def maior_que_tela(caminho):
    try:
        with Image.open(caminho) as im:
            w, h = im.size
    except Exception:
        return False
    return w > TELA[0] or h > TELA[1]


def gerar_versoes(item):
    orig = item["original"]
    item["tem_zoom"] = item["zoom"].exists() or maior_que_tela(orig)
    alvos = [item["mini"], item["tela"]] + ([item["zoom"]] if item["tem_zoom"] else [])
    precisa = [d for d in alvos
               if not d.exists() or d.stat().st_mtime < orig.stat().st_mtime]
    if not precisa:
        return True
    try:
        im = realce(abrir_rgb(orig))
    except Exception as e:
        print(f"  ignorando {orig.relative_to(SITE)}: {e}")
        return False
    if item["mini"] in precisa:
        item["mini"].parent.mkdir(parents=True, exist_ok=True)
        m = im.copy()
        m.thumbnail(MINI, Image.LANCZOS)
        m.save(item["mini"], "JPEG", quality=72, optimize=True)
    if item["tela"] in precisa:
        item["tela"].parent.mkdir(parents=True, exist_ok=True)
        t = im.copy()
        t.thumbnail(TELA, Image.LANCZOS)
        t.save(item["tela"], "JPEG", quality=85, optimize=True)
    if item["zoom"] in precisa:
        item["zoom"].parent.mkdir(parents=True, exist_ok=True)
        z = im.copy()
        z.thumbnail(ZOOM, Image.LANCZOS)
        z.save(item["zoom"], "JPEG", quality=82, optimize=True)
    return True


# ---------- leitura das pastas ----------

def ler_album(dir_fotos, caminho_slug):
    itens = []
    for f in sorted(dir_fotos.iterdir()):
        if f.is_file() and f.suffix.lower() in EXTENSOES:
            itens.append({
                "stem": f.stem,
                "original": f,
                "mini": SITE / "mini" / caminho_slug / f"{f.stem}.jpg",
                "tela": SITE / "tela" / caminho_slug / f"{f.stem}.jpg",
                "zoom": SITE / "zoom" / caminho_slug / f"{f.stem}.jpg",
            })
    itens.sort(key=lambda i: chave_ordem(i["stem"]))
    return itens


def ler_pastas():
    pastas = []
    if not FOTOS.exists():
        return pastas
    usados = set()
    for d in sorted(FOTOS.iterdir(), key=lambda p: p.name.lower()):
        if not d.is_dir():
            continue
        bslug = slug_unico(d.name, usados)
        secoes, usados_sec = [], set()
        for s in sorted(d.iterdir(), key=lambda p: p.name.lower()):
            if s.is_dir():
                sslug = slug_unico(s.name, usados_sec)
                itens = ler_album(s, f"{bslug}/{sslug}")
                if itens:
                    secoes.append({"nome": s.name, "slug": sslug, "itens": itens,
                                   "url": f"{bslug}/{sslug}"})
        itens = ler_album(d, bslug)
        # O Pinterest entrega os pins das seções também na pasta principal (com outro código).
        # Esconde da grade principal as fotos idênticas a alguma foto de seção.
        if secoes:
            nas_secoes = {resumo(i["original"]) for sec in secoes for i in sec["itens"]}
            itens = [i for i in itens if resumo(i["original"]) not in nas_secoes]
        if itens or secoes:
            pastas.append({"nome": d.name, "slug": bslug, "itens": itens,
                           "secoes": secoes, "url": bslug})
    return pastas


# ---------- páginas ----------

def caminho_grade(album, n=1):
    return SITE / "p" / album["url"] / "index.html"


def caminho_foto(album, item):
    return SITE / "v" / album["url"] / item["stem"] / "index.html"


def caminho_zoom(album, item):
    return SITE / "z" / album["url"] / item["stem"] / "index.html"


def montar_grade(celulas):
    """Grade estilo Pinterest: cada foto entra na coluna mais curta até ali."""
    cols, alturas = [[] for _ in range(COLUNAS)], [0.0] * COLUNAS
    for proporcao, html_cel in celulas:
        k = alturas.index(min(alturas))
        cols[k].append(html_cel)
        alturas[k] += proporcao
    return '<div class="grade">' + "".join(f'<div class="col">{"".join(c)}</div>' for c in cols) + "</div>"


def dims_mini(caminho):
    try:
        with Image.open(caminho) as im:
            return im.width, im.height
    except Exception:
        return 0, 0


def link_grade(de, album, n):
    return link_pagina(de, caminho_grade(album, n))


def bloco_pastas(de, lista, url_de):
    partes = ['<div class="pastas">']
    for a in lista:
        capa = a["capa"]
        img = (f'<span class="capa" style="background-image:url({link(de, capa["mini"])})"></span>'
               if capa else '<span class="capa"></span>')
        n = a["total"]
        partes.append(
            f'<a href="{url_de(a)}">{img}<b>{esc(a["nome"])}</b>'
            f'<i>{n} foto{"s" if n != 1 else ""}</i></a>')
    partes.append("</div>")
    return "".join(partes)


def paginar(album, titulo, topo_html, extra_primeira=None):
    """Grade com todas as fotos numa página só (sem 'próxima página')."""
    pag = caminho_grade(album)
    celulas = []
    for n, it in enumerate(album["itens"]):
        w, h = it["dims"]
        prop = h / w if w else 1.33
        src = link(pag, it["mini"])
        img = (f'<img src="{src}" data-src="{src}" data-on="1" alt="">' if n < CARREGA_JA
               else f'<img data-src="{src}" alt="">')
        celulas.append((prop,
            f'<span class="cel" id="f-{esc(it["stem"])}">'
            f'<a class="f" href="{link_pagina(pag, caminho_foto(album, it))}" style="padding-top:{prop * 100:.2f}%">'
            f'{img}</a>{mais(album["url"] + "/" + it["stem"])}</span>'))
    corpo = (topo_html(pag) + f"<h1>{esc(titulo)}</h1>"
             + (extra_primeira(pag) if extra_primeira else "")
             + montar_grade(celulas) + f"<script>{LAZY_JS}</script>")
    escrever(pag, pagina_html(titulo, corpo))


def paginas_fotos(album, titulo):
    itens = album["itens"]
    for idx, it in enumerate(itens):
        pag = caminho_foto(album, it)
        zpag = caminho_zoom(album, it)
        grade = link_grade(pag, album, 1) + f"#f-{quote(it['stem'])}"
        ampliar = link_pagina(pag, zpag)
        ant = (f'<a href="{link_pagina(pag, caminho_foto(album, itens[idx - 1]))}">‹ Anterior</a>'
               if idx > 0 else "")
        prox = (f'<a href="{link_pagina(pag, caminho_foto(album, itens[idx + 1]))}">Próxima ›</a>'
                if idx < len(itens) - 1 else "")
        nav = f'<div class="nav">{ant}<a href="{grade}">Grade</a>{prox}</div>'
        corpo = (
            nav
            + f'<div class="foto"><span class="cel"><a href="{ampliar}"><img src="{link(pag, it["tela"])}"{tamanho(it["tela"])} alt=""></a>'
            + f'{mais(album["url"] + "/" + it["stem"])}</span></div>'
            + f'<div class="info">{esc(titulo)} · {idx + 1} de {len(itens)}</div>'
            + f'<div class="nav"><a href="{ampliar}">Ampliar</a></div>'
            + nav
            + f'<p class="pequeno"><a href="{link(pag, it["original"])}">Arquivo original</a></p>'
        )
        escrever(pag, pagina_html(titulo, corpo))

        img_zoom = it["zoom"] if it.get("tem_zoom") else it["tela"]
        voltar = f'<div class="nav"><a href="{link_pagina(zpag, pag)}">‹ Voltar</a></div>'
        escrever(zpag, pagina_html(
            titulo, voltar + f'<div class="zoom"><img src="{link(zpag, img_zoom)}" alt=""></div>' + voltar))


def main():
    SITE.mkdir(exist_ok=True)
    pastas = ler_pastas()

    # se os ajustes mudaram, refaz todas as versões pra Kobo
    marca = SITE / "mini" / ".ajustes"
    ajustes = f"semcorte|{SATURACAO}|{PRETOS}|{CONTRASTE}|{MINI}|{TELA}|{ZOOM}"
    if not marca.exists() or marca.read_text() != ajustes:
        for d in ("mini", "tela", "zoom"):
            shutil.rmtree(SITE / d, ignore_errors=True)

    esperados = set()
    dims = {}  # tamanho de cada miniatura, usado pela grade das "Minhas pastas"
    for p in pastas:
        for album in [p] + p["secoes"]:
            ok = [it for it in album["itens"] if gerar_versoes(it)]
            album["itens"] = ok
            for it in ok:
                esperados.update({it["mini"], it["tela"], it["zoom"]})
                it["dims"] = dims_mini(it["mini"])
                dims[album["url"] + "/" + it["stem"]] = list(it["dims"])
    marca.parent.mkdir(parents=True, exist_ok=True)
    marca.write_text(ajustes)
    for pasta in ("mini", "tela", "zoom"):
        for f in (SITE / pasta).rglob("*.jpg") if (SITE / pasta).exists() else []:
            if f not in esperados:
                f.unlink()

    for p in pastas:
        p["secoes"] = [s for s in p["secoes"] if s["itens"]]
        for s in p["secoes"]:
            s["capa"], s["total"] = s["itens"][0], len(s["itens"])
        todos = p["itens"] + [i for s in p["secoes"] for i in s["itens"]]
        p["capa"] = todos[0] if todos else None
        p["total"] = len(todos)
    pastas = [p for p in pastas if p["total"]]

    for d in ("p", "v", "z"):
        shutil.rmtree(SITE / d, ignore_errors=True)

    inicio = SITE / "index.html"
    for p in pastas:
        def topo_pasta(pag):
            return f'<div class="topo"><a href="{link_pagina(pag, inicio)}">‹ Pastas</a></div>'

        def secoes_html(pag, p=p):
            if not p["secoes"]:
                return ""
            return bloco_pastas(pag, p["secoes"], lambda s: link_grade(pag, s, 1))

        paginar(p, p["nome"], topo_pasta, secoes_html)
        paginas_fotos(p, p["nome"])

        for s in p["secoes"]:
            def topo_secao(pag, p=p):
                return (f'<div class="topo"><a href="{link_pagina(pag, inicio)}">‹ Pastas</a>'
                        f'<a href="{link_grade(pag, p, 1)}">‹ {esc(p["nome"])}</a></div>')
            titulo = f'{p["nome"]} › {s["nome"]}'
            paginar(s, titulo, topo_secao)
            paginas_fotos(s, titulo)

    ultima = RAIZ / "dados" / "ultima-atualizacao.txt"
    quando = ultima.read_text(encoding="utf-8").splitlines()[0] if ultima.exists() else ""
    lista = (bloco_pastas(inicio, pastas, lambda p: link_grade(inicio, p, 1))
             if pastas else '<p class="vazio">Nenhuma pasta ainda. Rode a atualização.</p>')
    corpo = (
        # Pra todo mundo: "Pinterest" (estas cópias) e "Minhas pastas". Pra conta autorizada, o Cloudflare
        # troca o bloco marcado por "Pinterest" (ao vivo) + "Pastas livros" (estas cópias).
        '<div class="abas"><!--pin2k-abas--><a class="ativa" href="./">Pinterest</a><!--/pin2k-abas-->'
        '<a href="/minhas/">Minhas pastas</a></div>'
        + lista
        + '<form method="post" action="/atualizar" class="nav"><button type="submit">Buscar pins novos</button></form>'
        + (f'<p class="info">Última atualização: {esc(quando)}</p>' if quando else "")
    )
    escrever(inicio, pagina_html("pin2k", corpo))

    escrever(SITE / "dims.json", json.dumps(dims, separators=(",", ":")))

    # Diz ao Cloudflare quais endereços passam pelo login (o resto é servido direto, mais rápido).
    rotas = {"version": 1, "include": ["/", "/p/*", "/v/*", "/minhas", "/minhas/*", "/entrar", "/criar-conta", "/sair", "/atualizar",
                         "/pin", "/pin/*", "/pinterest/*"],
             "exclude": []}
    escrever(SITE / "_routes.json", json.dumps(rotas, indent=2))

    total = sum(p["total"] for p in pastas)
    print(f"Site gerado: {len(pastas)} pasta(s), {total} foto(s).")


if __name__ == "__main__":
    sys.exit(main())
