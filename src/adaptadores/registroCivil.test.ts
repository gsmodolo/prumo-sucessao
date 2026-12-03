// O registro civil simulado: consulta por país e código, sem rede, com dados FICTÍCIOS.
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, CODIGO_FALSO, certidaoDoCarlos } from "../dados";
import { registroCivilSimulado } from "./registroCivil";

describe("registro civil simulado", () => {
  const registro = registroCivilSimulado([certidaoDoCarlos("2026-12-02")]);

  it("devolve a certidão do Carlos pelo código, no registro do país A", () => {
    expect(registro.consultar("A", CODIGO_DA_CERTIDAO)).toEqual(certidaoDoCarlos("2026-12-02"));
    expect(registro.consultar("A", ` ${CODIGO_DA_CERTIDAO.toLowerCase()} `)).toEqual(certidaoDoCarlos("2026-12-02"));
  });

  it("não tem o código falso, nem a certidão do país A no registro do país B", () => {
    expect(registro.consultar("A", CODIGO_FALSO)).toBeNull();
    expect(registro.consultar("B", CODIGO_DA_CERTIDAO)).toBeNull();
  });
});
