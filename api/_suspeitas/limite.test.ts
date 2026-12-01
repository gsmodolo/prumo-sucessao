// O limite da rota da LLM: requisições por IP, por dia e custo em dólar. O relógio entra por parâmetro.
import { describe, expect, it } from "vitest";
import { criarLimite } from "./limite.js";

const MIN = 60_000;
const DIA = 24 * 60 * MIN;

describe("limite da rota da LLM", () => {
  it("por IP: passa até o teto do minuto, recusa o seguinte e libera no minuto seguinte", () => {
    const limite = criarLimite({ porIpPorMinuto: 3, porDia: 100, orcamentoDiarioUsd: 1 });
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(limite.reservar("1.1.1.1", 0.001, t0 + i).ok).toBe(true);
    const recusa = limite.reservar("1.1.1.1", 0.001, t0 + 10);
    expect(recusa).toMatchObject({ ok: false, motivo: "ip" });
    expect(recusa.ok === false && recusa.tenteEmS).toBeGreaterThan(0);
    // Outro IP não paga pelo primeiro.
    expect(limite.reservar("2.2.2.2", 0.001, t0 + 10).ok).toBe(true);
    expect(limite.reservar("1.1.1.1", 0.001, t0 + MIN).ok).toBe(true);
  });

  it("por dia: o teto vale para todos os IPs juntos e zera no dia seguinte", () => {
    const limite = criarLimite({ porIpPorMinuto: 100, porDia: 4, orcamentoDiarioUsd: 1 });
    for (let i = 0; i < 4; i++) expect(limite.reservar(`10.0.0.${i}`, 0.001, i).ok).toBe(true);
    expect(limite.reservar("10.0.0.9", 0.001, 10)).toMatchObject({ ok: false, motivo: "dia" });
    expect(limite.reservar("10.0.0.9", 0.001, DIA + 1).ok).toBe(true);
  });

  it("custo: reserva o pior caso antes da chamada e acerta pelo uso real depois", () => {
    const limite = criarLimite({ porIpPorMinuto: 100, porDia: 100, orcamentoDiarioUsd: 0.01 });
    const a = limite.reservar("a", 0.004, 0);
    const b = limite.reservar("b", 0.004, 0);
    expect(a.ok && b.ok).toBe(true);
    // A terceira estouraria o orçamento pelo pior caso: recusa sem chamar a LLM.
    expect(limite.reservar("c", 0.004, 0)).toMatchObject({ ok: false, motivo: "custo" });
    // O uso real foi menor: a sobra volta ao orçamento.
    if (a.ok) a.acertar(0.001);
    expect(limite.reservar("c", 0.004, 0).ok).toBe(true);
    expect(limite.gastoHoje(0)).toBeCloseTo(0.009, 6);
  });

  it("custo: uma chamada que falhou devolve a reserva; o dia seguinte começa do zero", () => {
    const limite = criarLimite({ porIpPorMinuto: 100, porDia: 100, orcamentoDiarioUsd: 0.005 });
    const a = limite.reservar("a", 0.004, 0);
    if (a.ok) a.acertar(0);
    expect(limite.gastoHoje(0)).toBe(0);
    const b = limite.reservar("a", 0.004, 0);
    if (b.ok) b.acertar(0.005);
    expect(limite.reservar("a", 0.004, 0)).toMatchObject({ ok: false, motivo: "custo" });
    expect(limite.reservar("a", 0.004, DIA).ok).toBe(true);
  });

  it("a recusa não consome cota: quem foi barrado não gasta requisição do dia", () => {
    const limite = criarLimite({ porIpPorMinuto: 1, porDia: 2, orcamentoDiarioUsd: 1 });
    expect(limite.reservar("a", 0.001, 0).ok).toBe(true);
    for (let i = 0; i < 5; i++) expect(limite.reservar("a", 0.001, 1).ok).toBe(false);
    expect(limite.reservar("b", 0.001, 2).ok).toBe(true);
  });
});
