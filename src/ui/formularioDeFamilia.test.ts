// O formulário do cadastro: o que a pessoa digita vira o rascunho que o motor confere, e o exemplo FICTÍCIO
// preenchido pela tela passa no cadastro com as regras da demo.
import { describe, expect, it } from "vitest";
import { exemploDeFamiliaNova, regrasDemo } from "../dados";
import { cadastrarFamilia, ensaiar } from "../dominio";
import { dataDigitada, dataParaDigitar, doRascunho, lerValor, paraRascunho, passoDaRecusa, proximoId } from "./formularioDeFamilia";

describe("formulário de família nova", () => {
  it("lê o valor como o assessor digita, com ponto de milhar e vírgula", () => {
    expect(lerValor("1.200.000")).toBe(1_200_000);
    expect(lerValor("R$ 450.000,50")).toBe(450_000.5);
    expect(lerValor("300000")).toBe(300_000);
    expect(lerValor("")).toBeNaN();
    expect(lerValor("muito")).toBeNaN();
  });

  it("o vínculo carrega o gênero (Filha, Neta) e só o neto leva de qual filho vem", () => {
    const f = doRascunho(exemploDeFamiliaNova);
    f.pessoas.push({ id: "pessoa-4", nome: "Bia Moura", nascimento: "2017-03-03", residencia: "A", vinculo: "neto:feminino", comEscritura: true, filhoDe: "pessoa-3" });
    const r = paraRascunho(f, "moura");
    expect(r.pessoas[2]).toMatchObject({ vinculo: "filho", genero: "feminino" });
    expect(r.pessoas[3]).toEqual({ id: "pessoa-4", nome: "Bia Moura", nascimento: "2017-03-03", residencia: "A", genero: "feminino", vinculo: "neto", filhoDe: "pessoa-3" });
  });

  it("o exemplo FICTÍCIO passa pelo formulário e é aceito pelo cadastro: 4 pessoas e 2 bens", () => {
    const r = cadastrarFamilia(paraRascunho(doRascunho(exemploDeFamiliaNova), "moura"), regrasDemo, "2026-12-02");
    if (!r.ok) throw new Error(r.recusas.map((x) => `${x.campo}: ${x.motivo}`).join("; "));
    expect(r.familia.pessoas.length + 1).toBe(4);
    expect(r.familia.bens.length).toBe(2);
    expect(r.familia.vinculos.map((v) => v.tipo)).toEqual(["conjuge", "filho", "filho"]);
  });

  it("o exemplo é a família do país B: sem plano vale a partilha B-1, e quem recebe o imóvel do país A precisa de representante (B-3)", () => {
    const r = cadastrarFamilia(paraRascunho(doRascunho(exemploDeFamiliaNova), "moura"), regrasDemo, "2026-12-02");
    if (!r.ok) throw new Error("recusada");
    expect(r.familia.titular.residencia).toBe("B");
    const e = ensaiar(r.familia, null, regrasDemo, "2026-12-02");
    // B-1: um quarto de R$ 1,65 milhão para a Lia; o resto em partes iguais entre Davi e Rosa.
    expect(Object.fromEntries(e.recebimentos.map((x) => [x.nome, x.valor]))).toEqual({ "Lia Moura": 412_500, "Davi Moura": 618_750, "Rosa Moura": 618_750 });
    expect(e.alertas.map((a) => [a.herdeiroId, a.regra.id])).toEqual([["pessoa-1", "B-3"], ["pessoa-2", "B-3"]]);
  });

  it("designação só vale para previdência; trocar o tipo a tira", () => {
    const f = doRascunho(exemploDeFamiliaNova);
    f.bens[0]!.designado = "pessoa-1";
    expect(paraRascunho(f, "moura").bens[0]).toHaveProperty("beneficiarioDesignado", "pessoa-1");
    f.bens[0]!.tipo = "conta";
    expect(paraRascunho(f, "moura").bens[0]).not.toHaveProperty("beneficiarioDesignado");
  });

  it("cada recusa aparece no passo do campo, e os ids novos não repetem", () => {
    expect(passoDaRecusa({ campo: "bens.1.valor", motivo: "" })).toBe(2);
    expect(passoDaRecusa({ campo: "bens", motivo: "" })).toBe(2);
    expect(passoDaRecusa({ campo: "pessoas.0.nome", motivo: "" })).toBe(1);
    expect(proximoId("pessoa", [{ id: "pessoa-1" }, { id: "pessoa-3" }])).toBe("pessoa-4");
    expect(proximoId("bem", [])).toBe("bem-1");
  });

  it("a data se digita dd/mm/aaaa, em qualquer navegador, e vai ao motor como aaaa-mm-dd", () => {
    expect(dataDigitada("02/12/1990")).toBe("1990-12-02");
    expect(dataDigitada(" 2/3/1990 ")).toBe("1990-03-02");
    expect(dataDigitada("1990-12-02")).toBe("1990-12-02");
    expect(dataDigitada("")).toBe("");
    expect(dataDigitada("31/02")).toBe("31/02"); // incompleta: o motor diz que a data não existe
    expect(dataParaDigitar("1990-12-02")).toBe("02/12/1990");
    expect(dataParaDigitar("")).toBe("");
  });

  it("o exemplo preenchido mostra as datas no formato brasileiro e volta igual ao motor", () => {
    const f = doRascunho(exemploDeFamiliaNova);
    expect(f.titular.nascimento).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(paraRascunho(f, "x").titular.nascimento).toBe(exemploDeFamiliaNova.titular.nascimento);
  });
});
