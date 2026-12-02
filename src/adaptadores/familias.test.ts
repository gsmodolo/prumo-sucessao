// As famílias cadastradas pela assessora sobrevivem ao recarregar, com o plano e as versões; o que vem do
// navegador estragado não entra; e o "Reiniciar demo" as apaga, voltando à carteira de partida.
import { describe, expect, it } from "vitest";
import { exemploDeFamiliaNova, regrasDemo } from "../dados";
import type { Plano } from "../dominio";
import { CHAVE_FAMILIAS, cadastrar, carregarFamilias, corrigirPlano, criarPlano, entradaDaCarteira, guardarFamilias, idParaFamilia } from "./familias";
import { reiniciarDemo } from "./reiniciar";

const HOJE = "2026-12-02";

function guarda(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    chaves: () => [...m.keys()],
  };
}

const rascunho = { id: "moura", ...exemploDeFamiliaNova };
const plano: Plano = {
  versao: 1,
  beneficiarios: [
    { pessoaId: "pessoa-1", percentual: 50 },
    { pessoaId: "pessoa-2", percentual: 25 },
    { pessoaId: "pessoa-3", percentual: 25 },
  ],
  tutores: [],
  representantes: [],
  instrucoes: [],
};

function moura() {
  const r = cadastrar(rascunho, regrasDemo, HOJE);
  if (!r.ok) throw new Error(r.recusas.map((x) => x.motivo).join("; "));
  return r.cadastrada;
}

describe("famílias cadastradas, guardadas no navegador", () => {
  it("a família nova entra na carteira sem plano, com a data do cadastro", () => {
    const e = entradaDaCarteira(moura());
    expect(e).toMatchObject({ plano: null, planoDesde: null, ultimoEvento: null, sinaisPendentes: 0, cadastradaEm: HOJE });
    expect(e.familia.nome).toBe("Moura");
  });

  it("recarregar a página mantém a família, o plano e as versões (o histórico só cresce)", () => {
    const g = guarda();
    const comPlano = criarPlano(moura(), plano, HOJE);
    if (!comPlano.ok) throw new Error(comPlano.motivos.join("; "));
    const corrigida = corrigirPlano(comPlano.cadastrada, [{ tipo: "representante", herdeiroId: "pessoa-2", pais: "B", nome: "Escritório Fictício B" }], HOJE);
    if (!corrigida.ok) throw new Error(corrigida.motivos.join("; "));
    guardarFamilias([corrigida.cadastrada], g);

    const [lida] = carregarFamilias(regrasDemo, g);
    expect(lida!.historico!.map((v) => v.versao)).toEqual([1, 2]);
    expect(lida!.historico![0]!.plano.beneficiarios).toEqual(plano.beneficiarios);
    expect(entradaDaCarteira(lida!)).toMatchObject({ planoDesde: HOJE, cadastradaEm: HOJE });
    expect(entradaDaCarteira(lida!).plano?.versao).toBe(2);
  });

  it("plano que não soma 100% não nasce", () => {
    const r = criarPlano(moura(), { ...plano, beneficiarios: [{ pessoaId: "pessoa-1", percentual: 60 }] }, HOJE);
    expect(r.ok).toBe(false);
  });

  it("sem nada guardado, sem armazenamento, ou com dado estragado, a carteira fica só com as famílias de partida", () => {
    expect(carregarFamilias(regrasDemo, guarda())).toEqual([]);
    expect(carregarFamilias(regrasDemo, null)).toEqual([]);
    for (const bruto of ["{quebrado", "42", JSON.stringify([null]), JSON.stringify([{ rascunho: 1 }])]) {
      expect(carregarFamilias(regrasDemo, guarda({ [CHAVE_FAMILIAS]: bruto }))).toEqual([]);
    }
  });

  it("família adulterada no navegador passa de novo pelo cadastro e fica de fora; as outras ficam", () => {
    const g = guarda();
    guardarFamilias([moura()], g);
    const guardadas = JSON.parse(g.getItem(CHAVE_FAMILIAS)!) as { rascunho: typeof rascunho }[];
    const estragada = structuredClone(guardadas[0]!);
    estragada.rascunho.id = "outra";
    estragada.rascunho.bens[1]!.valor = -5;
    g.setItem(CHAVE_FAMILIAS, JSON.stringify([estragada, { rascunho: {}, cadastradaEm: HOJE }, guardadas[0]]));
    expect(carregarFamilias(regrasDemo, g).map((c) => c.familia.id)).toEqual(["moura"]);
  });

  it("o \"Reiniciar demo\" apaga as famílias cadastradas", () => {
    const g = guarda();
    guardarFamilias([moura()], g);
    reiniciarDemo(g);
    expect(g.chaves()).toEqual([]);
    expect(carregarFamilias(regrasDemo, g)).toEqual([]);
  });

  it("o código da família vem do sobrenome e nunca repete um que já existe", () => {
    expect(idParaFamilia("Moura", new Set())).toBe("moura");
    expect(idParaFamilia("  Conceição Brandão ", new Set())).toBe("conceicao-brandao");
    expect(idParaFamilia("Moura", new Set(["moura", "moura-2"]))).toBe("moura-3");
    expect(idParaFamilia("Rivera", new Set(["rivera"]))).toBe("rivera-2");
    expect(idParaFamilia("!!!", new Set())).toBe("familia");
  });
});
