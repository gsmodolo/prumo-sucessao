// O formulário do cadastro: o que a pessoa digita vira o rascunho que o motor confere, e o exemplo FICTÍCIO
// preenchido pela tela passa no cadastro com as regras da demo.
import { describe, expect, it } from "vitest";
import { exemploDeFamiliaNova, leituraDeFamilia, regrasDemo, textoDeFamilia } from "../dados";
import { cadastrarFamilia, conferirRascunho, ensaiar } from "../dominio";
import { dataDigitada, dataParaDigitar, doRascunho, lerValor, paraDesenhar, paraRascunho, passoDaRecusa, proximoId, temAlgoEscrito } from "./formularioDeFamilia";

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

  it("gênero ausente não vira masculino: o vínculo fica por escolher, e o motor o pede", () => {
    const f = doRascunho({ ...exemploDeFamiliaNova, pessoas: [{ id: "pessoa-1", nome: "Lia Moura", nascimento: "", residencia: "B", vinculo: "filho" }] });
    expect(f.pessoas[0]!.vinculo).toBe("");
    const r = cadastrarFamilia(paraRascunho(f, "x"), regrasDemo, "2026-12-02");
    expect(r.ok ? [] : r.recusas).toContainEqual({ campo: "pessoas.0.vinculo", motivo: "Escolha o vínculo com o titular." });
  });

  it("o texto de exemplo enche o formulário; o que falta vem vazio, e o motor aponta só isso", () => {
    const f = doRascunho(conferirRascunho(leituraDeFamilia, textoDeFamilia, "2026-12-02").rascunho);
    expect(f.bens.map((b) => b.valor)).toEqual(["800.000", "1.200.000"]);
    const r = cadastrarFamilia(paraRascunho(f, "souza"), regrasDemo, "2026-12-02");
    expect(r.ok ? [] : r.recusas).toEqual([{ campo: "pessoas.2.nascimento", motivo: "Falta a data de nascimento." }]);
  });

  it("país e tipo em branco são recusados pelo nome do que falta", () => {
    const f = doRascunho(exemploDeFamiliaNova);
    f.titular.residencia = "";
    f.bens[0]!.tipo = "";
    f.bens[1]!.pais = "";
    const r = cadastrarFamilia(paraRascunho(f, "x"), regrasDemo, "2026-12-02");
    expect(r.ok ? [] : r.recusas).toEqual([
      { campo: "titular.residencia", motivo: "Escolha o país." },
      { campo: "bens.0.tipo", motivo: "Escolha o tipo do bem." },
      { campo: "bens.1.pais", motivo: "Escolha o país." },
    ]);
  });

  it("a árvore desenha a família incompleta; quem não tem vínculo fica na lista", () => {
    const f = doRascunho(exemploDeFamiliaNova);
    f.pessoas[1]!.vinculo = "";
    f.pessoas.push({ id: "pessoa-4", nome: "Nina Moura", nascimento: "", residencia: "B", vinculo: "neto:feminino", comEscritura: false, filhoDe: "pessoa-2" });
    f.pessoas.push({ id: "pessoa-5", nome: "", nascimento: "", residencia: "B", vinculo: "", comEscritura: false, filhoDe: "" });
    const { familia, semLugar } = paraDesenhar(f);
    expect(familia.vinculos.map((v) => [v.pessoaId, v.tipo])).toEqual([["pessoa-1", "conjuge"], ["pessoa-3", "filho"]]);
    expect(semLugar).toEqual(["Davi Moura", "Nina Moura"]);
  });

  it("só o que alguém escreveu conta como algo a trocar", () => {
    const vazio = { nome: " ", titular: { nome: "", nascimento: "", residencia: "A" }, pessoas: [{ id: "pessoa-1", nome: "", nascimento: "", residencia: "A", vinculo: "", comEscritura: false, filhoDe: "" }], bens: [] };
    expect(temAlgoEscrito(vazio)).toBe(false);
    expect(temAlgoEscrito(doRascunho(exemploDeFamiliaNova))).toBe(true);
  });
});
