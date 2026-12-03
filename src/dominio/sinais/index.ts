// Contexto sinais: Sinal, Suspeita e Evento de vida.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type {
  EventoDeVida,
  ExtratorDeSuspeitas,
  FonteDoSinal,
  ResultadoConfirmacao,
  ResultadoDecisao,
  ResultadoSinal,
  SinalRecebido,
  Sinais,
  Suspeita,
  SuspeitaExtraida,
  TipoDeEvento,
} from "./sinais";
export { aplicarEventos, confirmarSuspeita, descartarSuspeita, receberSinal, sinaisVazios, validarSuspeitasExtraidas } from "./sinais";
export type { PerguntaFamiliaEVida, RespostaSuitability } from "./suitability";
export { PERGUNTAS_FAMILIA_E_VIDA, lerSuitability } from "./suitability";
export type { BaseDeObitos, ObitoEncontrado, FatosDaFamilia } from "./obitos";
export { aplicarEventosAosFatos, sinalDaBaseDeObitos } from "./obitos";
