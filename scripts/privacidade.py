#!/usr/bin/env python3
"""Funções compartilhadas para proteção de dados pessoais na publicação."""

from __future__ import annotations

import re
import shutil
import subprocess
import unicodedata
from pathlib import Path
from typing import Any


CHAVES_PRIVADAS = {"nome_completo", "nomeCompleto"}

EXTENSOES_IMAGEM = {
    ".webp",
    ".jpg",
    ".jpeg",
    ".png",
    ".tif",
    ".tiff",
    ".gif",
}


def normalizar_texto(valor: str) -> str:
    """Normaliza texto para comparação sem diferenças de acentos e caixa."""
    texto = unicodedata.normalize("NFKD", valor.casefold())
    texto = "".join(
        caractere
        for caractere in texto
        if not unicodedata.combining(caractere)
    )
    texto = re.sub(r"[^\w]+", " ", texto, flags=re.UNICODE)
    texto = texto.replace("_", " ")
    return " ".join(texto.split())


def normalizar_nome_completo(valor: Any) -> str | None:
    """Retorna um candidato normalizado ou None se não parecer nome completo."""
    if not isinstance(valor, str):
        return None

    original = valor.strip()

    if not original:
        return None

    # Impede que caminhos, URLs e referências a arquivos sejam tratados como nomes.
    if "/" in original or "\\" in original or "://" in original:
        return None

    if re.search(
        r"\.(json|html?|css|js|py|xml|svg|webp|jpe?g|png|pdf)$",
        original,
        flags=re.IGNORECASE,
    ):
        return None

    normalizado = normalizar_texto(original)
    palavras = re.findall(r"[^\W_]+", normalizado, flags=re.UNICODE)

    # Um nome completo precisa conter pelo menos duas palavras.
    if len(palavras) < 2:
        return None

    return " ".join(palavras)


def coletar_nomes_completos(valor: Any, nomes: set[str]) -> None:
    """Extrai candidatos exclusivamente dos campos privados."""
    if isinstance(valor, dict):
        for chave, item in valor.items():
            if chave in CHAVES_PRIVADAS:
                candidato = normalizar_nome_completo(item)
                if candidato:
                    nomes.add(candidato)

            coletar_nomes_completos(item, nomes)

    elif isinstance(valor, list):
        for item in valor:
            coletar_nomes_completos(item, nomes)


def encontrar_nomes_no_texto(
    texto: str,
    nomes_privados: set[str],
) -> list[str]:
    """Procura nomes completos como sequências de palavras delimitadas."""
    if not texto or not nomes_privados:
        return []

    texto_normalizado = f" {normalizar_texto(texto)} "
    encontrados = []

    for nome in nomes_privados:
        nome_delimitado = f" {nome} "
        if nome_delimitado in texto_normalizado:
            encontrados.append(nome)

    return encontrados


def obter_metadados_imagem(caminho: Path) -> str:
    """Obtém metadados de imagem pelo ExifTool, se disponível."""
    if caminho.suffix.lower() not in EXTENSOES_IMAGEM:
        return ""

    executavel = shutil.which("exiftool")
    if not executavel:
        return ""

    resultado = subprocess.run(
        [executavel, "-a", "-G1", "-s", str(caminho)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )

    if resultado.returncode != 0:
        raise RuntimeError(
            f"Não foi possível verificar os metadados de {caminho}"
        )

    return resultado.stdout


def verificar_arquivo(
    caminho: Path,
    raiz: Path,
    nomes_privados: set[str],
) -> list[str]:
    """Verifica conteúdo, caminho e metadados de um arquivo."""
    relativo = caminho.relative_to(raiz).as_posix()

    conteudo = caminho.read_bytes()
    texto = conteudo.decode("utf-8-sig", errors="ignore")

    metadados = obter_metadados_imagem(caminho)

    material = "\n".join((relativo, texto, metadados))

    return encontrar_nomes_no_texto(material, nomes_privados)
