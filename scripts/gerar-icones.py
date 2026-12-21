"""Gera os ícones do RH Città a partir do logo do Città (só a ilustração, sem o texto).

Arte de origem: `citta-logo.webp` (1892x1892, fundo transparente) do repositório
adegacitta-ux/citta-portal, a mesma usada no favicon.ico e no apple-touch-icon.png do site.

Uso (Python 3 + Pillow):
    python3 scripts/gerar-icones.py /caminho/para/citta-portal/citta-logo.webp

Gera na raiz do repositório:
    favicon.ico                    16, 32 e 48 px, cantos arredondados
    icons/apple-touch-icon.png     180 px, fundo creme sólido (o iPhone pinta transparência de preto)
    icons/icon-192.png, -512.png   "any", fundo creme sólido
    icons/icon-maskable-*.png      "maskable", desenho dentro do círculo de 80% (zona segura)
Depois de gerar, troque o ?v= dos ícones no HTML, manifest e sw.js (e o SW_VERSION).
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

CREME = (247, 246, 242, 255)  # #F7F6F2, mesmo fundo do app e do ícone do site
RAIZ = Path(__file__).resolve().parent.parent

# Área da ilustração no logo de 1892 px: acima do texto "CITTÀ" (que começa em y=1192).
ARTE_TOPO, ARTE_BASE = 0, 1190
# O acento do "À" invade essa faixa no canto direito; é apagado.
ACENTO = (1450, 1070, 1892, 1192)
# No favicon (16/32/48 px) a ilustração inteira fica baixa demais; usa só taça, corações e
# framboesa (as folhas de fora são cortadas), que é quase quadrado.
CAIXA_FAVICON = (590, 0, 1640, 1892)


def recortar_arte(logo_path, caixa=None):
    logo = Image.open(logo_path).convert("RGBA")
    if logo.size != (1892, 1892):
        sys.exit(f"Esperava o logo 1892x1892, veio {logo.size}")
    arte = logo.crop((0, ARTE_TOPO, logo.width, ARTE_BASE))
    if caixa:  # apaga o que fica fora das colunas da caixa
        ImageDraw.Draw(arte).rectangle((0, 0, caixa[0] - 1, arte.height), fill=(0, 0, 0, 0))
        ImageDraw.Draw(arte).rectangle((caixa[2], 0, arte.width, arte.height), fill=(0, 0, 0, 0))
    ImageDraw.Draw(arte).rectangle(
        (ACENTO[0], ACENTO[1] - ARTE_TOPO, ACENTO[2], ACENTO[3] - ARTE_TOPO), fill=(0, 0, 0, 0)
    )
    return arte.crop(arte.getchannel("A").getbbox())


def raio_maximo(arte):
    """Maior distância (em px da arte) entre o centro da arte e um pixel visível."""
    alfa = arte.getchannel("A")
    cx, cy = arte.width / 2, arte.height / 2
    px = alfa.load()
    r = 0.0
    for y in range(0, arte.height, 2):
        for x in range(0, arte.width, 2):
            if px[x, y] > 16:
                r = max(r, math.hypot(x - cx, y - cy))
    return r


def compor(arte, lado, largura_arte=None, raio_arte=None, cantos=0, escala=4):
    """Desenha a arte centralizada num quadrado creme. Trabalha 4x maior e reduz no fim."""
    L = lado * escala
    if raio_arte is not None:  # cabe num círculo de raio raio_arte * lado
        fator = (raio_arte * L) / raio_maximo(arte)
    else:
        fator = (largura_arte * L) / arte.width
    a = arte.resize((round(arte.width * fator), round(arte.height * fator)), Image.LANCZOS)
    fundo = Image.new("RGBA", (L, L), CREME)
    fundo.alpha_composite(a, ((L - a.width) // 2, (L - a.height) // 2))
    if cantos:
        mascara = Image.new("L", (L, L), 0)
        ImageDraw.Draw(mascara).rounded_rectangle((0, 0, L - 1, L - 1), radius=cantos * L, fill=255)
        fundo.putalpha(mascara)
    return fundo.resize((lado, lado), Image.LANCZOS)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    arte = recortar_arte(sys.argv[1])
    icons = RAIZ / "icons"

    # Ícone comum e do iPhone: quadrado creme sólido, arte com ~8% de folga de cada lado.
    for lado, nome in ((180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")):
        compor(arte, lado, largura_arte=0.84).convert("RGB").save(icons / nome, optimize=True)

    # Maskable: todo o desenho dentro do círculo de 40% do lado (zona segura do Android, ~20% de margem).
    for lado in (192, 512):
        compor(arte, lado, raio_arte=0.40).convert("RGB").save(icons / f"icon-maskable-{lado}.png", optimize=True)

    # Favicon: recorte compacto e pouca folga para a taça ficar o maior possível na aba.
    compacta = recortar_arte(sys.argv[1], CAIXA_FAVICON)
    fator = 0.92 / max(compacta.width, compacta.height) * compacta.width
    tamanhos = [16, 32, 48]
    imgs = [compor(compacta, t, largura_arte=fator, cantos=0.18) for t in tamanhos]
    imgs[-1].save(RAIZ / "favicon.ico", sizes=[(t, t) for t in tamanhos], append_images=imgs[:-1])


if __name__ == "__main__":
    main()
