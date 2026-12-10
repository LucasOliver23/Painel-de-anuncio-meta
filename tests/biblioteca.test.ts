import { describe, expect, it } from "vitest";
import { diasNoAr, mapearAnuncio, montarUrlBiblioteca, ordenarPorTempoNoAr } from "../lib/biblioteca";

describe("Biblioteca de Anúncios — helpers", () => {
  it("calcula dias no ar a partir da data de início", () => {
    expect(diasNoAr("2026-11-10T00:00:00+0000", null, new Date("2026-12-10T00:00:00+0000"))).toBe(30);
    expect(diasNoAr(undefined)).toBe(0);
    expect(diasNoAr("data-invalida")).toBe(0);
  });
  it("mapeia um anúncio da API para o formato do painel", () => {
    const a = mapearAnuncio(
      {
        ad_creative_bodies: ["Emagreça sem passar fome."],
        ad_creative_link_titles: ["Ebook emagreça"],
        ad_delivery_start_time: "2026-11-10T00:00:00+0000",
        id: "123",
        page_name: "Transformação Ativa",
        publisher_platforms: ["facebook", "instagram"],
      },
      new Date("2026-12-10T00:00:00+0000")
    );
    expect(a.pagina).toBe("Transformação Ativa");
    expect(a.texto).toBe("Emagreça sem passar fome.");
    expect(a.diasNoAr).toBe(30);
  });
  it("ordena os mais antigos primeiro (provavelmente vendem)", () => {
    const lista = ordenarPorTempoNoAr([
      { diasNoAr: 5, id: "1", pagina: "A", plataformas: [], texto: "", titulo: "" },
      { diasNoAr: 90, id: "2", pagina: "B", plataformas: [], texto: "", titulo: "" },
      { diasNoAr: 30, id: "3", pagina: "C", plataformas: [], texto: "", titulo: "" },
    ]);
    expect(lista.map((a) => a.id)).toEqual(["2", "3", "1"]);
  });
  it("monta a URL da API com busca no Brasil, só ativos, limite 10", () => {
    const url = montarUrlBiblioteca("emagrecimento");
    expect(url).toContain("graph.facebook.com/v21.0/ads_archive");
    expect(url).toContain("search_terms=emagrecimento");
    expect(url).toContain("ad_active_status=ACTIVE");
    expect(url).toContain("ad_reached_countries");
    expect(url).toContain("BR");
    expect(url).toContain("limit=10");
    expect(url).not.toContain("access_token");
  });
});
