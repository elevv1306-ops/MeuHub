# Servidor do Criô HUB (Trello em todos os aparelhos + Lembretes do iPhone)

Roda na **Cloudflare Workers, plano gratuito** (100 mil requisições por dia; o HUB usa poucos milhares). Não tem custo.
Ele é **opcional**: sem ele, todo o resto do HUB sincroniza normalmente pelo Gist. Ele só é necessário para:

- **Trello global:** conectar uma vez e usar no computador, no notebook e no iPhone. O token do Trello fica guardado aqui,
  e não nos navegadores, no código, no GitHub ou em URLs.
- **Lembretes do iPhone:** o app Atalhos envia os lembretes para cá com uma chave que só dá acesso aos lembretes.

## O que fica onde

| Item | Onde fica |
|---|---|
| Token do Trello | KV da Cloudflare (servidor). O navegador nunca recebe. |
| Chave do atalho do iPhone | Só o *hash* no KV. A chave aparece uma vez no HUB, para colar no atalho. |
| Token do GitHub do servidor (`GIST_TOKEN`) e id do Gist (`GIST_ID`) | Segredos da Cloudflare (`wrangler secret put`). |
| Endereço do servidor | Configurações do HUB (não é segredo). |

Como cada aparelho se identifica: com o token do GitHub que ele já usa para o Gist. O servidor pergunta ao GitHub de quem é
o token e só aceita a conta definida em `OWNER_LOGIN`. Pedidos de outros sites são recusados (`ALLOWED_ORIGIN`).

## Publicar (uma vez, ~10 minutos)

Precisa do Node.js instalado no computador.

1. Crie uma conta gratuita em https://dash.cloudflare.com (se ainda não tiver).
2. No terminal, dentro desta pasta (`server/criohub-api`):
   ```
   cp wrangler.toml.example wrangler.toml
   npx wrangler login
   npx wrangler kv namespace create KV
   ```
   Cole o `id` mostrado no lugar de `COLE-AQUI-O-ID-DO-KV` em `wrangler.toml`.
3. Em `wrangler.toml`, troque `SEU-USUARIO-DO-GITHUB` pelo seu usuário do GitHub (o mesmo do Gist).
4. Crie um token do GitHub **só para o servidor**: GitHub → Settings → Developer settings → Personal access tokens →
   Tokens (classic) → Generate new token → marque **apenas `gist`** → sem expiração ou com a validade que preferir.
5. Grave os segredos (o terminal pede o valor; não cole em arquivos nem em conversas):
   ```
   npx wrangler secret put GIST_TOKEN
   npx wrangler secret put GIST_ID
   ```
   O `GIST_ID` é o final do endereço do seu Gist "ELEV FINANCE — dados (não apagar)" (https://gist.github.com/SEU-USUARIO/**ESTE-CÓDIGO**).
6. Publique:
   ```
   npx wrangler deploy
   ```
   Copie o endereço que aparece (ex.: `https://criohub-api.seu-usuario.workers.dev`).
7. No HUB: **Configurações › Integrações › Servidor do Criô HUB** → cole o endereço → **Testar**.
   O endereço sincroniza para os outros aparelhos automaticamente.

## Trello em todos os aparelhos

No computador em que o Trello já está conectado: **Configurações › Integrações › Trello → Usar em todos os aparelhos**.
A partir daí o token sai daquele navegador e passa a ficar só no servidor. Notebook e iPhone passam a mostrar o quadro
sozinhos (é preciso que tenham o GitHub conectado, como já acontece para o Financeiro).

Se precisar de uma nova autorização (por exemplo, depois de revogar o acesso no Trello): em Integrações › Trello, cole a
chave de API e toque em **Conectar**; ao voltar do Trello, a autorização vai direto para o servidor.

**Desconectar em todos os aparelhos** (só em Configurações › Integrações, com confirmação) apaga o token do servidor:
todos os aparelhos param de mostrar e de enviar alterações ao Trello. Nada é apagado no Trello.

## Lembretes do iPhone

O passo a passo completo do atalho está no próprio HUB, em **Configurações › Integrações › Lembretes do iPhone ›
Passo a passo no iPhone** (com o endereço do seu servidor já preenchido).

## Testar localmente

As regras ficam em `src/ios.mjs` (gerado por `npm run build` a partir de `src/hub/19-ios-core.js`) e são as mesmas
testadas em `npm test`. Nada neste servidor apaga cartões do Trello, lembretes ou tarefas.
