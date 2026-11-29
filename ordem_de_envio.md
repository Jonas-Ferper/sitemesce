# Ordem de envio ao GitHub

Este procedimento mantém os nomes completos somente nos arquivos locais do computador. O repositório e o site publicado usam JSON sem os campos de nomes completos.

## Arquivos locais privados

Os arquivos completos são:

- `dados.local-privado.json`
- `agenda/agenda.local-privado.json`

O `.gitignore` contém a regra `*.local-privado.json`. Ela impede que esses arquivos sejam incluídos por engano em operações Git normais. Não use `git add -f` nesses arquivos e não os envie pelo navegador do GitHub nem dentro de um arquivo compactado.

Se algum desses arquivos estiver ausente, interrompa o procedimento e recupere-o de um backup local. `scripts/gerar_dados_publicos.py` não consegue reconstruir nomes completos a partir dos JSON públicos.

## Atualizar o cadastro ou a agenda

1. Faça backup dos dois arquivos locais privados e das fotografias que serão alteradas.
2. Edite os dados completos somente em `dados.local-privado.json` e `agenda/agenda.local-privado.json`.
3. Gere os arquivos que podem ser versionados:

   ```sh
   python3 scripts/gerar_dados_publicos.py
   ```

   O script cria `dados.json` e `agenda/agenda.json` sem os campos `nome_completo` e `nomeCompleto`. Também remove o relatório de origem de `dados.json`.

4. Confira os arquivos públicos. O comando abaixo não deve encontrar nenhum campo de nome completo:

   ```sh
   rg -n '"(nome_completo|nomeCompleto)"' dados.json agenda/agenda.json
   ```

   Nenhuma saída é o resultado esperado. Se aparecer uma correspondência, não prossiga para o commit.

5. Prepare e confira o site que será publicado:

   ```sh
   python3 scripts/preparar_publicacao.py
   ```

   O script prepara `dist/`, inclui somente os arquivos necessários ao site e interrompe a geração caso os JSON públicos ainda contenham campos privados ou caso encontre nomes completos conhecidos no artefato. `dist/` é temporário e está no `.gitignore`.

6. Antes de publicar o player em HTTPS, publique o Worker conforme `radio-worker/README.md` e configure a URL HTTPS dele em `radio-config.js`. Sem essa configuração, o site manterá o player desabilitado em HTTPS e não fará uma chamada de áudio HTTP.

## Conferir o que será enviado

Antes do primeiro envio, inicialize o repositório na pasta do projeto, se ainda não estiver inicializado:

```sh
git init -b main
```

Confira que o Git ignora os arquivos locais privados:

```sh
git check-ignore -v dados.local-privado.json agenda/agenda.local-privado.json
```

Adicione os arquivos versionáveis e revise a lista antes de criar o commit:

```sh
git add .
git status --short
git diff --cached --name-only
```

Confirme que `dados.local-privado.json` e `agenda/agenda.local-privado.json` não aparecem na lista. Se aparecerem, não faça o commit nem o envio: retire-os do staging com o comando abaixo e corrija o `.gitignore`.

```sh
git restore --staged -- dados.local-privado.json agenda/agenda.local-privado.json
```

Revise apenas os JSON públicos:

```sh
git diff --cached -- dados.json agenda/agenda.json
```

Eles podem conter nome de tratamento, comunidade e escala; não devem conter nomes completos. Se ainda não configurou o repositório remoto, faça isso agora:

```sh
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
```

Então faça o commit e envie:

```sh
git commit -m "Atualiza dados públicos do site"
git push -u origin main
```

## Publicar no GitHub Pages

O workflow `.github/workflows/publicar.yml` roda em envios para a branch `main`. Ele gera `dist/` e publica somente esse artefato pelo GitHub Pages. Para ativar a publicação, nas configurações do repositório escolha **Settings → Pages → Build and deployment → GitHub Actions**. O workflow segue o [fluxo de publicação por artefato recomendado pelo GitHub Pages](https://docs.github.com/en/get-started/start-your-journey/deploying-your-website-automatically).

Depois do envio:

1. Abra a aba **Actions** e confira se o workflow terminou com sucesso.
2. Acesse o site publicado e confira as páginas Ministros e Agenda.
3. Confira também os arquivos `dados.json` e `agenda/agenda.json` no endereço publicado; ambos devem conter somente nomes de tratamento.

## Cuidados importantes

- O `.gitignore` protege contra inclusão acidental pelo Git; ele não impede upload manual de arquivos.
- Nunca arraste a pasta inteira do projeto para o GitHub. Use Git e confira o staging antes do commit.
- Apagar um arquivo depois de enviá-lo não apaga cópias que já estejam no histórico do Git ou em clones. Se nomes completos forem enviados por engano, suspenda a publicação e trate a remoção do histórico e das cópias como uma correção separada.
- A publicação de nomes de tratamento, comunidades e fotografias ainda identifica pessoas. Remover nomes completos reduz os dados expostos, mas não torna o catálogo anônimo.
