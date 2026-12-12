import { describe, expect, it } from "vitest";
import {
  anunciosDaPagina, aplicarFatosPresell, contemPromessaTesteGratuito,
  extrairFatosPagina, extrairTextoHtml, faqParaTexto,
  limparPromessas, parseNumero, sanitizarConteudoPresell, sanitizarFaqPresell,
  sanitizarPaginaPresell, sanitizarUrl, selecionarPaginaSalva, slugify,
  templatePresell, textoParaFaq, validarConteudoPresell, type PaginaPresell,
} from "../lib/presell";

const dados = {
  garantiaDias: 7,
  nicho: "Música / cavaquinho",
  preco: 297,
  produto: "350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli",
  regrasProdutor: "Representante Comercial / Afiliado Autorizado; sem promessas de prazo; sem desconto próprio; preço tabelado.",
};

describe("parseNumero (vírgula e ponto)", () => {
  it("aceita 0,55 e 0.55 iguais", () => {
    expect(parseNumero("0,55")).toBe(0.55);
    expect(parseNumero("0.55")).toBe(0.55);
  });
  it("aceita milhar e R$", () => {
    expect(parseNumero("1.234,56")).toBe(1234.56);
    expect(parseNumero("R$ 297,00")).toBe(297);
    expect(parseNumero("297.00")).toBe(297);
    expect(parseNumero("")).toBeUndefined();
    expect(parseNumero("abc")).toBeUndefined();
  });
});

describe("sanitizarUrl e slugify", () => {
  it("remove markdown [url](url)", () => {
    expect(sanitizarUrl("[https://mon.net.br/2jjs71](https://mon.net.br/2jjs71)")).toBe("https://mon.net.br/2jjs71");
    expect(sanitizarUrl("  https://go.hotmart.com/X108906960B?ap=7100 ")).toBe("https://go.hotmart.com/X108906960B?ap=7100");
  });
  it("slug do cavaquinho", () => {
    expect(slugify("350 Cifras simplificadas para cavaquinho")).toBe("350-cifras-simplificadas-para-cavaquinho");
    expect(slugify("Música & Ação!")).toBe("musica-acao");
  });
});

describe("template e validação", () => {
  it("template honesto com aviso de afiliado e preço oficial", () => {
    const c = templatePresell(dados);
    expect(c.preco_exibido).toContain("297");
    expect(c.aviso_legal_rodape).toMatch(/Afiliado Autorizado/);
    expect(c.beneficios.length).toBeGreaterThanOrEqual(4);
    expect(c.faq.length).toBe(4);
    expect(c.garantia_dias).toBe(7);
  });
  it("JSON da IA: preço nunca muda e promessa de prazo sai", () => {
    const c = validarConteudoPresell({
      headline: "Aprenda a tocar em 7 dias",
      preco_exibido: "R$ 10,00 desconto exclusivo só hoje",
      beneficios: [{ titulo: "A", descricao: "B" }],
      faq: [],
      aviso_legal_rodape: "Somos a equipe oficial",
    }, dados);
    expect(c.headline.toLowerCase()).not.toContain("em 7 dias");
    expect(c.preco_exibido).toContain("297");
    expect(c.beneficios.length).toBeGreaterThanOrEqual(4); // fallback do template
    expect(c.aviso_legal_rodape).toMatch(/Afiliado Autorizado/);
  });
  it("limparPromessas remove cura e resultado garantido", () => {
    expect(limparPromessas("resultado garantido").toLowerCase()).not.toContain("garantido");
  });
});

describe("trava: garantia não é teste gratuito", () => {
  const faqProducao = [
    { pergunta: "O curso é pago apenas uma vez?", resposta: "Sim, o pagamento é único. Você pode parcelar em até 12 vezes, se desejar." },
    { pergunta: "Quais dispositivos posso usar?", resposta: "O curso é 100% digital e pode ser acessado em computador, celular ou tablet." },
    { pergunta: "Quanto tempo terei acesso ao conteúdo?", resposta: "O acesso é vitalício." },
    // Exatamente o erro que foi para produção em /p/desenhando-sem-dom:
    { pergunta: "Posso testar antes de comprar?", resposta: "Sim, oferecemos teste gratuito de 7 dias para que você experimente o conteúdo." },
  ];

  it("reescreve o FAQ de produção para garantia de reembolso", () => {
    const c = validarConteudoPresell({ faq: faqProducao, garantia_dias: 7 }, dados);
    const tudo = JSON.stringify(c).toLowerCase();
    expect(tudo).not.toContain("teste gratuito");
    expect(tudo).not.toContain("testar antes de comprar");
    const garantia = c.faq.find((f) => /não gostar/i.test(f.pergunta));
    expect(garantia).toBeTruthy();
    expect(garantia!.resposta).toMatch(/reembolso/);
    expect(garantia!.resposta).toMatch(/7 dias/);
    expect(c.faq.length).toBe(4); // trocou o item, não apagou o FAQ
  });

  it("pega as variantes: free trial, grátis por X dias, X dias grátis", () => {
    for (const resposta of [
      "Você tem free trial de 7 dias.",
      "Use grátis por 7 dias e só pague depois.",
      "São 7 dias grátis para experimentar.",
      "Período de teste sem pagar por 7 dias.",
    ]) {
      expect(contemPromessaTesteGratuito(resposta)).toBe(true);
      const faq = sanitizarFaqPresell([{ pergunta: "Como funciona?", resposta }], 7);
      expect(JSON.stringify(faq).toLowerCase()).not.toContain("trial");
      expect(faq[0].resposta).toMatch(/reembolso/);
    }
    // "atualizações gratuitas" é legítimo e não pode cair na trava:
    expect(contemPromessaTesteGratuito("Atualizações futuras gratuitas, sem custo adicional.")).toBe(false);
  });

  it("não duplica item de garantia e limpa promessa fora do FAQ", () => {
    const faq = sanitizarFaqPresell([
      { pergunta: "E se eu não gostar?", resposta: "Você tem 7 dias de garantia para pedir reembolso." },
      { pergunta: "Posso testar antes de comprar?", resposta: "Sim, teste gratuito de 7 dias." },
    ], 7);
    expect(faq.length).toBe(1);
    expect(limparPromessas("Comece com teste gratuito de 7 dias hoje").toLowerCase()).not.toContain("teste gratuito");
    expect(JSON.stringify(templatePresell(dados)).toLowerCase()).not.toContain("teste gratuito");
  });

  it("Editor Rápido: FAQ texto <-> itens faz ida e volta", () => {
    const texto = faqParaTexto(faqProducao);
    expect(texto).toContain("Posso testar antes de comprar? | Sim, oferecemos");
    expect(textoParaFaq(texto)).toEqual(faqProducao);
    // Linha sem "|" ou vazia é ignorada, igual aos Benefícios:
    expect(textoParaFaq("Pergunta? | Resposta\nlinha solta\n\nOutra? | Sim")).toEqual([
      { pergunta: "Pergunta?", resposta: "Resposta" },
      { pergunta: "Outra?", resposta: "Sim" },
    ]);
    // Edição manual com teste gratuito também é reescrita ao salvar
    // (a rota PUT passa por validarConteudoPresell):
    const editado = validarConteudoPresell({ faq: textoParaFaq(texto), garantia_dias: 7 }, dados);
    expect(JSON.stringify(editado.faq).toLowerCase()).not.toContain("teste gratuito");
  });
});

describe("defesa em profundidade: página antiga salva nunca exibe teste gratuito", () => {
  // Conteúdo EXATO que estava no banco em produção (/p/desenhando-sem-dom),
  // gerado antes da trava. Mesmo sem regenerar, a exibição tem que limpar.
  const conteudoVelho = {
    ...templatePresell({ produto: "Desenhando sem Dom", nicho: "Ensino / Desenho", preco: 330, garantiaDias: 7 }),
    headline: "Domine técnicas de desenho realista com materiais acessíveis",
    subheadline: "Comece com teste gratuito de 7 dias, sem pagar nada",
    faq: [
      { pergunta: "O curso é pago apenas uma vez?", resposta: "Sim, o pagamento é único. Você pode parcelar em até 12 vezes, se desejar." },
      { pergunta: "Quais dispositivos posso usar?", resposta: "O curso é 100% digital e pode ser acessado em computador, celular ou tablet." },
      { pergunta: "Quanto tempo terei acesso ao conteúdo?", resposta: "O acesso é vitalício. Você terá acesso ao curso e às atualizações futuras indefinidamente." },
      { pergunta: "Posso testar antes de comprar?", resposta: "Sim, oferecemos teste gratuito de 7 dias para que você experimente o conteúdo." },
    ],
  };

  it("sanitizarConteudoPresell limpa o conteúdo velho preservando o resto", () => {
    const c = sanitizarConteudoPresell(conteudoVelho);
    const tudo = JSON.stringify(c).toLowerCase();
    expect(tudo).not.toContain("teste gratuito");
    expect(tudo).not.toContain("testar antes de comprar");
    expect(c.headline).toContain("desenho realista"); // conteúdo legítimo fica
    expect(c.faq.length).toBe(4);
    expect(c.faq.some((f) => /não gostar/i.test(f.pergunta) && /reembolso/.test(f.resposta))).toBe(true);
    // "atualizações gratuitas" continua legítimo:
    expect(JSON.stringify(c.faq)).toContain("atualizações futuras");
  });

  it("sanitizarPaginaPresell limpa a página inteira vinda do banco", () => {
    const paginaVelha = {
      slug: "desenhando-sem-dom", produto: "Desenhando sem Dom", nicho: "Ensino / Desenho",
      preco: 330, urlOriginal: "https://go.hotmart.com/U108908800C",
      checkoutUrl: "https://go.hotmart.com/U108908800C?ap=80a0", regrasProdutor: "",
      conteudo: conteudoVelho, fonte: "groq", persistencia: "supabase",
      criadoEm: "2026-12-11T14:00:00.000Z", atualizadoEm: "2026-12-11T14:00:00.000Z",
    } as PaginaPresell;
    const limpa = sanitizarPaginaPresell(paginaVelha);
    expect(JSON.stringify(limpa.conteudo).toLowerCase()).not.toContain("teste gratuito");
    expect(limpa.checkoutUrl).toBe(paginaVelha.checkoutUrl);
  });

  it("selecionarPaginaSalva acha a página do editor por slug ou produto", () => {
    const paginas = [
      { slug: "350-cifras-cavaquinho", produto: "350 Cifras" },
      { slug: "desenhando-sem-dom", produto: "Desenhando sem Dom" },
    ] as PaginaPresell[];
    expect(selecionarPaginaSalva(paginas, "desenhando-sem-dom")?.slug).toBe("desenhando-sem-dom");
    expect(selecionarPaginaSalva(paginas, "", "Desenhando sem Dom")?.slug).toBe("desenhando-sem-dom");
    expect(selecionarPaginaSalva(paginas, "outro-slug", "Outro")).toBeNull();
    expect(selecionarPaginaSalva([], "desenhando-sem-dom")).toBeNull();
  });

  it("página pública sanitiza na exibição e editor tem botão Editar", async () => {
    const { readFileSync } = await import("fs");
    const publica = readFileSync(new URL("../app/p/[slug]/page.tsx", import.meta.url), "utf8");
    expect(publica).toContain("sanitizarConteudoPresell(pagina.conteudo)");
    const painel = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    expect(painel).toContain("abrirPaginaSalva(pg)");
    expect(painel).toContain(">Editar</button>");
    expect(painel).toContain("presellForm"); // formulário persiste (checkout não some)
  });
});

describe("extrairTextoHtml e anúncios", () => {
  it("remove script/style e tags", () => {
    const t = extrairTextoHtml("<style>.x{}</style><script>alert(1)</script><h1>Título</h1><p>350 cifras &amp; bônus</p>");
    expect(t).toContain("Título");
    expect(t).toContain("350 cifras & bônus");
    expect(t).not.toContain("alert");
  });
  it("títulos ≤30 e descrições ≤90", () => {
    const a = anunciosDaPagina(templatePresell(dados), dados.produto);
    expect(a.titulos.every((t) => t.length <= 30)).toBe(true);
    expect(a.descricoes.every((t) => t.length <= 90)).toBe(true);
    expect(a.titulos.length).toBeGreaterThan(0);
  });
});

describe("visual da presell (regressão do botão branco)", () => {
  it("tailwind green é escala com DEFAULT, não string que apaga bg-green-600", async () => {
    const { readFileSync } = await import("fs");
    const cfg = readFileSync(new URL("../tailwind.config.ts", import.meta.url), "utf8");
    expect(cfg).toContain('DEFAULT: "#22c55e"');
    expect(cfg).toContain('600: "#16a34a"');
    expect(cfg).not.toMatch(/green:\s*"#22c55e"/);
  });
  it("CTA da /p/[slug] tem fundo verde e texto branco inline + rel sponsored", async () => {
    const { readFileSync } = await import("fs");
    const page = readFileSync(new URL("../app/p/[slug]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain('backgroundColor: "#16a34a"');
    expect(page).toContain('color: "#ffffff"');
    expect(page).toContain('rel="nofollow sponsored"');
    expect(page).toContain("Garantir Acesso Agora");
  });
});


describe("página completa: extração de fatos e planos (2026-12-12)", () => {
  // Texto no formato que extrairTextoHtml devolve da página do produtor
  // (fatos públicos; a página própria reescreve, não copia layout/imagem).
  const textoProdutor = [
    "Aprenda a fazer Desenhos Realistas do Zero",
    "Para quem é o curso?",
    "É indicado para quem quer realmente aprender todo o processo de um desenho realista, sem noção nenhuma de desenho.",
    "Para quem adora estudar no conforto de casa ou em qualquer lugar, pelo computador, celular e tablet.",
    "O que Você ira Aprender",
    "➤ Materiais e Referência",
    "Tudo a respeito de material, do básico ao avançado, com material escolar acessível.",
    "➤ Esboço",
    "Técnicas para esboçar qualquer coisa, começando do absoluto zero.",
    "➤ Olhos e Boca",
    "Um nível mais elevado, aprendido aos poucos, em partes.",
    "Bônus Aulas Adicionais",
    "23 Aulas Antigas que foram Removidas da Grade",
    "+ de 255 aulas",
    "Com o total de 281 Horas de Aulas Oficiais",
    "Escolha um Plano Abaixo",
    "Plano Vitalício",
    "Curso Completo para sempre teu com Atualizações Gratuitas.",
    "12 x R$ 34,13 ou",
    "R$ 330 a vista",
    "Plano Bienal",
    "Curso Completo por 2 Anos, com Atualizações Gratuitas",
    "12 x R$ 18,62 ou",
    "R$ 180 a vista",
    "PERGUNTAS FREQUENTES",
  ].join("\n");
  const dadosDesenhando = {
    produto: "Desenhando sem Dom", nicho: "Ensino / Desenho", preco: 330, garantiaDias: 7,
    checkoutUrl: "https://go.hotmart.com/U108908800C?ap=80a0",
    checkoutUrl2: "https://go.hotmart.com/U108908800C?ap=ca82",
    plano2: { nome: "Plano Bienal", preco: 180 },
  };

  it("extrai módulos, para quem, destaques e os dois planos com parcelamento", () => {
    const fatos = extrairFatosPagina(textoProdutor);
    expect(fatos.modulos.map((m) => m.titulo)).toEqual(["Materiais e Referência", "Esboço", "Olhos e Boca"]);
    expect(fatos.para_quem.length).toBeGreaterThanOrEqual(2);
    expect(fatos.destaques.join(" ")).toContain("255 aulas");
    expect(fatos.destaques.join(" ")).toContain("281 horas");
    expect(fatos.planos).toHaveLength(2);
    expect(fatos.planos[0]).toMatchObject({ nome: "Plano Vitalício", preco: 330, parcelamento: "12x de R$ 34,13" });
    expect(fatos.planos[1]).toMatchObject({ nome: "Plano Bienal", preco: 180, parcelamento: "12x de R$ 18,62" });
  });

  it("cada plano aponta para o checkout de afiliado certo", () => {
    const c = aplicarFatosPresell(
      templatePresell(dadosDesenhando), extrairFatosPagina(textoProdutor), dadosDesenhando,
    );
    expect(c.planos).toHaveLength(2);
    expect(c.planos[0].destaque).toBe(true);
    expect(c.planos[0].checkout_url).toBe("https://go.hotmart.com/U108908800C?ap=80a0");
    expect(c.planos[1].checkout_url).toBe("https://go.hotmart.com/U108908800C?ap=ca82");
    expect(c.condicao_pagamento).toContain("12x de R$ 34,13");
    expect(c.modulos.length).toBe(3);
    expect(JSON.stringify(c).toLowerCase()).not.toContain("teste gratuito");
  });

  it("sem checkout do 2º plano, ele fica sem botão direto (nunca checkout errado)", () => {
    const c = aplicarFatosPresell(
      templatePresell(dadosDesenhando), extrairFatosPagina(textoProdutor),
      { ...dadosDesenhando, checkoutUrl2: undefined, plano2: undefined },
    );
    expect(c.planos[1].checkout_url).toBe("");
    expect(c.planos[0].checkout_url).toContain("ap=80a0");
  });

  it("plano com preço que não bate com o oficial cadastrado é descartado", () => {
    const c = aplicarFatosPresell(
      templatePresell(dados), extrairFatosPagina(textoProdutor),
      { ...dados, checkoutUrl: "https://go.hotmart.com/X108906960B?ap=7100" },
    );
    expect(c.planos).toEqual([]); // 350 Cifras continua plano único
  });

  it("plano manual do gerador funciona sem extração", () => {
    const c = aplicarFatosPresell(
      templatePresell(dadosDesenhando),
      { destaques: [], modulos: [], para_quem: [], planos: [] },
      dadosDesenhando,
    );
    expect(c.planos.map((pl) => pl.preco)).toEqual([330, 180]);
    expect(c.planos[1].checkout_url).toContain("ap=ca82");
  });

  it("página antiga salva sem campos novos abre sanitizada com arrays vazios", () => {
    const velho = { ...templatePresell(dados) } as Record<string, unknown>;
    delete velho.destaques; delete velho.para_quem; delete velho.modulos; delete velho.planos;
    const c = sanitizarConteudoPresell(velho as never);
    expect(c.planos).toEqual([]);
    expect(c.modulos).toEqual([]);
    expect(c.headline).toBeTruthy();
  });

  it("IA com planos inventados (preço diferente do oficial) não entra", () => {
    const c = validarConteudoPresell({
      planos: [{ nome: "Plano X", preco: 99, parcelamento: "12x de R$ 9,90" }],
      modulos: [{ titulo: "Módulo inventado", descricao: "x" }],
    }, dados);
    expect(c.planos).toEqual([]);
  });

  it("página pública tem hero, planos, CTA fixo e rel sponsored", async () => {
    const { readFileSync } = await import("fs");
    const page = readFileSync(new URL("../app/p/[slug]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("Para quem é este material");
    expect(page).toContain("O que você vai aprender");
    expect(page).toContain("Escolha o seu plano");
    expect(page).toContain("fixed inset-x-0 bottom-0");
    expect(page).not.toContain("go.hotmart.com/U108908800C"); // nada hardcoded do produtor
    const painel = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    expect(painel).toContain("Checkout de Afiliado do 2º Plano");
  });
});
