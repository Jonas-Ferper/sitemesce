/**
 * MESCE — Player de rádio persistente
 * Transmissão SHOUTcast com navegação interna sem interromper a reprodução.
 * Controles: play/pause e volume.
 */
(() => {
  "use strict";

  const RELAY_ORIGIN_ESPERADA = "https://mesce-radio.jfernandesp.workers.dev";
  const BASE_RELAY = (() => {
    if (typeof window.MESCE_RADIO_PROXY_BASE !== "string") return "";
    try {
      const relay = new URL(window.MESCE_RADIO_PROXY_BASE.trim());
      if (
        relay.origin !== RELAY_ORIGIN_ESPERADA ||
        relay.pathname !== "/" || relay.search || relay.hash || relay.username || relay.password
      ) return "";
      return relay.origin;
    } catch {
      return "";
    }
  })();
  const STREAM_URL = BASE_RELAY ? `${BASE_RELAY}/stream` : "";
  const METADATA_URL = BASE_RELAY ? `${BASE_RELAY}/metadata` : "";

  // ===========================
  // Estado & Persistência
  // ===========================
  const STORAGE_KEY = "mesce_music_state";
  let estado = {
    volume: 0.7,
    mudo: false,
    tocando: false,
  };

  function carregarEstado() {
    try {
      const salvo = sessionStorage.getItem(STORAGE_KEY);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (parsed && typeof parsed === "object") {
          estado = {
            volume: Number.isFinite(parsed.volume) ? Math.max(0, Math.min(1, parsed.volume)) : estado.volume,
            mudo: parsed.mudo === true,
            tocando: parsed.tocando === true,
          };
        }
      }
    } catch (e) {
      console.warn("[MusicPlayer] Falha ao ler sessionStorage", e);
    }
  }

  function salvarEstado() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    } catch (e) {
      // Ignorar (privado, quota excedida, etc.)
    }
  }

  // ===========================
  // Elementos DOM
  // ===========================
  let audio = null;
  let elementos = {};

  function criarElementos() {
    const container = document.querySelector(".rodape .music-player");
    if (!container) return false;
    elementos = {
      container,
      titulo: container.querySelector("#music-titulo"),
      artista: container.querySelector("#music-artista"),
      btnPlay: container.querySelector("#music-play"),
      btnVolume: container.querySelector("#music-volume-btn"),
      sliderVolume: container.querySelector("#music-volume"),
      iconeVolume: container.querySelector(".music-player__icone-volume"),
      iconeMudo: container.querySelector(".music-player__icone-mudo"),
      iconePlay: container.querySelector(".music-player__icone-play"),
      iconePause: container.querySelector(".music-player__icone-pause"),
      status: container.querySelector("#music-status"),
    };

    const controlesObrigatorios = [
      elementos.titulo, elementos.artista, elementos.btnPlay,
      elementos.btnVolume, elementos.sliderVolume, elementos.status,
    ];
    return controlesObrigatorios.every(Boolean);
  }

  // ===========================
  // Audio Element
  // ===========================
  function criarAudio() {
    if (audio) return;
    audio = new Audio();
    audio.preload = "metadata";
    audio.volume = estado.volume;
    audio.muted = estado.mudo;

    audio.addEventListener("loadedmetadata", () => {
      elementos.status.textContent = "Pronto para ouvir";
    });

    audio.addEventListener("waiting", () => { elementos.status.textContent = "Carregando música"; });
    audio.addEventListener("canplay", () => { elementos.status.textContent = audio.paused ? "Pronto para ouvir" : "Em reprodução"; });

    audio.addEventListener("ended", () => {
      estado.tocando = false;
      elementos.status.textContent = "Transmissão encerrada";
      atualizarBotaoPlay();
      salvarEstado();
    });

    audio.addEventListener("play", () => {
      estado.tocando = true;
      elementos.status.textContent = "Em reprodução";
      atualizarBotaoPlay();
      salvarEstado();
    });

    audio.addEventListener("pause", () => {
      estado.tocando = false;
      elementos.status.textContent = "Pausado";
      atualizarBotaoPlay();
      salvarEstado();
    });

    audio.addEventListener("error", (e) => {
      console.error("[MusicPlayer] Erro de áudio:", audio.error);
      estado.tocando = false;
      elementos.status.textContent = "Não foi possível conectar à transmissão";
      atualizarBotaoPlay();
      salvarEstado();
    });

    audio.addEventListener("volumechange", () => {
      estado.volume = audio.volume;
      estado.mudo = audio.muted;
      atualizarIconeVolume();
      salvarEstado();
    });
  }

  function tocar() {
    if (!audio) criarAudio();
    if (audio.paused) {
      audio.play().catch((e) => {
        console.warn("[MusicPlayer] Play impedido:", e);
        estado.tocando = false;
        elementos.status.textContent = "Não foi possível iniciar a transmissão";
        atualizarBotaoPlay();
        salvarEstado();
      });
    } else {
      audio.pause();
    }
  }

  function pausar() {
    if (audio && !audio.paused) audio.pause();
  }

  function definirVolume(valor) {
    if (!audio) criarAudio();
    audio.volume = Math.max(0, Math.min(1, valor));
  }

  function toggleMudo() {
    if (!audio) criarAudio();
    audio.muted = !audio.muted;
  }

  // ===========================
  // Atualização da UI
  // ===========================
  function atualizarInfo(songtitle) {
    const separador = songtitle.indexOf(" - ");
    if (separador < 0) {
      elementos.titulo.textContent = songtitle;
      elementos.artista.textContent = "";
      return;
    }
    elementos.artista.textContent = songtitle.slice(0, separador).trim();
    elementos.titulo.textContent = songtitle.slice(separador + 3).trim();
  }

  function atualizarBotaoPlay() {
    if (elementos.iconePlay && elementos.iconePause) {
      elementos.iconePlay.style.display = estado.tocando ? "none" : "block";
      elementos.iconePause.style.display = estado.tocando ? "block" : "none";
    }
    elementos.btnPlay.setAttribute("aria-label", estado.tocando ? "Parar" : "Tocar");
    elementos.btnPlay.title = estado.tocando ? "Parar" : "Tocar";
  }

  function atualizarIconeVolume() {
    if (!audio) return;
    const muted = audio.muted || audio.volume === 0;
    if (elementos.iconeVolume) elementos.iconeVolume.style.display = muted ? "none" : "block";
    if (elementos.iconeMudo) elementos.iconeMudo.style.display = muted ? "block" : "none";
    elementos.sliderVolume.value = audio.volume;
    elementos.sliderVolume.setAttribute("aria-valuenow", Math.round(audio.volume * 100));
    elementos.btnVolume.setAttribute("aria-label", muted ? "Ativar som" : "Silenciar");
  }

  async function buscarMetadados() {
    if (!METADATA_URL) return;
    try {
      const resposta = await fetch(METADATA_URL, { cache: "no-store" });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const dados = await resposta.json();
      const songtitle = typeof dados?.songtitle === "string" ? dados.songtitle.trim() : "";
      if (songtitle) atualizarInfo(songtitle);
    } catch (erro) {
      console.warn("[MusicPlayer] Metadados da rádio indisponíveis:", erro);
    }
  }

  // ===========================
  // Eventos
  // ===========================
  function vincularEventos() {
    // Play/Pause
    elementos.btnPlay.addEventListener("click", tocar);

    // Volume
    elementos.btnVolume.addEventListener("click", toggleMudo);
    elementos.sliderVolume.addEventListener("input", (e) => {
      definirVolume(parseFloat(e.target.value));
    });

    // Atalhos globais (Shift+Alt+Tecla)
    document.addEventListener("keydown", (e) => {
      if (e.shiftKey && e.altKey) {
        if (e.key === " ") { e.preventDefault(); tocar(); }
        else if (e.key === "m" || e.key === "M") { e.preventDefault(); toggleMudo(); }
      }
    });

  }

  const PAGINAS = {
    "index.html": "inicio.js",
    "agenda.html": "agenda.js",
    "documentos.html": null,
    "formacao.html": "formacao.js",
    "ministros.html": "ministros.js",
  };
  const SCRIPTS_COMPARTILHADOS = new Set([
    "tema.js",
    "comum.js",
    "radio-config.js",
    "music-player.js",
  ]);
  let pathnameAtual = location.pathname;

  function resolverRota(url) {
    return url.pathname.split("/").pop() || "index.html";
  }

  function fecharMenuNavegacao() {
    const menuBotao = document.getElementById("menu-botao");
    const menuLista = document.getElementById("menu-lista");
    if (!menuBotao || !menuLista) return;
    menuBotao.setAttribute("aria-expanded", "false");
    menuLista.classList.remove("menu-lista--aberto");
    menuLista.querySelectorAll(".menu-item--submenu").forEach((item) => {
      item.removeAttribute("data-aberto");
      const botaoSub = item.querySelector(".submenu-botao");
      if (botaoSub) botaoSub.setAttribute("aria-expanded", "false");
    });
  }

  async function navegarPagina(url, registrarHistorico = true) {
    try {
      const resposta = await fetch(url.href, { headers: { "X-Requested-With": "MESCE-Navigation" } });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const html = await resposta.text();
      const novaPagina = new DOMParser().parseFromString(html, "text/html");
      const novaMain = novaPagina.querySelector("main#conteudo");
      const mainAtual = document.querySelector("main#conteudo");
      if (!novaMain || !mainAtual) throw new Error("Conteúdo da página não encontrado");

      if (window.Mesce && typeof window.Mesce.fecharPerfil === "function") {
        window.Mesce.fecharPerfil();
      }
      if (typeof window.MescePageCleanup === "function") {
        try {
          window.MescePageCleanup();
        } finally {
          window.MescePageCleanup = null;
        }
      }
      fecharMenuNavegacao();

      document
        .querySelectorAll("body > .guia-progresso, body > #guia-tamanho-status")
        .forEach((el) => el.remove());
      const cabecalhoAtual = document.querySelector("header.cabecalho");
      const novoProgresso = novaPagina.querySelector("body > .guia-progresso");
      const novoStatusTamanho = novaPagina.querySelector("body > #guia-tamanho-status");
      if (cabecalhoAtual) {
        if (novoProgresso) cabecalhoAtual.before(document.importNode(novoProgresso, true));
        if (novoStatusTamanho) cabecalhoAtual.before(document.importNode(novoStatusTamanho, true));
      }

      mainAtual.replaceWith(novaMain);
      document.title = novaPagina.title;
      pathnameAtual = url.pathname;
      if (registrarHistorico) history.pushState({}, "", url.href);

      const paginasEstilo = Array.from(document.querySelectorAll("link[data-mesce-page-style]"));
      paginasEstilo.forEach((link) => link.remove());
      novaPagina.querySelectorAll('link[rel="stylesheet"]').forEach((linkNovo) => {
        const href = new URL(linkNovo.getAttribute("href"), url);
        if (href.pathname.endsWith("/style.css") || href.pathname.endsWith("/tokens.css") || href.pathname.endsWith("/base.css")) return;
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href.href;
        link.dataset.mescePageStyle = "";
        document.head.append(link);
      });

      const navNovo = novaPagina.querySelector(".destaques-navegacao");
      const navAtual = document.querySelector(".destaques-navegacao");
      if (navNovo && navAtual) {
        navAtual.querySelectorAll('[aria-current="page"]').forEach((link) => link.removeAttribute("aria-current"));
        const rota = resolverRota(url);
        const correspondente = Array.from(navAtual.querySelectorAll("a[href]")).find(
          (link) => resolverRota(new URL(link.href, url)) === rota
        );
        if (correspondente) correspondente.setAttribute("aria-current", "page");
      }

      const dialogNovo = novaPagina.querySelector("#modal-perfil");
      const dialogAtual = document.querySelector("#modal-perfil");
      if (dialogNovo && !dialogAtual) {
        document.body.append(dialogNovo);
        if (window.Mesce && typeof window.Mesce.vincularModal === "function") window.Mesce.vincularModal();
      }

      window.MescePageInit = null;
      const moduloEsperado = PAGINAS[resolverRota(url)];
      if (moduloEsperado) {
        const scriptPagina = Array.from(novaPagina.querySelectorAll("script[src]")).find((script) => {
          const caminho = new URL(script.getAttribute("src"), url).pathname;
          const nome = caminho.split("/").pop();
          return !SCRIPTS_COMPARTILHADOS.has(nome) && nome === moduloEsperado;
        });
        if (!scriptPagina) throw new Error(`Módulo da página não encontrado: ${moduloEsperado}`);
        const modulo = new URL(scriptPagina.getAttribute("src"), url);
        modulo.searchParams.set("navegacao", String(Date.now()));
        await import(modulo.href);
        if (typeof window.MescePageInit === "function") window.MescePageInit();
      }

      if (url.hash) {
        requestAnimationFrame(() => document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView());
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
        novaMain.focus({ preventScroll: true });
      }
    } catch (erro) {
      console.warn("[MusicPlayer] Navegação interna indisponível; usando carregamento normal.", erro);
      window.location.href = url.href;
    }
  }

  function vincularNavegacao() {
    document.addEventListener("click", (evento) => {
      const link = evento.target.closest("a[href]");
      if (!link || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      if (link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      const rota = resolverRota(url);
      if (url.origin !== location.origin || !(rota in PAGINAS)) return;
      if (url.pathname === location.pathname && url.hash) return;
      evento.preventDefault();
      navegarPagina(url);
    });
    window.addEventListener("popstate", () => {
      if (location.pathname === pathnameAtual) {
        if (location.hash) {
          document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
        }
        return;
      }
      navegarPagina(new URL(location.href), false);
    });
  }

  // ===========================
  // Inicialização
  // ===========================
  function iniciar() {
    carregarEstado();

    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      const caminho = new URL(link.href, location.href).pathname;
      if (!caminho.endsWith("/style.css") && !caminho.endsWith("/tokens.css") && !caminho.endsWith("/base.css")) {
        link.dataset.mescePageStyle = "";
      }
    });

    if (!criarElementos()) {
      console.warn("[MusicPlayer] Estrutura do player ausente no rodapé");
      return;
    }

    criarAudio();
    vincularEventos();
    vincularNavegacao();
    audio.volume = estado.volume;
    atualizarIconeVolume();
    atualizarInfo("Conectando à rádio MESCE…");

    if (!STREAM_URL) {
      estado.tocando = false;
      salvarEstado();
      elementos.btnPlay.disabled = true;
      elementos.status.textContent = "Relay HTTPS da rádio indisponível";
      atualizarBotaoPlay();
      return;
    }

    elementos.btnPlay.disabled = false;
    audio.src = STREAM_URL;
    const retomarReproducao = estado.tocando;
    estado.tocando = false;
    salvarEstado();
    atualizarBotaoPlay();

    // O navegador pode exigir novo clique para retomar a transmissão.
    if (retomarReproducao) {
      audio.addEventListener("canplay", () => {
        audio.play().catch((erro) => {
          console.warn("[MusicPlayer] Não foi possível retomar a transmissão:", erro);
          estado.tocando = false;
          elementos.status.textContent = "Não foi possível retomar a transmissão";
          atualizarBotaoPlay();
          salvarEstado();
        });
      }, { once: true });
    }

    audio.load();

    if (METADATA_URL) {
      buscarMetadados();
      window.setInterval(buscarMetadados, 60000);
    }

  }

  // Expor API pública se necessário
  window.MesceMusic = {
    tocar,
    pausar,
    definirVolume,
    getEstado: () => ({ ...estado }),
  };

  // Iniciar quando DOM estiver pronto
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
