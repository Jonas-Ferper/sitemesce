#!/usr/bin/env python3
"""Gera os JSON públicos a partir das fontes locais privadas."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from privacidade import (
    coletar_nomes_completos,
    encontrar_nomes_no_texto,
    normalizar_texto,
)


RAIZ = Path(__file__).resolve().parent.parent

CHAVES_PRIVADAS = {"nome_completo", "nomeCompleto"}

FONTES = (
    (
        RAIZ / "dados.local-privado.json",
        RAIZ / "dados.json",
        True,
    ),
    (
        RAIZ / "agenda" / "agenda.local-privado.json",
        RAIZ / "agenda" / "agenda.json",
        False,
    ),
)


def remover_campos_privados(valor: Any) -> Any:
    if isinstance(valor, dict):
        return {
            chave: remover_campos_privados(item)
            for chave, item in valor.items()
            if chave not in CHAVES_PRIVADAS
        }

    if isinstance(valor, list):
        return [remover_campos_privados(item) for item in valor]

    return valor


def verificar_json_publico(
    serializado: str,
    nomes_privados: set[str],
    destino: Path,
) -> None:
    vazamentos = encontrar_nomes_no_texto(
        serializado,
        nomes_privados,
    )

    if vazamentos:
        raise ValueError(
            f"Possível nome completo encontrado em {destino.name}. "
            "Nenhum JSON público foi atualizado."
        )


def main() -> int:
    carregados = []

    for origem, _, _ in FONTES:
        if not origem.is_file():
            raise FileNotFoundError(
                f"Fonte local privada ausente: {origem}. "
                "Os JSON públicos não foram alterados."
            )

        carregados.append(
            json.loads(origem.read_text(encoding="utf-8"))
        )

    nomes_privados: set[str] = set()

    for dados in carregados:
        coletar_nomes_completos(dados, nomes_privados)

    resultados: list[tuple[Path, str]] = []

    for dados, (_, destino, descartar_relatorio) in zip(
        carregados,
        FONTES,
    ):
        publico = remover_campos_privados(dados)

        if descartar_relatorio and isinstance(publico, dict):
            publico.pop("relatorio", None)

        serializado = (
            json.dumps(publico, ensure_ascii=False, indent=2) + "\n"
        )

        verificar_json_publico(
            serializado,
            nomes_privados,
            destino,
        )

        resultados.append((destino, serializado))

    temporarios: list[tuple[Path, Path]] = []

    try:
        for destino, serializado in resultados:
            destino.parent.mkdir(parents=True, exist_ok=True)

            temporario = destino.with_suffix(
                destino.suffix + ".tmp"
            )

            temporario.write_text(
                serializado,
                encoding="utf-8",
            )

            temporarios.append((temporario, destino))

        for temporario, destino in temporarios:
            temporario.replace(destino)

    finally:
        for temporario, _ in temporarios:
            temporario.unlink(missing_ok=True)

    print("JSON públicos atualizados.")
    print(
        f"Candidatos a nomes completos verificados: "
        f"{len(nomes_privados)}"
    )
    print("Nenhuma correspondência foi encontrada nos JSON públicos.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
