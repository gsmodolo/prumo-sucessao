// Seam: validador de regra, agora para a proposta de regra (lei nova). Uma lei nova entra como dado
// (invariante 11), mas só depois de uma pessoa aprovar: pendente → aprovada | recusada, uma vez só.
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../../dados";
import { type PropostaDeRegra, type Regra, aplicarPropostas, aprovarProposta, proporRegras, recusarProposta } from "../index";

const DATA = "2026-12-02";
const LEI = "Lei 14 do país C (FICTÍCIA). Quem mora no país C só recebe herança de fora por representante local.";

const representanteC = {
  id: "C-1",
  pais: "C",
  versao: 1,
  vigenteDesde: "2026-12-01",
  ficticia: true,
  titulo: "Representante local",
  texto: "Quem mora no país C só recebe bens de fora por meio de representante local.",
  efeito: {
    tipo: "exige-representante-local",
    prazoExtraMeses: { min: 4, max: 8 },
    custoExtraPercentual: { min: 1, max: 3 },
    documento: "Procuração para representante local no país C",
  },
};
const sugestao = { pais: "C", nome: "País C (FICTÍCIO)", regras: [representanteC] };

function propor(s: unknown = sugestao, regras: readonly Regra[] = regrasDemo) {
  return proporRegras({ id: "lei-1", textoDaLei: LEI, sugestao: s, origem: "exemplo", data: DATA }, regras);
}

function pendente(): PropostaDeRegra {
  const r = propor();
  if (!r.ok) throw new Error(r.erros.join("; "));
  return r.proposta;
}

describe("proposta de regra", () => {
  it("regra que a LLM marca como real é recusada, mesmo com fonte: toda regra proposta é FICTÍCIA", () => {
    const real = { ...representanteC, ficticia: false, fonte: { artigo: "Art. 1º", link: "https://exemplo.gov/lei" } };
    const r = proporRegras({ id: "lei-1", textoDaLei: LEI, sugestao: { ...sugestao, regras: [real] }, origem: "llm", data: DATA }, regrasDemo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros).toContain("a regra C-1 precisa ser FICTÍCIA: a demonstração não afirma regra de país real");
    // Sem o campo, o validador já recusa.
    const { ficticia: _, ...semCampo } = representanteC;
    expect(proporRegras({ id: "lei-1", textoDaLei: LEI, sugestao: { ...sugestao, regras: [semCampo] }, origem: "llm", data: DATA }, regrasDemo).ok).toBe(false);
  });

  it("toda regra de uma proposta aceita sai com o rótulo FICTÍCIA", () => {
    expect(pendente().regras.every((r) => r.ficticia === true)).toBe(true);
  });

  it("uma sugestão bem formada vira proposta pendente, com o texto da lei ao lado", () => {
    const p = pendente();
    expect(p.estado).toBe("pendente");
    expect(p.pais).toBe("C");
    expect(p.textoDaLei).toBe(LEI);
    expect(p.regras.map((r) => r.id)).toEqual(["C-1"]);
  });

  it("a sugestão malformada é recusada com o motivo em português", () => {
    const r = propor({ ...sugestao, regras: [{ ...representanteC, efeito: { tipo: "teletransporte" } }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(" ")).toMatch(/efeito/);
  });

  it("recusa proposta sem nenhuma regra e proposta sem o texto da lei", () => {
    expect(propor({ ...sugestao, regras: [] }).ok).toBe(false);
    expect(proporRegras({ id: "x", textoDaLei: "  ", sugestao, origem: "llm", data: DATA }, regrasDemo).ok).toBe(false);
  });

  it("recusa repetir uma regra que já existe na mesma versão", () => {
    const b3 = regrasDemo.find((r) => r.id === "B-3")!;
    const r = propor({ pais: "B", nome: "País B", regras: [b3] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(" ")).toMatch(/B-3.*já existe/);
  });

  it("recusa duas regras do mesmo país para o mesmo efeito que só admite uma", () => {
    const outra = { ...representanteC, id: "C-2", documento: "Outra procuração" };
    const r = propor({ ...sugestao, regras: [representanteC, outra] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(" ")).toMatch(/C-1.*C-2|C-2.*C-1/);
  });

  it("aceita a versão nova de uma regra que já existe", () => {
    const b2 = regrasDemo.find((r) => r.id === "B-2")!;
    const nova = { ...b2, versao: 2, vigenteDesde: "2027-01-01", efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 3, max: 4 } } };
    expect(propor({ pais: "B", nome: "País B", regras: [nova] }).ok).toBe(true);
  });

  it("nada vale antes da aprovação: a proposta pendente e a recusada não mudam as regras", () => {
    const p = pendente();
    expect(aplicarPropostas(regrasDemo, [p])).toEqual(regrasDemo);
    const recusada = recusarProposta(p, { por: "assessor", data: DATA });
    expect(recusada.ok).toBe(true);
    if (recusada.ok) {
      expect(recusada.proposta.estado).toBe("recusada");
      expect(aplicarPropostas(regrasDemo, [recusada.proposta])).toEqual(regrasDemo);
    }
  });

  it("aprovada, a regra entra nas regras em vigor, com quem aprovou e quando", () => {
    const r = aprovarProposta(pendente(), regrasDemo, { por: "assessor", data: DATA });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.proposta).toMatchObject({ estado: "aprovada", decididaPor: "assessor", decididaEm: DATA });
    const vigor = aplicarPropostas(regrasDemo, [r.proposta]);
    expect(vigor).toHaveLength(regrasDemo.length + 1);
    expect(vigor.at(-1)?.id).toBe("C-1");
  });

  it("a decisão vale uma vez só", () => {
    const aprovada = aprovarProposta(pendente(), regrasDemo, { por: "assessor", data: DATA });
    if (!aprovada.ok) throw new Error("devia aprovar");
    expect(recusarProposta(aprovada.proposta, { por: "assessor", data: DATA }).ok).toBe(false);
    expect(aprovarProposta(aprovada.proposta, regrasDemo, { por: "assessor", data: DATA }).ok).toBe(false);
  });

  it("aprovar confere de novo contra as regras de hoje: outra lei aprovada antes pode tornar a proposta repetida", () => {
    const primeira = aprovarProposta(pendente(), regrasDemo, { por: "assessor", data: DATA });
    if (!primeira.ok) throw new Error("devia aprovar");
    const vigor = aplicarPropostas(regrasDemo, [primeira.proposta]);
    const r = aprovarProposta(pendente(), vigor, { por: "assessor", data: DATA });
    expect(r.ok).toBe(false);
  });
});
