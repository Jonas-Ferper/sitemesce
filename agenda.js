"use strict";

/*
 * MESCE — página da agenda dos serviços ao altar.
 * Fonte única: agenda/agenda.json (mesma usada pela página inicial).
 * O "hoje" considera o fuso da paróquia (America/Fortaleza). Datas são
 * tratadas como calendário civil,
 * sem deslocamento de fuso.
 *
 * A navegação por mês fica disponível assim que existirem celebrações
 * cadastradas; com a coleção vazia, a página apresenta um estado de
 * agenda sem programação.
 */

const estadoAgenda = {
  celebracoes: [],
  fuso: "America/Fortaleza",
  local: "",
  catalogo: null,
  mes: 0,
  ano: 1970,
};

const elsAgenda = {};

let iniciadoAgenda = false;

function iniciarAgenda() {
  if (iniciadoAgenda) {
    return;
  }
  iniciadoAgenda = true;
  elsAgenda.anterior = document.getElementById("agenda-anterior");
  elsAgenda.proximo = document.getElementById("agenda-proximo");
  elsAgenda.hoje = document.getElementById("agenda-hoje");
  elsAgenda.mesAtual = document.getElementById("agenda-mes-atual");
  elsAgenda.resumo = document.getElementById("agenda-resumo");
  elsAgenda.controles = document.getElementById("agenda-controles");
  elsAgenda.lista = document.getElementById("agenda-lista");
  elsAgenda.imprimir = document.getElementById("agenda-imprimir");
  elsAgenda.topo = document.querySelector(".agenda-topo");
  elsAgenda.proxima = document.getElementById("agenda-proxima");
  elsAgenda.proximaData = document.getElementById("agenda-proxima-data");
  elsAgenda.proximaNome = document.getElementById("agenda-proxima-nome");
  elsAgenda.proximaHora = document.getElementById("agenda-proxima-hora");
  elsAgenda.proximaMinistros = document.getElementById("agenda-proxima-ministros");

  configurarEventos();
  carregarAgenda();
}

function configurarEventos() {
  if (elsAgenda.anterior) {
    elsAgenda.anterior.addEventListener("click", () => {
      moverMes(-1);
    });
  }
  if (elsAgenda.proximo) {
    elsAgenda.proximo.addEventListener("click", () => {
      moverMes(1);
    });
  }
  if (elsAgenda.hoje) {
    elsAgenda.hoje.addEventListener("click", voltarAoMesAtual);
  }
  if (elsAgenda.imprimir) {
    elsAgenda.imprimir.addEventListener("click", () => {
      Mesce.imprimir();
    });
  }
}

async function carregarAgenda() {
  const ferramentas = Mesce.ferramentas;
  try {
    const agenda = await ferramentas.carregarAgenda();

    estadoAgenda.fuso = ferramentas.texto(agenda && agenda.fuso) || "America/Fortaleza";
    estadoAgenda.local = ferramentas.texto(agenda && agenda.local);
    estadoAgenda.catalogo = agenda && agenda.catalogo ? agenda.catalogo : {};
    estadoAgenda.celebracoes = (agenda && Array.isArray(agenda.celebracoes))
      ? agenda.celebracoes
          .map((c) => c && typeof c === "object" ? c : null)
          .filter(Boolean)
          .filter((c) => ferramentas.parseISO(c.data))
          .map((c, indice) => ({
            id: ferramentas.texto(c.id) || `${c.data}-${indice}`,
            data: ferramentas.parseISO(c.data),
            iso: c.data,
            horario: ferramentas.texto(c.horario),
            celebracao: ferramentas.texto(c.celebracao),
            ministerios: Array.isArray(c.ministerios) ? c.ministerios : [],
            observacoes: ferramentas.texto(c.observacoes),
          }))
          .sort(ferramentas.compararDataHora)
      : [];

    esconderEstadosDeCarga();

    if (!estadoAgenda.celebracoes.length) {
      agendaVazia();
      return;
    }

    atualizarLocal();
    habilitarControles(true);
    atualizarProximaCelebracao();

    voltarAoMesAtual();
  } catch (erro) {
    console.error(erro);
    esconderEstadosDeCarga();
    agendaErro();
  }
}

function esconderEstadosDeCarga() {
  const carga = document.getElementById("agenda-carregando");
  if (carga) {
    carga.hidden = true;
  }
}

function atualizarLocal() {
  const local = document.getElementById("agenda-local");
  if (local) {
    local.textContent =
      estadoAgenda.local || "Matriz São Francisco de Assis";
  }
}

function capitalizar(valor) {
  const texto = Mesce.ferramentas.texto(valor);
  return texto
    ? texto.charAt(0).toLocaleUpperCase("pt-BR") + texto.slice(1)
    : "";
}

function dataPorExtenso(y, m, d) {
  return `${String(d).padStart(2, "0")} de ${Mesce.ferramentas.nomeMes(m)} de ${y}`;
}

function contagem(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

/*
 * Cartão de destaque da abertura: primeira celebração a partir de hoje,
 * incluindo o próprio dia. É apenas um resumo; a lista mensal continua
 * sendo a fonte completa da programação.
 */
function mostrarProxima(visivel) {
  if (elsAgenda.proxima) {
    elsAgenda.proxima.hidden = !visivel;
  }
  if (elsAgenda.topo) {
    elsAgenda.topo.classList.toggle("agenda-topo--sem-proxima", !visivel);
  }
}

function atualizarProximaCelebracao() {
  if (!elsAgenda.proxima) {
    return;
  }

  const ferramentas = Mesce.ferramentas;
  const hoje = ferramentas.hojeISO(estadoAgenda.fuso);
  const agora = ferramentas.horaAgora(estadoAgenda.fuso);
  const proxima = estadoAgenda.celebracoes.find((celebracao) =>
    ferramentas.ehCelebracaoFutura(celebracao, hoje, agora)
  );

  if (!proxima) {
    mostrarProxima(false);
    return;
  }

  const { y, m, d } = proxima.data;
  const ehHoje = proxima.iso === hoje;
  const data = `${capitalizar(ferramentas.diaSemanaLongo(y, m, d))} · ${dataPorExtenso(y, m, d)}`;

  if (elsAgenda.proximaData) {
    elsAgenda.proximaData.textContent = ehHoje ? `Hoje · ${dataPorExtenso(y, m, d)}` : data;
  }
  if (elsAgenda.proximaNome) {
    elsAgenda.proximaNome.textContent =
      proxima.celebracao || "Celebração eucarística";
  }
  if (elsAgenda.proximaHora) {
    elsAgenda.proximaHora.textContent = proxima.horario || "A confirmar";
  }
  if (elsAgenda.proximaMinistros) {
    const perfis = ferramentas.resolverMinistros(
      proxima.ministerios,
      estadoAgenda.catalogo
    );
    elsAgenda.proximaMinistros.textContent = perfis.length
      ? contagem(perfis.length, "ministro escalado", "ministros escalados")
      : "Escala a definir";
  }

  mostrarProxima(true);
}

function habilitarControles(habilitar) {
  if (elsAgenda.controles) {
    elsAgenda.controles.hidden = !habilitar;
  }
  if (elsAgenda.imprimir) {
    elsAgenda.imprimir.hidden = !habilitar;
  }
}

function voltarAoMesAtual() {
  const ferramentas = Mesce.ferramentas;
  const hoje = ferramentas.hojeISO(estadoAgenda.fuso); // "AAAA-MM-DD"
  const [ano, mes] = hoje.split("-").map(Number);
  estadoAgenda.mes = mes - 1;
  estadoAgenda.ano = ano;
  renderizarAgenda();
}

function moverMes(deslocamento) {
  let novoMes = estadoAgenda.mes + deslocamento;
  let novoAno = estadoAgenda.ano;
  if (novoMes < 0) {
    novoMes = 11;
    novoAno -= 1;
  } else if (novoMes > 11) {
    novoMes = 0;
    novoAno += 1;
  }
  estadoAgenda.mes = novoMes;
  estadoAgenda.ano = novoAno;
  renderizarAgenda();
}

function agendaVazia() {
  habilitarControles(false);
  mostrarProxima(false);
  if (elsAgenda.mesAtual) {
    elsAgenda.mesAtual.textContent = "Agenda";
  }
  if (elsAgenda.resumo) {
    elsAgenda.resumo.textContent = "Sem programação cadastrada";
  }

  const local = estadoAgenda.local
    ? ` (local: ${estadoAgenda.local})`
    : "";
  elsAgenda.lista.append(
    estadoAgendaDOM(
      "vazio",
      "Agenda sem programação",
      "Ainda não há serviços ao altar cadastrados nesta agenda" +
        local +
        ". Quando a paróquia registrar as escalas, elas aparecerão aqui, " +
        "organizadas por mês."
    )
  );
}

function agendaErro() {
  habilitarControles(false);
  mostrarProxima(false);
  if (elsAgenda.mesAtual) {
    elsAgenda.mesAtual.textContent = "Agenda";
  }
  if (elsAgenda.resumo) {
    elsAgenda.resumo.textContent = "Não foi possível carregar a programação";
  }
  elsAgenda.lista.append(
    estadoAgendaDOM(
      "erro",
      "Não foi possível carregar a agenda",
      "Verifique se o arquivo “agenda/agenda.json” está no site e abra a página com um servidor local, por exemplo: python3 -m http.server 8000."
    )
  );
}

function estadoAgendaDOM(tipo, titulo, mensagem) {
  const div = document.createElement("div");
  div.className = tipo === "erro" ? "estado estado--erro" : "estado";
  div.setAttribute("role", tipo === "erro" ? "alert" : "status");

  const t = document.createElement("p");
  t.className = "estado__titulo";
  t.textContent = titulo;

  const desc = document.createElement("p");
  desc.textContent = mensagem;

  div.append(t, desc);
  return div;
}

/* ---------- Renderização mensal ---------- */

function renderizarAgenda() {
  const ferramentas = Mesce.ferramentas;
  const { mes, ano } = estadoAgenda;

  elsAgenda.lista.replaceChildren();

  const doMes = estadoAgenda.celebracoes.filter(
    (c) => c.data.m === mes + 1 && c.data.y === ano
  );

  if (elsAgenda.mesAtual) {
    const textoMes = `${capitalizar(ferramentas.nomeMes(mes + 1))} de ${ano}`;
    elsAgenda.mesAtual.textContent = textoMes;
  }

  const hoje = ferramentas.hojeISO(estadoAgenda.fuso);
  const agora = ferramentas.horaAgora(estadoAgenda.fuso);

  if (!doMes.length) {
    const temEmOutroMes = estadoAgenda.celebracoes.some((c) =>
      ferramentas.ehCelebracaoFutura(c, hoje, agora)
    );
    if (elsAgenda.resumo) {
      elsAgenda.resumo.textContent = "Nenhuma celebração cadastrada neste mês";
    }
    elsAgenda.lista.append(
      estadoAgendaDOM(
        "vazio",
        "Nenhuma celebração neste mês",
        temEmOutroMes
          ? "Use os botões “Mês anterior” e “Mês posterior” para consultar a programação de outros meses."
          : "A programação deste mês não está cadastrada. As celebrações anteriores continuam disponíveis na navegação por mês."
      )
    );
    atualizarDestaqueLenda();
    return;
  }

  /* O item marcado como “Próxima” é a primeira celebração cujo horário
   * ainda não passou. Uma missa de hoje à noite continua sendo a próxima. */
  const proxima = estadoAgenda.celebracoes.find((c) =>
    ferramentas.ehCelebracaoFutura(c, hoje, agora)
  );
  const proximaID = proxima ? proxima.id : "";

  const grupos = new Map();
  for (const celebracao of doMes) {
    if (!grupos.has(celebracao.iso)) {
      grupos.set(celebracao.iso, []);
    }
    grupos.get(celebracao.iso).push(celebracao);
  }

  if (elsAgenda.resumo) {
    /* Pessoas únicas escaladas no mês (uma escala por pessoa, mesmo que
       sirva em mais de uma celebração). */
    const nomesUnicos = new Set();
    for (const celebracao of doMes) {
      const perfis = ferramentas.resolverMinistros(
        celebracao.ministerios,
        estadoAgenda.catalogo
      );
      for (const perfil of perfis) {
        if (perfil.nome) {
          nomesUnicos.add(perfil.nome);
        }
      }
    }
    const totalMinistros = nomesUnicos.size;
    elsAgenda.resumo.textContent =
      `${contagem(doMes.length, "celebração", "celebrações")} em ` +
      `${contagem(grupos.size, "dia", "dias")} · ` +
      `${contagem(totalMinistros, "ministro", "ministros")} servindo`;
  }

  const listaGrupos = document.createElement("div");
  listaGrupos.className = "agenda-lista";

  for (const [iso, itens] of grupos) {
    listaGrupos.append(criarGrupoData(iso, itens, { hoje, proximaID }));
  }

  elsAgenda.lista.append(listaGrupos);
  atualizarDestaqueLenda();
}

function atualizarDestaqueLenda() {
  const ferramentas = Mesce.ferramentas;
  const hoje = ferramentas.hojeISO(estadoAgenda.fuso);
  const agora = ferramentas.horaAgora(estadoAgenda.fuso);
  const mes = estadoAgenda.mes + 1;
  const ano = estadoAgenda.ano;

  const temHoje = estadoAgenda.celebracoes.some(
    (c) =>
      ferramentas.compararISO(c.iso, hoje) === 0 &&
      c.data.m === mes &&
      c.data.y === ano
  );

  /* A legenda da próxima só faz sentido se ela estiver no mês exibido. */
  const proxima = estadoAgenda.celebracoes.find((c) =>
    ferramentas.ehCelebracaoFutura(c, hoje, agora)
  );
  const proximaNoMes =
    Boolean(proxima) &&
    proxima.data.m === mes &&
    proxima.data.y === ano;

  const legendaHoje = document.getElementById("legenda-hoje");
  const legendaProxima = document.getElementById("legenda-proxima");
  if (legendaHoje) {
    legendaHoje.hidden = !temHoje;
  }
  if (legendaProxima) {
    legendaProxima.hidden = !proximaNoMes;
  }
}

function criarGrupoData(iso, itens, contexto) {
  const ferramentas = Mesce.ferramentas;
  const { y, m, d } = itens[0].data;

  const grupo = document.createElement("section");
  grupo.className = "agenda-grupo";
  grupo.setAttribute("aria-labelledby", `agenda-data-${iso}`);
  if (iso === contexto.hoje) {
    grupo.dataset.destaque = "hoje";
  }

  const cabecalho = document.createElement("h2");
  cabecalho.className = "agenda-grupo__cabecalho";
  cabecalho.id = `agenda-data-${iso}`;
  cabecalho.setAttribute("data-iso", iso);

  const diaSemana = capitalizar(ferramentas.diaSemanaLongo(y, m, d));
  /* O rótulo acessível mantém a data completa mesmo com o visual enxuto. */
  cabecalho.setAttribute("aria-label", `${diaSemana}, ${dataPorExtenso(y, m, d)}`);

  const dia = document.createElement("span");
  dia.className = "agenda-grupo__dia";
  dia.setAttribute("aria-hidden", "true");
  dia.textContent = String(d).padStart(2, "0");

  const bloco = document.createElement("span");
  bloco.className = "agenda-grupo__data";
  const semana = document.createElement("span");
  semana.className = "agenda-grupo__semana";
  semana.textContent = diaSemana;
  const completa = document.createElement("span");
  completa.className = "agenda-grupo__completa";
  completa.textContent = `${capitalizar(ferramentas.nomeMes(m))} de ${y}`;
  bloco.append(semana, completa);

  const total = document.createElement("span");
  total.className = "agenda-grupo__contagem";
  total.textContent = contagem(itens.length, "celebração", "celebrações");

  cabecalho.append(dia, bloco, total);

  if (iso === contexto.hoje) {
    const chip = document.createElement("span");
    chip.className = "chip chip--destaque agenda-grupo__chip";
    chip.textContent = "Hoje";
    cabecalho.append(chip);
  }

  const caixa = document.createElement("div");
  caixa.className = "agenda-itens";

  for (const item of itens) {
    caixa.append(criarItemCelebre(item, contexto));
  }

  grupo.append(cabecalho, caixa);
  return grupo;
}

/*
 * Agrupa os escalados pelo local de serviço (Altar, Pátio...), preservando
 * a ordem original. O rótulo do grupo evita repetir o mesmo local em cada
 * cartão de ministro.
 */
function agruparEscaladosPorLocal(perfis) {
  const grupos = new Map();
  for (const perfil of perfis) {
    const local = Mesce.ferramentas.nomeLocalServico(perfil.local);
    if (!grupos.has(local)) {
      grupos.set(local, []);
    }
    grupos.get(local).push(perfil);
  }
  return [...grupos.entries()].map(([local, lista]) => ({ local, lista }));
}

function criarItemCelebre(item, contexto) {
  const ferramentas = Mesce.ferramentas;
  const itemDOM = document.createElement("article");
  itemDOM.className = "agenda-item";
  itemDOM.setAttribute("data-iso", item.iso);

  if (item.iso === contexto.hoje) {
    itemDOM.setAttribute("data-destaque", "hoje");
  } else if (item.id === contexto.proximaID) {
    itemDOM.setAttribute("data-destaque", "proxima");
  }

  if (!item.horario && !item.celebracao && !item.ministerios.length) {
    itemDOM.classList.add("agenda-item--sem-escala");
  }

  const horarioBloco = document.createElement("div");
  horarioBloco.className = "agenda-item__horario";
  const hora = document.createElement("span");
  hora.className = "agenda-item__hora";
  if (item.horario) {
    hora.textContent = item.horario;
    hora.setAttribute("aria-label", `Horário ${item.horario}`);
  } else {
    hora.textContent = "A confirmar";
    hora.setAttribute("aria-label", "Horário a confirmar");
    hora.classList.add("agenda-item__hora--indefinida");
  }
  horarioBloco.append(hora);
  /* O horário é coluna própria no grid do cartão (agenda.css), por isso
   * precisa ser filho direto de .agenda-item — não do corpo. */
  itemDOM.append(horarioBloco);

  const corpo = document.createElement("div");
  corpo.className = "agenda-item__corpo";

  const topo = document.createElement("div");
  topo.className = "agenda-item__topo";

  const nome = document.createElement("h3");
  nome.className = "agenda-item__nome";
  nome.textContent = item.celebracao
    ? item.celebracao
    : "Celebração eucarística";
  topo.append(nome);

  const chips = document.createElement("div");
  chips.className = "agenda-item__chips";
  /* O destaque "Hoje" já aparece no cabeçalho do dia; no item, só a
   * "Próxima" precisa de um selo próprio. */
  if (item.id === contexto.proximaID) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = "Próxima";
    chips.append(chip);
  }
  if (chips.children.length) {
    topo.append(chips);
  }

  corpo.append(topo);

  /* Escalados */
  const escaladosDOM = document.createElement("div");
  escaladosDOM.className = "agenda-escalados";
  const rotulo = document.createElement("p");
  rotulo.className = "agenda-escalados__rotulo";
  rotulo.textContent = "Ministros escalados";
  escaladosDOM.append(rotulo);

  if (!item.ministerios.length) {
    const texto = document.createElement("span");
    texto.className = "sem-escala";
    texto.textContent = "Sem escala definida.";
    escaladosDOM.append(texto);
    corpo.append(escaladosDOM);
    itemDOM.append(corpo);
    return itemDOM;
  }

  const perfis = ferramentas.resolverMinistros(
    item.ministerios,
    estadoAgenda.catalogo
  );
  if (!perfis.length) {
    const texto = document.createElement("span");
    texto.className = "sem-escala";
    texto.textContent = "Nomes já removidos do catálogo.";
    escaladosDOM.append(texto);
    corpo.append(escaladosDOM);
    itemDOM.append(corpo);
    return itemDOM;
  }

  const gruposEl = document.createElement("div");
  gruposEl.className = "agenda-escalados__grupos";
  const grupos = agruparEscaladosPorLocal(perfis);
  const mostrarRotulos = grupos.length > 1;

  for (const grupo of grupos) {
    const grupoEl = document.createElement("div");
    grupoEl.className = "agenda-escalados__grupo";

    if (grupo.local && mostrarRotulos) {
      const rotuloLocal = document.createElement("p");
      rotuloLocal.className = "agenda-escalados__grupo-rotulo";
      rotuloLocal.textContent = grupo.local;
      grupoEl.append(rotuloLocal);
    }

    const grade = document.createElement("div");
    grade.className = "agenda-escalados__grade";

    grupo.lista.forEach((perfil) => {
      const pessoa = document.createElement("div");
      pessoa.className = "agenda-escalados__pessoa";

      const avatar = document.createElement("span");
      avatar.className = "agenda-escalados__avatar";
      avatar.setAttribute("aria-hidden", "true");
      const iniciaisTexto = ferramentas.iniciais(perfil.nome);

      const iniciais = document.createElement("span");
      iniciais.className = "agenda-escalados__iniciais";
      iniciais.textContent = iniciaisTexto;
      avatar.append(iniciais);

      if (perfil.imagem) {
        const foto = document.createElement("img");
        foto.className = "agenda-escalados__foto";
        foto.src = ferramentas.caminhoMiniatura(perfil.imagem);
        foto.alt = "";
        foto.loading = "lazy";
        foto.decoding = "async";
        foto.width = 62;
        foto.height = 62;
        foto.addEventListener("load", () => {
          /*
           * As iniciais continuam visíveis até a imagem estar pronta para
           * pintura; evita o círculo vazio enquanto a foto é decodificada.
           */
          if (typeof foto.decode === "function") {
            foto.decode().then(
              () => iniciais.remove(),
              () => foto.remove()
            );
          } else {
            iniciais.remove();
          }
        }, { once: true });
        foto.addEventListener("error", () => {
          foto.remove();
        }, { once: true });
        avatar.append(foto);
      }
      pessoa.append(avatar);

      const nomeMinistro = document.createElement("span");
      nomeMinistro.className = "agenda-escalados__nome";
      nomeMinistro.textContent = perfil.nome;
      pessoa.append(nomeMinistro);
      grade.append(pessoa);
    });

    grupoEl.append(grade);
    gruposEl.append(grupoEl);
  }

  escaladosDOM.append(gruposEl);
  corpo.append(escaladosDOM);

  if (item.observacoes) {
    const observacoes = document.createElement("p");
    observacoes.className = "agenda-observacoes";
    const rotuloObs = document.createElement("span");
    rotuloObs.className = "agenda-observacoes__rotulo";
    rotuloObs.textContent = "Observações";
    observacoes.append(rotuloObs, document.createTextNode(` ${item.observacoes}`));
    corpo.append(observacoes);
  }

  itemDOM.append(corpo);
  return itemDOM;
}

function limparAgenda() {
  iniciadoAgenda = false;
}

window.MescePageInit = iniciarAgenda;
window.MescePageCleanup = limparAgenda;
document.addEventListener("DOMContentLoaded", iniciarAgenda);
