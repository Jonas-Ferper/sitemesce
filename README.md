# MESCE — site da paróquia

Site estático do grupo MESCE — Ministério Extraordinário da Sagrada Comunhão Eucarística da Paróquia São Francisco de Assis, em Junco, Picos–PI, paróquia pertencente à Diocese de Picos. As páginas são feitas em HTML, CSS e JavaScript, sem framework. Os JSON usados pelo site e enviados ao GitHub contêm somente nomes de tratamento; os dados com nomes completos ficam em arquivos locais ignorados pelo Git.

> **Auditoria técnica e limpeza para GitHub — 29/11/2026.** O inventário, os critérios de remoção e as pendências de publicação estão documentados em `AUDITORIA-GITHUB.md`.

> **Atualização de 08/11/2026:** o site passou a usar somente as famílias `img_min/perfis/` (WebP, até 1024 px) e `img_min/miniaturas/` (256 px). Os PNGs originais e a pasta `img_min/retratos/` foram removidos; o `dados.json` agora aponta para os perfis.

## Executar localmente

Na pasta raiz do projeto, execute:

```sh
python3 abrir_site_local.py
```

O script inicia um servidor HTTP local em uma porta livre entre `8000` e `8020` e abre o site. O servidor é necessário porque as páginas usam `fetch` para carregar arquivos JSON e a navegação interna entre páginas. O áudio sempre vem do relay HTTPS do Cloudflare Worker, inclusive durante o desenvolvimento local.

Para servir manualmente sem abrir o navegador, use `python3 abrir_site_local.py --server 8000` e acesse `http://127.0.0.1:8000`.

## Páginas

- `index.html` — apresentação institucional, carrossel fotográfico dos ministros e informações litúrgicas do dia. `inicio.js` controla o carrossel e carrega a data atual do calendário anual em `lecionario/`; `inicio.css` contém os estilos específicos da página.
- `ministros.html` — catálogo com busca, filtro por comunidade e modal de perfil dos ministros com inspiração eucarística. `ministros.js` monta o catálogo; `ministros.css` define seus estilos.
- `agenda.html` — calendário de celebrações, escalas por local de serviço e impressão em A4. `agenda.js` controla a página; `agenda.css` contém seus estilos.
- `formacao.html` — guia de formação em três partes, com índice lateral persistente, barra de leitura fixa com índice em gaveta no celular, capítulos numerados, índice local dos capítulos, progresso de leitura, tamanho do texto, impressão e navegação entre capítulos. `formacao.js` controla a leitura; `formacao.css` contém os estilos específicos. O conteúdo-fonte é `guia-MESCE/guia_MESCE_Espiritualidade_e_Servico.md` (com o PDF correspondente); não é necessário publicar a pasta `guia-MESCE/`.
- `documentos.html` — lista estática das 27 referências do guia de formação, com os links de cada fonte. `documentos.css` contém os estilos da lista.

Todas as páginas carregam `tema.js` (no `<head>`, evitando flash visual), `comum.js`, `radio-config.js` e `music-player.js`, nessa ordem. Início, Ministros, Agenda e Formação carregam também seu JavaScript específico, expondo `window.MescePageInit` e `window.MescePageCleanup` para a navegação interna sem interrupção do áudio. A página Documentos é estática.

### Arquivos de documentação e manutenção

- `guia-MESCE/` mantém a fonte Markdown editável e o PDF de referência do material formativo; não são carregados pelo navegador.
- `scripts/gerar_miniaturas.py` é uma ferramenta de manutenção, não é executada pelo site.
- `scripts/gerar_dados_publicos.py` atualiza os JSON versionáveis a partir das cópias locais privadas, removendo os campos de nomes completos.
- `scripts/preparar_publicacao.py` prepara `dist/`, uma cópia pública do site sem os campos de nomes completos. O workflow do GitHub Pages publica somente essa cópia.
- `radio-worker/` contém o relay HTTPS da rádio, usado porque o FreeSHOUTcast fornece o streaming somente por HTTP.
- `ordem_de_envio.md` documenta a atualização dos dados, a revisão do staging do Git e a publicação pelo GitHub Pages.
- `design.md` registra as decisões visuais do projeto.

## Estrutura e tecnologia

- Sem etapa de compilação para executar localmente; a preparação para publicação usa apenas a biblioteca padrão do Python.
- HTML semântico, tokens de design em `tokens.css`, base em `base.css`, estilos compartilhados em `style.css` e módulos de página em JavaScript vanilla.
- Tema claro/escuro controlado por `tema.js` e `comum.js` com persistência em `localStorage` (`theme`) e suporte a `prefers-color-scheme`.
- Player de rádio persistente no rodapé (`music-player.js`), integrado à navegação interna entre páginas (SPA). O navegador usa exclusivamente `https://mesce-radio.jfernandesp.workers.dev/stream` para o áudio e `/metadata` para os metadados. O Worker conecta-se ao FreeSHOUTcast por HTTP. Sem a configuração HTTPS esperada, o player fica desabilitado em qualquer página. Não há arquivos de áudio ou playlists locais.
- Dados em JSON carregados por `fetch`.
- Imagens em WebP: perfis de até 1024 px (carrossel e modal) e miniaturas de 256 px (cartões e avatares).
- O carrossel cria os 92 slides, mas só baixa os perfis próximos do slide ativo (offsets `-3..3`).
- Datas tratadas no fuso `America/Fortaleza`.

## Dados e imagens

### Fontes de verdade

| Arquivo / Pasta | Conteúdo | Observação |
|---|---|---|
| `dados.json` | Catálogo público de 95 ministros e 21 comunidades | Contém nomes de tratamento. A cópia local com nomes completos fica em `dados.local-privado.json`, ignorada pelo Git. |
| `agenda/agenda.json` | 94 ministros e 15 celebrações de novembro/2026 | Fonte pública das escalas, sem nomes completos. A cópia local completa fica em `agenda/agenda.local-privado.json`, ignorada pelo Git. |
| `passagens_biblicas_eucaristia.json` | 150 passagens bíblicas (tradução CNBB) em 10 categorias | Carregado por `comum.js` no modal de perfil dos ministros. |
| `lecionario/AAAA.json` | Calendários litúrgicos anuais de 2025–2035, um registro por dia | Alimenta a seção “Liturgia do dia”. Cada registro pode conter santo ou celebração, grau, tempo, cor, ciclo, as cinco referências bíblicas principais, referências adicionais e conjuntos alternativos de leituras. |
| `img_min/perfis/*.webp` | 92 perfis WebP de até 1024 × 1632 | **Maior resolução disponível**; usados no carrossel e no modal. Fonte das miniaturas. |

### `dados.json`

Estrutura de topo:

| Campo | Descrição |
|---|---|
| `gerado_em` | Data/hora da última geração (`2026-11-04`). |
| `fonte` | Descrição da origem dos dados. |
| `total` | Quantidade de registros (95). |
| `comunidades` | Lista ordenada das comunidades. |
| `ministros` | Lista de registros. |
| `relatorio` | Não publicado; o relatório pode conter metadados da fonte de trabalho. |

Cada item de `ministros` contém:

| Campo | Descrição |
|---|---|
| `id` | Identificador estável no formato `mesce-...`. |
| `tratamento` | Nome curto exibido no site. |
| `nome_completo` | Não existe no `dados.json` público. O valor fica somente em `dados.local-privado.json`. |
| `comunidade` | Comunidade do ministro. |
| `comunidade_pasta` | Pasta de origem da foto. |
| `imagem` | Caminho relativo do perfil, por exemplo `img_min/perfis/ministros/joselita.webp`. Vazio quando não há foto. |
| `origem` | De onde cada campo foi obtido (metadados ou agenda). |
| `avisos` | Lista de inconsistências encontradas na geração. |

Situação atual: 95 registros, 92 com imagem e 3 sem foto.

### `agenda/agenda.json`

Estrutura de topo:

| Campo | Descrição |
|---|---|
| `ministros` | Lista pública com `id`, `nomeExibicao`, `comunidade`, `foto` e `ativo`; não contém `nomeCompleto`. |
| `celebracoes` | Lista com `id`, `data`, `horario`, `nome` e `ministros` (cada um com `ministroId`, `ordem` e `local`). |
| `seedRealizado` | Indicador de carga inicial já realizada. |

Observações:

- O campo `foto` dos ministros contém, em 84 dos 94 casos, referências `cadastro:...` que o site **ignora**. A associação real das fotos é feita pelo nome de tratamento normalizado contra o `dados.json`.
- 10 ministros não têm o campo `foto`. Na prática, 91 dos 94 recebem foto; os 3 restantes exibem iniciais.
- Todas as celebrações atuais são de **novembro/2026** (01 a 29/11). Após essa data, a seção “próxima celebração” fica oculta até a agenda ser atualizada.

### Rádio por streaming

- O único sistema de áudio do site é o player de retransmissão da rádio, implementado em `music-player.js`.
- O FreeSHOUTcast fornece áudio e metadados por HTTP ao Worker; o navegador usa os endpoints HTTPS do relay em qualquer ambiente.
- O player mantém o elemento de áudio durante a navegação interna entre páginas.
- Não há arquivos de áudio, playlist ou biblioteca musical local no projeto.
- Os detalhes de publicação e limites estão em `radio-worker/README.md`.

### Fotografias e derivados

| Pasta | Conteúdo | Uso |
|---|---|---|
| `img_min/perfis/` | WebP até 1024 × 1632 (~100 KB por foto) | Carrossel e modal de perfil; é a maior resolução disponível. |
| `img_min/miniaturas/` | WebP 256 × 256, recorte quadrado | Cartões e avatares. |

O campo `imagem` de `dados.json` aponta para o perfil. O site deriva a miniatura trocando a pasta (`img_min/perfis/...` → `img_min/miniaturas/...`) e o formato (`.png`/`.webp`) em `comum.js`. Caminhos no formato antigo (`img_min/ministros/*.png`) continuam funcionando, mas os arquivos não existem mais.

### Ordem correta de atualização

1. Faça backup dos JSON públicos, dos arquivos locais privados e das fotografias antes de qualquer alteração.
2. Edite `dados.json` e `agenda/agenda.json` somente com nomes de tratamento. Guarde nomes completos apenas nos arquivos locais `*.local-privado.json`; não os copie para os JSON públicos.
3. Para gerar miniaturas de fotografias novas, use `python3 scripts/gerar_miniaturas.py` após conferir os arquivos de origem e os destinos. O script não substitui o cadastro.
4. Depois de alterar os arquivos locais privados, execute `python3 scripts/gerar_dados_publicos.py` para atualizar os JSON versionáveis sem nomes completos.
5. Valide o catálogo, agenda, formação, carrossel e rádio no navegador antes de publicar.

## Ferramentas de manutenção

### `scripts/gerar_miniaturas.py`

- **Requisito:** Python 3 e Pillow (`python-pillow` no Arch Linux).
- **O que faz:** lê os caminhos de `dados.json` e gera miniaturas WebP 256 × 256 a partir dos perfis existentes em `img_min/perfis/`.
- **Atenção:** miniaturas já existentes são ignoradas. Se uma foto for substituída mantendo o mesmo nome, confira e atualize manualmente a miniatura correspondente.
- **Uso:** `python3 scripts/gerar_miniaturas.py`.

O script não é necessário para executar o site e não deve ser executado automaticamente durante a publicação.

### Preparar a cópia pública

O workflow `.github/workflows/publicar.yml` executa `scripts/preparar_publicacao.py` e publica somente o diretório `dist/`. O script recusa JSON públicos que contenham os campos `nome_completo` ou `nomeCompleto`, descarta o relatório de origem, que não é usado pelo site, e verifica o artefato gerado. Os arquivos locais `*.local-privado.json` não são copiados para `dist/`.

Para gerar a cópia localmente, execute `python3 scripts/preparar_publicacao.py`. O diretório `dist/` é descartável e está no `.gitignore`.

Os arquivos locais `dados.local-privado.json` e `agenda/agenda.local-privado.json` estão cobertos pelo `.gitignore`; assim, não entram em commits feitos normalmente com `git add`. Não os envie manualmente pelo navegador do GitHub, em arquivos compactados ou por `git add -f`. Os JSON públicos sanitizados podem ser versionados em um repositório público.

Ao atualizar o cadastro ou a agenda, edite as cópias locais privadas e execute `python3 scripts/gerar_dados_publicos.py`. Confira os JSON versionáveis antes do commit; eles não devem conter `nome_completo` ou `nomeCompleto`.

## SEO e publicação

O repositório ainda **não define o domínio oficial**. Antes de publicar, corrija:

- `sitemap.xml`: os `<loc>` estão como `/index.html`, `/ministros.html` etc. O padrão exige URLs absolutas, com esquema e domínio (`https://exemplo.org/index.html`).
- `robots.txt`: `Sitemap: /sitemap.xml` também precisa ser absoluto.
- Nas cinco páginas, `canonical` e `og:url` estão relativos e devem apontar para a URL absoluta de cada página.
- `og:image` e `twitter:image` usam `mesce_logo.svg`. A maioria das redes sociais não renderiza SVG em preview. Criar uma imagem raster 1200 × 630 (PNG/JPEG) e declarar `og:image:width`, `og:image:height` e `og:image:type`.
- O repositório contém código-fonte, dados e ferramentas de manutenção. Para hospedagem, publique somente os arquivos necessários ao site; não exponha `scripts/` nem o material interno de documentação se não houver necessidade. `scripts/.htaccess` restringe o acesso direto em hospedagens Apache, mas não substitui a configuração do servidor.
- Configurar HTTPS, cache de longo prazo para `img_min/**` e cache curto/revalidação para os JSON.
- Configurar cabeçalhos de segurança no servidor/hospedagem: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.
- Criar uma página `404.html`.

## Acessibilidade

Pontos implementados:

- `lang="pt-BR"`, link para pular ao conteúdo, `<main>`, hierarquia de títulos e labels associados.
- Textos alternativos nas imagens e `aria-hidden` nos elementos decorativos.
- Modal com `<dialog>` nativo, retorno de foco ao fechar e fechamento por `Esc`.
- Carrossel com botões de 44 × 44 px (anterior, próximo e pausar/retomar), atalho de setas restrito ao carrossel focado, rótulo sincronizado com intervalo real (`3,3 segundos`), pausa automática em hover/foco/aba oculta e respeito a `prefers-reduced-motion: reduce`.
- Alternância de tema claro/escuro com `aria-pressed` e alto contraste baseado em `tokens.css`.

Pendências:

- `.marca__paroquia` no cabeçalho em telas estreitas usa `0.58rem–0.64rem`; considerar aumentar e testar com zoom de 200%.

## Privacidade e LGPD

O site publicado exibe fotografias de pessoas identificáveis com nome de tratamento e comunidade. Nomes completos ficam nos arquivos locais ignorados pelo Git; não fazem parte dos JSON públicos. Antes de ampliar a publicação:

- Manter registro de autorização/consentimento de uso de imagem.
- Publicar uma página ou seção de privacidade com finalidade, responsável e canal para correção ou remoção.
- Definir prazo de retenção e procedimento para atender solicitações.
- Se não houver autorização para todos, considerar exibir apenas o primeiro nome ou remover a foto.

Os metadados EXIF/XMP já foram removidos das imagens — isso é positivo e deve continuar sendo feito antes da publicação.

## Manutenção, testes e qualidade

- **Controle de versão:** o pacote foi preparado com `.gitignore` e `.gitattributes`, mas ainda precisa ser inicializado como repositório Git no computador do responsável e enviado ao GitHub após revisão de privacidade.
- **Verificações mínimas:**

```sh
# Sintaxe JavaScript
for f in comum.js inicio.js ministros.js agenda.js formacao.js tema.js music-player.js; do
  node --check "$f"
done

# JSON e XML
python3 -m json.tool dados.json > /dev/null
python3 -m json.tool agenda/agenda.json > /dev/null
python3 -m json.tool passagens_biblicas_eucaristia.json > /dev/null
xmllint --noout sitemap.xml

# Imagens: todo caminho de dados.json deve existir e ter miniatura
python3 - <<'PY'
import json
from pathlib import Path
dados = json.loads(Path("dados.json").read_text(encoding="utf-8"))
falhas = []
for r in dados["ministros"]:
    img = r.get("imagem") or ""
    if not img:
        continue
    if not Path(img).exists():
        falhas.append(img)
    mini = img.replace("img_min/perfis/", "img_min/miniaturas/")
    if not Path(mini).exists():
        falhas.append(mini)
print("caminhos ausentes:", falhas or "nenhum")
PY
```

## Auditoria e pendências

A limpeza de 29/11/2026 removeu ferramentas e artefatos sem participação no site: Hallmark vendorizado, estado local do Hallmark, bytecode Python, demonstração isolada, atalho de desktop com caminhos absolutos e scripts legados dependentes de originais fotográficos removidos. A auditoria detalhada está em `AUDITORIA-GITHUB.md`.

### Pendências antes de tornar o repositório público

1. Confirmar autorizações e base legal para publicar fotografias, nomes de tratamento e comunidades dos ministros. Os arquivos com nomes completos devem permanecer locais e fora do GitHub.
2. Substituir a fotografia duplicada de Tereza/Maria da Conceição após confirmação da imagem correta.
3. Atualizar `agenda/agenda.json`, atualmente restrita a novembro de 2026.
4. Definir o domínio oficial e corrigir canonical, Open Graph, sitemap e robots com URLs absolutas.
5. Criar imagem social rasterizada, página `404.html` e configurar HTTPS, cache e cabeçalhos de segurança na hospedagem.
6. Confirmar que o relay HTTPS configurado em `radio-config.js` está operacional e que seu `SITE_ORIGIN` permite a origem publicada do site.
7. Fazer revisão visual e funcional em navegadores e dispositivos reais.

### Verificações locais

```sh
for f in comum.js inicio.js ministros.js agenda.js formacao.js tema.js music-player.js; do
  node --check "$f" || exit 1
done

python3 - <<'PY'
import json
from pathlib import Path
for arquivo in [
    'dados.json', 'agenda/agenda.json',
    'passagens_biblicas_eucaristia.json',
    *[str(p) for p in Path('lecionario').glob('*.json')],
]:
    json.loads(Path(arquivo).read_text(encoding='utf-8'))
    print('OK', arquivo)
PY

python3 abrir_site_local.py
```
