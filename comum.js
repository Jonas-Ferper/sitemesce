"use strict";

/*
 * MESCE — comportamento compartilhado pelas cinco páginas:
 *  - menu de navegação acessível em telas pequenas;
 *  - modal de perfil do ministro (usado em ministros.html e agenda.html),
 *    apoiado no comportamento nativo de <dialog>;
 *  - utilidades de texto e de data civil (sem deslocamento de fuso).
 *
 * Planos de página (inicio.js, ministros.js, agenda.js, formacao.js)
 * chamam `Mesce.iniciarPagina(...)` e usam `Mesce.ferramentas`.
 */

window.Mesce = (() => {
  const elementos = {};
  let gatilhoModal = null;

  let promessaFrasesEucaristicas = null;
  let versaoPerfilAberto = 0;

  /* ---------- Utilidades ---------- */

  function texto(valor) {
    return typeof valor === "string" ? valor.trim() : "";
  }

  function nomeLocalServico(valor) {
    const local = texto(valor);
    if (!local) return "";
    const chave = normalizar(local);
    if (chave === "patio") return "Pátio";
    if (chave === "altar") return "Altar";
    return local.charAt(0).toLocaleUpperCase("pt-BR") + local.slice(1);
  }

  function normalizar(valor) {
    return String(valor)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR")
      .replace(/\s+/g, " ")
      .trim();
  }

  function iniciais(nome) {
    const partes = texto(nome).split(/\s+/).filter(Boolean);
    if (!partes.length) {
      return "?";
    }
    if (partes.length === 1) {
      return partes[0].slice(0, 2).toLocaleUpperCase("pt-BR");
    }
    return (
      partes[0].charAt(0) + partes[partes.length - 1].charAt(0)
    ).toLocaleUpperCase("pt-BR");
  }

  /*
   * Datas civis comparadas como calendário:
   * parseISO("2026-11-03") é independente de fuso horário.
   */
  function parseISO(value) {
    const texto_iso = texto(value);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto_iso);
    if (!m) {
      return null;
    }
    const y = Number(m[1]);
    const mes = Number(m[2]);
    const d = Number(m[3]);
    if (mes < 1 || mes > 12 || d < 1 || d > 31) {
      return null;
    }
    return { y, m: mes, d };
  }

  /* "Hoje" no fuso da paróquia (America/Fortaleza), no formato ISO. */
  function hojeISO(fuso) {
    try {
      const partes = new Intl.DateTimeFormat("en-CA", {
        timeZone: fuso || "America/Fortaleza",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      return partes;
    } catch (erro) {
      const agora = new Date();
      const y = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, "0");
      const dia = String(agora.getDate()).padStart(2, "0");
      return `${y}-${mes}-${dia}`;
    }
  }

  function compararISO(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  /* Hora atual no fuso da paróquia, no formato "HH:MM". */
  function horaAgora(fuso) {
    try {
      const partes = new Intl.DateTimeFormat("en-GB", {
        timeZone: fuso || "America/Fortaleza",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const hora = partes.find((parte) => parte.type === "hour");
      const minuto = partes.find((parte) => parte.type === "minute");
      if (hora && minuto) {
        return `${hora.value}:${minuto.value}`;
      }
    } catch (erro) {
      /* Usa a hora local como alternativa. */
    }
    const agora = new Date();
    return `${String(agora.getHours()).padStart(2, "0")}:${String(
      agora.getMinutes()
    ).padStart(2, "0")}`;
  }

  function compararDataHora(a, b) {
    const dataA = texto(a.iso || a.data);
    const dataB = texto(b.iso || b.data);
    const porData = compararISO(dataA, dataB);
    if (porData !== 0) {
      return porData;
    }
    const horaA = texto(a.horario) || "99:99";
    const horaB = texto(b.horario) || "99:99";
    return horaA.localeCompare(horaB);
  }

  /*
   * Uma celebração de hoje só é considerada futura se o horário ainda não
   * passou. Celebrações sem horário permanecem na lista até o fim do dia.
   */
  function ehCelebracaoFutura(celebracao, hoje, agora) {
    if (!celebracao) {
      return false;
    }
    const iso = texto(celebracao.iso || celebracao.data);
    const comparacao = compararISO(iso, hoje);
    if (comparacao > 0) {
      return true;
    }
    if (comparacao < 0) {
      return false;
    }
    const horario = texto(celebracao.horario);
    return !horario || horario >= agora;
  }

  function nomeMes(mes) {
    const base = new Date(2021, mes - 1, 1);
    return new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(base);
  }

  function diaSemanaLongo(y, mes, dia) {
    const base = new Date(y, mes - 1, dia);
    return new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(base);
  }

  function formatoDataLongo(y, mes, dia) {
    return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${y}`;
  }

  function carregarJSON(caminho) {
    return fetch(caminho, { cache: "no-store" }).then((resposta) => {
      if (!resposta.ok) {
        throw new Error(
          `Falha ao carregar ${caminho} (HTTP ${resposta.status}).`
        );
      }
      return resposta.json();
    });
  }

  function carregarFrasesEucaristicas() {
    if (!promessaFrasesEucaristicas) {
      promessaFrasesEucaristicas = carregarJSON("passagens_biblicas_eucaristia.json")
        .then((dados) => (Array.isArray(dados && dados.categorias)
          ? dados.categorias.flatMap((categoria) =>
              Array.isArray(categoria && categoria.frases) ? categoria.frases : []
            )
          : []
        ).filter((frase) => frase && texto(frase.texto)))
        .catch((erro) => {
          promessaFrasesEucaristicas = null;
          throw erro;
        });
    }
    return promessaFrasesEucaristicas;
  }

  function escolherFraseEucaristica(ministro, frases) {
    const chave = normalizar(
      texto(ministro.nome) || texto(ministro.tratamento) || texto(ministro.id)
    );
    if (!chave || !frases.length) return "";

    /* Hash determinístico: o mesmo ministro recebe a mesma frase em cada visita. */
    let hash = 2166136261;
    for (let i = 0; i < chave.length; i += 1) {
      hash = Math.imul(hash ^ chave.charCodeAt(i), 16777619);
    }
    return texto(frases[(hash >>> 0) % frases.length].texto);
  }

  function renderizarInspiracaoEucaristica(conteudo) {
    const valor = texto(conteudo);
    const quebra = valor.lastIndexOf("\n");
    if (quebra < 0) {
      elementos.modalMissao.textContent = valor;
      return;
    }

    const passagem = valor.slice(0, quebra).trim();
    const referencia = valor.slice(quebra + 1).trim();
    const rotuloReferencia = document.createElement("span");
    rotuloReferencia.className = "modal__referencia-biblica";
    rotuloReferencia.textContent = referencia;
    elementos.modalMissao.replaceChildren(
      document.createTextNode(passagem),
      rotuloReferencia
    );
  }

  /*
   * Derivados leves das fotografias (gerados por gerar_miniaturas.py).
   * O campo `imagem` de dados.json aponta para o perfil WebP; os cartões e
   * avatares usam a miniatura de 256 px e o carrossel e o modal usam o
   * próprio perfil. Os PNGs originais não fazem parte do site.
   */
  /* Famílias de derivados (o formato antigo img_min/ministros/... também é
   * aceito: ali "ministros" é a pasta do álbum, não uma família). */
  const FAMILIAS_IMAGEM = new Set(["miniaturas", "retratos", "perfis"]);

  function caminhoDerivado(caminho, pasta) {
    const valor = texto(caminho);
    if (!valor) {
      return "";
    }

    const partes = valor.split("/");
    if (partes[0] !== "img_min") {
      return partes.map((parte) => encodeURIComponent(parte)).join("/");
    }

    const arquivo = (partes.pop() || "").replace(/\.[^.]+$/, ".webp");
    /* Aceita tanto o formato novo (img_min/perfis/...) quanto o antigo
     * (img_min/ministros/...), descartando a pasta da família. */
    if (FAMILIAS_IMAGEM.has(partes[1])) {
      partes.splice(1, 1);
    }
    return ["img_min", pasta, ...partes.slice(1), arquivo]
      .map((parte) => encodeURIComponent(parte))
      .join("/");
  }

  function caminhoMiniatura(caminho) {
    return caminhoDerivado(caminho, "miniaturas");
  }

  function caminhoPerfil(caminho) {
    return caminhoDerivado(caminho, "perfis");
  }

  /*
   * A agenda mensal é mantida em agenda/agenda.json.
   * Este arquivo tem a lista de ministros própria e relaciona cada escala
   * pelo campo ministroId. Normalizamos os dois formatos aqui para que a
   * página inicial e a página Agenda usem a mesma fonte e os mesmos perfis.
   */
  async function carregarAgenda() {
    const origem = await carregarJSON("agenda/agenda.json");
    const catalogo = {};

    if (Array.isArray(origem && origem.ministros)) {
      for (const ministro of origem.ministros) {
        if (!ministro || typeof ministro !== "object" || !texto(ministro.id)) {
          continue;
        }
        const foto = texto(ministro.foto);
        catalogo[texto(ministro.id)] = {
          id: texto(ministro.id),
          tratamento: texto(ministro.nomeExibicao),
          comunidade: texto(ministro.comunidade),
          /* Referências cadastro: pertencem ao sistema de cadastro, não ao site. */
          imagem: foto.startsWith("img_min/") ? foto : "",
        };
      }
    }

    /* Associa fotos locais apenas por nome exato, normalizado sem acentos. */
    try {
      const dadosFotos = await carregarJSON("dados.json");
      const porNome = new Map();
      for (const registro of Array.isArray(dadosFotos && dadosFotos.ministros)
        ? dadosFotos.ministros
        : []) {
        if (!registro || typeof registro !== "object" || !texto(registro.imagem)) {
          continue;
        }
        for (const nome of [registro.tratamento]) {
          const chave = normalizar(texto(nome));
          if (!chave) continue;
          if (!porNome.has(chave)) porNome.set(chave, new Map());
          porNome.get(chave).set(texto(registro.id), registro);
        }
      }

      for (const ministro of Array.isArray(origem && origem.ministros)
        ? origem.ministros
        : []) {
        const perfil = catalogo[texto(ministro && ministro.id)];
        if (!perfil || perfil.imagem) continue;
        const correspondencias = new Map();
        for (const nome of [ministro.nomeExibicao]) {
          const registros = porNome.get(normalizar(texto(nome)));
          if (registros) {
            for (const [id, registro] of registros) correspondencias.set(id, registro);
          }
        }
        if (correspondencias.size === 1) {
          const registro = correspondencias.values().next().value;
          const imagem = texto(registro.imagem);
          if (imagem.startsWith("img_min/")) perfil.imagem = imagem;
        }
      }
    } catch (erro) {
      /* O cadastro opcional de fotos não deve impedir a exibição da agenda. */
      console.warn("Fotos locais indisponíveis para a agenda.", erro);
    }

    const celebracoes = Array.isArray(origem && origem.celebracoes)
      ? origem.celebracoes
          .filter((celebracao) => celebracao && typeof celebracao === "object")
          .map((celebracao) => {
            const lista = Array.isArray(celebracao.ministros)
              ? celebracao.ministros
              : Array.isArray(celebracao.ministerios)
                ? celebracao.ministerios
                : [];
            return {
              ...celebracao,
              celebracao: texto(celebracao.nome || celebracao.celebracao),
              ministerios: lista.map((item) => {
                if (item && typeof item === "object") {
                  const id = texto(item.ministroId || item.id);
                  return { ...item, id };
                }
                return item;
              }),
            };
          })
      : [];

    return {
      fuso: texto(origem && origem.fuso) || "America/Fortaleza",
      local: texto(origem && origem.local) || "Matriz São Francisco de Assis",
      celebracoes,
      catalogo,
    };
  }

  /*
   * Converte a lista de "ministerios" de uma celebração em perfis:
   * aceita IDs de dados.json (preferido), objetos ou textos livres.
   * `catalogo` é um mapa {id → registro}, montado pela página.
   */
  function resolverMinistros(vetor, catalogo) {
    if (!Array.isArray(vetor)) {
      return [];
    }
    const saída = [];
    for (const item of vetor) {
      if (item && typeof item === "object") {
        const id = texto(item.id || item.ministroId);
        const registro = id && catalogo ? catalogo[id] : null;
        const nome = texto(item.nome || item.tratamento) || texto(registro && registro.tratamento);
        if (nome) {
          saída.push({
            id,
            nome,
            comunidade: texto(item.comunidade) || texto(registro && registro.comunidade),
            imagem: texto(item.imagem) || texto(registro && registro.imagem),
            local: texto(item.local),
          });
        }
        continue;
      }
      const id = texto(item);
      if (!id) {
        continue;
      }
      const registro = catalogo && catalogo[id];
      if (registro) {
        saída.push({
          id,
          nome: texto(registro.tratamento) || id,
          comunidade: texto(registro.comunidade),
          imagem: texto(registro.imagem),
          local: "",
        });
      } else {
        saída.push({ id, nome: id, comunidade: "", imagem: "", local: "" });
      }
    }
    return saída;
  }

  /* Monta o mapa {id → registro} a partir dos ministros de dados.json. */
  function catalogoPorID(ministros) {
    const mapa = {};
    if (Array.isArray(ministros)) {
      for (const registro of ministros) {
        if (registro && typeof registro === "object" && texto(registro.id)) {
          mapa[registro.id] = registro;
        }
      }
    }
    return mapa;
  }

  /* ---------- Menu de navegação ---------- */

  function iniciarMenu() {
    const botao = document.getElementById("menu-botao");
    const lista = document.getElementById("menu-lista");
    if (!botao || !lista) {
      return;
    }

    let aberto = false;
    const itensSubmenu = Array.from(
      lista.querySelectorAll(".menu-item--submenu")
    );

    function fecharSubmenu(item, devolverFoco) {
      const botaoSub = item.querySelector(".submenu-botao");
      if (!botaoSub) {
        return;
      }
      const nome = item.querySelector("a")?.textContent.trim() || "Formação";
      item.removeAttribute("data-aberto");
      botaoSub.setAttribute("aria-expanded", "false");
      botaoSub.setAttribute("aria-label", `Abrir submenu de ${nome}`);
      if (devolverFoco) {
        botaoSub.focus();
      }
    }

    function fecharSubmenus() {
      for (const item of itensSubmenu) {
        fecharSubmenu(item, false);
      }
    }

    function abrirSubmenu(item) {
      fecharSubmenus();
      const botaoSub = item.querySelector(".submenu-botao");
      if (!botaoSub) {
        return;
      }
      const nome = item.querySelector("a")?.textContent.trim() || "Formação";
      item.setAttribute("data-aberto", "true");
      botaoSub.setAttribute("aria-expanded", "true");
      botaoSub.setAttribute("aria-label", `Fechar submenu de ${nome}`);
    }

    function definir(estado) {
      aberto = estado;
      botao.setAttribute("aria-expanded", estado ? "true" : "false");
      lista.classList.toggle("menu-lista--aberto", estado);
      if (!estado) {
        fecharSubmenus();
      }
    }

    for (const item of itensSubmenu) {
      const botaoSub = item.querySelector(".submenu-botao");
      const submenu = item.querySelector(".submenu");
      if (!botaoSub || !submenu) {
        continue;
      }

      botaoSub.addEventListener("click", () => {
        if (item.getAttribute("data-aberto") === "true") {
          fecharSubmenu(item, false);
        } else {
          abrirSubmenu(item);
        }
      });

      botaoSub.addEventListener("keydown", (evento) => {
        if (evento.key === "ArrowDown") {
          evento.preventDefault();
          abrirSubmenu(item);
          const primeiro = submenu.querySelector("a");
          if (primeiro) {
            primeiro.focus();
          }
        } else if (evento.key === "Escape") {
          fecharSubmenu(item, true);
        }
      });

      submenu.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") {
          evento.preventDefault();
          fecharSubmenu(item, true);
        }
      });

      item.addEventListener("focusout", () => {
        window.setTimeout(() => {
          if (!item.contains(document.activeElement)) {
            fecharSubmenu(item, false);
          }
        }, 0);
      });
    }

    botao.addEventListener("click", () => {
      definir(!aberto);
      if (aberto) {
        const primeiroLink = lista.querySelector("a");
        if (primeiroLink) {
          primeiroLink.focus();
        }
      }
    });

    document.addEventListener("keydown", (evento) => {
      if (!aberto) {
        return;
      }
      if (evento.key === "Escape") {
        definir(false);
        botao.focus();
      }
    });

    document.addEventListener("click", (evento) => {
      for (const item of itensSubmenu) {
        if (
          item.getAttribute("data-aberto") === "true" &&
          !item.contains(evento.target)
        ) {
          fecharSubmenu(item, false);
        }
      }
      if (!aberto) {
        return;
      }
      if (!lista.contains(evento.target) && !botao.contains(evento.target)) {
        definir(false);
      }
    });

    lista.addEventListener("click", (evento) => {
      if (evento.target instanceof Element && evento.target.matches("a")) {
        definir(false);
      }
    });

    window.addEventListener("resize", () => {
      if (aberto && window.innerWidth > 720) {
        definir(false);
      }
      if (window.innerWidth > 720) {
        fecharSubmenus();
      }
    });
  }

  /* ---------- Modal de perfil ---------- */

  function iniciarModal() {
    const dialog = document.getElementById("modal-perfil");
    if (!dialog) {
      return null;
    }

    elementos.modal = dialog;
    elementos.modalFotoArea = dialog.querySelector(".modal__foto-area");
    elementos.modalFoto = document.getElementById("modal-foto");
    elementos.modalNome = document.getElementById("modal-nome");
    elementos.modalComunidade = document.getElementById("modal-comunidade");
    elementos.modalMissao = document.getElementById("modal-missao");
    elementos.modalMissaoDiv = document.querySelector(".modal__missao");
    elementos.modalFechar = document.getElementById("modal-fechar");

    dialog.addEventListener("click", (evento) => {
      if (evento.target === dialog) {
        Mesce.fecharPerfil();
      }
    });

    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-aberto");
      if (gatilhoModal && document.contains(gatilhoModal)) {
        gatilhoModal.focus();
      }
      gatilhoModal = null;
      prepararFoto({
        tratamento: "",
        imagem: undefined,
        ajuste: "limpa",
      });
    });

    if (elementos.modalFechar) {
      elementos.modalFechar.addEventListener("click", () => {
        Mesce.fecharPerfil();
      });
    }

    return dialog;
  }

  function placeholder(nome) {
    const span = document.createElement("span");
    span.className = "foto-placeholder";
    span.setAttribute("role", "img");
    span.setAttribute(
      "aria-label",
      `Fotografia indisponível de ${texto(nome) || "ministro"}`
    );
    span.textContent = iniciais(nome);
    return span;
  }

  function prepararFoto({ tratamento, imagem, ajuste }) {
    const area = elementos.modalFotoArea;
    const img = elementos.modalFoto;
    if (!area || !img) {
      return;
    }

    const placeholderAnterior = area.querySelector(".foto-placeholder");
    if (placeholderAnterior) {
      placeholderAnterior.remove();
    }

    if (ajuste === "limpa") {
      img.onerror = null;
      img.removeAttribute("src");
      img.alt = "";
      img.hidden = true;
      return;
    }

    img.hidden = false;
    img.alt = texto(tratamento) ? `Fotografia ampliada de ${texto(tratamento)}` : "";

    if (!texto(imagem)) {
      img.onerror = null;
      img.hidden = true;
      img.removeAttribute("src");
      area.append(placeholder(tratamento));
      return;
    }

    /*
     * Usa o perfil (maior resolução disponível). Se ele não existir, tenta
     * a miniatura e, por último, mostra o placeholder com as iniciais.
     */
    const perfil = caminhoPerfil(imagem);
    const miniatura = caminhoMiniatura(imagem);

    img.onerror = () => {
      if (miniatura && miniatura !== perfil && img.getAttribute("src") !== miniatura) {
        img.src = miniatura;
        return;
      }
      img.onerror = null;
      img.hidden = true;
      img.removeAttribute("src");
      const ja = area.querySelector(".foto-placeholder");
      if (!ja) {
        area.append(placeholder(tratamento));
      }
    };

    /* Limpa o src anterior: sem isso, reabrir o mesmo perfil não refaz a
     * requisição e o fallback/placeholder não seria acionado de novo. */
    img.removeAttribute("src");
    img.src = perfil;
  }

  /* Abre o perfil. `ministro` = { nome, comunidade, imagem } */
  function abrirPerfil(ministro, gatilho) {
    if (!elementos.modal) {
      return;
    }
    gatilhoModal = gatilho || null;
    const versaoAtual = ++versaoPerfilAberto;

    const nome = texto(ministro.nome) || texto(ministro.tratamento) || "Ministro";
    const comunidade = texto(ministro.comunidade);

    elementos.modalNome.textContent = nome;

    if (elementos.modalComunidade) {
      elementos.modalComunidade.textContent = comunidade || "Comunidade não informada";
    }

    if (elementos.modalMissaoDiv) {
      elementos.modalMissaoDiv.hidden = !ministro.com_missao;
    }
    if (elementos.modalMissao) {
      elementos.modalMissao.textContent = "Carregando inspiração eucarística…";
    }

    prepararFoto({ tratamento: nome, imagem: ministro.imagem, ajuste: "mostra" });

    document.body.classList.add("modal-aberto");
    if (!elementos.modal.open) {
      elementos.modal.showModal();
    }

    if (elementos.modalFechar) {
      elementos.modalFechar.focus();
    }

    if (ministro.com_missao && elementos.modalMissao) {
      carregarFrasesEucaristicas()
        .then((frases) => {
          if (versaoAtual !== versaoPerfilAberto || !elementos.modal.open) return;
          renderizarInspiracaoEucaristica(
            escolherFraseEucaristica(ministro, frases) ||
              "Nenhuma inspiração eucarística disponível."
          );
        })
        .catch((erro) => {
          console.error("Não foi possível carregar as inspirações eucarísticas.", erro);
          if (versaoAtual === versaoPerfilAberto && elementos.modal.open) {
            elementos.modalMissao.textContent = "Não foi possível carregar a inspiração eucarística.";
          }
        });
    }
  }

  function fecharPerfil() {
    if (elementos.modal && elementos.modal.open) {
      elementos.modal.close();
    }
  }

  /* ---------- Altura real do cabeçalho ---------- */

  function sincronizarAlturaLogo() {
    const logo = document.querySelector(".marca__logo");
    const texto = document.querySelector(".marca__texto");
    if (!logo || !texto) {
      return;
    }
    const altura = texto.getBoundingClientRect().height;
    if (altura > 0) {
      logo.style.height = `${altura}px`;
    }
  }

  function sincronizarAlturaCabecalho() {
    const cabecalho = document.querySelector(".cabecalho");
    if (!cabecalho) {
      return;
    }
    const altura = cabecalho.clientHeight;
    if (altura > 0) {
      document.documentElement.style.setProperty(
        "--cabecalho-altura",
        `${altura}px`
      );
    }
  }

  function sincronizarCabecalho() {
    sincronizarAlturaLogo();
    sincronizarAlturaCabecalho();
  }

  function observarAlturaCabecalho() {
    sincronizarCabecalho();
    const cabecalho = document.querySelector(".cabecalho");
    const texto = document.querySelector(".marca__texto");
    if (typeof ResizeObserver === "function") {
      if (cabecalho) {
        new ResizeObserver(sincronizarCabecalho).observe(cabecalho);
      }
      if (texto) {
        new ResizeObserver(sincronizarAlturaLogo).observe(texto);
      }
    }
    window.addEventListener("resize", sincronizarCabecalho);
  }

  /* ---------- Inicialização ---------- */

  let iniciadoComum = false;

  document.addEventListener("DOMContentLoaded", () => {
    if (iniciadoComum) {
      return;
    }
    iniciadoComum = true;
    iniciarMenu();
    iniciarModal();
    iniciarTema();
    observarAlturaCabecalho();
  });

  /* ---------- Tema claro / escuro ---------- */

  function iniciarTema() {
    const botao = document.querySelector('[data-theme-toggle]');
    const html = document.documentElement;
    if (!botao || !html) {
      return;
    }

    const preferenciaSistema = window.matchMedia('(prefers-color-scheme: dark)');
    const temaSalvo = lerTemaSalvo();
    let preferenciaManual = temaSalvo !== null;

    function lerTemaSalvo() {
      try {
        const tema = localStorage.getItem('theme');
        return tema === 'light' || tema === 'dark' ? tema : null;
      } catch {
        return null;
      }
    }

    function aplicar(tema, salvar = false) {
      const temaValido = tema === 'dark' ? 'dark' : 'light';
      html.setAttribute('data-theme', temaValido);
      html.style.colorScheme = temaValido;
      botao.setAttribute('aria-pressed', String(temaValido === 'dark'));

      const corNavegador = document.querySelector('meta[name="theme-color"]');
      if (corNavegador) {
        corNavegador.setAttribute('content', temaValido === 'dark' ? '#10251e' : '#faf8f2');
      }

      if (salvar) {
        try {
          localStorage.setItem('theme', temaValido);
        } catch {
          // O tema continua funcionando nesta página se o armazenamento estiver bloqueado.
        }
      }
    }

    aplicar(temaSalvo || (preferenciaSistema.matches ? 'dark' : 'light'));

    botao.addEventListener('click', () => {
      const atual = html.getAttribute('data-theme');
      const novo = atual === 'light' ? 'dark' : 'light';
      preferenciaManual = true;
      aplicar(novo, true);
    });

    const acompanharSistema = (evento) => {
      if (!preferenciaManual) {
        aplicar(evento.matches ? 'dark' : 'light');
      }
    };
    if (typeof preferenciaSistema.addEventListener === 'function') {
      preferenciaSistema.addEventListener('change', acompanharSistema);
    } else {
      preferenciaSistema.addListener(acompanharSistema);
    }
  }

  return {
    ferramentas: {
      texto,
      nomeLocalServico,
      normalizar,
      iniciais,
      placeholder,
      parseISO,
      hojeISO,
      horaAgora,
      compararISO,
      compararDataHora,
      ehCelebracaoFutura,
      nomeMes,
      diaSemanaLongo,
      formatoDataLongo,
      carregarJSON,
      caminhoMiniatura,
      caminhoPerfil,
      carregarAgenda,
      resolverMinistros,
      catalogoPorID,
    },
    abrirPerfil,
    fecharPerfil,
    vincularModal: iniciarModal,
    imprimir: () => window.print(),
  };
})();
