// A carteira da demo (FICTÍCIA) do começo ao fim da história. O resumo esperado é o literal da spec
// ("11 de 50 famílias pedem atenção": 7 com mudança por conferir e 4 com pendência grave), e a Rivera sai do grupo dos velhos quando a anotação é lida.
import { describe, expect, it } from "vitest";
import { dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1, regrasDemo } from "../dados";
import { type Historico, type Sinais, avaliarCarteira, iniciarHistorico, sinaisVazios } from "../dominio";
import { entradasDaCarteira } from "./carteiraDemo";

const HOJE = "2026-12-01";
const inicio = iniciarHistorico(familiaRiveraCadastrada, planoRiveraV1, dataPlanoRiveraV1);
if (!inicio.ok) throw new Error("plano v1 inválido");
const historico: Historico = inicio.historico;

describe("carteira da demo", () => {
  it("abre com 11 de 50 famílias pedindo atenção, 7 delas com mudança por conferir, a Rivera entre elas", () => {
    const c = avaliarCarteira(entradasDaCarteira(historico, sinaisVazios), regrasDemo, HOJE);
    expect(c.resumo).toBe("11 de 50 famílias pedem atenção.");
    expect(c.contagem).toEqual({ "sem-plano": 0, "pode-estar-velho": 7, quebrado: 4, "ok-ate-ultimo-evento": 39 });
    expect(c.linhas.find((l) => l.familiaId === "rivera")?.estado).toBe("pode-estar-velho");
    expect(new Set(c.linhas.map((l) => l.familiaId)).size).toBe(50);
  });

  it("com a anotação lida e a suspeita ainda aberta, a Rivera continua podendo estar velha", () => {
    const sinais: Sinais = {
      suspeitas: [{ id: "s1", tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B", fonte: "reuniao", recebidaEm: HOJE, estado: "aberta" }],
      eventos: [],
    };
    const rivera = entradasDaCarteira(historico, sinais).find((e) => e.familia.id === "rivera")!;
    expect(rivera.sinaisPendentes).toBe(1);
  });

  it("depois de conferir tudo, a Rivera não tem sinal pendente e mostra a data do último evento", () => {
    const sinais: Sinais = {
      suspeitas: [{ id: "s1", tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B", fonte: "reuniao", recebidaEm: HOJE, estado: "confirmada" }],
      eventos: [{ suspeitaId: "s1", tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B", fonte: "reuniao", confirmadoEm: HOJE }],
    };
    const rivera = entradasDaCarteira(historico, sinais).find((e) => e.familia.id === "rivera")!;
    expect(rivera.sinaisPendentes).toBe(0);
    expect(rivera.ultimoEvento).toBe(HOJE);
  });
});
