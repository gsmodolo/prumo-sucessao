// A reserva sem rede: só a lei de exemplo tem proposta pronta; espaços e quebras de linha não importam.
import { describe, expect, it } from "vitest";
import { sugestaoLeiC, textoLeiC } from "../dados";
import { lerLeiDeExemplo } from "./leitorDeLeis";

describe("leitor de leis (reserva)", () => {
  it("a lei de exemplo, mesmo com outros espaços, traz a proposta gravada", () => {
    expect(lerLeiDeExemplo(textoLeiC)).toEqual({ origem: "exemplo", sugestao: sugestaoLeiC });
    expect(lerLeiDeExemplo(`  ${textoLeiC.replace(/\n/g, "\n\n ")}  `).origem).toBe("exemplo");
  });

  it("outro texto não tem leitura", () => {
    expect(lerLeiDeExemplo("Lei do país D: herança só por testamento.")).toEqual({ origem: null });
    expect(lerLeiDeExemplo(textoLeiC.replace("4 a 8", "1 a 2")).origem).toBeNull();
  });
});
