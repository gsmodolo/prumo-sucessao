"""Gera os SVGs da marca Prumo a partir de uma geometria única.

Símbolo: grade de 32 (a mesma do app). Nome: desenhado com traço de 15 sobre altura de maiúscula 100.
"""
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

PETROLEO_PROFUNDO = "#0d2e37"
LARANJA = "#e08a4c"
PAPEL = "#ffffff"


def simbolo(cor, laranja=LARANJA, fio=True):
    # Grade de 32. Fio fino e longo; tampa estreita (pescoço); corpo reto de ombro arredondado; sulco usinado;
    # cone até a ponta no eixo x=16. O sulco é o que separa o prumo de uma ponta de lápis.
    return (
        (f'<path d="M16 0.6V9" stroke="{cor}" stroke-width="1.5" stroke-linecap="round" fill="none"/>' if fio else '')
        +
        f'<rect x="13.6" y="8.4" width="4.8" height="2.7" rx="0.6" fill="{cor}"/>'
                f'<path d="M10 13.1Q10 11.6 11.5 11.6H20.5Q22 11.6 22 13.1V18.2H10Z" fill="{laranja}"/>'
        f'<path d="M10 19.2H22L16 30.6Z" fill="{laranja}"/>'
    )


# Nome "Prumo": traço 15, altura de maiúscula 100 (y 0 a 100), altura x 72 (y 28 a 100).
T = 14
LETRAS = [
    (0, "M7 100V7H33A24.5 24.5 0 0 1 33 56H7"),  # P
    (75, "M7 100V28M7 64C7 44 16 35 37 35"),  # r
    (118, "M7 28V75A21 21 0 0 0 49 75M49 28V100"),  # u
    (184, "M7 28V100M7 53A17.5 17.5 0 0 1 42 53V100M42 53A17.5 17.5 0 0 1 77 53V100"),  # m
    (276, None),  # o
]
LARGURA_NOME = 342.5


def nome(cor):
    partes = []
    for dx, d in LETRAS[:-1]:  # o vem como elipse
        partes.append(f'<path transform="translate({dx} 0)" d="{d}"/>')
    # o: elipse de traço, centro (341, 64), raio de centro 28.5 x 28.5 + 0,5 de compensação ótica.
    partes.append('<ellipse cx="309" cy="64" rx="26.5" ry="29"/>')
    return (
        f'<g fill="none" stroke="{cor}" stroke-width="{T}" stroke-linecap="butt" stroke-linejoin="miter">'
        + "".join(partes)
        + "</g>"
    )


def svg(w, h, corpo, fundo=None, vb=None):
    vb = vb or f"0 0 {w} {h}"
    bg = f'<rect x="-5000" y="-5000" width="10000" height="10000" fill="{fundo}"/>' if fundo else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="{h}" role="img" aria-label="Prumo">'
        f"<title>Prumo</title>{bg}{corpo}</svg>\n"
    )


# Escala do símbolo no conjunto horizontal: a tampa (y 8) fica na linha das maiúsculas (y 0)
# e a ponta (y 31) desce até y 118, como um descendente.
S = 112 / (30.6 - 8.4)
SIMB_X = 0


def horizontal(cor_tinta, fundo=None, margem=40):
    # símbolo ocupa x 8.5..23.5 da grade -> largura 15*S
    larg_simb = 12 * S
    gap = 30
    g_simb = f'<g transform="translate({-10 * S} {-8.4 * S}) scale({S})">{simbolo(cor_tinta)}</g>'
    g_nome = f'<g transform="translate({larg_simb + gap} 0)">{nome(cor_tinta)}</g>'
    topo = (0.6 - 8.4) * S - 4  # topo do fio
    base = 112
    w = larg_simb + gap + LARGURA_NOME
    vb = f"{-margem} {topo - margem} {w + 2 * margem} {base - topo + 2 * margem}"
    W = w + 2 * margem
    H = base - topo + 2 * margem
    return svg(round(W), round(H), g_simb + g_nome, fundo, vb)


def empilhado(cor_tinta, fundo=None, margem=40):
    s = 5.0
    larg_simb = 12 * s
    alt_simb = 30.6 * s
    gap = 34
    escala_nome = 0.62
    larg_nome = LARGURA_NOME * escala_nome
    w = max(larg_simb, larg_nome)
    g_simb = f'<g transform="translate({(w - larg_simb) / 2 - 10 * s} 0) scale({s})">{simbolo(cor_tinta)}</g>'
    g_nome = f'<g transform="translate({(w - larg_nome) / 2} {alt_simb + gap}) scale({escala_nome})">{nome(cor_tinta)}</g>'
    h = alt_simb + gap + 100 * escala_nome
    vb = f"{-margem} {-margem} {w + 2 * margem} {h + 2 * margem}"
    return svg(round(w + 2 * margem), round(h + 2 * margem), g_simb + g_nome, fundo, vb)


def avatar(tam=512):
    # prumo centrado em quadrado petróleo; o peso fica um pouco abaixo do centro ótico.
    s = tam * 0.64 / 30
    x = tam / 2 - 16 * s
    y = tam / 2 - 15.6 * s
    corpo = f'<g transform="translate({x} {y}) scale({s})">{simbolo(PAPEL)}</g>'
    return svg(tam, tam, corpo, PETROLEO_PROFUNDO)


def simbolo_solto(cor):
    return svg(192, 320, simbolo(cor), None, "6.4 0 19.2 32")


def favicon():
    # 32 px: fio mais grosso para não sumir na aba; sulco de 1 px.
    corpo = (
        f'<rect width="32" height="32" rx="6" fill="{PETROLEO_PROFUNDO}"/>'
        '<g transform="translate(2.4 2.2) scale(.85)">'
        f'<path d="M16 1V9" stroke="{PAPEL}" stroke-width="2.6" stroke-linecap="round" fill="none"/>'
        f'<rect x="13.3" y="8.2" width="5.4" height="3.1" rx="0.6" fill="{PAPEL}"/>'
        f'<path d="M9.6 13.1Q9.6 11.6 11.1 11.6H20.9Q22.4 11.6 22.4 13.1V18H9.6Z" fill="{LARANJA}"/>'
        f'<path d="M9.6 19.2H22.4L16 30.8Z" fill="{LARANJA}"/>'
        "</g>"
    )
    return svg(32, 32, corpo)


def logo_16x9(w=1920, h=1080):
    # Logo do time na plataforma do Hacklab (16:9): a horizontal centrada no petróleo, com folga para recorte.
    larg_simb = 12 * S
    gap = 30
    largura = larg_simb + gap + LARGURA_NOME
    topo, base = (0.6 - 8.4) * S - 4, 112
    k = w * 0.56 / largura
    x = (w - largura * k) / 2
    y = (h - (base - topo) * k) / 2 - topo * k
    g_simb = f'<g transform="translate({-10 * S} {-8.4 * S}) scale({S})">{simbolo(PAPEL)}</g>'
    g_nome = f'<g transform="translate({larg_simb + gap} 0)">{nome(PAPEL)}</g>'
    corpo = f'<g transform="translate({x} {y}) scale({k})">{g_simb}{g_nome}</g>'
    return svg(w, h, corpo, PETROLEO_PROFUNDO)


def capa(w=1600, h=900):
    # Capa da página do projeto: petróleo, fio vertical que atravessa a peça e para no ponto que importa.
    s = 0.62
    corpo = []
    corpo.append(f'<rect width="{w}" height="{h}" fill="{PETROLEO_PROFUNDO}"/>')
    # régua discreta: grade de 6 meses como filetes
    for i in range(1, 12):
        x = 120 + i * 113
        corpo.append(f'<line x1="{x}" y1="{h - 150}" x2="{x}" y2="{h - 132}" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>')
    corpo.append(f'<line x1="120" y1="{h - 132}" x2="{w - 120}" y2="{h - 132}" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>')
    # fio que desce do topo até o peso
    fx = 120 + 9 * 113  # cai sobre uma marca da régua
    sp = 7.0
    corpo.append(f'<line x1="{fx}" y1="0" x2="{fx}" y2="{h - 132 - 30.6 * sp + 8.6 * sp}" stroke="#ffffff" stroke-width="3"/>')
    py = h - 132 - 30.6 * sp  # ponta encosta na régua
    corpo.append(
        f'<g transform="translate({fx - 16 * sp} {py}) scale({sp})">'
        f'{simbolo(PAPEL, fio=False)}</g>'
    )
    # nome e assinatura
    corpo.append(f'<g transform="translate(120 250) scale(0.95)">{nome(PAPEL)}</g>')
    fonte = 'font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"'
    corpo.append(f'<text x="120" y="430" {fonte} font-size="46" font-weight="400" fill="#ffffff">A vida mudou. O plano, não.</text>')
    corpo.append(
        f'<text x="120" y="492" {fonte} font-size="25" fill="#ffffff" fill-opacity="0.72">'
        "Ensaio da herança e cartório digital para o assessor de investimentos.</text>"
    )
    return svg(w, h, "".join(corpo))


arquivos = {
    "prumo-simbolo.svg": simbolo_solto(PETROLEO_PROFUNDO),
    "prumo-simbolo-escuro.svg": simbolo_solto(PAPEL),
    "prumo-horizontal-claro.svg": horizontal(PETROLEO_PROFUNDO),
    "prumo-horizontal-escuro.svg": horizontal(PAPEL, PETROLEO_PROFUNDO),
    "prumo-horizontal-branco.svg": horizontal(PAPEL),  # sem fundo, para o README no tema escuro
    "prumo-favicon.svg": favicon(),
    "prumo-empilhado-claro.svg": empilhado(PETROLEO_PROFUNDO),
    "prumo-empilhado-escuro.svg": empilhado(PAPEL, PETROLEO_PROFUNDO),
    "prumo-avatar.svg": avatar(),
    "prumo-logo-time-16x9.svg": logo_16x9(),
    "prumo-capa.svg": capa(),
}
for n, c in arquivos.items():
    (OUT / n).write_text(c, encoding="utf-8")
    print(n)
