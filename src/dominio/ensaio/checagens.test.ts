// Checagens "e se" em famílias montadas à mão (FICTÍCIAS), uma por tipo de quebra além do tutor (esse está na Rivera).
import { describe, expect, it } from "vitest";
import { type Familia, type Regra, checar } from "../index";

const fic = { ficticia: true, versao: 1, vigenteDesde: "2020-01-01" } as const;
const REGRAS: Regra[] = [
  { ...fic, id: "A-1", pais: "A", titulo: "Partilha", texto: "Partilha padrão.", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.5 } },
  { ...fic, id: "A-2", pais: "A", titulo: "Inventário", texto: "Inventário.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 6, max: 12 }, custoPercentual: { min: 6, max: 10 } } },
  { ...fic, id: "A-5", pais: "A", titulo: "União", texto: "União.", efeito: { tipo: "uniao-sem-escritura", prazoExtraMeses: { min: 12, max: 24 }, custoExtraPercentual: { min: 3, max: 6 }, documento: "Escritura" } },
  { ...fic, id: "B-3", pais: "B", titulo: "Representante", texto: "Representante.", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 3, max: 6 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração B" } },
];
const HOJE = "2026-11-30";

/** O plano deixa tudo para o Xavier; a Clara (união sem escritura) e o Yuri (no país B) não recebem hoje. */
const familia: Familia = {
  id: "f",
  nome: "Teste",
  titular: { id: "t", nome: "Teodoro", nascimento: "1950-01-01", residencia: "A" },
  pessoas: [
    { id: "x", nome: "Xavier", nascimento: "1980-01-01", residencia: "A" },
    { id: "y", nome: "Yuri", nascimento: "1982-01-01", residencia: "B" },
    { id: "c", nome: "Clara", nascimento: "1960-01-01", residencia: "A" },
  ],
  vinculos: [
    { pessoaId: "x", tipo: "filho" },
    { pessoaId: "y", tipo: "filho" },
    { pessoaId: "c", tipo: "companheiro", comEscritura: false },
  ],
  bens: [{ id: "b", descricao: "Conta", tipo: "conta", pais: "A", valor: 100_000 }],
};
const plano = { versao: 1, beneficiarios: [{ pessoaId: "x", percentual: 100 }], tutores: [], representantes: [], instrucoes: [] };

describe("checagens \"e se\"", () => {
  it("se o único beneficiário morre junto, a parte dele vai pela partilha a quem mora fora e a quem tem união sem escritura", () => {
    const { quebradas } = checar(familia, plano, REGRAS, HOJE);
    expect(quebradas.map((q) => [q.tipo, q.herdeiroId, q.regra.id, q.morremJunto])).toEqual([
      ["herdeiro-no-exterior", "y", "B-3", ["x"]],
      ["uniao-sem-escritura", "c", "A-5", ["x"]],
    ]);
    expect(quebradas[0]!.explicacao).toMatch(/^Se Xavier e Teodoro faltarem juntos, a parte de Xavier segue a partilha sem plano \(regra A-1\)\. Yuri mora no país B/);
  });

  it("com representante para o Yuri e a escritura da Clara, nada quebra", () => {
    const comEscritura: Familia = { ...familia, vinculos: familia.vinculos.map((v) => (v.pessoaId === "c" ? { ...v, comEscritura: true } : v)) };
    const comRepresentante = { ...plano, representantes: [{ herdeiroId: "y", pais: "B", nome: "Escritório (FICTÍCIO)" }] };
    expect(checar(comEscritura, comRepresentante, REGRAS, HOJE).quebradas).toEqual([]);
  });

  it("sem plano, se o único filho morre junto e não há cônjuge, a parte fica sem destino, citando a partilha", () => {
    const so: Familia = { ...familia, pessoas: [familia.pessoas[0]!], vinculos: [familia.vinculos[0]!] };
    const { quebradas } = checar(so, null, REGRAS, HOJE);
    expect(quebradas).toEqual([expect.objectContaining({ tipo: "morte-simultanea", herdeiroId: "x", regra: { id: "A-1", versao: 1 }, morremJunto: ["x"] })]);
    expect(quebradas[0]!.explicacao).toBe("Se Xavier e Teodoro faltarem juntos, ninguém fica para receber a parte de Xavier. Ela vai à Justiça.");
  });
});
