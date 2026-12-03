// Fronteira com o registro civil oficial (porta `RegistroCivil` do cartório). Na vida real, a certidão digital
// traz QR code e assinatura e se confere no site do registro civil que a emitiu; consultar por sistema pede
// convênio. Aqui, um registro simulado, sem rede, com certidões FICTÍCIAS.
import type { RegistroCivil, RegistroDeObito } from "../dominio";

/** Código como a pessoa digita: sem espaço nas pontas e sem diferença de maiúscula. */
const normalizar = (codigo: string) => codigo.trim().toUpperCase();

export function registroCivilSimulado(certidoes: readonly RegistroDeObito[]): RegistroCivil {
  return {
    consultar: (pais, codigo) => certidoes.find((c) => c.pais === pais && normalizar(c.codigo) === normalizar(codigo)) ?? null,
  };
}
