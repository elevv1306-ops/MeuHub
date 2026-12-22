# Criô HUB

Central de gestão da agência Criô: tarefas, post-its, agenda, cronômetro, produção de conteúdos (com espelho do Trello e gerador de PDF de roteiros), calendário, clientes, propostas, financeiro e horas trabalhadas.

O aplicativo inteiro é **um único arquivo: `index.html`**. Para usar, basta abri-lo no navegador.

## Como usar

| Onde | Como os dados ficam salvos |
|---|---|
| **claude.ai** (Artifact do HUB) | Na área privada da sua conta Claude, sincronizados entre computador e celular. Envio de arquivos (logos, PDFs) e downloads funcionam. |
| **Arquivo local ou GitHub Pages** | No armazenamento do navegador (`localStorage`), só naquele navegador. Envio de arquivos fica indisponível; backups e PDFs são baixados direto pelo navegador. |

Os dados de um ambiente **não aparecem automaticamente no outro**. Para levar os dados de um para o outro, use os backups:

- **Configurações › Dados e segurança › Exportar backup** — backup geral do HUB (inclui o Financeiro).
- **Financeiro › engrenagem › Dados e backup** — backup e importação do Financeiro (formato do Financeiro).

> Nunca coloque arquivos de backup neste repositório: eles têm dados financeiros e de clientes. O `.gitignore` já ignora arquivos `*backup*.json`.

### Publicar no GitHub Pages (opcional)

No GitHub: **Settings › Pages › Build and deployment › Deploy from a branch**, escolha a branch `main` e a pasta `/ (root)`. O endereço fica `https://<seu-usuário>.github.io/MeuHub/`.

Se o repositório for público, o código fica visível para qualquer pessoa, mas os dados não: eles ficam só no navegador de quem usa.

## Estrutura

```
index.html              aplicativo pronto (gerado pelo build — é o que você abre)
build.mjs               gera o index.html a partir de src/
package.json            dependências e comandos
src/hub/                HUB (HTML, CSS e JavaScript), na ordem dos prefixos numéricos
  01-head.html            cabeçalho da página
  02-style.css …          design system e estilos de cada aba
  10-fin-base.css         estilos originais do Financeiro, confinados à aba Financeiro
  11-fin-skin.css         acabamento do Financeiro com os tokens do HUB
  10-core.js …            utilidades, dados, interface, navegação e cada aba
  15-finlink.js           ligação do Financeiro com Clientes, Calendário, Início e Horas
  16-billing.js           cobrança dos clientes (mensalidade, vencimento e status com vigência)
  35-trello.js            espelho do Trello em Conteúdos (conexão, sincronização, capas)
  36-roteiros.js          gerador de PDF de roteiros a partir do Trello
  99-boot.js              inicialização (sempre por último)
src/finance/            Financeiro (React + TypeScript), integrado como módulo
  src/core/               motor de cálculo, armazenamento, importação; billing.ts = cobrança de clientes
  src/ui/                 telas do Financeiro
  src/ui/bridge.ts        ponte entre o Financeiro e o HUB
  src/hub.tsx             ponto de entrada do módulo (window.ElevFinance)
  test/                   testes originais do motor e do importador
```

## Desenvolvimento

Requer [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install      # instala React, react-icons e esbuild
npm run build    # gera o index.html
npm test         # roda os testes do motor financeiro, da cobrança e do importador
```

Depois de alterar qualquer arquivo em `src/`, rode `npm run build` e faça o commit do `index.html` junto com o código.

## Trello

A conexão é feita em **Configurações › Integrações › Trello**, com a *chave de API* de um Power-Up seu (trello.com/power-ups/admin) e a sua autorização. A chave e o token ficam só no navegador de cada aparelho — nunca no código, no repositório, nos backups ou na sincronização. O "Secret" do Trello não é usado. Desconectar apenas esquece o token naquele navegador; nada é apagado no Trello.

Nomes internos mantidos por compatibilidade (não aparecem para o usuário): o perfil financeiro `elev`, a chave `elevhub:v1`, a descrição do Gist `ELEV FINANCE — dados (não apagar)` e o identificador dos backups.

## Publicação no Cloudflare Workers

O endereço principal é https://crio.elevv1306.workers.dev/. O Worker `crio` usa a integração Git com este repositório e a branch `main`.

- Diretório raiz: `/`
- Build: `mkdir -p dist && cp index.html dist/index.html`
- Deploy: `npx wrangler deploy`

O arquivo `wrangler.jsonc` aponta para `dist/`, que recebe apenas o HTML compilado. Antes de enviar alterações em `src/`, gere e inclua o novo `index.html` no commit. Não inclua backups, tokens ou dados de clientes no repositório. O servidor opcional de integrações em `server/criohub-api` é configurado e publicado separadamente.
