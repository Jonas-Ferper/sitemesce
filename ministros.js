"use strict";

/*
 * MESCE — página dos ministros.
 * Carrega dados.json, monta o catálogo por comunidade e abre os perfis
 * no modal compartilhado (comum.js). Aceita ?comunidade=FiltroInicial
 * para abrir a página já com a comunidade selecionada.
 */

const estadoMinistros = {
  ministros: [],
  comunidades: [],
  busca: "",
  filtro: "",
};

const els = {};

let iniciadoMinistros = false;

function iniciar() {
  if (iniciadoMinistros) {
    return;
  }
  iniciadoMinistros = true;
  els.busca = document.getElementById("busca");
  els.filtro = document.getElementById("filtro-comunidade");
  els.carregando = document.getElementById("carregando");
  els.erro = document.getElementById("erro");
  els.semResultados = document.getElementById("sem-resultados");
  els.semResultadosTexto = document.getElementById("sem-resultados-texto");
  els.lista = document.getElementById("lista-comunidades");

  configurarEventos();
  carregarDados();
}

function configurarEventos() {
  if (els.busca) {
    els.busca.disabled = true;
    els.busca.addEventListener("input", (evento) => {
      estadoMinistros.busca = evento.target.value;
      renderizar();
    });
  }

  if (els.filtro) {
    els.filtro.disabled = true;
    els.filtro.addEventListener("change", (evento) => {
      estadoMinistros.filtro = evento.target.value;
      renderizar();
    });
  }
}

async function carregarDados() {
  try {
    const ferramentas = Mesce.ferramentas;
    const dados = await ferramentas.carregarJSON("dados.json");

    if (!dados || !Array.isArray(dados.ministros)) {
      throw new Error("O arquivo dados.json não contém a lista de ministros.");
    }

    estadoMinistros.ministros = dados.ministros
      .filter((item) => item && typeof item === "object")
      .map((item, indice) => ({
        id: ferramentas.texto(item.id) || `registro-${indice}`,
        tratamento: ferramentas.texto(item.tratamento) || "Sem nome",
        comunidade: ferramentas.texto(item.comunidade) || "Comunidade não informada",
        imagem: ferramentas.texto(item.imagem),
      }));

    const comunidadesInformadas = Array.isArray(dados.comunidades)
      ? dados.comunidades.map(ferramentas.texto).filter(Boolean)
      : [];
    estadoMinistros.comunidades = comunidadesInformadas.length
      ? [...new Set(comunidadesInformadas)]
      : [...new Set(estadoMinistros.ministros.map((item) => item.comunidade))];

    preencherFiltro();
    aplicarFiltroDaURL();
    habilitarControles();

    if (els.carregando) {
      els.carregando.hidden = true;
    }
    if (els.erro) {
      els.erro.hidden = true;
    }

    renderizar();
  } catch (erro) {
    console.error(erro);
    if (els.carregando) {
      els.carregando.hidden = true;
    }
    if (els.erro) {
      els.erro.hidden = false;
    }
    if (els.contagem) {
      els.contagem.textContent = "Dados indisponíveis";
    }
    habilitarControles(false);
  }
}

function preencherFiltro() {
  if (!els.filtro) {
    return;
  }
  for (const comunidade of estadoMinistros.comunidades) {
    const opcao = document.createElement("option");
    opcao.value = comunidade;
    opcao.textContent = comunidade;
    els.filtro.append(opcao);
  }
}

/* Aceita ?comunidade= (usada nos links da página inicial). */
function aplicarFiltroDaURL() {
  if (!els.filtro) {
    return;
  }
  const brutas = new URLSearchParams(location.search).getAll("comunidade");
  for (const bruta of brutas) {
    const pedido = Mesce.ferramentas.normalizar(bruta);
    if (!pedido) {
      continue;
    }
    const encontrada = estadoMinistros.comunidades.find(
      (comunidade) => Mesce.ferramentas.normalizar(comunidade) === pedido
    );
    if (encontrada) {
      els.filtro.value = encontrada;
      estadoMinistros.filtro = encontrada;
      return;
    }
  }
}

function habilitarControles(habilitar = true) {
  if (els.busca) {
    els.busca.disabled = !habilitar;
  }
  if (els.filtro) {
    els.filtro.disabled = !habilitar;
  }
}

function renderizar() {
  const encontrados = filtrarMinistros();

  if (els.lista) {
    els.lista.replaceChildren();
  }
  if (els.semResultados) {
    els.semResultados.hidden = encontrados.length > 0;
  }

  if (!encontrados.length) {
    atualizarMensagemSemResultados();
    return;
  }

  const grupos = new Map();
  for (const ministro of encontrados) {
    if (!grupos.has(ministro.comunidade)) {
      grupos.set(ministro.comunidade, []);
    }
    grupos.get(ministro.comunidade).push(ministro);
  }

  let indiceGrupo = 0;
  for (const [comunidade, ministros] of grupos) {
    els.lista.append(criarGrupo(comunidade, ministros, indiceGrupo));
    indiceGrupo += 1;
  }
}

function filtrarMinistros() {
  const ferramentas = Mesce.ferramentas;
  const termos = ferramentas.normalizar(estadoMinistros.busca)
    .split(" ")
    .filter(Boolean);

  return estadoMinistros.ministros.filter((ministro) => {
    if (
      estadoMinistros.filtro &&
      ferramentas.normalizar(ministro.comunidade) !==
        ferramentas.normalizar(estadoMinistros.filtro)
    ) {
      return false;
    }

    if (!termos.length) {
      return true;
    }

    const nomes = ferramentas.normalizar(ministro.tratamento);
    return termos.every((termo) => nomes.includes(termo));
  });
}

function atualizarMensagemSemResultados() {
  if (!els.semResultadosTexto) {
    return;
  }
  const busca = estadoMinistros.busca.trim();
  const filtro = estadoMinistros.filtro;

  if (busca) {
    const sufixo = filtro ? ` na comunidade “${filtro}”` : "";
    els.semResultadosTexto.textContent =
      `Não encontramos ministros para “${busca}”${sufixo}. ` +
      "Tente outro nome ou selecione “Todas as comunidades”.";
    return;
  }

  if (filtro) {
    els.semResultadosTexto.textContent =
      `A comunidade “${filtro}” não possui ministros cadastrados.`;
    return;
  }

  els.semResultadosTexto.textContent =
    "Tente outro nome ou selecione “Todas as comunidades”.";
}

function criarGrupo(comunidade, ministros, indice) {
  const secao = document.createElement("section");
  secao.className = "grupo-comunidade";

  const tituloId = `grupo-comunidade-${indice}`;
  secao.setAttribute("aria-labelledby", tituloId);

  const cabecalho = document.createElement("div");
  cabecalho.className = "grupo-comunidade__cabecalho";

  const titulo = document.createElement("h2");
  titulo.id = tituloId;
  titulo.textContent = comunidade;

  const quantidade = document.createElement("span");
  quantidade.className = "chip";
  quantidade.textContent = `${ministros.length} ${
    ministros.length === 1 ? "ministro" : "ministros"
  }`;

  const linha = document.createElement("span");
  linha.className = "grupo-comunidade__linha";
  linha.setAttribute("aria-hidden", "true");

  cabecalho.append(titulo, quantidade, linha);

  const grade = document.createElement("div");
  grade.className = "grade";

  for (const ministro of ministros) {
    grade.append(criarCartao(ministro));
  }

  secao.append(cabecalho, grade);
  return secao;
}

function criarCartao(ministro) {
  const artigo = document.createElement("article");
  artigo.className = "cartao-ministro";

  const foto = document.createElement("div");
  foto.className = "cartao-ministro__foto";

  if (ministro.imagem) {
    const imagem = document.createElement("img");
    imagem.src = Mesce.ferramentas.caminhoMiniatura(ministro.imagem);
    imagem.alt = `Fotografia de ${ministro.tratamento}`;
    imagem.loading = "lazy";
    imagem.decoding = "async";
    imagem.width = 104;
    imagem.height = 104;
    imagem.addEventListener("error", () => {
      imagem.remove();
      if (!foto.querySelector(".foto-placeholder")) {
        foto.append(Mesce.ferramentas.placeholder(ministro.tratamento));
      }
    });
    foto.append(imagem);
  } else {
    foto.append(Mesce.ferramentas.placeholder(ministro.tratamento));
  }

  const nome = document.createElement("h3");
  nome.className = "cartao-ministro__nome";
  nome.textContent = ministro.tratamento;

  const comunidade = document.createElement("p");
  comunidade.className = "cartao-ministro__comunidade";
  comunidade.textContent = ministro.comunidade;

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "cartao-ministro__botao";
  botao.textContent = "Ver perfil";
  botao.setAttribute("aria-label", `Ver perfil de ${ministro.tratamento}`);
  botao.addEventListener("click", () => {
    Mesce.abrirPerfil(
      {
        id: ministro.id,
        nome: ministro.tratamento,
        comunidade: ministro.comunidade,
        imagem: ministro.imagem,
        com_missao: true,
      },
      botao
    );
  });

  artigo.append(foto, nome, comunidade, botao);
  return artigo;
}

function limparMinistros() {
  iniciadoMinistros = false;
}

window.MescePageInit = iniciar;
window.MescePageCleanup = limparMinistros;
document.addEventListener("DOMContentLoaded", iniciar);
