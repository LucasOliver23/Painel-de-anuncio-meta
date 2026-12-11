# Painel de Anúncios Meta — site independente

Site para achar produtos bons, testar campanhas pequenas no Facebook/Meta e aprovar antes de subir. Feito para quem é leigo em vendas: linguagem simples, nada sobe sem aprovação.

## O que o site faz

- **Início:** gasto, vendas, lucro e ROAS.
- **Radar:** produtos com preço, comissão e o motivo da escolha da IA. Dá para montar campanha com um toque.
- **Achar anúncio:** busca automática na Biblioteca de Anúncios da Meta usando o produto escolhido no Radar (precisa do token `META_ADS_TOKEN`, veja abaixo) — ou, sem token, o fluxo manual: busca no site da Biblioteca, cola o texto de um anúncio que está no ar há muitos dias (provavelmente vende) e a IA cria uma versão melhorada, com palavras próprias. Nunca copia o original.
- **Aprovar:** a IA monta público, texto e 3 criativos. Orçamento de R$ 10 a R$ 100/dia. Só sobe depois de você tocar em aprovar.
- **Resultados:** você anota gasto e vendas como a Meta mostra, o painel calcula lucro e ROAS, sugere pausar ou escalar, e guarda erros e acertos no diário da IA.
- **Google Ads (novo):** aba própria para começar pelo Google enquanto a Meta fica guardada para depois. Explica em português simples o que precisa (conta no Google Ads, campanha e token de desenvolvedor da API), valida a conta de verdade na API (`GET /api/google-ads/status`), monta o rascunho da campanha de Pesquisa (títulos, descrições, palavras-chave, orçamento de teste R$ 20/dia e link da página de vendas) com a ajuda da IA do Radar, e deixa copiar o rascunho para criar a campanha em ads.google.com. A criação automática da campanha pela API ainda NÃO está ligada: aprovar o rascunho aqui não cria nada no Google nem gasta dinheiro. Na tela Resultados, o gasto e as vendas do Google (anotados à mão, como na Meta) entram no mesmo total — o lucro real é comissões por webhook − (gasto Meta + gasto Google).
- **Gate 0 + Método em 2 níveis (novo, 2026-12-11):** antes do produto, confira o canal — Google Ads é o utilizável hoje, Meta está bloqueado para o Lucas (só rascunho, código preservado) e TikTok está não verificado. Teste pequeno a R$ 20/dia, 3 criativos A/B/C, **Nível A R$ 25 de fumaça** (só reprova por política/link/clique/CPC; não prova que o produto não vende) e **Nível B de 1x a 2x a comissão líquida** para validar venda. Escala devagar só depois da primeira venda validada.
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
| `GROQ_MODEL` | Modelo da Groq (padrão: `openai/gpt-oss-20b`) |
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

- **Faz:** valida a conta de verdade na API; monta o rascunho da campanha de Pesquisa a partir do produto do Radar (mesma IA da Groq, Método em 2 níveis: R$ 20/dia, Nível A R$ 25 de fumaça e Nível B de 1x a 2x a comissão líquida); deixa copiar o rascunho pronto; soma o gasto e as vendas do Google (anotados à mão na tela Resultados) com os da Meta para o lucro real.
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

Método em 2 níveis: Gate 0 primeiro (Google Ads ativo; Meta bloqueado/rascunho; TikTok não verificado), R$ 20/dia, Nível A R$ 25 de fumaça (não prova que não vende) e Nível B de 1x a 2x a comissão líquida para validar venda; escala só depois da primeira venda validada.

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

## Módulo 1 — Mineração & Calculadora de Viabilidade (novo, 2026-12-11)

Primeira etapa do método aprovado, antes do Radar e antes de qualquer campanha. Aba **Mineração** no painel. Um módulo por vez: Módulo 2 (Oferta, Página & Conformidade), Módulo 3 (Criativos & Matriz de Teste) e Módulo 4 (Montagem Guiada de Campanha & Registro de Teste) vêm depois, nesta ordem — ainda não implementados.

### O que preencher, onde entra e por quê

1. **O produto:** nome, nicho, marketplace (Kiwify/Eduzz/Monetizze/Kirvano/outro), produtor, URL da página de vendas (seu link de afiliado da página — não checkout, não webhook) e order bump/upsell/recorrência (opcional, não entra na conta até vender). Por quê: sem identificar produto/página, não há o que validar.
2. **A conta:** preço, comissão bruta em R$ ou em % do preço, reembolso % estimado (sem dado, use 10), taxas/imposto/repasse em R$ por venda (opcional — sai da comissão líquida para a conta bater com o caixa real), CPC estimado do nicho e CVR assumida da página em % (sem dado real, use 1, conservador).
3. **Evidência de demanda:** URL do anúncio na Biblioteca de Anúncios, dias no ar e nº de versões/anunciantes. Anúncio antigo + vários anunciantes é sinal forte, mas não é prova de venda.
4. **Regras e conferências:** regras de tráfego do produtor (texto) e caixas — permite Meta/Google/TikTok, link direto, brand bidding —, nicho sensível sim/não, link testado e abre rápido, afiliação aprovada.
5. **Um canal por ciclo:** escolha só 1 plataforma de teste por produto (Google Ads, Meta Ads ou TikTok Ads). Um canal por vez não pulveriza atenção nem verba.

### Calculadora e trava

- Comissão líquida = comissão bruta × (1 − reembolso%) − taxas
- **CPA máximo = comissão líquida** (o máximo por venda sem perder)
- **CPC máximo = CPA máximo × CVR** (o teto do clique)
- Cliques até 1 venda = 1/CVR; gasto estimado até 1 venda = CPC estimado × cliques
- Veredito em português simples: **Fecha no papel** (CPC estimado ≤ CPC máximo e validações conferidas), **Não fecha** (CPC acima do teto ou comissão líquida ≤ 0) ou **Falta validar** (link/afiliação/regras/campos críticos faltando).
- Score 0–100 (demanda, economia, página, política) é só guia — não promete venda.
- Estado do módulo: `rascunho | em_validação | aprovado | bloqueado`, exibido na tela.
- **Trava real:** sem CPA máximo e CPC máximo calculados e veredito "Fecha no papel", o botão **Aprovar produto e enviar ao Radar** fica desabilitado. Ao aprovar, o produto entra no Radar existente com preço, link da página de vendas e **comissão líquida** (não a bruta) — assim lucro/ROAS do painel não superestimam o que entra. Candidatos e rascunho ficam salvos neste navegador (localStorage, igual ao resto do painel).

Limites honestos: a calculadora não garante venda; aprovar na Mineração não publica campanha nem gasta dinheiro. Publicação continua manual enquanto Meta/Google/TikTok não aprovarem API para o painel. Método do teste em 2 níveis (abaixo): R$ 20/dia, Nível A R$ 25 de fumaça, Nível B de 1x a 2x a comissão líquida, nada sobe sem aprovação.

## Gate 0 + Orçamento em 2 níveis (novo, 2026-12-11)

Aprovado pelo Lucas: começar pelo **Google Ads**, sem apagar Meta/TikTok da arquitetura.

### Gate 0 — viabilidade de conta (antes da Mineração)

Bloco no **topo da aba Mineração** (escolha de navegação: não criar aba nova, porque o Gate 0 é a porta de entrada da Fase 1). Estado real de cada canal, em português simples:

| Canal | Estado hoje para o Lucas | O que significa |
|---|---|---|
| **Google Ads** | ✅ Utilizável hoje — comece por aqui | Canal ativo do ciclo; tutorial/módulo completo construído primeiro aqui. Conta já criada (só esse item do checklist vem marcado). Publicação continua manual, com aprovação, enquanto a API não estiver aprovada. |
| **Meta Ads** | ⛔ Bloqueado — só rascunho | Contas permanentemente desabilitadas e restrição ativa no perfil. Código, telas e tutorial preservados para futuros usuários e para conta de parceiro/agência. Escolher Meta na Mineração mostra aviso claro e não promete publicação. |
| **TikTok Ads** | ⏳ Não verificado | Sem conta/estrutura confirmada. Só vira canal de teste depois de confirmar conta, pagamento e política do nicho. |

**Checklist por canal** (salvo neste navegador, localStorage — sem segredos, sem API nova): conta de anúncios criada; identidade e pagamento conferidos; página/domínio próprios prontos; pixel/tracking testado; política do nicho lida. Por quê: cada item é um motivo real de campanha não veicular ou de teste cego — conferir antes de gastar.

**Trava honesta:** o Gate 0 **não bloqueia o cadastro** na Mineração (o tutorial continua para futuros usuários), mas ao escolher Meta ou TikTok como canal do ciclo o painel avisa que hoje é só rascunho/não verificado. O canal padrão sugerido de um produto novo é **Google Ads**.

### Orçamento em 2 níveis (reconcilia R$ 20/dia, máx. R$ 60 e o corte de R$ 25)

O histórico continua: **R$ 20/dia**. O que muda é o significado do corte:

- **Nível A — fumaça: R$ 25.** Teste de política + cliques + página abre. Só reprova por: política/reprovação, link quebrado, zero clique qualificado ou **CPC acima do CPC máximo**. **R$ 25 não prova que o produto não vende** — com comissões de R$ 47–72,75, R$ 25 é só uma fração do CPA máximo e compra poucos cliques.
- **Nível B — validação: 1x a 2x a comissão líquida.** Perda máxima **pré-aprovada** (você escolhe 1x ou 2x antes de ligar e registra) antes de declarar o produto reprovado por falta de venda.

A calculadora da Mineração mostra os dois níveis em R$, os **dias estimados a R$ 20/dia** para atingir cada um e os **cliques estimados** ao CPC estimado. Exemplo: comissão líquida R$ 45 → Nível A R$ 25 (1,25 dia), Nível B R$ 45–R$ 90 (2,25–4,5 dias). Se o CPC estimado estiver acima do CPC máximo, o painel diz que reprova já no Nível A.

A tela **Método** foi atualizada para os 2 níveis (sem apagar o histórico de R$ 20/dia), e os avisos de pausa em Aprovar/Google Ads/Resultados/Primeiro teste agora dizem "pausar e conferir (Nível A)" em vez de declarar o produto morto com R$ 25.

## Módulo 2 — Oferta & Página: Gerador de Página Própria (presell) para Google Ads (novo, 2026-12-11)

Nova aba **Página própria** (encaixe escolhido: aba própria depois do Radar, porque é o Módulo 2 do método e também dá para preencher manualmente sem depender do card do Radar; no card do Radar há o botão **Gerar página própria** que já preenche o formulário).

Para que serve: anunciar no Google Ads apontando para uma página **sua**, neste domínio (`/p/<slug>`), em vez de link direto de afiliado/domínio compartilhado — que foi o que gerou bloqueios de destino. Os botões da sua página levam ao seu **checkout de afiliado**.

### O que preencher, onde entra e por quê

| Campo | Onde entra | Por quê |
|---|---|---|
| Produto aprovado do Radar (ou manual) | Preenche nome/nicho/preço/URL original | Não redigitar o que a Mineração já validou |
| URL da Página Original (Base) | Servidor lê o texto dela (scraping leve, com timeout) | Extrair entregáveis/bônus/garantia reais; se bloquear, gera com os dados cadastrados e avisa |
| Link de Checkout de Afiliado | Botões CTA da página pública (`rel="nofollow sponsored"`) | É onde a comissão é marcada; nunca é a URL final do anúncio |
| Slug | Endereço `/p/<slug>` | URL própria, limpa e sua; gerado do nome, editável |
| Regras do Produtor | Prompt da IA + validação | Ex.: Representante Comercial/Afiliado Autorizado, sem promessa de prazo, sem desconto próprio, preço tabelado |

Ao clicar **Gerar e Publicar Página Própria**, o painel mostra a **URL final** com **Copiar URL** e **Visualizar Página**, um **Editor Rápido** (headline, subheadline, benefícios, FAQ, preço, checkout) que salva sem redeploy, e **sincroniza o Google Ads**: a URL própria vira o link da campanha na aba Google Ads e os títulos/descrições dos rascunhos daquele produto são alinhados à headline (título ≤30, descrição ≤90 caracteres). Limite honesto da sincronização: ela vale para o campo de link e para os rascunhos já montados neste navegador; campanha já criada em ads.google.com precisa ser editada lá à mão.

### Como o texto é gerado (a tela sempre diz a fonte)

1. **Gemini** se `GEMINI_API_KEY` estiver na Vercel (modelo `GEMINI_MODEL`, padrão `gemini-2.0-flash`, resposta JSON estruturada);
2. senão **Groq** já existente (`GROQ_API_KEY`/`GROQ_MODEL=openai/gpt-oss-20b`);
3. senão **modelo honesto** a partir dos dados cadastrados — e a tela avisa que não é IA.

Em todos os casos o JSON é validado: **preço exibido é sempre o oficial cadastrado** (nunca o que a IA inventar), promessas de prazo/cura/desconto/resultado garantido são removidas, e o rodapé identifica **Representante Comercial / Afiliado Autorizado**. Mesmo assim, **revise a página antes de anunciar** — IA pode errar.

> **Garantia não é teste gratuito — trava automática (2026-12-11):** a IA já gerou FAQ prometendo “teste gratuito de 7 dias” (o certo é reembolso após a compra). A correção não depende de você analisar nem corrigir na mão: o código reescreve esse tipo de promessa na **geração**, ao **salvar**, ao **ler do banco** e na **exibição da página pública** — inclusive página antiga já salva, que é auto-corrigida no banco ao ser aberta. Se o Supabase recusar salvar, a tela avisa alto (“ATENÇÃO: não consegui salvar…”) em vez de fingir sucesso. O formulário do gerador (inclusive o checkout) fica salvo no navegador, selecionar o produto traz a página/checkout já salvos, e a lista de páginas salvas tem botão **Editar** que abre o Editor Rápido — regenerar é um clique.

### Persistência sem redeploy (importante)

- **Com Supabase** (`SUPABASE_SERVICE_ROLE_KEY` + `NEXT_PUBLIC_SUPABASE_URL` na Vercel e `supabase/schema.sql` rodado de novo — tabela nova `paginas_presell`, RLS ligada e sem política anon, só o servidor lê/escreve): a página fica guardada e **sobrevive a redeploy**.
- **Sem Supabase:** a página fica só na **memória do servidor** (igual às vendas de webhook) e **some quando o servidor reinicia/redeploy**. A tela e a API avisam `persistencia: memoria`. Para anunciar de verdade, configure o Supabase antes.

### Página pública `/p/[slug]`

Tema claro profissional, mobile-first, sem bibliotecas pesadas (FAQ com `<details>` nativo): hero colorido em gradiente verde/azul escuro com texto branco e badge amarela, CTA grande verde de alto contraste com texto branco (texto do JSON, com reserva “Garantir Acesso Agora”), “o que você vai receber” com checks verdes, cards de benefícios com borda/sombra, oferta destacada com preço oficial grande + selo de garantia de 7 dias + compra segura + 2º CTA, FAQ e rodapé escuro de compliance com aviso de afiliado e links para `/politica-de-privacidade` e `/termos-de-uso`. Fontes e espaçamentos em tamanho normal de leitura no celular e no computador. Slug inexistente devolve 404 limpo. Não prometemos nota de PageSpeed: a página é leve, mas a velocidade real depende de rede e hospedagem. O Google ainda pode reprovar por política — página própria reduz o bloqueio de destino, não é garantia de aprovação.

> **Correção do botão branco (2026-12-11):** o CTA funcionava, mas aparecia sem cor. A causa estava no `tailwind.config.ts`: `green: "#22c55e"` como string substituía toda a paleta verde do Tailwind, então classes como `bg-green-600`, `bg-green-100` e `text-green-200` não geravam CSS — sobrava o texto branco sobre fundo branco (isso também afetava avisos verdes do painel). A configuração agora traz a escala verde completa com `DEFAULT: "#22c55e"` (mantendo `bg-green`/`text-green` do painel), e a página `/p/[slug]` reforça hero, CTA, preço e selos com estilo inline, para a cor nunca depender só de classe utilitária. Há teste de regressão para isso em `tests/presell.test.ts`.

### Variáveis na Vercel para este módulo

| Variável | Obrigatória? | Para quê |
|---|---|---|
| `GEMINI_API_KEY` | Opcional | IA do gerador (primeira opção). Sem ela, usa Groq ou o modelo honesto |
| `GEMINI_MODEL` | Opcional | Modelo Gemini (padrão `gemini-2.0-flash`) |
| `GROQ_API_KEY` / `GROQ_MODEL` | Já existia | IA reserva do gerador |
| `SUPABASE_SERVICE_ROLE_KEY` + `NEXT_PUBLIC_SUPABASE_URL` | **Recomendada** | Guardar as páginas entre redeploys. Rode `supabase/schema.sql` de novo no SQL Editor para criar `paginas_presell` |

### Passo a passo de teste — 350 Cifras simplificadas para cavaquinho

1. Suba o zip (GitHub Desktop + **Push origin**, ou upload pelo navegador), Redeploy na Vercel e espere **Ready**. Se for usar Supabase, rode `supabase/schema.sql` de novo antes e confira as variáveis.
2. Abra o painel → aba **Página própria**. Selecione o produto no Radar ou preencha manualmente: nome `350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli`, nicho `Música / cavaquinho`, preço `297,00`.
3. URL da Página Original: `https://cavaquinhoparainiciantes.com.br/pacote-de-cifras-simplificadas-350novo`
4. Link de Checkout de Afiliado: `https://go.hotmart.com/X108906960B?ap=7100`
5. Slug: `350-cifras-cavaquinho`. Regras do produtor: apresentar-se como Representante Comercial / Afiliado Autorizado (nunca funcionário/equipe Victor Cazzoli), sem promessas de prazo, sem desconto próprio, preço tabelado R$ 297,00.
6. Clique **Gerar e Publicar Página Própria**. Confira a fonte do texto e a persistência que a tela mostrar.
7. Clique **Visualizar Página**, confira no celular: preço R$ 297,00, botão levando ao checkout Hotmart, aviso de afiliado no rodapé, privacidade/termos abrindo.
8. **Copiar URL** e use `https://<seu-dominio>/p/350-cifras-cavaquinho` como **URL final** da campanha de Pesquisa no Google Ads (a aba Google Ads do painel já recebe essa URL automaticamente). Nada é publicado no Google pelo painel: você cria/confere a campanha em ads.google.com, com orçamento do método em 2 níveis.

### Correções do Módulo 1 incluídas

- Inputs numéricos aceitam **vírgula e ponto** (`0,55` = `0.55`, `297,00` = `297.00`, `1.234,56` também) em preço/comissão/CPC/CVR/reembolso/taxas e no Radar.
- URLs coladas em markdown (`[url](url)`) são **limpas automaticamente** nos campos de URL da Mineração, Radar, Google Ads e do gerador.

## Excluir rascunhos e produtos salvos (novo, 2026-12-11)

Pedido do Lucas: tudo que fica salvo no painel tem opção de **Excluir**, sempre com confirmação antes — nada é apagado sozinho e não tem desfazer.

| Onde | O que dá para excluir |
|---|---|
| **Radar** | Cada produto (inclusive os de exemplo) + **Excluir todos** (confirmação dupla) |
| **Mineração** | Cada candidato salvo + **Excluir todos**; **Limpar formulário** apaga o rascunho atual dos campos (pede confirmação se estiver preenchido) |
| **Página própria** | **Excluir esta página** e a lista **Páginas próprias salvas** (do servidor), uma por uma com confirmação forte. **Não tem “Excluir todos” aqui de propósito**: excluir tira a URL `/p/<slug>` do ar de verdade (Supabase/memória, via `DELETE /api/gerar-pagina?slug=...`) — se um anúncio aponta para ela, pause o anúncio ou troque a URL final antes. **Limpar campos** só limpa o formulário, a página publicada continua no ar |
| **Achar anúncio** | Cada anúncio analisado salvo + **Excluir todos** |
| **Aprovar / Resultados** | Cada campanha/teste salvo + **Excluir todos** |
| **Google Ads / Resultados** | Cada rascunho de campanha + **Excluir todos** |
| **Resultados → Diário** | Cada anotação do diário de aprendizado + **Excluir todos** |

Regras da exclusão:

- Excluir remove do estado e do **localStorage** (ou do Supabase, no caso das páginas) — **não volta ao recarregar**. Excluir todos os produtos/anotações também não traz os exemplos de volta.
- Se o produto excluído estava selecionado na Página própria, no Google Ads, na busca da Biblioteca ou na campanha em aprovação, a seleção é limpa com segurança.
- Excluir campanha/rascunho também tira o gasto/vendas anotados nele dos totais de Resultados.
- **Excluir aqui NÃO apaga nada fora do painel**: campanha criada em ads.google.com ou no Gerenciador de Anúncios, produto no marketplace e venda recebida por webhook continuam onde estão. Configurações, checklist do Gate 0, conexões e chaves **não** são apagados por nenhum botão de excluir.

## Qualidade do rascunho Google Ads (correção, 2026-12-11)

O rascunho antigo cortava título/descrição com "…" e quebrava o nome em palavras soltas ("350", "para", "modelo") — isso reprova no Google e queima orçamento. Agora (`lib/anuncio-google.ts`):

- **Títulos:** até 15, cada um ≤30 caracteres, frase completa, sem "…", sem duplicado, sem promessa de prazo/desconto e sem se passar pelo produtor. Nome longo é limpo ("- Modelo X" sai) e encurtado por palavra inteira, nunca terminando em "para/de".
- **Descrições:** até 4, cada uma ≤90 caracteres, frase completa, com preço oficial quando cabe.
- **Palavras-chave:** só frases de intenção de 2 a 5 palavras (ex.: `"cifras cavaquinho"`, `"comprar cifras cavaquinho"`), nunca palavra solta/stopword nem nicho cru com barra/parênteses. O texto para copiar sugere **correspondência de frase ou exata** (evitar ampla no teste) e **negativas sugeridas**: grátis, pdf grátis, download, torrent, emprego, vaga.
- **IA validada:** o prompt e o sistema da IA (`/api/ai`) exigem esses limites; a resposta é validada no painel — título acima de 30, duplicado, truncado ou com promessa é descartado/corrigido e completado com o modelo determinístico do painel, que também alinha os títulos à headline da página própria.
- **Rascunho antigo salvo** com defeito é corrigido ao carregar e ao copiar, sem perder gasto/vendas/status.
