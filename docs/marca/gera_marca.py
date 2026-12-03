"""Gera os SVGs da marca Prumo a partir de uma geometria única.

Símbolo: grade de 32 (a mesma do app). Nome: contorno da Droid Serif Regular (Apache-2.0), altura de maiúscula 100.
"""
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

PETROLEO_PROFUNDO = "#2c2924"  # carvão (nome antigo mantido; era petróleo até 03/12)
LARANJA = "#b38b5d"  # bronze (nome antigo mantido; era laranja até 03/12)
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


# Nome "Prumo": contorno da Droid Serif Regular (Google, Apache-2.0), com a altura de maiúscula em 100 (y 0 a 100).
# O contorno já está aqui: gerar a marca não precisa da fonte, e o site não carrega fonte nenhuma.
NOME = (
    "M0 100V94.1H1.8Q4.2 94.1 6.3 93.8Q8.3 93.4 9.9 92.4Q11.5 91.3 12.4 89.3Q13.3 87.3 13.3 84.1V15.4Q13.3 12.3 12.3 10.4Q11.4 8.5 9.8 7.5Q8.3 6.5 6.2 6.2Q4.1 5.9 1.8 5.9H0V0H39.3Q48.2 0 54.7 2Q61.1 4 65.4 7.8Q69.6 11.6 71.7 17Q73.8 22.4 73.8 29.3Q73.8 35.5 71.9 41.2Q69.9 47 65.5 51.4Q61 55.8 53.8 58.4Q46.6 61.1 36.3 61.1H27.4V84.7Q27.4 87.8 28.4 89.7Q29.3 91.6 30.8 92.5Q32.4 93.5 34.5 93.8Q36.6 94.1 38.9 94.1H43.6V100ZM27.4 54.4H34.9Q41.2 54.4 45.8 53.1Q50.3 51.8 53.1 48.8Q56 45.8 57.4 41.1Q58.7 36.5 58.7 29.8Q58.7 23.9 57.5 19.6Q56.4 15.3 53.8 12.4Q51.2 9.5 47 8.1Q42.9 6.7 36.9 6.7H27.4ZM124.4 100H83.9V94.1H84.3Q86.7 94.1 88.8 93.8Q90.9 93.4 92.4 92.4Q94 91.3 94.9 89.3Q95.8 87.3 95.8 84.1V40.4Q95.8 37.3 94.9 35.4Q94 33.5 92.4 32.5Q90.8 31.5 88.7 31.1Q86.7 30.8 84.3 30.8H83.9V24.9H105.5L108.1 38.8H108.8Q110.2 35.6 111.6 32.9Q113.1 30.1 115.2 28Q117.2 25.9 120.3 24.7Q123.4 23.5 128 23.5Q135.7 23.5 139.4 26.2Q143.2 28.9 143.2 33.7Q143.2 35.9 142.4 37.8Q141.7 39.6 140.2 40.9Q138.6 42.3 136.1 43Q133.7 43.7 130.1 43.7Q130.1 37.9 128.5 35.3Q126.8 32.8 122.7 32.8Q120.1 32.8 118.1 34.2Q116 35.7 114.5 38.1Q112.9 40.6 111.9 43.7Q110.8 46.9 110.2 50.2Q109.5 53.5 109.2 56.8Q109 60.1 109 62.7V84.7Q109 87.8 109.9 89.7Q110.8 91.6 112.4 92.5Q114 93.5 116 93.8Q118.1 94.1 120.5 94.1H124.4ZM219.1 84.7Q219.1 87.8 220 89.7Q220.9 91.6 222.5 92.5Q224.1 93.5 226.2 93.8Q228.2 94.1 230.6 94.1H231V100H208.8L206.9 88.6H206.2Q204.1 92.6 201.5 95.1Q199 97.5 196.1 98.9Q193.2 100.3 190.1 100.9Q186.9 101.4 183.5 101.4Q178 101.4 173.7 99.8Q169.4 98.2 166.4 94.9Q163.5 91.5 161.9 86.3Q160.4 81.1 160.4 73.9V40.4Q160.4 37.3 159.5 35.4Q158.5 33.5 157 32.5Q155.4 31.5 153.3 31.1Q151.2 30.8 148.9 30.8H148.5V24.9H173.6V73.3Q173.6 77.8 174.3 81.4Q175 85 176.7 87.4Q178.4 89.9 181.2 91.1Q184.1 92.4 188.3 92.4Q193 92.4 196.3 90.8Q199.6 89.1 201.7 86.1Q203.9 83.2 204.9 79Q206 74.8 206 69.8V40.9Q206 37.6 205 35.6Q204.1 33.6 202.6 32.5Q201 31.5 198.9 31.1Q196.9 30.8 194.5 30.8H194V24.9H219.1ZM275.8 94.1V100H238.1V94.1H239.9Q242.3 94.1 244.3 93.8Q246.3 93.4 247.7 92.4Q249.2 91.3 250 89.3Q250.8 87.3 250.8 84.1V40.4Q250.8 37.3 249.9 35.4Q249.1 33.5 247.7 32.5Q246.2 31.5 244.3 31.1Q242.3 30.8 239.9 30.8H239.5V24.9H261.5L263.3 36.3H264Q266.1 32.4 268.5 29.9Q270.8 27.4 273.4 26Q276.1 24.6 279 24Q281.9 23.5 285.2 23.5Q288.6 23.5 291.7 24.2Q294.7 24.9 297.4 26.4Q300 27.9 302.1 30.3Q304.2 32.8 305.5 36.3H306.6Q308.8 32.4 311.2 29.9Q313.7 27.4 316.5 26Q319.2 24.6 322.3 24Q325.3 23.5 328.6 23.5Q333.9 23.5 338.2 25.1Q342.4 26.7 345.3 30.1Q348.3 33.4 349.9 38.6Q351.4 43.8 351.4 51V84.1Q351.4 87.3 352.3 89.3Q353.1 91.3 354.5 92.4Q356 93.4 357.9 93.8Q359.9 94.1 362.2 94.1H362.7V100H338.3V51.6Q338.3 47.1 337.5 43.5Q336.7 39.9 335 37.5Q333.2 35 330.4 33.8Q327.6 32.5 323.6 32.5Q319.2 32.5 316.2 34.2Q313.3 35.8 311.4 38.7Q309.6 41.6 308.8 45.3Q308 49.1 308 53.4V84.1Q308 87.3 308.8 89.3Q309.6 91.3 311.1 92.4Q312.5 93.4 314.5 93.8Q316.5 94.1 318.8 94.1H319.2V100H294.9V51.6Q294.9 47.1 294.1 43.5Q293.3 39.9 291.6 37.5Q289.8 35 287 33.8Q284.2 32.5 280.2 32.5Q275.6 32.5 272.5 34.3Q269.4 36.2 267.4 39.3Q265.5 42.5 264.7 46.6Q263.9 50.7 263.9 55.2V84.7Q263.9 87.8 264.8 89.7Q265.7 91.6 267.3 92.5Q268.9 93.5 271 93.8Q273.1 94.1 275.4 94.1ZM439.7 62.3Q439.7 82.1 431.3 91.7Q422.9 101.4 406.8 101.4Q399.2 101.4 393.2 99Q387.1 96.6 382.9 91.7Q378.7 86.9 376.5 79.5Q374.3 72.2 374.3 62.3Q374.3 42.7 382.6 33.1Q390.9 23.5 407.2 23.5Q414.8 23.5 420.8 25.9Q426.8 28.2 431 33.1Q435.2 37.9 437.4 45.2Q439.7 52.5 439.7 62.3ZM387.8 62.3Q387.8 70.1 388.9 76.1Q389.9 82 392.2 86Q394.5 90 398.1 92.1Q401.8 94.1 407 94.1Q412.3 94.1 415.9 92.1Q419.6 90 421.8 86Q424.1 82 425.1 76.1Q426.1 70.1 426.1 62.3Q426.1 54.5 425 48.6Q424 42.7 421.8 38.8Q419.5 34.9 415.8 32.9Q412.2 30.9 406.9 30.9Q401.6 30.9 398 32.9Q394.4 34.9 392.1 38.8Q389.9 42.7 388.9 48.6Q387.8 54.5 387.8 62.3Z"
)
LARGURA_NOME = 440


def nome(cor):
    return f'<path d="{NOME}" fill="{cor}"/>'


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
