// A história da demo, passo 2: a anotação da reunião vira suspeita, o assessor confirma e o ensaio
// fica vermelho com o alerta B-3. Família, países e regras FICTÍCIOS.
import { describe, expect, it } from "vitest";
import { criarExtrator } from "../adaptadores/extrator";
import { aplicarEventos, confirmarSuspeita, descartarSuspeita, ensaiar, receberSinal, sinaisVazios } from "../dominio";
import { anotacaoReuniaoRivera, familiaRivera, familiaRiveraCadastrada, planoRiveraV1, regrasDemo } from "./index";

const HOJE = "2026-12-01";
const PAISES = [...new Set(regrasDemo.map((r) => r.pais))];
const alertas = (familia: typeof familiaRivera) =>
  ensaiar(familia, planoRiveraV1, regrasDemo, HOJE).alertas.map((a) => `${a.regra.id}:${a.herdeiroId}`).sort();

describe("família Rivera: 'a Ana vai morar no país B'", async () => {
  const { extraidas, origem } = await criarExtrator({ buscar: null })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
  const recebido = receberSinal(sinaisVazios, { fonte: "reuniao", texto: anotacaoReuniaoRivera, extraidas, familia: familiaRiveraCadastrada, paises: PAISES, data: HOJE });

  it("a reserva aponta uma suspeita, com o trecho da anotação", () => {
    expect(origem).toBe("reserva");
    expect(recebido.criadas.map((s) => [s.tipo, s.pessoaId, s.pais, s.trecho])).toEqual([
      ["mudanca-de-pais", "ana", "B", "Ele contou que a Ana vai morar no país B no ano que vem"],
    ]);
    expect(anotacaoReuniaoRivera).toContain(recebido.criadas[0]!.trecho);
  });

  it("enquanto é só suspeita, o ensaio não muda: sem o alerta B-3", () => {
    expect(aplicarEventos(familiaRiveraCadastrada, recebido.sinais.eventos)).toEqual(familiaRiveraCadastrada);
    expect(alertas(familiaRiveraCadastrada)).toEqual(["A-4:sofia", "A-5:helena"]);
  });

  it("confirmada, a família fica igual à da demo e o ensaio acende o B-3 da Ana", () => {
    const c = confirmarSuspeita(recebido.sinais, "s1", HOJE);
    if (!c.ok) throw new Error(c.motivo);
    const depois = aplicarEventos(familiaRiveraCadastrada, c.sinais.eventos);
    expect(depois).toEqual(familiaRivera);
    expect(alertas(depois)).toEqual(["A-4:sofia", "A-5:helena", "B-3:ana"]);
  });

  it("descartada, o ensaio continua como estava", () => {
    const d = descartarSuspeita(recebido.sinais, "s1");
    if (!d.ok) throw new Error(d.motivo);
    expect(alertas(aplicarEventos(familiaRiveraCadastrada, d.sinais.eventos))).toEqual(["A-4:sofia", "A-5:helena"]);
  });
});
