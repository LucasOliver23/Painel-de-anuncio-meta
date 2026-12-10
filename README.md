# Painel de Anúncios Meta — site independente

Site para achar produtos bons, testar campanhas pequenas no Facebook/Meta e aprovar antes de subir. Feito para quem é leigo em vendas: linguagem simples, nada sobe sem aprovação.

## O que o site faz

- **Início:** gasto, vendas, lucro e ROAS.
- **Radar:** produtos com preço, comissão e o motivo da escolha da IA. Dá para montar campanha com um toque.
- **Achar anúncio:** busca automática na Biblioteca de Anúncios da Meta usando o produto escolhido no Radar (precisa do token `META_ADS_TOKEN`, veja abaixo) — ou, sem token, o fluxo manual: busca no site da Biblioteca, cola o texto de um anúncio que está no ar há muitos dias (provavelmente vende) e a IA cria uma versão melhorada, com palavras próprias. Nunca copia o original.
- **Aprovar:** a IA monta público, texto e 3 criativos. Orçamento de R$ 10 a R$ 100/dia. Só sobe depois de você tocar em aprovar.
- **Resultados:** você anota gasto e vendas como a Meta mostra, o painel calcula lucro e ROAS, sugere pausar ou escalar, e guarda erros e acertos no diário da IA.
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
npm test                     # testes das regras do método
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
| `META_ADS_TOKEN` | Busca automática na Biblioteca de Anúncios (token de usuário da Meta, só no servidor) |

Nunca coloque chave real no código nem no GitHub. Só em `.env.local` e nas variáveis da Vercel.

## O que é de verdade e o que ainda é exemplo

- **De verdade:** telas, login local/Google (com Supabase), regras do método com testes, cálculo de lucro/ROAS, diário de aprendizado, chamada à IA pela Groq quando a chave está configurada.
- **Exemplo / ainda falta conectar:** os 4 produtos iniciais, o botão "Conectar" das plataformas (marca como conectado, mas não valida o token), e a publicação real na Meta — ela só acontece depois da autorização oficial no Gerenciador de Negócios, com conta de anúncios, app no Meta for Developers e token guardado no servidor. Sem isso, as campanhas ficam salvas como teste.
- **Biblioteca de Anúncios:** a busca automática usa a API oficial (`GET graph.facebook.com/v21.0/ads_archive`, com `search_terms`, `ad_active_status=ACTIVE`, `ad_reached_countries=['BR']`, `ad_type=ALL`, limite de 10 por busca). Sem `META_ADS_TOKEN`, ela avisa que não está configurada e o fluxo manual continua: você busca no site da Biblioteca e cola o texto aqui para a IA adaptar.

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
