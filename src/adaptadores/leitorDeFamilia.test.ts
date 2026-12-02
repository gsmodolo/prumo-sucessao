// O leitor de família: o que sai do navegador, o que não sai e o que acontece sem rede. Ler nunca grava família.
import { afterEach, describe, expect, it, vi } from "vitest";
import { exemploDeFamiliaNova, leituraDeFamilia, regrasDemo, textoDeFamilia } from "../dados";
import { cadastrarFamilia, conferirRascunho } from "../dominio";
import { criarLeitorDeFamilia } from "./leitorDeFamilia";

const outro = "Família Lima. Titular Jorge Lima, 10/04/1956, país B. Casado com Rita Lima.";
const responde = (corpo: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(corpo, { status }));

afterEach(() => vi.unstubAllGlobals());

describe("leitor de família", () => {
  it("o texto de exemplo tem leitura gravada e não chama a rede, com ou sem IA", async () => {
    const buscar = responde({});
    expect(await criarLeitorDeFamilia({ buscar })(`  ${textoDeFamilia.replace(/\. /g, ".\n")} `)).toEqual({ origem: "exemplo", leitura: leituraDeFamilia });
    expect((await criarLeitorDeFamilia({ buscar: null })(textoDeFamilia)).origem).toBe("exemplo");
    expect(buscar).not.toHaveBeenCalled();
  });

  it("outro texto vai à rota uma vez só: o mesmo texto, com outros espaços, vem da memória", async () => {
    const buscar = responde({ leitura: { titular: { nome: "Jorge Lima" } } });
    const ler = criarLeitorDeFamilia({ buscar });
    const primeira = await ler(outro);
    expect(primeira).toEqual({ origem: "llm", leitura: { titular: { nome: "Jorge Lima" } } });
    expect(await ler(` ${outro.replace(/ /g, "  ")}`)).toEqual(primeira);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it("CPF, e-mail, telefone, texto curto ou longo demais nunca chegam ao buscar", async () => {
    const buscar = responde({});
    const ler = criarLeitorDeFamilia({ buscar });
    const motivo = async (t: string) => {
      const r = await ler(t);
      return r.origem === null ? r.motivo : "";
    };
    expect(await motivo(`${outro} CPF 000.000.000-00`)).toBe("Tire o CPF do texto antes de enviar.");
    expect(await motivo(`${outro} jorge@exemplo.com`)).toBe("Tire o e-mail do texto antes de enviar.");
    expect(await motivo(`${outro} (16) 90000-0000`)).toBe("Tire o telefone do texto antes de enviar.");
    expect(await motivo("Jorge Lima")).toMatch(/curto/);
    expect(await motivo("x".repeat(4001))).toMatch(/4\.000/);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("sem rede, com falha, demora ou resposta fora do formato, diz que não há leitura, e tentar de novo chama de novo", async () => {
    for (const buscar of [null, responde({}, 503), responde({ leitura: null }), vi.fn<typeof fetch>(async () => Promise.reject(new Error("rede")))]) {
      expect(await criarLeitorDeFamilia({ buscar })(outro)).toMatchObject({ origem: null, motivo: expect.stringMatching(/não está disponível/) });
    }
    const lenta = criarLeitorDeFamilia({ buscar: () => new Promise(() => {}), tempoLimiteMs: 20 });
    expect((await lenta(outro)).origem).toBeNull();
    const falha = responde({}, 502);
    const ler = criarLeitorDeFamilia({ buscar: falha });
    await ler(outro);
    await ler(outro);
    expect(falha).toHaveBeenCalledTimes(2);
  });

  it("ler um texto não grava família nenhuma (invariante 15)", async () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem, removeItem: setItem, length: 0, key: () => null });
    const r = await criarLeitorDeFamilia({ buscar: null })(textoDeFamilia);
    if (r.origem === null) throw new Error(r.motivo);
    conferirRascunho(r.leitura, textoDeFamilia, "2026-12-02");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("o exemplo, com a data do Davi completada, é aceito pelo cadastro", () => {
    const { rascunho, aConferir, fora } = conferirRascunho(leituraDeFamilia, textoDeFamilia, "2026-12-02");
    expect(aConferir).toEqual([{ alvo: "pessoa-3", campo: "nascimento", motivo: "O texto não diz." }]);
    expect(fora.map((f) => f.motivo)).toEqual(["plano"]);
    rascunho.pessoas[2]!.nascimento = "1991-05-15";
    const r = cadastrarFamilia({ ...(rascunho as typeof exemploDeFamiliaNova), id: "souza" }, regrasDemo, "2026-12-02");
    if (!r.ok) throw new Error(r.recusas.map((x) => `${x.campo}: ${x.motivo}`).join("; "));
    expect(r.familia.pessoas.length).toBe(4);
  });
});
