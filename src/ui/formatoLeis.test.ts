// Como a tela de leis escreve uma regra proposta e quem a lei mudou. Só texto: a conta é do motor.
import { describe, expect, it } from "vitest";
import { type Regra, validarJurisdicao } from "../dominio";
import { regrasDemo, sugestaoLeiC } from "../dados";
import { avisoDaLei, fatosDaRegra, faixaDePercentual, previaDaLei } from "./formatoLeis";

const regrasC = (() => {
  const j = validarJurisdicao(sugestaoLeiC);
  if (!j.ok) throw new Error(j.erros.join("; "));
  return j.jurisdicao.regras;
})();

describe("formato da tela de leis", () => {
  it("percentual em faixa, à moda do Brasil", () => {
    expect(faixaDePercentual({ min: 1, max: 3 })).toBe("1% a 3%");
    expect(faixaDePercentual({ min: 0, max: 1 })).toBe("até 1%");
    expect(faixaDePercentual({ min: 2.5, max: 2.5 })).toBe("2,5%");
  });

  it("a regra de representante vira fatos curtos: para quem vale, quanto atrasa, quanto custa e o documento", () => {
    const [c1] = regrasC as [Regra];
    expect(fatosDaRegra(c1)).toEqual([
      ["Vale para", "quem mora no país C e herda bens de fora"],
      ["Sem representante, atrasa", "4 a 8 meses"],
      ["Custo a mais", "1% a 3%"],
      ["Documento", "Procuração para representante local no país C"],
      ["Desde", "01/12/2026"],
    ]);
  });

  it("a verificação do óbito diz onde a certidão é conferida e quantas pessoas de confiança bastam", () => {
    expect(fatosDaRegra(regrasDemo.find((r) => r.id === "A-6")!)).toEqual([
      ["Vale para", "inventário aberto no país A"],
      ["Certidão conferida no", "registro civil do país A"],
      ["Pessoas de confiança", "2 de 3"],
      ["Prazo para contestar", "30 dias"],
      ["Desde", "01/01/2020"],
    ]);
  });

  it("o imposto de entrada vira o custo e para quem vale", () => {
    expect(fatosDaRegra(regrasC[1]!)).toEqual([
      ["Vale para", "quem mora no país C e herda bens de fora"],
      ["Imposto", "4% a 6%"],
      ["Desde", "01/12/2026"],
    ]);
  });

  it("a prévia e o aviso dizem quantas famílias e quais, pelo sobrenome", () => {
    expect(previaDaLei(["Holanda", "Toledo", "Novaes"])).toBe("Se aprovar, muda a situação de 3 famílias: Holanda, Toledo e Novaes.");
    expect(previaDaLei(["Holanda"])).toBe("Se aprovar, muda a situação de 1 família: Holanda.");
    expect(previaDaLei([])).toBe("Se aprovar, nenhuma família da carteira muda.");
    expect(avisoDaLei("C", 3)).toBe("Lei nova do país C aprovada. 3 famílias mudaram.");
    expect(avisoDaLei("C", 1)).toBe("Lei nova do país C aprovada. 1 família mudou.");
    expect(avisoDaLei("C", 0)).toBe("Lei nova do país C aprovada. Nenhuma família da carteira mudou.");
  });
});
