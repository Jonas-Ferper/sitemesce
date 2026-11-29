#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Gera os derivados leves (WebP) das fotografias de dados.json.

O campo "imagem" de dados.json aponta para o perfil em
img_min/perfis/, que é o arquivo de maior resolução publicado.
Este script mantém duas famílias:

    img_min/miniaturas/  → 256 × 256, recorte quadrado, para cartões;
    img_min/perfis/      → até 1024 × 1632, para o carrossel e o modal.

As miniaturas recebem um recorte quadrado para manter o rosto em evidência.
Os perfis preservam a foto vertical inteira e são reduzidos proporcionalmente.

As miniaturas já existentes são ignoradas. Os perfis só são regerados quando
a fonte é um PNG original em img_min/ministros/; se os originais não estiverem
disponíveis, o próprio perfil WebP serve de fonte para as miniaturas e não é
recomprimido.

Uso:
    python3 gerar_miniaturas.py

Requisito:
    Pillow (python-pillow)
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageOps

# A raiz do site é o pai desta pasta (scripts/).
RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "dados.json"
PASTA_ORIGEM = RAIZ / "img_min"

# Famílias de derivados que podem aparecer logo depois de img_min/.
# ("ministros", no formato antigo, é a pasta do álbum, não uma família.)
FAMILIAS = ("miniaturas", "retratos", "perfis")

TAMANHO_MINIATURA = 256
LARGURA_MAX_PERFIL = 1024
ALTURA_MAX_PERFIL = 1632
QUALIDADE_WEBP = 82
ENQUADRAMENTO_VERTICAL = 0.18


def recorte_quadrado(imagem: Image.Image) -> Image.Image:
    """Recorta o quadrado central com o mesmo foco vertical do CSS."""
    lado = min(imagem.width, imagem.height)
    esquerda = (imagem.width - lado) // 2
    topo = int((imagem.height - lado) * ENQUADRAMENTO_VERTICAL)
    topo = max(0, min(topo, imagem.height - lado))
    return imagem.crop((esquerda, topo, esquerda + lado, topo + lado))


def relativo_ao_album(caminho: str) -> Path | None:
    """Normaliza o caminho de dados.json para algo como ministros/nome.webp.

    Aceita o formato atual (img_min/perfis/ministros/nome.webp) e o antigo
    (img_min/ministros/nome.png), descartando a pasta da família.
    """
    partes = Path(caminho).parts
    if len(partes) < 2 or partes[0] != "img_min":
        return None
    resto = partes[1:]
    if resto and resto[0] in FAMILIAS:
        resto = resto[1:]
    if not resto:
        return None
    relativo = Path(*resto)
    if relativo.parts[0] != "ministros":
        relativo = Path("ministros") / relativo
    return relativo


def fonte(relativo: Path) -> Path | None:
    """Prefere o PNG original; sem ele, usa o perfil WebP já publicado."""
    candidatos = (
        PASTA_ORIGEM / "ministros" / relativo.with_suffix(".png"),
        PASTA_ORIGEM / "perfis" / relativo.with_suffix(".webp"),
    )
    for candidato in candidatos:
        if candidato.exists():
            return candidato
    return None


def destino(relativo: Path, pasta: str) -> Path:
    return PASTA_ORIGEM / pasta / relativo.with_suffix(".webp")


def gravar(imagem: Image.Image, saida: Path) -> None:
    saida.parent.mkdir(parents=True, exist_ok=True)
    imagem.save(saida, "WEBP", quality=QUALIDADE_WEBP, method=4)


def main() -> int:
    if not DADOS.exists():
        print(f"Arquivo não encontrado: {DADOS}")
        return 1

    dados = json.loads(DADOS.read_text(encoding="utf-8"))
    registros = dados.get("ministros", [])
    miniaturas = 0
    perfis = 0
    ignorados = 0

    for registro in registros:
        caminho = (registro.get("imagem") or "").strip()
        relativo = relativo_ao_album(caminho) if caminho else None
        if relativo is None:
            ignorados += 1
            continue

        origem = fonte(relativo)
        if origem is None:
            print(f"Foto ausente, ignorada: {caminho}")
            ignorados += 1
            continue

        origem_e_png = origem.suffix.lower() == ".png"
        alvo_miniatura = destino(relativo, "miniaturas")
        alvo_perfil = destino(relativo, "perfis")

        if alvo_miniatura.exists() and (alvo_perfil.exists() or not origem_e_png):
            ignorados += 1
            continue

        with Image.open(origem) as imagem:
            imagem = ImageOps.exif_transpose(imagem).convert("RGBA")

            if not alvo_miniatura.exists():
                miniatura = recorte_quadrado(imagem).resize(
                    (TAMANHO_MINIATURA, TAMANHO_MINIATURA),
                    Image.Resampling.LANCZOS,
                )
                gravar(miniatura, alvo_miniatura)
                miniaturas += 1

            if origem_e_png and origem != alvo_perfil:
                perfil = imagem.copy()
                perfil.thumbnail(
                    (LARGURA_MAX_PERFIL, ALTURA_MAX_PERFIL),
                    Image.Resampling.LANCZOS,
                )
                gravar(perfil, alvo_perfil)
                perfis += 1

    print(f"Miniaturas geradas: {miniaturas}")
    print(f"Perfis gerados:     {perfis}")
    print(f"Registros ignorados: {ignorados}")
    print(f"Miniaturas: {PASTA_ORIGEM / 'miniaturas'}")
    print(f"Perfis:     {PASTA_ORIGEM / 'perfis'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
