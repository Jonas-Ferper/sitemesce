import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const ORIGIN = "https://mesce-radio.jfernandesp.workers.dev";
const paginas = ["index.html", "ministros.html", "agenda.html", "formacao.html", "documentos.html"];

test("configuração declara somente o relay HTTPS esperado", async () => {
  const config = await readFile("radio-config.js", "utf8");
  const window = {};
  vm.runInNewContext(config, { window });
  assert.equal(window.MESCE_RADIO_PROXY_BASE, ORIGIN);
  assert.equal(new URL(window.MESCE_RADIO_PROXY_BASE).protocol, "https:");
  assert.doesNotMatch(config, /\[[^\]]+\]\(https?:\/\//);
});

test("todas as páginas carregam config antes do player e mantêm os controles", async () => {
  for (const pagina of paginas) {
    const html = await readFile(pagina, "utf8");
    const comum = html.indexOf("comum.js");
    const config = html.indexOf("radio-config.js");
    const player = html.indexOf("music-player.js");
    assert.ok(comum >= 0 && config > comum && player > config, `${pagina}: ordem dos scripts compartilhados`);
    assert.match(html, /id="music-play"/);
    assert.match(html, /id="music-volume-btn"/);
    assert.match(html, /id="music-volume"/);
    assert.match(html, /id="music-status"/);
  }
  const player = await readFile("music-player.js", "utf8");
  assert.match(player, /mainAtual\.replaceWith\(novaMain\)/);
  assert.equal([...player.matchAll(/audio\s*=\s*new Audio\(\)/g)].length, 1);
});

test("SPA executa o módulo da rota e mantém Audio; Documentos não importa módulo", async () => {
  const importados = [];
  const inicializados = [];
  let appWindow;
  const app = await avviaPlayer({
    caminhoInicial: "/documentos.html",
    importadorModulo: async (href) => {
      const modulo = new URL(href).pathname.split("/").pop();
      importados.push(modulo);
      appWindow.MescePageInit = () => inicializados.push(modulo);
    },
  });
  appWindow = app.window;
  const streamOriginal = app.audio.src;
  const rotas = [
    ["/index.html", "inicio.js"],
    ["/ministros.html", "ministros.js"],
    ["/agenda.html", "agenda.js"],
    ["/formacao.html", "formacao.js"],
    ["/documentos.html", null],
  ];

  for (const [rota, moduloEsperado] of rotas) {
    const totalImportadoAntes = importados.length;
    let prevenido = false;
    const link = {
      href: `https://example.test${rota}`,
      target: "",
      hasAttribute: () => false,
    };
    app.documentListeners.get("click")({
      target: { closest: () => link },
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      preventDefault() { prevenido = true; },
    });
    await new Promise((resolve) => {
      const aguardarRota = () => {
        if (app.location.pathname === rota || app.warnings.length) return resolve();
        setTimeout(aguardarRota, 5);
      };
      aguardarRota();
    });
    assert.equal(app.warnings.length, 0, JSON.stringify(app.warnings));
    assert.equal(prevenido, true, `a rota ${rota} deve usar navegação SPA`);
    assert.equal(app.location.pathname, rota);
    if (moduloEsperado) {
      assert.equal(importados.at(-1), moduloEsperado);
      assert.equal(inicializados.at(-1), moduloEsperado);
    } else {
      assert.equal(importados.length, totalImportadoAntes);
      assert.equal(app.window.MescePageInit, null);
    }
    assert.equal(app.audioInstances.length, 1);
    assert.equal(app.audio, app.audioInstances[0]);
    assert.equal(app.audio.src, streamOriginal);
  }
  assert.deepEqual(importados, ["inicio.js", "ministros.js", "agenda.js", "formacao.js"]);
  assert.deepEqual(inicializados, importados);
});

test("player usa endpoints HTTPS do relay e não tem caminho HTTP ou áudio local", async () => {
  const player = await readFile("music-player.js", "utf8");
  assert.match(player, /`\$\{BASE_RELAY\}\/stream`/);
  assert.match(player, /`\$\{BASE_RELAY\}\/metadata`/);
  assert.doesNotMatch(player, /http:\/\/|167\.114\.131\.90/);
  assert.doesNotMatch(player, /\.mp3|\.m3u|\.pls|\.ogg|\.wav/i);
  for (const pagina of paginas) {
    const html = await readFile(pagina, "utf8");
    assert.doesNotMatch(html, /<audio\b|(?:src|href)=["'][^"']+\.(?:mp3|m4a|ogg|wav|flac|aac|m3u|pls)(?:[?#][^"']*)?["']/i);
  }
});

class Elemento {
  constructor() { this.style = {}; this.listeners = new Map(); this.attributes = {}; this.value = "0.7"; }
  addEventListener(tipo, callback, options = {}) {
    const lista = this.listeners.get(tipo) || [];
    lista.push({ callback, once: typeof options === "object" && options.once === true });
    this.listeners.set(tipo, lista);
  }
  setAttribute(nome, valor) { this.attributes[nome] = String(valor); }
  click() { this.dispatch("click", { target: this }); }
  dispatch(tipo, evento = { type: tipo }) {
    const lista = this.listeners.get(tipo) || [];
    for (const listener of [...lista]) {
      listener.callback(evento);
      if (listener.once) lista.splice(lista.indexOf(listener), 1);
    }
  }
}

class AudioMock {
  constructor({ rejectPlay = false } = {}) {
    this.listeners = new Map();
    this.paused = true;
    this._volume = 1;
    this._muted = false;
    this.error = null;
    this.rejectPlay = rejectPlay;
    this.playCalls = 0;
    this.loadCalls = 0;
  }
  addEventListener(tipo, callback, options = {}) {
    const lista = this.listeners.get(tipo) || [];
    lista.push({ callback, once: typeof options === "object" && options.once === true });
    this.listeners.set(tipo, lista);
  }
  dispatch(tipo) {
    const lista = this.listeners.get(tipo) || [];
    for (const listener of [...lista]) {
      listener.callback({ type: tipo });
      if (listener.once) lista.splice(lista.indexOf(listener), 1);
    }
  }
  set volume(valor) { this._volume = valor; this.dispatch("volumechange"); }
  get volume() { return this._volume; }
  set muted(valor) { this._muted = valor; this.dispatch("volumechange"); }
  get muted() { return this._muted; }
  load() { this.loadCalls += 1; }
  play() {
    this.playCalls += 1;
    if (this.rejectPlay) return Promise.reject(new Error("Autoplay bloqueado"));
    this.paused = false;
    this.dispatch("play");
    return Promise.resolve();
  }
  pause() { this.paused = true; this.dispatch("pause"); }
}

async function avviaPlayer({
  protocolo = "https:", relay = ORIGIN, fetchImpl, estadoSalvo, rejectPlay = false,
  caminhoInicial = "/index.html", importadorModulo,
} = {}) {
  const nomes = ["music-titulo", "music-artista", "music-play", "music-volume-btn", "music-volume", "music-status"];
  const elementos = Object.fromEntries(nomes.map((nome) => [nome, new Elemento()]));
  elementos["music-titulo"].textContent = "";
  elementos["music-artista"].textContent = "";
  elementos["music-status"].textContent = "";
  elementos["music-play"].setAttribute = Elemento.prototype.setAttribute;
  elementos["music-volume-btn"].setAttribute = Elemento.prototype.setAttribute;
  const iconeVolume = new Elemento();
  const iconeMudo = new Elemento();
  const iconePlay = new Elemento();
  const iconePause = new Elemento();
  const container = {
    querySelector(seletor) {
      if (seletor.startsWith("#")) return elementos[seletor.slice(1)] || null;
      return ({ ".music-player__icone-volume": iconeVolume, ".music-player__icone-mudo": iconeMudo,
        ".music-player__icone-play": iconePlay, ".music-player__icone-pause": iconePause })[seletor] || null;
    },
  };
  const documentListeners = new Map();
  const windowListeners = new Map();
  const storage = new Map();
  if (estadoSalvo) storage.set("mesce_music_state", JSON.stringify(estadoSalvo));
  const audioInstances = [];
  const criarMain = () => ({ focus() {}, replaceWith(novoMain) { mainAtual = novoMain; } });
  let mainAtual = criarMain();
  const location = {
    protocol: protocolo,
    hostname: "example.test",
    origin: `${protocolo}//example.test`,
    pathname: caminhoInicial,
    href: `${protocolo}//example.test${caminhoInicial}`,
  };
  const document = {
    readyState: "complete",
    title: "MESCE",
    querySelector(seletor) {
      if (seletor === ".rodape .music-player") return container;
      if (seletor === "main#conteudo") return mainAtual;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener(tipo, callback) { documentListeners.set(tipo, callback); },
    getElementById: () => null,
    importNode(node) { return node; },
    head: { append() {} },
    body: { append() {} },
  };
  const window = {
    MESCE_RADIO_PROXY_BASE: relay,
    location,
    addEventListener(tipo, callback) { windowListeners.set(tipo, callback); },
    setInterval() {},
    scrollTo() {},
  };
  const warnings = [];
  class DOMParserMock {
    parseFromString(html) {
      const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(([, src]) => ({
        getAttribute: (name) => name === "src" ? src : null,
      }));
      const titulo = html.match(/<title>(.*?)<\/title>/i)?.[1] || "MESCE";
      const novaMain = criarMain();
      return {
        title: titulo,
        querySelector(seletor) { return seletor === "main#conteudo" ? novaMain : null; },
        querySelectorAll(seletor) { return seletor === "script[src]" ? scripts : []; },
      };
    }
  }
  const defaultFetch = async (url) => {
    const parsed = new URL(String(url), location.href);
    if (parsed.pathname.endsWith("/metadata")) {
      return new Response(JSON.stringify({ songtitle: "Artista - Faixa" }), { status: 200 });
    }
    const pagina = parsed.pathname.split("/").pop() || "index.html";
    return new Response(await readFile(pagina, "utf8"), { status: 200 });
  };
  const importarModulo = importadorModulo || (async () => {});
  const context = {
    window, document, location,
    sessionStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    Audio: class extends AudioMock { constructor() { super({ rejectPlay }); audioInstances.push(this); } },
    fetch: fetchImpl || defaultFetch,
    URL, console: { warn(...args) { warnings.push(args.map((arg) => String(arg))); }, error() {} }, requestAnimationFrame(callback) { callback(); },
    history: { pushState(_state, _title, href) { const next = new URL(href); location.pathname = next.pathname; location.href = next.href; } },
    DOMParser: DOMParserMock,
  };
  let playerCode = await readFile("music-player.js", "utf8");
  const importStatement = "await import(modulo.href);";
  assert.equal(playerCode.split(importStatement).length - 1, 1, "ponto de importação do módulo SPA");
  // O VM do Node não fornece loader dinâmico sem flags experimentais; adapte só a importação.
  playerCode = playerCode.replace(importStatement, "await window.__importPageModule(modulo.href);");
  window.__importPageModule = importarModulo;
  vm.runInNewContext(playerCode, context);
  return { elementos, storage, audio: audioInstances[0], audioInstances, window, document, documentListeners, windowListeners, location, warnings };
}

test("player mantém stream, controles, silêncio, volume e metadados no relay", async () => {
  const urls = [];
  const player = await avviaPlayer({ fetchImpl: async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify({ songtitle: "Artista - Faixa" }), { headers: { "Content-Type": "application/json" } });
  } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(player.audio.src, `${ORIGIN}/stream`);
  assert.deepEqual(urls, [`${ORIGIN}/metadata`]);
  assert.equal(player.elementos["music-titulo"].textContent, "Faixa");
  assert.equal(player.elementos["music-artista"].textContent, "Artista");
  player.elementos["music-play"].click();
  assert.equal(player.audio.paused, false);
  assert.equal(player.window.MesceMusic.getEstado().tocando, true);
  player.elementos["music-volume"].dispatch("input", { target: { value: "0.4" } });
  assert.equal(player.audio.volume, 0.4);
  player.elementos["music-volume-btn"].click();
  assert.equal(player.audio.muted, true);
  assert.match(player.storage.get("mesce_music_state"), /"mudo":true/);
  player.elementos["music-play"].click();
  assert.equal(player.audio.paused, true);
  player.audio.dispatch("error");
  assert.equal(player.elementos["music-status"].textContent, "Não foi possível conectar à transmissão");
  assert.equal(player.window.MesceMusic.getEstado().tocando, false);
});

test("estado salvo restaura volume e mute e retoma somente após canplay", async () => {
  const player = await avviaPlayer({
    estadoSalvo: { volume: 0.35, mudo: true, tocando: true },
  });
  assert.equal(player.audio.volume, 0.35);
  assert.equal(player.audio.muted, true);
  assert.equal(player.elementos["music-volume"].value, 0.35);
  assert.equal(player.elementos["music-volume"].attributes["aria-valuenow"], "35");
  assert.equal(player.audio.paused, true);
  assert.equal(player.window.MesceMusic.getEstado().tocando, false);
  assert.equal(JSON.parse(player.storage.get("mesce_music_state")).tocando, false);
  assert.equal(player.audio.playCalls, 0);

  player.audio.dispatch("canplay");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(player.audio.playCalls, 1);
  assert.equal(player.audio.paused, false);
  assert.equal(player.window.MesceMusic.getEstado().tocando, true);
  assert.equal(JSON.parse(player.storage.get("mesce_music_state")).tocando, true);

  player.audio.dispatch("canplay");
  assert.equal(player.audio.playCalls, 1, "listener { once: true } deve executar uma vez");
});

test("rejeição de play após canplay sincroniza botão, áudio e sessionStorage", async () => {
  const player = await avviaPlayer({
    estadoSalvo: { volume: 0.6, mudo: false, tocando: true },
    rejectPlay: true,
  });
  player.audio.dispatch("canplay");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(player.audio.playCalls, 1);
  assert.equal(player.audio.paused, true);
  assert.equal(player.window.MesceMusic.getEstado().tocando, false);
  assert.equal(JSON.parse(player.storage.get("mesce_music_state")).tocando, false);
  assert.equal(player.elementos["music-play"].attributes["aria-label"], "Tocar");
  assert.equal(player.elementos["music-status"].textContent, "Não foi possível retomar a transmissão");
  player.audio.dispatch("canplay");
  assert.equal(player.audio.playCalls, 1);
});

test("relay inválido persiste estado parado e nunca usa HTTP, mesmo em localhost", async () => {
  const local = await avviaPlayer({ protocolo: "http:", relay: ORIGIN });
  assert.equal(local.audio.src, `${ORIGIN}/stream`);
  assert.match(local.audio.src, /^https:/);

  const invalido = await avviaPlayer({
    protocolo: "https:",
    relay: "http://167.114.131.90:4490",
    estadoSalvo: { volume: 0.7, mudo: false, tocando: true },
  });
  assert.equal(invalido.audio.src, undefined);
  assert.equal(invalido.elementos["music-play"].disabled, true);
  assert.equal(invalido.audio.paused, true);
  assert.equal(invalido.window.MesceMusic.getEstado().tocando, false);
  assert.equal(JSON.parse(invalido.storage.get("mesce_music_state")).tocando, false);
});

test("Worker encaminha áudio e metadados por seus endpoints fixos", async () => {
  const source = await readFile("radio-worker/src/index.js", "utf8");
  const { default: worker } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  const fetchOriginal = globalThis.fetch;
  const upstreamUrls = [];
  try {
    globalThis.fetch = async (url) => {
      upstreamUrls.push(String(url));
      if (String(url).includes("/stats?")) {
        return new Response('mesceRadioMetadata({"songtitle":"Artista - Faixa"});', { status: 200 });
      }
      return new Response("stream-bytes", { status: 200, headers: { "Content-Type": "audio/mpeg" } });
    };
    const env = { SITE_ORIGIN: "https://site.example" };
    const audio = await worker.fetch(new Request(`${ORIGIN}/stream`, { headers: { Origin: env.SITE_ORIGIN } }), env);
    assert.equal(audio.status, 200);
    assert.equal(audio.headers.get("Access-Control-Allow-Origin"), env.SITE_ORIGIN);
    assert.equal(await audio.text(), "stream-bytes");
    const metadata = await worker.fetch(new Request(`${ORIGIN}/metadata`, { headers: { Origin: env.SITE_ORIGIN } }), env);
    assert.equal(metadata.status, 200);
    assert.deepEqual(await metadata.json(), { songtitle: "Artista - Faixa" });
    assert.ok(upstreamUrls.some((url) => url === "http://167.114.131.90:4490/stream/1/"));
    assert.ok(upstreamUrls.some((url) => url.startsWith("http://167.114.131.90:4490/stats?")));
    const recusada = await worker.fetch(new Request(`${ORIGIN}/metadata`, { headers: { Origin: "https://outro.example" } }), env);
    assert.equal(recusada.status, 403);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
