# Auditoria de arquivos e preparação para GitHub

**Data:** 29/11/2026\
**Base auditada:** pacote `site_mesce-001-radio-only.tar.gz` recebido nesta conversa.\
**Escopo:** referências HTML, CSS, JavaScript, dados JSON, imagens, scripts locais, documentação e configuração de publicação.\
**Método:** inspeção estática e testes locais; nenhum arquivo do pacote original foi alterado.

## 1. Resultado da limpeza

| Indicador | Antes | Depois |
|---|---:|---:|
| Arquivos | 1.094 | 231 |
| Tamanho descompactado | 87 MB | aproximadamente 21 MB |
| Diretório Hallmark independente | 66 MB | removido |
| Arquivos de áudio locais | 0 | 0 |
| Páginas HTML do site | 5 | 5 |
| Scripts JavaScript do site | 7 | 7 |
| Fotografias WebP | 184 | 184 |

A redução principal veio da retirada de uma cópia completa do projeto Hallmark, que não é dependência nem parte da execução do MESCE. O conteúdo visual do MESCE continua no próprio HTML/CSS/JS e em `design.md`.

## 2. Arquivos removidos

| Caminho | Motivo | Evidência |
|---|---|---|
| `hallmark-main/` | Aplicação/ferramenta independente, não importada nem carregada pelo site | Nenhuma referência nos cinco HTML, nos sete JS ou nos CSS do MESCE |
| `.hallmark/` | Estado, logs e dados locais de execução do Hallmark | Arquivos de trabalho local, sem dependência funcional |
| `__pycache__/` e `*.pyc` | Bytecode Python gerado automaticamente | Artefatos de execução, regeneráveis |
| `slider_inicial.html` | Demonstração independente de 475 KB | Não referenciada por nenhuma página ou script |
| `MESCE.desktop` | Atalho de desktop com caminhos absolutos da máquina de origem | Não é parte do site e não é portátil para GitHub |
| `.directory` | Metadados do gerenciador de arquivos | Não participa do site |
| `lecionario/.directory` | Metadados do gerenciador de arquivos | Não participa do lecionário |
| `guia-MESCE/formação_MESCE.html` | Exportação HTML antiga, sem referência | A fonte editável Markdown e o PDF foram preservados |
| `scripts/gerar_dados.py` | Gerador legado perigoso: depende de PNGs/metadados originais removidos e poderia sobrescrever `dados.json` com dados degradados | Não há originais nem metadados necessários; o cadastro atual é fonte de verdade |
| `scripts/limpar_metadados.py` | Script legado que operava sobre PNGs originais ausentes | Não há arquivos-alvo no projeto atual |
| `documentos.json` | Registro JSON sem consumidor: nenhuma página ou script o carregava; a página `documentos.html` já contém a lista estática | Referência limitada à documentação antiga; removido para eliminar duplicação não funcional |

O pacote original permanece intacto como cópia de recuperação. As remoções foram feitas somente na cópia de trabalho que originou o pacote limpo.

## 3. Arquivos preservados intencionalmente

Nem todo arquivo sem referência direta em HTML é descartável. Estes arquivos têm função de manutenção, documentação, publicação ou são fontes de dados consumidas dinamicamente:

- `abrir_site_local.py`: inicia o servidor local e abre o site.
- `scripts/gerar_miniaturas.py`: ferramenta manual para criar miniaturas de fotos novas; não é executada pelo navegador.
- `scripts/.htaccess`: bloqueia acesso HTTP direto ao diretório de scripts em hospedagens Apache. Não é aplicado pelo GitHub Pages.
- `README.md`, `design.md` e `guia-MESCE/guia_MESCE_Espiritualidade_e_Servico.md`: documentação e fonte editorial.
- `guia-MESCE/guia_MESCE_Espiritualidade_e_Servico.pdf`: versão de referência do material formativo.
- `sitemap.xml` e `robots.txt`: arquivos destinados a mecanismos de busca.
- `dados.json`, `agenda/agenda.json`, `passagens_biblicas_eucaristia.json` e `lecionario/*.json`: dados usados pelos módulos do site.
- `tokens.css`, `base.css`, `style.css` e os CSS específicos: cadeia de estilos carregada pelas páginas.
- `mesce_logo.svg` e `mesce_logo_cabecalho.svg`: ambos são referenciados no site e possuem recortes/dimensões diferentes.

## 4. Mapa de dependências do site

### Páginas

| Página | CSS específico | JavaScript específico | Recursos compartilhados |
|---|---|---|---|
| `index.html` | `inicio.css` | `inicio.js` | `style.css`, `tema.js`, `comum.js`, `radio-config.js`, `music-player.js` |
| `ministros.html` | `ministros.css` | `ministros.js` | `style.css`, `tema.js`, `comum.js`, `radio-config.js`, `music-player.js` |
| `agenda.html` | `agenda.css` | `agenda.js` | `style.css`, `tema.js`, `comum.js`, `radio-config.js`, `music-player.js` |
| `formacao.html` | `formacao.css` | `formacao.js` | `style.css`, `tema.js`, `comum.js`, `radio-config.js`, `music-player.js` |
| `documentos.html` | `documentos.css` | nenhum módulo próprio | `style.css`, `tema.js`, `comum.js`, `radio-config.js`, `music-player.js` |

`style.css` importa `tokens.css` e `base.css`. `radio-config.js` fornece a origem HTTPS do relay ao `music-player.js`. Este mantém o mesmo elemento `Audio` durante a navegação SPA e carrega somente o módulo específico indicado pela rota; os scripts `tema.js`, `comum.js`, `radio-config.js` e `music-player.js` são compartilhados. `documentos.html` não possui módulo específico. A transmissão SHOUTcast é a única funcionalidade de áudio; não há biblioteca nem arquivos musicais locais.

### Dados e imagens

- `dados.json`: cadastro de ministros e referências às imagens de perfil.
- `agenda/agenda.json`: escalas e celebrações.
- `passagens_biblicas_eucaristia.json`: frases/passagens usadas pelo modal de perfil via `comum.js`.
- `lecionario/2025.json` a `lecionario/2035.json`: arquivos anuais selecionados dinamicamente por `inicio.js`.
- `img_min/perfis/ministros/`: 92 perfis WebP.
- `img_min/miniaturas/ministros/`: 92 miniaturas WebP derivadas.

Os 92 caminhos de perfil cadastrados e as 92 miniaturas correspondentes existem. Não foi encontrado arquivo de imagem órfão dentro dessas duas famílias: todos são derivados do cadastro. Há, porém, uma duplicidade byte a byte conhecida entre `tereza.webp` e `maria-conceicao.webp`, tanto em perfis quanto em miniaturas. **Não removida**, porque os dois caminhos são referenciados por pessoas distintas; a identidade da fotografia correta precisa ser confirmada antes de qualquer substituição.

## 5. Verificações executadas

| Verificação | Resultado |
|---|---|
| `node --check` nos sete JavaScript | Aprovado |
| Compilação sintática dos dois scripts Python | Aprovado |
| Parsing dos 14 JSON mantidos | Aprovado |
| Referências locais `src`/`href`/`poster` nas cinco páginas | Nenhum arquivo ausente |
| Âncoras locais analisadas nas páginas | Nenhuma âncora ausente |
| Referências `url(...)` dos CSS | Nenhum recurso ausente |
| Imagens do cadastro e miniaturas | 92/92 pares encontrados |
| Servidor HTTP local | Páginas, scripts, JSON, lecionário e imagem responderam HTTP 200 |
| Referências à biblioteca musical local | Nenhuma funcionalidade ou arquivo local remanescente |

A verificação de referências é estática. Ela não equivale a teste visual de todos os estados de interface nem a teste completo de navegação com Chromium. A varredura literal encontrou 35 nomes de classes CSS sem ocorrência textual nos HTML/JS; eles foram mantidos porque estados e classes podem ser compostos em tempo de execução e não houve cobertura de navegador suficiente para provar que são órfãos. Não foi feita remoção agressiva de regras CSS.

## 6. Pontos que não devem ser confundidos com arquivos órfãos

- Os arquivos anuais do lecionário não aparecem como `src` no HTML porque são buscados dinamicamente pelo JavaScript. Devem permanecer.
- As imagens não aparecem diretamente no HTML porque os caminhos são lidos do `dados.json` e as miniaturas são derivadas em `comum.js`. Devem permanecer.
- `music-player.js` é carregado nas cinco páginas e preserva a transmissão da rádio. Deve permanecer.
- `guia-MESCE/` e `design.md` são fontes de trabalho/documentação, não recursos do navegador. Foram preservados deliberadamente.
- `documentos.json` era diferente dos casos acima: não tinha consumidor nem era carregado por qualquer código. Foi removido; `documentos.html` continua sendo a página funcional de referências.

## 7. Riscos e pendências antes de tornar o GitHub público

1. **Privacidade e LGPD:** os nomes completos foram separados em arquivos `*.local-privado.json` cobertos pelo `.gitignore`. Os JSON versionáveis contêm somente nomes de tratamento. Não envie os arquivos locais privados manualmente nem force sua inclusão no Git. Confirme autorizações e base legal antes de publicar fotografias e comunidades.
2. **Foto duplicada:** confirmar qual imagem pertence a cada pessoa e substituir o derivado incorreto.
3. **Agenda:** os dados disponíveis cobrem somente novembro de 2026; atualizar antes de divulgar o site como agenda vigente.
4. **Streaming HTTPS:** `radio-config.js` aponta para `https://mesce-radio.jfernandesp.workers.dev`; o player usa somente `/stream` e `/metadata` nesse relay. A versão atualmente publicada do Worker e o valor de `SITE_ORIGIN` não puderam ser consultados nesta auditoria; confirme esses itens antes da publicação do site.
5. **SEO:** definir o domínio oficial e então atualizar canonical, `og:url`, sitemap e `robots.txt` para URLs absolutas.
6. **Prévia social:** `og:image` usa SVG; preparar uma imagem raster apropriada para compartilhamento.
7. **Hospedagem:** criar `404.html`, configurar cache e cabeçalhos de segurança. `.htaccess` não configura GitHub Pages.
8. **Git:** o pacote está preparado com `.gitignore` e `.gitattributes`, mas não foi inicializado nem enviado a um repositório remoto. Isso deve ser feito no diretório de trabalho do usuário após a revisão final.
9. **Licença:** nenhuma licença foi criada, pois os direitos de uso das fotografias, marca e conteúdo não foram estabelecidos nesta auditoria.

## 8. Recomendação de publicação

A estrutura está mais enxuta e não apresenta referências locais quebradas nas verificações realizadas. O workflow publica somente `dist/`, gerado por `scripts/preparar_publicacao.py`; os arquivos locais privados não são incluídos. Os JSON versionados também não devem conter nomes completos. A limpeza técnica não constitui autorização de publicação das fotografias.
