#!/usr/bin/env python3
"""Prepara e confere a cópia pública do site para o GitHub Pages."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

from privacidade import (
    CHAVES_PRIVADAS,
    coletar_nomes_completos,
    encontrar_nomes_no_texto,
    verificar_arquivo,
)


RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "dist"


ARQUIVOS_RAIZ = (
    "index.html",
    "ministros.html",
    "agenda.html",
    "formacao.html",
    "documentos.html",
    "tokens.css",
    "base.css",
    "style.css",
    "inicio.css",
    "ministros.css",
    "agenda.css",
    "formacao.css",
    "documentos.css",
    "tema.js",
    "comum.js",
    "radio-config.js",
    "music-player.js",
    "inicio.js",
    "ministros.js",
    "agenda.js",
    "formacao.js",
    "dados.json",
    "passagens_biblicas_eucaristia.json",
    "mesce_logo.svg",
    "mesce_logo_cabecalho.svg",
    "robots.txt",
    "sitemap.xml",
)


def possui_chaves_privadas(valor: Any) -> bool:
    if isinstance(valor, dict):
        return any(
            chave in CHAVES_PRIVADAS
            or possui_chaves_privadas(item)
            for chave, item in valor.items()
        )

    if isinstance(valor, list):
        return any(
            possui_chaves_privadas(item)
            for item in valor
        )

    return False


def remover_chaves_privadas(valor: Any) -> Any:
    if isinstance(valor, dict):
        return {
            chave: remover_chaves_privadas(item)
            for chave, item in valor.items()
            if chave not in CHAVES_PRIVADAS
        }

    if isinstance(valor, list):
        return [
            remover_chaves_privadas(item)
            for item in valor
        ]

    return valor


def copiar_arquivo(relativo: str) -> None:
    origem = RAIZ / relativo

    if not origem.is_file():
        raise FileNotFoundError(
            f"Arquivo necessário para publicação ausente: {origem}"
        )

    destino = DESTINO / relativo
    destino.parent.mkdir(parents=True, exist_ok=True)

    shutil.copy2(origem, destino)


def copiar_json_sanitizado(
    relativo: str,
    nomes_privados: set[str],
) -> None:
    origem = RAIZ / relativo

    if not origem.is_file():
        raise FileNotFoundError(
            f"Arquivo necessário para publicação ausente: {origem}"
        )

    dados = json.loads(
        origem.read_text(encoding="utf-8")
    )

    if possui_chaves_privadas(dados):
        raise ValueError(
            f"{relativo} contém campos privados. "
            "Use os arquivos públicos sanitizados."
        )

    publico = remover_chaves_privadas(dados)

    if relativo == "dados.json" and isinstance(publico, dict):
        publico.pop("relatorio", None)

    serializado = (
        json.dumps(publico, ensure_ascii=False, indent=2) + "\n"
    )

    vazamentos = encontrar_nomes_no_texto(
        serializado,
        nomes_privados,
    )

    if vazamentos:
        raise ValueError(
            f"Possível nome completo encontrado em {relativo}. "
            "Publicação cancelada."
        )

    destino = DESTINO / relativo
    destino.parent.mkdir(parents=True, exist_ok=True)

    destino.write_text(
        serializado,
        encoding="utf-8",
    )


def copiar_diretorio(relativo: str) -> None:
    origem = RAIZ / relativo

    if not origem.is_dir():
        raise FileNotFoundError(
            f"Diretório necessário para publicação ausente: {origem}"
        )

    shutil.copytree(
        origem,
        DESTINO / relativo,
    )


def verificar_artefato(nomes_privados: set[str]) -> int:
    arquivos_verificados = 0

    for caminho in DESTINO.rglob("*"):
        if not caminho.is_file():
            continue

        arquivos_verificados += 1

        vazamentos = verificar_arquivo(
            caminho,
            DESTINO,
            nomes_privados,
        )

        if vazamentos:
            raise ValueError(
                "Possível nome completo encontrado no artefato público: "
                f"{caminho.relative_to(DESTINO)}. "
                "Publicação cancelada."
            )

    return arquivos_verificados


def main() -> int:
    fontes_privadas = (
        RAIZ / "dados.local-privado.json",
        RAIZ / "agenda" / "agenda.local-privado.json",
    )

    nomes_privados: set[str] = set()
    fontes_encontradas = 0

    for caminho in fontes_privadas:
        if not caminho.is_file():
            continue

        dados = json.loads(
            caminho.read_text(encoding="utf-8")
        )

        coletar_nomes_completos(
            dados,
            nomes_privados,
        )

        fontes_encontradas += 1

    if fontes_encontradas == 0:
        print(
            "AVISO: fontes privadas locais ausentes. "
            "A comparação com nomes completos não estará disponível."
        )

    if DESTINO.exists():
        if DESTINO.is_symlink():
            raise ValueError(
                f"Destino de build não pode ser link simbólico: {DESTINO}"
            )

        shutil.rmtree(DESTINO)

    DESTINO.mkdir(parents=True)

    for relativo in ARQUIVOS_RAIZ:
        if relativo.endswith(".json"):
            copiar_json_sanitizado(
                relativo,
                nomes_privados,
            )
        else:
            copiar_arquivo(relativo)

    copiar_json_sanitizado(
        "agenda/agenda.json",
        nomes_privados,
    )

    copiar_diretorio("lecionario")
    copiar_diretorio("img_min/perfis")
    copiar_diretorio("img_min/miniaturas")

    total = verificar_artefato(nomes_privados)

    print(f"Site público preparado em: {DESTINO}")
    print(f"Arquivos verificados: {total}")
    print(f"Candidatos a nomes completos: {len(nomes_privados)}")

    if shutil.which("exiftool"):
        print("Metadados das imagens: verificados com ExifTool.")
    else:
        print(
            "AVISO: ExifTool não encontrado; "
            "metadados binários de imagens não foram examinados."
        )

    print("Verificação do artefato concluída.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
