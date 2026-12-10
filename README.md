# Painel de Anúncios Meta — site independente

Site para achar produtos bons, testar campanhas pequenas no Facebook/Meta e aprovar antes de subir. Feito para quem é leigo em vendas: linguagem simples, nada sobe sem aprovação.

## O que o site faz

- **Início:** gasto, vendas, lucro e ROAS.
- **Radar:** produtos com preço, comissão e o motivo da escolha da IA. Dá para montar campanha com um toque.
- **Achar anúncio:** busca na Biblioteca de Anúncios da Meta (link público), cola o texto de um anúncio que está no ar há muitos dias (provavelmente vende) e a IA cria uma versão melhorada, com palavras próprias. Nunca copia o original.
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

Nunca coloque chave real no código nem no GitHub. Só em `.env.local` e nas variáveis da Vercel.

## O que é de verdade e o que ainda é exemplo

- **De verdade:** telas, login local/Google (com Supabase), regras do método com testes, cálculo de lucro/ROAS, diário de aprendizado, chamada à IA pela Groq quando a chave está configurada.
- **Exemplo / ainda falta conectar:** os 4 produtos iniciais, o botão "Conectar" das plataformas (marca como conectado, mas não valida o token), e a publicação real na Meta — ela só acontece depois da autorização oficial no Gerenciador de Negócios, com conta de anúncios, app no Meta for Developers e token guardado no servidor. Sem isso, as campanhas ficam salvas como teste.
- **Biblioteca de Anúncios:** a Meta não tem busca pública por API sem token, por isso o fluxo é manual: você busca no site da Biblioteca e cola o texto aqui para a IA adaptar.

## Tecnologias

Next.js 14, TypeScript, Tailwind, Supabase (auth/banco, opcional), Groq (IA, opcional). Dependências simples, sem nada desnecessário.
