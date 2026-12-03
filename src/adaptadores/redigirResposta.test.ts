// A pergunta livre no navegador: o que sai (só a ficha da conta e a pergunta), a conferência de novo e a rede fora.
import { describe, expect, it, vi } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { contextoDaAjuda, ensaiar, fatosDaAjuda } from "../dominio";
import { criarRedator } from "./redigirResposta";

const ensaio = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02");
const ana = familiaRivera.pessoas.find((p) => p.nome.startsWith("Ana"))!;
const contexto = contextoDaAjuda({ papel: "herdeiro", telas: ["parte"], herdeiroId: ana.id, familia: familiaRivera, ensaio, regras: regrasDemo, data: "2026-12-02", assessora: "Renata" });
const daAna = fatosDaAjuda(contexto).find((f) => f.texto.startsWith("Ana:"))!;
const responde = (corpo: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(corpo, { status }));

describe("redigir a resposta livre", () => {
  it("manda só a ficha da conta e a pergunta; confere de novo; a mesma pergunta não sai duas vezes", async () => {
    const buscar = responde({ texto: "Sua parte vem do país A.", fatos: [daAna.id] });
    const redigir = criarRedator({ buscar });
    const r = await redigir("de onde vem minha parte?", contexto);
    expect(r).toMatchObject({ ok: true, fatos: [daAna] });
    await redigir("de onde vem minha parte?", contexto);
    expect(buscar).toHaveBeenCalledTimes(1);
    const corpo = JSON.parse(String(buscar.mock.calls[0]![1]!.body)) as { fatos: { texto: string }[] };
    expect(Object.keys(corpo).sort()).toEqual(["fatos", "pergunta"]);
    expect(corpo.fatos.map((f) => f.texto).join(" ")).not.toMatch(/Bruno:|Helena:|Sofia:/);
  });

  it("número que a ficha não tem é recusado no navegador, mesmo que o servidor deixe passar", async () => {
    const r = await criarRedator({ buscar: responde({ texto: "Sua parte é de R$ 999 mil.", fatos: [daAna.id] }) })("quanto?", contexto);
    expect(r).toMatchObject({ ok: false, recado: "sem-fato" });
  });

  it("rede fora, 429 ou 503: null, e a tela diz que não sabe", async () => {
    for (const buscar of [responde({}, 429), responde({}, 503), vi.fn<typeof fetch>(async () => Promise.reject(new Error("rede")))])
      expect(await criarRedator({ buscar })("quanto?", contexto)).toBeNull();
  });
});
