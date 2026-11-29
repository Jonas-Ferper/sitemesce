"use strict";

document.documentElement.classList.add("js");

/*
 * MESCE — apresentação fotográfica da página inicial.
 */

let iniciadoInicio = false;
let controladorInicio = null;

function iniciar() {
  if (iniciadoInicio) {
    return;
  }
  iniciadoInicio = true;
  controladorInicio = new AbortController();
  iniciarLiturgia(controladorInicio.signal);
  iniciarCarrossel(controladorInicio.signal);
}

function limparInicio() {
  suspenderAgendamento();
  window.clearTimeout(estadoCarrossel.temporizadorLegenda);
  estadoCarrossel.temporizadorLegenda = null;
  if (controladorInicio) {
    controladorInicio.abort();
    controladorInicio = null;
  }
  estadoCarrossel.container = null;
  estadoCarrossel.stage = null;
  estadoCarrossel.legenda = null;
  estadoCarrossel.lista = [];
  estadoCarrossel.indice = -1;
  estadoCarrossel.pausadoPonteiro = false;
  estadoCarrossel.pausadoAba = false;
  estadoCarrossel.pausadoMovimento = false;
  estadoCarrossel.pausadoFoco = false;
  estadoCarrossel.pausadoManual = false;
  iniciadoInicio = false;
}

/* ---------- Apresentação fotográfica (dados.json) ---------- */

/*
 * No lugar do cartão com a logomarca, os perfis de todos os ministros
 * são exibidos em sequência, com transição suave a cada 3 segundos.
 * A logomarca permanece visível até o primeiro perfil carregar — e
 * continua no lugar se os dados ou as imagens não puderem ser lidos.
 * A rotação é suspensa ao passar o ponteiro pelo cartão e enquanto
 * a aba estiver em segundo plano.
 */

const estadoCarrossel = {
  container: null,
  stage: null,
  legenda: null,
  lista: [],
  indice: -1,
  temporizador: null,
  pausadoPonteiro: false,
  pausadoAba: false,
  pausadoMovimento: false,
  pausadoFoco: false,
  pausadoManual: false,
  temporizadorLegenda: null,
};

let promessaDadosMinistros = null;
const CHAVE_ULTIMO_SLIDE = "mesce:inicio:ultimo-ministro";

/* ---------- Informações litúrgicas do dia ---------- */

const CAMPOS_LEITURAS = [
  ["primeira_leitura", "1ª Leitura"],
  ["salmo", "Salmo"],
  ["segunda_leitura", "2ª Leitura"],
  ["aclamacao_ao_evangelho", "Aclamação ao Evangelho"],
  ["evangelho", "Evangelho"],
];

const ROTULOS_LEITURAS = Object.fromEntries(
  CAMPOS_LEITURAS.map(([campo, rotulo]) => [campo, rotulo])
);

function dadosDataLiturgica(iso) {
  const dataCivil = new Date(`${iso}T12:00:00Z`);
  return {
    iso,
    ano: iso.slice(0, 4),
    dia: dataCivil.getUTCDate(),
    semana: new Intl.DateTimeFormat("pt-BR", {
      timeZone: "UTC",
      weekday: "long",
    }).format(dataCivil),
    mesAno: new Intl.DateTimeFormat("pt-BR", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(dataCivil),
  };
}

function adicionarDadoLiturgico(lista, rotulo, valor) {
  if (!valor) return;
  const linha = document.createElement("div");
  const termo = document.createElement("dt");
  const descricao = document.createElement("dd");
  termo.textContent = rotulo;
  descricao.textContent = valor;
  linha.append(termo, descricao);
  lista.append(linha);
}

function criarLinhaReferencia(lista, rotulo, referencia) {
  if (typeof referencia !== "string" || !referencia.trim()) return;
  const linha = document.createElement("div");
  const termo = document.createElement("dt");
  const descricao = document.createElement("dd");
  termo.textContent = rotulo;
  descricao.textContent = referencia;
  linha.append(termo, descricao);
  lista.append(linha);
}

function leiturasDiferentes(a, b) {
  return CAMPOS_LEITURAS.some(([campo]) => (a?.[campo] || "") !== (b?.[campo] || ""));
}

function montarOutrasReferencias(dia, leiturasPrincipais) {
  const detalhes = document.getElementById("liturgia-dia-outras");
  const conteudo = document.getElementById("liturgia-dia-outras-conteudo");
  const blocos = [];
  conteudo.replaceChildren();

  const conjuntos = Array.isArray(dia.conjuntos) ? dia.conjuntos : [];
  conjuntos.forEach((conjunto, indice) => {
    if (!conjunto?.leituras || !leiturasDiferentes(conjunto.leituras, leiturasPrincipais)) return;
    const titulo = conjunto.rotulo || `Outra celebração (opção ${conjunto.ordem || indice + 1})`;
    blocos.push({ titulo, leituras: conjunto.leituras, adicionais: conjunto.leituras_adicionais });
  });

  const adicionais = Array.isArray(dia.leituras_adicionais) ? dia.leituras_adicionais : [];
  const agrupadas = new Map();
  adicionais.forEach((item) => {
    const tipo = item?.tipo;
    const referencia = item?.referencia;
    if (!ROTULOS_LEITURAS[tipo] || typeof referencia !== "string" || !referencia.trim()) return;
    if (!agrupadas.has(tipo)) agrupadas.set(tipo, new Set());
    agrupadas.get(tipo).add(referencia.trim());
  });
  const linhasAdicionais = [...agrupadas.entries()]
    .flatMap(([tipo, referencias]) => [...referencias].map((referencia) => [ROTULOS_LEITURAS[tipo], referencia]));
  if (linhasAdicionais.length) blocos.push({ titulo: "Referências adicionais", linhas: linhasAdicionais });

  blocos.forEach((bloco) => {
    const secao = document.createElement("section");
    secao.className = "liturgia-dia__outra-opcao";
    const titulo = document.createElement("h4");
    titulo.textContent = bloco.titulo;
    secao.append(titulo);
    const lista = document.createElement("dl");
    lista.className = "liturgia-dia__leituras-secundarias";
    if (bloco.leituras) {
      CAMPOS_LEITURAS.forEach(([campo, rotulo]) => criarLinhaReferencia(lista, rotulo, bloco.leituras[campo]));
      (Array.isArray(bloco.adicionais) ? bloco.adicionais : []).forEach((item) => {
        criarLinhaReferencia(lista, ROTULOS_LEITURAS[item?.tipo] || item?.rotulo_fonte || "Referência", item?.referencia);
      });
    } else {
      bloco.linhas.forEach(([rotulo, referencia]) => criarLinhaReferencia(lista, rotulo, referencia));
    }
    secao.append(lista);
    conteudo.append(secao);
  });
  detalhes.hidden = blocos.length === 0;
}

async function iniciarLiturgia(signal) {
  const estado = document.getElementById("liturgia-dia-estado");
  const registro = document.getElementById("liturgia-dia-registro");
  const anterior = document.getElementById("liturgia-dia-anterior");
  const proximo = document.getElementById("liturgia-dia-proximo");
  if (!estado || !registro || !anterior || !proximo) return;

  const limiteInicial = "2025-01-01";
  const limiteFinal = "2035-12-31";
  const calendarios = new Map();
  let dataSelecionada = Mesce.ferramentas.hojeISO("America/Fortaleza");
  let carregando = false;

  function atualizarBotoes() {
    anterior.disabled = carregando || dataSelecionada <= limiteInicial;
    proximo.disabled = carregando || dataSelecionada >= limiteFinal;
  }

  function exibirRegistro(dia, dataDia) {
    const data = document.getElementById("liturgia-dia-data");
    document.getElementById("liturgia-dia-numero").textContent = String(dataDia.dia);
    document.getElementById("liturgia-dia-semana").textContent = dataDia.semana;
    document.getElementById("liturgia-dia-mes-ano").textContent = dataDia.mesAno;
    data.dateTime = dia.data;

    document.getElementById("liturgia-dia-celebracao").textContent = dia.santo || dia.celebracao || "Dia litúrgico";
    const dados = document.getElementById("liturgia-dia-dados");
    dados.replaceChildren();
    adicionarDadoLiturgico(dados, "Tempo litúrgico", dia.tempo_liturgico);
    adicionarDadoLiturgico(dados, "Grau", dia.grau_liturgico);
    const corLiturgica = typeof dia.cor_liturgica === "string"
      ? dia.cor_liturgica.charAt(0).toLocaleUpperCase("pt-BR") + dia.cor_liturgica.slice(1)
      : dia.cor_liturgica;
    adicionarDadoLiturgico(dados, "Cor litúrgica", corLiturgica);
    adicionarDadoLiturgico(dados, "Ciclo", dia.ciclo_liturgico);

    const leituras = dia.leituras && typeof dia.leituras === "object" ? dia.leituras : {};
    const listaLeituras = document.getElementById("liturgia-dia-leituras");
    listaLeituras.replaceChildren();
    CAMPOS_LEITURAS.forEach(([campo, rotulo]) => criarLinhaReferencia(listaLeituras, rotulo, leituras[campo]));
    montarOutrasReferencias(dia, leituras);

  }

  async function mostrarData(iso) {
    dataSelecionada = iso;
    registro.hidden = true;
    estado.hidden = false;
    estado.textContent = "Carregando as informações litúrgicas…";
    carregando = true;
    atualizarBotoes();
    try {
      const ano = iso.slice(0, 4);
      if (!calendarios.has(ano)) {
        calendarios.set(ano, Mesce.ferramentas.carregarJSON(`lecionario/${ano}.json`));
      }
      const calendario = await calendarios.get(ano);
      if (signal?.aborted) return;
      const dia = Array.isArray(calendario) ? calendario.find((item) => item?.data === iso) : null;
      if (!dia) {
        estado.textContent = "Não há informações litúrgicas cadastradas para este dia.";
        return;
      }
      exibirRegistro(dia, dadosDataLiturgica(iso));
      estado.hidden = true;
      registro.hidden = false;
    } catch (erro) {
      if (signal?.aborted) return;
      calendarios.delete(iso.slice(0, 4));
      console.warn("Informações litúrgicas indisponíveis.", erro);
      estado.textContent = "As informações litúrgicas deste dia não estão disponíveis.";
    } finally {
      carregando = false;
      atualizarBotoes();
    }
  }

  function deslocarDia(diferenca) {
    if (carregando) return;
    const data = new Date(`${dataSelecionada}T12:00:00Z`);
    data.setUTCDate(data.getUTCDate() + diferenca);
    const novaData = data.toISOString().slice(0, 10);
    if (novaData < limiteInicial || novaData > limiteFinal) return;
    mostrarData(novaData);
  }

  anterior.addEventListener("click", () => deslocarDia(-1), { signal });
  proximo.addEventListener("click", () => deslocarDia(1), { signal });
  mostrarData(dataSelecionada);
}

function indiceInicialAleatorio(lista) {
  if (lista.length < 2) {
    return 0;
  }

  let imagemAnterior = "";
  try {
    imagemAnterior = window.localStorage.getItem(CHAVE_ULTIMO_SLIDE) || "";
  } catch (erro) {
    /* O carrossel continua aleatório se o navegador bloquear o armazenamento. */
  }

  const opcoes = lista
    .map((ministro, indice) => ({ ministro, indice }))
    .filter(({ ministro }) => ministro.imagem !== imagemAnterior);
  const escolhido = opcoes[Math.floor(Math.random() * opcoes.length)];
  return escolhido ? escolhido.indice : Math.floor(Math.random() * lista.length);
}

function salvarSlideAtual() {
  const ministro = estadoCarrossel.lista[estadoCarrossel.indice];
  if (!ministro) {
    return;
  }
  try {
    window.localStorage.setItem(CHAVE_ULTIMO_SLIDE, ministro.imagem);
  } catch (erro) {
    /* O carrossel funciona sem persistência entre visitas. */
  }
}

function dadosMinistros() {
  if (!promessaDadosMinistros) {
    promessaDadosMinistros = Mesce.ferramentas
      .carregarJSON("dados.json")
      .catch((erro) => {
        promessaDadosMinistros = null;
        throw erro;
      });
  }
  return promessaDadosMinistros;
}

/* Cria um slide por ministro com fotografia. */
function criarSlides(lista) {
  const stage = estadoCarrossel.stage;
  stage.replaceChildren();
  for (const ministro of lista) {
    const slide = document.createElement("div");
    slide.className = "carrossel__slide";
    slide.setAttribute("aria-hidden", "true");

    const img = document.createElement("img");
    /* O src só é atribuído quando o slide se aproxima do ativo (ver render),
     * para não baixar os 92 perfis de uma vez. */
    img.dataset.src = Mesce.ferramentas.caminhoPerfil(ministro.imagem);
    img.alt = `Fotografia de ${ministro.tratamento}`;
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 941;
    img.height = 1496;

    slide.append(img);
    stage.append(slide);
  }
}

function atualizarLegenda(nome) {
  const { legenda } = estadoCarrossel;
  if (!legenda) {
    return;
  }

  window.clearTimeout(estadoCarrossel.temporizadorLegenda);
  const reduzMovimento = typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!legenda.textContent || legenda.textContent === nome || reduzMovimento) {
    legenda.textContent = nome;
    legenda.hidden = !nome;
    legenda.classList.remove("carrossel__legenda--trocando");
    return;
  }

  legenda.classList.add("carrossel__legenda--trocando");
  estadoCarrossel.temporizadorLegenda = window.setTimeout(() => {
    legenda.textContent = nome;
    legenda.classList.remove("carrossel__legenda--trocando");
    estadoCarrossel.temporizadorLegenda = null;
  }, 180);
}

/* Posiciona os retratos e sincroniza a identificação. */
function render() {
  const { lista, indice, legenda } = estadoCarrossel;
  if (!lista.length) {
    return;
  }
  salvarSlideAtual();

  const n = lista.length;
  const slides = estadoCarrossel.stage.querySelectorAll(".carrossel__slide");
  slides.forEach((slide, i) => {
    let d = (i - indice + n) % n;
    if (d > 2) {
      d -= n;
    }
    slide.dataset.offset = String(d);
    slide.setAttribute("aria-hidden", d !== "0" ? "true" : "false");

    /* Carrega o perfil apenas dos slides próximos (-3..3), deixando os
     * demais sob demanda. */
    if (Math.abs(d) <= 3) {
      const img = slide.querySelector("img");
      if (img && !img.getAttribute("src") && img.dataset.src) {
        img.src = img.dataset.src;
      }
    }
  });

  if (legenda) {
    const ativo = lista[indice];
    const nome = ativo ? ativo.tratamento : "";
    atualizarLegenda(nome);
  }

  const logo = document.getElementById("carrossel-logo");
  if (logo && lista.length) {
    logo.classList.add("carrossel__fundo--fora");
  }
}

function go(i) {
  const { lista } = estadoCarrossel;
  if (!lista.length) {
    return;
  }
  estadoCarrossel.indice = (i + lista.length) % lista.length;
  render();
  reiniciar();
}

async function iniciarCarrossel(signal) {
  const container = document.getElementById("carrossel");
  if (!container || container.dataset.ativo === "true") {
    return;
  }

  let lista = [];
  try {
    const dados = await dadosMinistros();
    if (signal && signal.aborted) {
      return;
    }
    const ministros = (dados && Array.isArray(dados.ministros))
      ? dados.ministros
      : [];
    lista = ministros
      .map((m) =>
        m && typeof m === "object"
          ? {
              tratamento: Mesce.ferramentas.texto(m.tratamento),
              imagem: Mesce.ferramentas.texto(m.imagem),
            }
          : null
      )
      .filter(
        (m) => m && m.imagem && m.tratamento
      );
  } catch (erro) {
    console.warn("Apresentação fotográfica indisponível.", erro);
    return; /* A logomarca permanece no lugar. */
  }

  if (!lista.length || (signal && signal.aborted)) {
    return;
  }

  container.dataset.ativo = "true";
  estadoCarrossel.container = container;
  estadoCarrossel.stage = container.querySelector(".carrossel__stage");
  estadoCarrossel.legenda = document.getElementById("carrossel-legenda");
  estadoCarrossel.lista = lista;
  estadoCarrossel.indice = indiceInicialAleatorio(lista);

  criarSlides(lista);
  render();

  const controles = container.querySelector(".carrossel__controls");
  if (controles) {
    controles.hidden = false;
  }

  const btnPrev = container.querySelector(".carrossel__arrow--prev");
  const btnNext = container.querySelector(".carrossel__arrow--next");
  if (btnPrev) {
    btnPrev.addEventListener("click", () => go(estadoCarrossel.indice - 1), { signal });
  }
  if (btnNext) {
    btnNext.addEventListener("click", () => go(estadoCarrossel.indice + 1), { signal });
  }
  const preferenciaMovimento = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  estadoCarrossel.pausadoMovimento = Boolean(preferenciaMovimento && preferenciaMovimento.matches);

  const btnPausa = container.querySelector(".carrossel__pausa");
  if (btnPausa && lista.length > 1) {
    btnPausa.hidden = estadoCarrossel.pausadoMovimento;
    btnPausa.addEventListener("click", () => {
      estadoCarrossel.pausadoManual = !estadoCarrossel.pausadoManual;
      btnPausa.setAttribute(
        "aria-label",
        estadoCarrossel.pausadoManual ? "Retomar apresentação" : "Pausar apresentação"
      );
      btnPausa.setAttribute("aria-pressed", String(estadoCarrossel.pausadoManual));
      sincronizarCarrossel();
    }, { signal });
  }

  if (preferenciaMovimento) {
    const atualizarPreferencia = (evt) => {
      if (btnPausa && lista.length > 1) {
        btnPausa.hidden = evt.matches;
        if (evt.matches) {
          estadoCarrossel.pausadoManual = false;
          btnPausa.setAttribute("aria-pressed", "false");
          btnPausa.setAttribute("aria-label", "Pausar apresentação");
        }
      }
      pausarCarrossel("pausadoMovimento", evt.matches);
    };
    if (typeof preferenciaMovimento.addEventListener === "function") {
      preferenciaMovimento.addEventListener("change", atualizarPreferencia, { signal });
    } else if (typeof preferenciaMovimento.addListener === "function") {
      preferenciaMovimento.addListener(atualizarPreferencia);
    }
  }

  if (typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches) {
    container.addEventListener("pointerenter", () => pausarCarrossel("pausadoPonteiro", true), { signal });
    container.addEventListener("pointerleave", () => pausarCarrossel("pausadoPonteiro", false), { signal });
  }

  document.addEventListener(
    "visibilitychange",
    () => pausarCarrossel("pausadoAba", document.hidden),
    { signal }
  );

  /* Pausa também enquanto o foco estiver dentro do carrossel. */
  container.addEventListener("focusin", () => pausarCarrossel("pausadoFoco", true), { signal });
  container.addEventListener("focusout", () => pausarCarrossel("pausadoFoco", false), { signal });

  /* Navegação por teclado restrita ao carrossel focado (não bloqueia a rolagem da página). */
  container.addEventListener("keydown", (evt) => {
    if (evt.key === "ArrowLeft") {
      evt.preventDefault();
      go(estadoCarrossel.indice - 1);
    } else if (evt.key === "ArrowRight") {
      evt.preventDefault();
      go(estadoCarrossel.indice + 1);
    }
  }, { signal });

  /* Swipe simples no stage. */
  let startX = null;
  const stage = estadoCarrossel.stage;
  stage.addEventListener("pointerdown", (e) => { startX = e.clientX; }, { signal });
  stage.addEventListener("pointerup", (e) => {
    if (startX !== null && Math.abs(e.clientX - startX) > 35) {
      go(estadoCarrossel.indice + (e.clientX < startX ? 1 : -1));
    }
    startX = null;
  }, { signal });

  agendarCarrossel();
}

function reiniciar() {
  suspenderAgendamento();
  agendarCarrossel();
}

function agendarCarrossel() {
  if (
    estadoCarrossel.temporizador ||
    estadoCarrossel.pausadoPonteiro ||
    estadoCarrossel.pausadoAba ||
    estadoCarrossel.pausadoMovimento ||
    estadoCarrossel.pausadoFoco ||
    estadoCarrossel.pausadoManual
  ) {
    return;
  }
  estadoCarrossel.temporizador = setInterval(() => {
    go(estadoCarrossel.indice + 1);
  }, 3300);
}

function suspenderAgendamento() {
  clearInterval(estadoCarrossel.temporizador);
  estadoCarrossel.temporizador = null;
}

function pausarCarrossel(chave, valor) {
  if (!(chave in estadoCarrossel)) {
    return;
  }
  estadoCarrossel[chave] = valor;
  sincronizarCarrossel();
}

function sincronizarCarrossel() {
  const {
    pausadoPonteiro,
    pausadoAba,
    pausadoMovimento,
    pausadoFoco,
    pausadoManual,
  } = estadoCarrossel;
  if (pausadoPonteiro || pausadoAba || pausadoMovimento || pausadoFoco || pausadoManual) {
    suspenderAgendamento();
  } else {
    agendarCarrossel();
  }
}

window.MescePageInit = iniciar;
window.MescePageCleanup = limparInicio;
document.addEventListener("DOMContentLoaded", iniciar);
