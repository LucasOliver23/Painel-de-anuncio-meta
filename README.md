# Painel de Anúncios Meta — site independente

Site para achar produtos bons, testar campanhas pequenas no Facebook/Meta e aprovar antes de subir. Feito para quem é leigo em vendas: linguagem simples, nada sobe sem aprovação.

## O que o site faz

- **Início:** gasto, vendas, lucro e ROAS.
- **Radar:** produtos com preço, comissão e o motivo da escolha da IA. Dá para montar campanha com um toque.
- **Achar anúncio:** busca automática na Biblioteca de Anúncios da Meta usando o produto escolhido no Radar (precisa do token `META_ADS_TOKEN`, veja abaixo) — ou, sem token, o fluxo manual: busca no site da Biblioteca, cola o texto de um anúncio que está no ar há muitos dias (provavelmente vende) e a IA cria uma versão melhorada, com palavras próprias. Nunca copia o original.
- **Aprovar:** a IA monta público, texto e 3 criativos. Orçamento de R$ 10 a R$ 100/dia. Só sobe depois de você tocar em aprovar.
- **Resultados:** você anota gasto e vendas como a Meta mostra, o painel calcula lucro e ROAS, sugere pausar ou escalar, e guarda erros e acertos no diário da IA.
- **Google Ads (novo):** aba própria para começar pelo Google enquanto a Meta fica guardada para depois. Explica em português simples o que precisa (conta no Google Ads, campanha e token de desenvolvedor da API), valida a conta de verdade na API (`GET /api/google-ads/status`), monta o rascunho da campanha de Pesquisa (títulos, descrições, palavras-chave, orçamento de teste R$ 20/dia e link da página de vendas) com a ajuda da IA do Radar, e deixa copiar o rascunho para criar a campanha em ads.google.com. A criação automática da campanha pela API ainda NÃO está ligada: aprovar o rascunho aqui não cria nada no Google nem gasta dinheiro. Na tela Resultados, o gasto e as vendas do Google (anotados à mão, como na Meta) entram no mesmo total — o lucro real é comissões por webhook − (gasto Meta + gasto Google).
- **Método de Teste Validado:** teste pequeno (R$ 20/dia, até 3 dias, no máximo R$ 60), 3 criativos A/B/C, corte em R$ 25 sem venda, escala devagar só depois da primeira venda validada.
- **Conexões:** Meta/Facebook, Kiwify, Eduzz, Monetizze e Kirvano, com passo a passo em português simples.

## Login

Login com Google via Supabase Auth. Sem o Supabase configurado, o site roda em **modo local**: você entra com o nome e os dados ficam só no seu navegador. Para o login de verdade, crie um projeto grátis no Supabase, ative o provedor Google e rode o `supabase/schema.sql` no SQL Editor.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run dev                  # abre em http://localhost:3000
npm run build                # confere se compila
npm test                     # testes das regras do método, da validação da Meta, dos webhooks e do lucro real
```

## Publicar de graça na Vercel

1. Suba o projeto para o GitHub.
2. Em vercel.com, importe o repositório (framework: Next.js).
3. Em Settings → Environment Variables, coloque as mesmas do `.env.example`.
4. Deploy. O endereço fica `seu-projeto.vercel.app` — abre no Windows e no celular, sem instalar nada.

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Endereço do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública do Supabase |
| `GROQ_API_KEY` | IA dentro do app (Groq, plano grátis primeiro) |
| `GROQ_MODEL` | Modelo da Groq (padrão: `llama-3.3-70b-versatile`) |
| `META_ADS_TOKEN` | Busca automática na Biblioteca de Anúncios e validação da Meta (token de usuário da Meta, só no servidor) |
| `META_ADS_ACCOUNT_ID` | ID da conta de anúncios da Meta (só o número, sem "act_") — sem ele, o painel valida o token mas não sabe de qual conta subir a campanha |
| `SUPABASE_SERVICE_ROLE_KEY` | Guardar as vendas dos webhooks no Supabase (só no servidor, nunca no navegador) — sem ela, as vendas ficam só na memória e somem no redeploy |
| `KIWIFY_WEBHOOK_SECRET` | Token do webhook da Kiwify (igual ao gerado no painel da Kiwify) |
| `EDUZZ_WEBHOOK_SECRET` | Chave de origem (origin) do webhook da Eduzz, vista no Órbita |
| `MONETIZZE_WEBHOOK_SECRET` | Chave única da Monetizze (Ferramentas → Postback) |
| `KIRVANO_WEBHOOK_SECRET` | Token do webhook da Kirvano (igual ao criado em Integrações → Webhooks) |
| `GOOGLE_ADS_DEVELOPER_TOKEN` | Token de desenvolvedor da API do Google Ads (só no servidor) — sem ele, o Google Ads aparece como "não conectado" e o rascunho continua funcionando |
| `GOOGLE_ADS_CLIENT_CUSTOMER_ID` | ID da conta de anúncios do Google Ads (só os números, sem traços) |
| `GOOGLE_ADS_ACCESS_TOKEN` | Token de acesso OAuth da conta Google com acesso à conta de anúncios (só no servidor) — o token de desenvolvedor sozinho não chama a API; sem ele, o painel diz que falta autorizar |

Nunca coloque chave real no código nem no GitHub. Só em `.env.local` e nas variáveis da Vercel.

## O que é de verdade e o que ainda é exemplo

- **De verdade:** telas, login local/Google (com Supabase), regras do método com testes, cálculo de lucro/ROAS, diário de aprendizado, chamada à IA pela Groq quando a chave está configurada.
- **De verdade (novo):** a tela Conexões verifica a Meta na API oficial e cada plataforma de venda por webhook — nada é "exemplo" ali. A Meta só aparece como conectada depois que o token e a conta de anúncios são validados na Graph API (`GET /api/meta/status`). Kiwify, Eduzz, Monetizze e Kirvano só aparecem como "recebendo vendas" depois que uma venda chega de verdade pelo webhook (`POST /api/webhooks/<plataforma>`). A tela Resultados calcula o lucro real com as comissões recebidas por webhook menos o gasto em anúncios.
- **Exemplo / ainda falta conectar:** os 4 produtos iniciais do Radar.
- **Ainda NÃO é publicação automática (Meta):** aprovar uma campanha com a Meta validada salva a campanha como teste aprovado e deixa os dados prontos — a criação da campanha dentro do Gerenciador de Anúncios pela API de Marketing da Meta ainda não está ligada. Ou seja: mesmo com a Meta conectada, o painel não sobe a campanha sozinho nem gasta dinheiro; você cria a campanha no Gerenciador com os mesmos dados (produto, público e 3 criativos) até essa próxima etapa existir. Sem a Meta validada, a campanha fica salva só como teste.
- **Ainda NÃO é publicação automática (Google Ads):** a aba Google Ads monta um RASCUNHO (títulos, descrições, palavras-chave, orçamento e página de destino) e deixa copiar tudo para criar a campanha de Pesquisa em ads.google.com. Aprovar o rascunho aqui só marca ele como aprovado — não cria a campanha na API do Google Ads nem gasta dinheiro. A criação automática pela API do Google Ads ainda não está ligada nesta etapa, de propósito: é o passo que mexe com dinheiro de verdade e precisa de conta, token de desenvolvedor e autorização OAuth validados primeiro.
- **Biblioteca de Anúncios:** a busca automática usa a API oficial (`GET graph.facebook.com/v21.0/ads_archive`, com `search_terms`, `ad_active_status=ACTIVE`, `ad_reached_countries=['BR']`, `ad_type=ALL`, limite de 10 por busca). Sem `META_ADS_TOKEN`, ela avisa que não está configurada e o fluxo manual continua: você busca no site da Biblioteca e cola o texto aqui para a IA adaptar.

## Google Ads — começar por aqui (a Meta fica guardada para depois)

Suas contas da Meta estão desativadas e o perfil está com restrição — por isso o começo agora é pelo Google Ads. Nada da Meta foi apagado: telas, rotas (`/api/meta/status`, `/api/biblioteca`) e webhooks continuam exatamente como estavam, guardados para quando você voltar.

### O que o Google Ads precisa (em linguagem simples)

Para anunciar no Google, o anúncio aparece para quem pesquisa no Google. Você precisa de 3 coisas:

1. **Uma conta no Google Ads** — crie em [ads.google.com](https://ads.google.com). É grátis criar; você só paga quando alguém clica no anúncio e só depois de colocar um cartão e ativar a campanha — o painel nunca faz isso sozinho.
2. **Uma campanha** — o painel monta o rascunho na aba Google Ads (títulos, descrições, palavras-chave, orçamento de teste R$ 20/dia e o link da página de vendas), com a ajuda da mesma IA do Radar. Você aprova e copia os dados para criar a campanha em ads.google.com.
3. **Um token de desenvolvedor da API** — só para o painel validar a conta sozinho. Sem ele, o rascunho continua funcionando normalmente; só não dá para checar a conexão de verdade.

### Configurar o Google Ads — passo a passo

1. **Crie a conta no Google Ads:** entre em [ads.google.com](https://ads.google.com) com a sua conta Google, clique em "Começar agora" e crie a conta. Anote o **ID da conta** (só os números, sem traços) que aparece no canto superior direito — é o `GOOGLE_ADS_CLIENT_CUSTOMER_ID`.
2. **Peça o acesso à API (token de desenvolvedor):** em ads.google.com, vá em **Ferramentas → Central da API** (API Center) e solicite o acesso à API do Google Ads. O Google devolve um **token de desenvolvedor** — é o `GOOGLE_ADS_DEVELOPER_TOKEN`. Atenção: conta nova começa em **modo de teste** (test account) — nesse modo, a API só funciona com contas de teste e não cria campanhas reais. Para campanhas reais, o Google precisa aprovar o acesso básico/standard — pode levar alguns dias e o Google pode pedir informações da empresa. Sem a aprovação, use o painel em modo rascunho (copiar e criar em ads.google.com).
3. **Autorize a conta Google (OAuth):** a API do Google Ads não aceita só o token de desenvolvedor — ela exige também a autorização de um usuário com acesso à conta de anúncios. Na prática: no [Google Cloud Console](https://console.cloud.google.com) (console.cloud.google.com), crie um projeto, ative a **Google Ads API**, crie credenciais OAuth 2.0 (ID do cliente) e autorize a conta que gerencia o Google Ads. O processo devolve um **token de acesso** (access token) — é o `GOOGLE_ADS_ACCESS_TOKEN`. Atenção: o token de acesso dura pouco (cerca de 1 hora). Para uso contínuo, o certo é guardar um **refresh token** e trocar por um access token novo quando vencer — essa renovação automática ainda não está no painel; por enquanto, gere um token de acesso novo quando o painel disser que o acesso venceu. Nunca cole nenhum token no chat nem no código.
4. **Na Vercel:** em Settings → Environment Variables, crie as 3 variáveis como **Secret**: `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CLIENT_CUSTOMER_ID` (só os números, sem traços) e `GOOGLE_ADS_ACCESS_TOKEN`. Depois faça **Redeploy**.
5. **Confira:** na aba Google Ads, toque em "Verificar Google Ads de novo". O painel chama a API do Google Ads (`GET googleads.googleapis.com/v18/customers/{id}`) e mostra: conectado / falta o token / falta a conta / falta autorizar (OAuth) / acesso inválido ou vencido — com o nome da conta quando ela é encontrada.

### O que o painel faz (e o que não faz) no Google Ads

- **Faz:** valida a conta de verdade na API; monta o rascunho da campanha de Pesquisa a partir do produto do Radar (mesma IA da Groq, mesmo Método de Teste Validado: R$ 20/dia, até 3 dias, corte em R$ 25 sem venda); deixa copiar o rascunho pronto; soma o gasto e as vendas do Google (anotados à mão na tela Resultados) com os da Meta para o lucro real.
- **Não faz:** não cria a campanha na API do Google Ads, não ativa campanha, não coloca cartão e não gasta dinheiro. Aprovar o rascunho aqui só marca ele como aprovado — a campanha é criada por você em ads.google.com com os dados copiados. Isso é de propósito: a criação automática é o passo que mexe com dinheiro de verdade e só deve ser ligada depois que a conta, o token e a autorização estiverem validados de ponta a ponta.

### Conexões de verdade — o que o Lucas precisa fazer

Nada aqui pede senha do Facebook nem de nenhuma plataforma. Tokens e segredos vão só nas variáveis da Vercel (Settings → Environment Variables, tipo Secret) ou no `.env.local` — nunca no código, nunca no GitHub, nunca no chat. Depois de mudar uma variável na Vercel, faça **Redeploy** e toque em "Verificar conexões de novo" na tela Conexões.

### Meta / Facebook Ads — validar o token e a conta

1. **Gerenciador de Negócios:** em business.facebook.com, crie (ou abra) o seu Gerenciador de Negócios.
2. **Conta de anúncios e Página:** em Configurações do negócio → Contas de anúncios, anote o ID da conta (só o número, sem "act_"). Adicione também a sua Página do Facebook ao negócio.
3. **App no Meta for Developers:** em developers.facebook.com → Meus Apps → Criar App (tipo "Outro").
4. **Permissões:** o token precisa de `ads_read` (ler) e `ads_management` (criar campanhas). Sem `ads_management`, o painel valida o token mas avisa que não dá para criar campanha.
5. **Token:** gere um token de usuário de longa duração (cerca de 60 dias) no Explorador da Graph API. Token curto dura horas — marque na agenda para renovar.
6. **Na Vercel:** crie `META_ADS_TOKEN` (Secret) com o token e `META_ADS_ACCOUNT_ID` com o número da conta. Redeploy.
7. **Confira:** na tela Conexões, toque em "Verificar conexões de novo". O painel chama a Graph API (`/me`, `/me/permissions` e `/act_<id>`) e mostra: conectada / token inválido / falta a conta / falta permissão — com o nome da conta. A tela Aprovar também verifica antes de aprovar: sem Meta validada, a campanha fica salva como teste e não sobe.

### Vendas por webhook — Kiwify, Eduzz, Monetizze e Kirvano

Cada plataforma tem um endereço próprio no site. É ele que você cola no painel da plataforma:

| Plataforma | Endereço do webhook (copiar da tela Conexões) |
|---|---|
| Kiwify | `https://painel-meta-swart.vercel.app/api/webhooks/kiwify` |
| Eduzz | `https://painel-meta-swart.vercel.app/api/webhooks/eduzz` |
| Monetizze | `https://painel-meta-swart.vercel.app/api/webhooks/monetizze` |
| Kirvano | `https://painel-meta-swart.vercel.app/api/webhooks/kirvano` |

**Kiwify** — no painel da Kiwify: Apps → Webhooks → Criar webhook. Cole o endereço, escolha os produtos e marque **Compra aprovada**. O token é gerado pela Kiwify na criação do webhook: cole o mesmo valor em `KIWIFY_WEBHOOK_SECRET` na Vercel. Use o botão **Testar Webhook** da Kiwify para mandar um teste. O que o painel lê: `webhook_event_type=order_approved`, `order_id`, `Product.product_name`, `Commissions.charge_amount` e `Commissions.my_commission` (em centavos). Pix gerado, boleto gerado, reembolso e chargeback não contam como venda.

**Eduzz** — no Órbita: Configurações → Webhooks → Nova configuração. Tipo: **Fatura**. Evento: **invoice_paid** (fatura paga). Formato: **JSON**. Cole o endereço. A chave de origem está no Órbita (campo `origin`): cole o mesmo valor em `EDUZZ_WEBHOOK_SECRET` na Vercel. A Eduzz testa a URL na hora — ela só salva se responder 200 (o painel responde 200, inclusive ao evento de teste `ping`). O que o painel lê: `event_name`, `trans_cod`, `trans_status` (3 = paga), `trans_paid`, `trans_value`, `aff_value` (comissão do afiliado), `pro_value` (comissão do produtor), `product_name`. Fatura aguardando pagamento não é venda.

**Monetizze** — no painel da Monetizze: Ferramentas → Postback. Produto: **Todos os produtos**. Tipo: **Webhook (server to server)**. Formato: **JSON**. Cole o endereço e marque só **Finalizada / Aprovada**. Copie a **chave única** e cole o mesmo valor em `MONETIZZE_WEBHOOK_SECRET` na Vercel. O que o painel lê: `codigo_venda`, `codigo_produto`, `venda.valor`, `venda.valorRecebido`, `venda.status`, `id` (único por disparo — a mesma venda nunca conta duas vezes). Atenção: a Monetizze **não envia a comissão separada** — o painel usa `venda.valorRecebido` como "o que entrou para você" e o nome do produto vem como "Produto Monetizze + código", porque o payload não traz o nome.

**Kirvano** — no painel da Kirvano: Integrações → Webhooks → Criar Webhook. Cole o endereço, escolha os produtos e marque **Compra aprovada** (e Reembolso/Chargeback para acompanhar). Crie um **Token** no campo Token e cole o MESMO valor em `KIRVANO_WEBHOOK_SECRET` na Vercel. A Kirvano confere o token no cabeçalho `Security-Token` (não usa HMAC nem Bearer). O que o painel lê: `event=SALE_APPROVED`, `sale_id`, `products[].name`, `fiscal.total_value`, `fiscal.affiliate_commission` / `fiscal.commission` (em reais), `payment.finished_at`. Pix gerado, reembolso, chargeback e devolução (MED) não contam como venda nova.

**Status honesto:** na tela Conexões, cada plataforma mostra **"Aguardando a primeira venda"** até uma venda chegar de verdade, e **"Recebendo vendas"** depois disso, com a última venda e o total. Nenhuma plataforma aparece como conectada antes disso. Se a plataforma mudar um campo ou você quiser testar com outro sistema, o webhook também aceita um payload genérico: `produto`, `valor`, `comissao`, `data`, `pedido`.

**Onde as vendas ficam guardadas:** com o Supabase configurado (`SUPABASE_SERVICE_ROLE_KEY` no servidor + tabela `vendas` do `supabase/schema.sql`), as vendas persistem entre deploys. Sem ele, ficam só na memória do servidor e somem no redeploy — o painel avisa isso na tela Resultados. A mesma venda nunca conta duas vezes (chave plataforma:pedido:evento).

## Seu primeiro teste — passo a passo no painel

A aba **Primeiro teste** guia os 6 passos, marcando o que já está feito de verdade:

1. Conectar a Meta de verdade (token + conta validados).
2. Conectar o webhook da Kiwify (primeira venda ou teste da Kiwify recebido).
3. Escolher um produto no Radar.
4. A IA monta a campanha (3 criativos A, B e C) na tela Aprovar.
5. Você aprova — sem Meta validada, fica salva como teste e não sobe.
6. Acompanhar gasto e vendas na tela Resultados — o lucro real aparece quando a primeira venda chegar pelo webhook.

Método de Teste Validado: R$ 20/dia, até 3 dias, no máximo R$ 60, corte em R$ 25 sem venda, escala só depois da primeira venda validada.

## Busca automática na Biblioteca de Anúncios — o que a API exige e os limites

**O que precisa (passo a passo):**
1. **Confirme sua identidade na Meta** em facebook.com/ID — é a confirmação que a Meta pede para usar a API da Biblioteca. Pode levar alguns dias.
2. **Crie um app no Meta for Developers** (developers.facebook.com → Meus Apps → Criar App, tipo "Outro").
3. **Gere um token de usuário** no Explorador da Graph API, com a permissão `ads_read` (se a Meta pedir).
4. **Troque por um token de longa duração** — o token curto dura horas; o de longa duração dura cerca de 60 dias. Marque na agenda para renovar.
5. **Guarde só em variável de ambiente:** cole em `META_ADS_TOKEN` no `.env.local` (local) e em Settings → Environment Variables na Vercel (tipo Secret), depois faça Redeploy. Nunca no código, nunca no GitHub, nunca no chat.

**Limites que você precisa saber:**
- A API só devolve certos anúncios: principalmente os entregues no Reino Unido / União Europeia no último ano, mais anúncios políticos e de causas sociais de qualquer lugar. **Um anúncio comercial comum do Brasil pode não aparecer pela API**, mesmo estando no site da Biblioteca — nesse caso, use o fluxo manual.
- Ela devolve texto, página, datas e plataformas — **não devolve gasto nem impressões** de anúncios comerciais, nem o arquivo da imagem/vídeo (só um link para ver o anúncio original).
- Busca por palavra-chave de até 100 caracteres, no máximo 10 anúncios por chamada neste painel.
- Tem limite de chamadas: se a Meta responder 429, espere alguns minutos antes de buscar de novo.
- O token expira (cerca de 60 dias no de longa duração). Se a busca passar a dar erro 401, gere um token novo e troque na Vercel.
- A IA sempre reescreve com palavras próprias e **nada vai para campanha sem você aprovar**.

## Tecnologias

Next.js 14, TypeScript, Tailwind, Supabase (auth/banco, opcional), Groq (IA, opcional). Dependências simples, sem nada desnecessário.
