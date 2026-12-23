"""Gera favicon e ícones do app (PWA) a partir da logo da A3M.
Uso: python3 scripts/gerar_icones.py caminho/da/logo.png [cor_fundo]
"""
import sys
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGBA')
fundo = sys.argv[2] if len(sys.argv) > 2 else '#0A2516'
bbox = src.getbbox()
if bbox: src = src.crop(bbox)

def icone(lado, margem):
    tela = Image.new('RGBA', (lado, lado), fundo)
    area = int(lado * (1 - 2 * margem))
    img = src.copy(); img.thumbnail((area, area), Image.LANCZOS)
    tela.alpha_composite(img, ((lado - img.width) // 2, (lado - img.height) // 2))
    return tela.convert('RGB')

for lado in (192, 512):
    icone(lado, 0.12).save(f'public/icones/icone-{lado}.png')
icone(512, 0.22).save('public/icones/icone-maskable-512.png')   # área segura do Android
icone(180, 0.12).save('app/apple-icon.png')                      # iPhone
icone(512, 0.08).save('app/icon.png')                            # aba do navegador
icone(48, 0.06).save('app/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('ícones gerados')
