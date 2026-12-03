// Dados da demonstração, todos FICTÍCIOS. As regras passam pelo mesmo validador que uma regra
// proposta pela LLM: se um JSON estiver malformado, a demo nem sobe.
import { type Regra, validarJurisdicao } from "../dominio";
import paisA from "./regras/A.json";
import paisB from "./regras/B.json";

function carregar(json: unknown): Regra[] {
  const r = validarJurisdicao(json);
  if (!r.ok) throw new Error(`Regras inválidas: ${r.erros.join("; ")}`);
  return r.jurisdicao.regras;
}

export const regrasDemo: Regra[] = [...carregar(paisA), ...carregar(paisB)];
export { CODIGO_DA_CERTIDAO, CODIGO_FALSO, POSSIVEIS_PESSOAS_DE_CONFIANCA, cartorioRivera, certidaoDoCarlos, pessoaDeFora } from "./cartorio";
export { dataPlanoRiveraV1, familiaRivera, planoRiveraV1 } from "./rivera";
export { correcaoRivera } from "./rivera-correcao";
export { anotacaoReuniaoRivera, familiaRiveraCadastrada } from "./rivera-sinais";
export { sugestaoLeiC, textoLeiC } from "./lei-c";
export { exemploDeFamiliaNova } from "./nova-familia";
export { leituraDeFamilia, textoDeFamilia } from "./familia-de-texto";
