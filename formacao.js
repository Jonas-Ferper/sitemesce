"use strict";

/*
 * Formação MESCE — leitura longa.
 *  - progresso de leitura na barra superior e no índice;
 *  - índice com a seção atual destacada e acompanhamento automático;
 *  - capítulos numerados, índice local e navegação anterior/próximo;
 *  - barra de leitura fixa e gaveta de índice no celular;
 *  - tamanho do texto persistido no navegador;
 *  - impressão do guia.
 *
 * Todo o conteúdo permanece visível e navegável sem este arquivo.
 */

let iniciadoFormacao = false;
let controladorFormacao = null;

function iniciarFormacao() {
  if (iniciadoFormacao) return;
  iniciadoFormacao = true;
  controladorFormacao = new AbortController();
  const { signal } = controladorFormacao;

  const raiz = document.documentElement;
  const barra = document.getElementById("guia-progresso-barra");
  const textosProgresso = [
    document.getElementById("guia-progresso-texto"),
    document.getElementById("guia-progresso-texto-movel"),
  ].filter((el) => el !== null);
  const statusTamanho = document.getElementById("guia-tamanho-status");
  const cabecalho = document.querySelector(".cabecalho");
  const barraGuia = document.querySelector(".guia-barra");
  const lateral = document.querySelector(".guia-lateral");
  const capitulos = Array.from(document.querySelectorAll(".guia-texto > .chapter"));

  /* ---------- Utilidades ---------- */

  function textoLimpo(elemento) {
    if (!elemento) return "";
    const copia = elemento.cloneNode(true);
    copia
      .querySelectorAll(".part-num, .guia-indice__num, sup.cit, .visually-hidden")
      .forEach((no) => no.remove());
    return copia.textContent.replace(/\s+/g, " ").trim();
  }

  function tituloDe(elemento) {
    if (!elemento) return "";
    if (elemento.matches(".part")) {
      return textoLimpo(elemento.querySelector(".part-title"));
    }
    if (elemento.matches(".chapter")) {
      return textoLimpo(elemento.querySelector(".chapter-title"));
    }
    return textoLimpo(elemento);
  }

  function contextoDe(elemento) {
    if (!elemento) return "";
    if (elemento.dataset.contexto) return elemento.dataset.contexto;

    const capitulo = elemento.closest(".chapter[data-capitulo]");
    if (capitulo) {
      return `Parte ${capitulo.dataset.parte}, capítulo ${capitulo.dataset.capitulo}`;
    }
    if (elemento.dataset.parte) {
      return `Parte ${elemento.dataset.parte}`;
    }
    return "";
  }

  function criarSlug(texto) {
    return texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
  }

  function criarIdUnico(texto) {
    const base = criarSlug(texto) || "secao";
    let id = base;
    let numero = 2;
    while (document.getElementById(id)) {
      id = `${base}-${numero}`;
      numero += 1;
    }
    return id;
  }

  /* ---------- Números nos índices ---------- */

  const numerosDosCapitulos = new Map();
  document.querySelectorAll(".guia-texto > .chapter[data-capitulo]").forEach((secao) => {
    numerosDosCapitulos.set(secao.id, secao.dataset.capitulo);
  });

  document.querySelectorAll('.guia-indice a[href^="#"]').forEach((link) => {
    const id = link.getAttribute("href").slice(1);
    const numero = numerosDosCapitulos.get(id);
    if (!numero || link.querySelector(".guia-indice__num")) return;

    const marcador = document.createElement("span");
    marcador.className = "guia-indice__num";
    marcador.setAttribute("aria-hidden", "true");
    marcador.textContent = numero;
    link.prepend(marcador);
  });

  /* ---------- Índice local de cada capítulo ---------- */

  capitulos.forEach((secao) => {
    if (!secao.dataset.capitulo || secao.querySelector(".chapter-toc")) return;

    const titulo = secao.querySelector(".chapter-title");
    const subtitulos = Array.from(
      secao.querySelectorAll(":scope > h3.sec-title, :scope > h4.sub-title")
    );
    if (!titulo || subtitulos.length < 2) return;

    const detalhes = document.createElement("details");
    detalhes.className = "chapter-toc";

    const resumo = document.createElement("summary");
    resumo.textContent = "Neste capítulo";

    const lista = document.createElement("ol");
    subtitulos.forEach((subtitulo) => {
      if (!subtitulo.id) {
        subtitulo.id = criarIdUnico(subtitulo.textContent);
      }

      const item = document.createElement("li");
      if (subtitulo.tagName === "H4") item.className = "sub";

      const link = document.createElement("a");
      link.href = `#${subtitulo.id}`;
      link.textContent = textoLimpo(subtitulo);
      item.appendChild(link);
      lista.appendChild(item);
    });

    detalhes.append(resumo, lista);
    titulo.insertAdjacentElement("afterend", detalhes);

    detalhes.addEventListener("click", (evento) => {
      if (evento.target.closest("a")) detalhes.open = false;
    }, { signal });
  });

  /* ---------- Progresso, seção atual e barra de leitura ---------- */

  const links = Array.from(document.querySelectorAll('.guia-indice a[href^="#"]'));
  const ids = Array.from(new Set(links.map((link) => link.getAttribute("href").slice(1))));
  const secoes = ids
    .map((id) => document.getElementById(id))
    .filter((el) => el !== null);
  secoes.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );

  const barraContexto = document.getElementById("guia-barra-contexto");
  const barraTitulo = document.getElementById("guia-barra-titulo");

  let agendado = false;
  let ultimaSecao = "";

  function limiteDeLeitura() {
    const alturaCabecalho = cabecalho ? cabecalho.offsetHeight : 0;
    const alturaBarra =
      barraGuia && !barraGuia.hidden && window.getComputedStyle(barraGuia).display !== "none"
        ? barraGuia.offsetHeight
        : 0;
    return Math.max(240, alturaCabecalho + alturaBarra + 32);
  }

  function manterLinkVisivel(link) {
    if (!lateral || !link || window.getComputedStyle(lateral).display === "none") return;

    const topo = link.offsetTop;
    const base = topo + link.offsetHeight;
    const margem = 12;

    if (topo < lateral.scrollTop + margem) {
      lateral.scrollTop = Math.max(0, topo - margem);
    } else if (base > lateral.scrollTop + lateral.clientHeight - margem) {
      lateral.scrollTop = base - lateral.clientHeight + margem;
    }
  }

  function atualizar() {
    agendado = false;

    const altura = document.documentElement.scrollHeight - window.innerHeight;
    const progresso = altura > 0 ? Math.min(1, Math.max(0, window.scrollY / altura)) : 0;
    if (barra) barra.style.transform = `scaleX(${progresso.toFixed(4)})`;

    const porcentagem = `${Math.round(progresso * 100)}%`;
    textosProgresso.forEach((texto) => {
      texto.textContent = porcentagem;
    });

    const limite = limiteDeLeitura();
    let atual = null;
    for (const secao of secoes) {
      if (secao.getBoundingClientRect().top <= limite) {
        atual = secao;
      } else {
        break;
      }
    }

    const atualId = atual ? atual.id : "";
    links.forEach((link) => {
      if (atual && link.getAttribute("href") === `#${atual.id}`) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (atualId !== ultimaSecao) {
      ultimaSecao = atualId;
      if (atual) {
        const contexto = contextoDe(atual);
        const titulo = tituloDe(atual);
        if (barraContexto && contexto) barraContexto.textContent = contexto;
        if (barraTitulo && titulo) barraTitulo.textContent = titulo;

        if (lateral) {
          const linkLateral = lateral.querySelector(`a[href="#${atual.id}"]`);
          if (linkLateral) manterLinkVisivel(linkLateral);
        }
      }
    }
  }

  function aoRolar() {
    if (agendado) return;
    agendado = true;
    window.requestAnimationFrame(atualizar);
  }

  window.addEventListener("scroll", aoRolar, { passive: true, signal });
  window.addEventListener("resize", aoRolar, { signal });

  /* ---------- Tamanho do texto ---------- */

  const TAMANHOS = [0.98, 1.0625, 1.15, 1.24, 1.34];
  const BASE = TAMANHOS[1];
  const CHAVE = "mesce-formacao-tamanho";
  let nivel = 1;

  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (bruto !== null) {
      const salvo = Number(bruto);
      if (Number.isInteger(salvo) && salvo >= 0 && salvo < TAMANHOS.length) {
        nivel = salvo;
      }
    }
  } catch (erro) {
    nivel = 1;
  }

  function aplicarTamanho(anunciar = false) {
    raiz.style.setProperty("--guia-tamanho-texto", `${TAMANHOS[nivel]}rem`);
    raiz.style.setProperty("--guia-fator", String(TAMANHOS[nivel] / BASE));

    try {
      window.localStorage.setItem(CHAVE, String(nivel));
    } catch (erro) {
      /* sem armazenamento: a preferência vale só nesta visita */
    }

    if (anunciar && statusTamanho) {
      const porcentagem = Math.round((TAMANHOS[nivel] / BASE) * 100);
      statusTamanho.textContent = `Tamanho do texto: ${porcentagem}%`;
    }
  }

  function aumentar() {
    nivel = Math.min(TAMANHOS.length - 1, nivel + 1);
    aplicarTamanho(true);
  }

  function diminuir() {
    nivel = Math.max(0, nivel - 1);
    aplicarTamanho(true);
  }

  [
    document.getElementById("guia-aumentar"),
    document.getElementById("guia-aumentar-movel"),
  ].forEach((botao) => {
    if (botao) botao.addEventListener("click", aumentar, { signal });
  });

  [
    document.getElementById("guia-diminuir"),
    document.getElementById("guia-diminuir-movel"),
  ].forEach((botao) => {
    if (botao) botao.addEventListener("click", diminuir, { signal });
  });

  aplicarTamanho(false);

  /* ---------- Impressão ---------- */

  [
    document.getElementById("guia-imprimir"),
    document.getElementById("guia-imprimir-movel"),
  ].forEach((botao) => {
    if (botao) botao.addEventListener("click", () => window.print(), { signal });
  });

  /* ---------- Barra fixa e gaveta do índice ---------- */

  const indiceMovel = document.getElementById("guia-indice-movel");
  const veu = document.getElementById("guia-veu");
  const abrirIndice = document.getElementById("guia-abrir-indice");
  const fecharIndice = document.getElementById("guia-fechar-indice");
  const botaoTopo = document.getElementById("guia-topo");
  let focoAnterior = null;

  function focaveisDoIndice() {
    if (!indiceMovel) return [];
    return Array.from(
      indiceMovel.querySelectorAll(
        'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((elemento) => elemento.getClientRects().length > 0);
  }

  function rolarIndiceAteAtivo() {
    if (!indiceMovel) return;
    const ativo = indiceMovel.querySelector('a[aria-current="location"]');
    const cabecalhoIndice = indiceMovel.querySelector(".guia-indice-movel__cabecalho");
    const alturaCabecalho = cabecalhoIndice ? cabecalhoIndice.offsetHeight : 0;
    indiceMovel.scrollTop = ativo
      ? Math.max(0, ativo.offsetTop - alturaCabecalho - 12)
      : 0;
  }

  function sincronizarIndice() {
    if (!indiceMovel) return;
    const aberto = indiceMovel.open;

    if (abrirIndice) abrirIndice.setAttribute("aria-expanded", String(aberto));
    const rotuloAbrir = abrirIndice ? abrirIndice.querySelector("span") : null;
    if (rotuloAbrir) rotuloAbrir.textContent = aberto ? "Fechar" : "Índice";
    if (veu) veu.hidden = !aberto;

    if (aberto) {
      focoAnterior = document.activeElement;
      window.requestAnimationFrame(() => {
        if (fecharIndice) {
          fecharIndice.focus();
        } else {
          const primeiro = focaveisDoIndice()[0];
          if (primeiro) primeiro.focus();
        }
        rolarIndiceAteAtivo();
      });
    } else if (focoAnterior instanceof HTMLElement) {
      focoAnterior.focus();
      focoAnterior = null;
    }
  }

  if (indiceMovel) {
    indiceMovel.addEventListener("toggle", sincronizarIndice, { signal });

    indiceMovel.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", () => {
        indiceMovel.open = false;
      }, { signal });
    });
  }

  if (abrirIndice && indiceMovel) {
    abrirIndice.addEventListener("click", () => {
      indiceMovel.open = !indiceMovel.open;
    }, { signal });
  }

  if (fecharIndice && indiceMovel) {
    fecharIndice.addEventListener("click", () => {
      indiceMovel.open = false;
    }, { signal });
  }

  if (veu && indiceMovel) {
    veu.addEventListener("click", () => {
      indiceMovel.open = false;
    }, { signal });
  }

  if (botaoTopo) {
    botaoTopo.addEventListener("click", () => {
      const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduzirMovimento ? "auto" : "smooth" });
    }, { signal });
  }

  document.addEventListener("keydown", (evento) => {
    if (!indiceMovel || !indiceMovel.open) return;

    if (evento.key === "Escape") {
      evento.preventDefault();
      indiceMovel.open = false;
      return;
    }

    if (evento.key !== "Tab") return;

    const focaveis = focaveisDoIndice();
    if (focaveis.length === 0) return;

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }, { signal });

  const telaAmpla = window.matchMedia("(min-width: 1081px)");
  const aoMudarTela = (evento) => {
    if (evento.matches && indiceMovel && indiceMovel.open) {
      indiceMovel.open = false;
    }
  };

  if (typeof telaAmpla.addEventListener === "function") {
    telaAmpla.addEventListener("change", aoMudarTela, { signal });
  } else if (typeof telaAmpla.addListener === "function") {
    telaAmpla.addListener(aoMudarTela);
  }

  /* ---------- Inicialização progressiva ---------- */

  raiz.classList.add("js");
  if (barraGuia) barraGuia.hidden = false;
  sincronizarIndice();
  atualizar();

  window.addEventListener("load", aoRolar, { signal });
}

function limparFormacao() {
  if (controladorFormacao) {
    controladorFormacao.abort();
    controladorFormacao = null;
  }
  document.documentElement.style.removeProperty("--guia-tamanho-texto");
  document.documentElement.style.removeProperty("--guia-fator");
  iniciadoFormacao = false;
}

window.MescePageInit = iniciarFormacao;
window.MescePageCleanup = limparFormacao;
document.addEventListener("DOMContentLoaded", iniciarFormacao);
