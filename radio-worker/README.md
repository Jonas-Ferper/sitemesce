# Relay HTTPS da rádio MESCE

O FreeSHOUTcast entrega o áudio e os metadados por HTTP. Este Worker expõe dois endpoints HTTPS para o site e encaminha as requisições somente para o servidor e os caminhos fixos da rádio. Ele não é um proxy aberto.

## Publicar o Worker

1. Crie um Worker na sua conta Cloudflare e cole o conteúdo de `src/index.js`.
2. Em **Settings → Variables and Secrets**, adicione a variável `SITE_ORIGIN` com a origem exata do site, incluindo esquema e host, sem caminho. Exemplo: `https://SEU-USUARIO.github.io`.
3. Publique o Worker e anote a URL HTTPS atribuída, normalmente no domínio `workers.dev`.
4. Em `radio-config.js`, defina `window.MESCE_RADIO_PROXY_BASE` com a URL base do Worker, sem barra final.
5. Gere e publique o site. O workflow publicará o player e o arquivo de configuração juntos.

O site MESCE usa atualmente `https://mesce-radio.jfernandesp.workers.dev`. O navegador acessa somente `/stream` e `/metadata` nessa origem HTTPS. O player não acessa o FreeSHOUTcast diretamente, nem mesmo quando o site é servido localmente por HTTP.

## Endpoints

- `/health` — indica que o Worker está respondendo.
- `/stream` — repassa o áudio em fluxo contínuo, sem armazená-lo nem carregá-lo inteiro na memória.
- `/metadata` — consulta os metadados no FreeSHOUTcast, converte a resposta JSONP para JSON e permite `fetch` somente à origem configurada em `SITE_ORIGIN`.

O Worker aceita apenas esses caminhos e os métodos necessários. Não adicione um parâmetro que permita ao navegador escolher outro servidor ou URL de destino.

## Limites e transporte

O navegador se conecta ao Worker por HTTPS; a conexão entre o Worker e o FreeSHOUTcast continua em HTTP porque o provedor não oferece HTTPS. Cada reprodução cria uma conexão do Worker com a rádio, e o servidor de origem verá conexões da infraestrutura Cloudflare, não os endereços IP individuais dos ouvintes.

O player consulta os metadados a cada 60 segundos quando o relay está configurado. O plano gratuito do Workers atualmente inclui 100.000 solicitações por dia; acompanhe o uso se o número de ouvintes crescer. Uma página aberta continuamente durante 24 horas faz 1.440 consultas de metadados, além da requisição inicial do áudio. Consulte os [limites atuais do Workers](https://developers.cloudflare.com/workers/platform/limits/).

Se o Worker estiver indisponível ou não tiver `SITE_ORIGIN` configurado, o relay não aceitará a reprodução. O player fica desabilitado caso `radio-config.js` não contenha a origem HTTPS esperada; o site não tenta carregar a transmissão HTTP diretamente em nenhum ambiente.
