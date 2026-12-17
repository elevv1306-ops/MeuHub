# Lembretes de pagamento — rotina do servidor (preparada, **desligada**)

Esta pasta contém a rotina que, no futuro, enviará os lembretes pela **API oficial do WhatsApp (Cloud API da Meta)**.
Ela **não está publicada** e não envia nada enquanto `SEND_ENABLED` não for `"true"`.
O agendamento (cron) também vem comentado em `wrangler.toml.example`.

## Como funciona

- As regras são as mesmas da prévia do HUB: `src/core.mjs` é gerado pelo `npm run build` a partir de `src/hub/17-lembretes-core.js`. Por isso, a simulação na ficha do cliente e a rotina decidem igual.
- Na hora agendada, a rotina lê a mensalidade **naquele momento** no Financeiro, no mesmo Gist que o HUB usa e somente no perfil Criô. Ela só envia se a cobrança estiver em aberto, o lembrete estiver ligado, o destinatário tiver autorização para o número atual, os dados estiverem completos e o modelo estiver aprovado.
- **Um aviso por cobrança:** antes de enviar, a rotina reserva a chave `cliente|mensalidade|mês` no banco D1 (chave primária). Se a chave já existir, não envia de novo, mesmo que a rotina rode outra vez ou que o número ou o horário mudem.
- **Sem retroativo:** o aviso só sai no dia calculado, a partir do horário escolhido. Se o dia passar, nada é enviado depois.
- **Falha:** é registrada e não é reenviada automaticamente.
- **Grupos:** a rotina não envia para grupos. Grupos criados no aplicativo do WhatsApp não são atendidos pela API oficial.

## Credenciais (nunca no código, no navegador ou no chat)

Todas são "secrets" do Cloudflare Workers:

```
wrangler secret put GIST_ID            # Gist do Financeiro
wrangler secret put GIST_TOKEN         # token do GitHub só com permissão de Gist
wrangler secret put WA_TOKEN           # token permanente de usuário do sistema (Meta Business)
wrangler secret put WA_PHONE_NUMBER_ID # ID do número no WhatsApp Business
```

`wrangler.toml` e `.dev.vars` ficam fora do Git (veja `.gitignore`).

## Antes de ligar (precisa da sua aprovação)

1. **Meta:** criar o app e a conta do WhatsApp Business, registrar o número na Cloud API e gerar o token permanente.
2. **Modelo:** cadastrar o modelo da mensagem na categoria *Utilidade*, com o texto mostrado na ficha do cliente (com as variáveis {{1}}…{{4}}). Depois que for aprovado, marcar "Aprovado" na ficha.
3. **Configuração no servidor:** o HUB precisa gravar a configuração dos lembretes (`criohub-lembretes.json`) num local que o servidor consiga ler. A proposta é o mesmo Gist secreto do Financeiro. Isso **ainda não foi feito**: hoje a configuração fica só no navegador.
4. **Publicação:** criar o banco D1 (`wrangler d1 create criohub-lembretes` e `wrangler d1 execute criohub-lembretes --file=schema.sql`), publicar com `SEND_ENABLED="false"`, testar e só então ligar o cron e o envio.
