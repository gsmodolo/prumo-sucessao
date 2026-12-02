// A lei aprovada sobrevive ao recarregar; o que vem do navegador estragado volta às regras de partida;
// e o "Reiniciar demo" a apaga.
import { describe, expect, it } from "vitest";
import { regrasDemo, sugestaoLeiC, textoLeiC } from "../dados";
import { aplicarPropostas, aprovarProposta, proporRegras } from "../dominio";
import { CHAVE_LEIS, carregarPropostas, guardarPropostas } from "./leis";
import { reiniciarDemo } from "./reiniciar";

const DATA = "2026-12-02";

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

function aprovada() {
  const p = proporRegras({ id: "lei-1", textoDaLei: textoLeiC, sugestao: sugestaoLeiC, origem: "exemplo", data: DATA }, regrasDemo);
  if (!p.ok) throw new Error(p.erros.join("; "));
  const a = aprovarProposta(p.proposta, regrasDemo, { por: "assessor", data: DATA });
  if (!a.ok) throw new Error(a.erros.join("; "));
  return a.proposta;
}

describe("leis guardadas no navegador", () => {
  it("a lei aprovada volta igual depois de recarregar, e as regras do país C continuam valendo", () => {
    const g = guarda();
    guardarPropostas([aprovada()], g);
    const lidas = carregarPropostas(regrasDemo, g);
    expect(lidas).toEqual([aprovada()]);
    expect(aplicarPropostas(regrasDemo, lidas).map((r) => r.id)).toContain("C-2");
  });

  it("sem nada guardado, ou sem armazenamento, valem só as regras de partida", () => {
    expect(carregarPropostas(regrasDemo, guarda())).toEqual([]);
    expect(carregarPropostas(regrasDemo, null)).toEqual([]);
  });

  it("dado estragado ou adulterado volta às regras de partida", () => {
    const adulterada = { ...aprovada(), regras: [{ ...aprovada().regras[0], efeito: { tipo: "confisco" } }] };
    for (const bruto of ["{quebrado", "42", JSON.stringify([null]), JSON.stringify([adulterada]), JSON.stringify([{ ...aprovada(), estado: "talvez" }])]) {
      expect(carregarPropostas(regrasDemo, guarda({ [CHAVE_LEIS]: bruto }))).toEqual([]);
    }
  });

  it("o \"Reiniciar demo\" apaga a lei aprovada", () => {
    const g = guarda();
    guardarPropostas([aprovada()], g);
    reiniciarDemo(g);
    expect(g.chaves()).toEqual([]);
    expect(carregarPropostas(regrasDemo, g)).toEqual([]);
  });
});
