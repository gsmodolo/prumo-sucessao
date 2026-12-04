// Contexto cartorio: Caso sucessório, Certidão, Confirmação, Contestação, Parecer e Saída.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type {
  Aviso,
  Canal,
  Caso,
  CertidaoConferida,
  Comando,
  Confirmacao,
  Contestacao,
  Decisao,
  EscolhaDeSaida,
  EstadoCaso,
  EventoCaso,
  Execucao,
  Parecer,
  RegistroCivil,
  RegistroDeObito,
  ResultadoCaso,
  Saida,
  TipoSaida,
} from "./tipos";
export { type AberturaDeCaso, abrirCaso, planoTravado, somarDias, transicionar } from "./caso";
export {
  type ContextoDaExecucao,
  type PedidoDeExecucao,
  type PedidoDeParecer,
  FALTAM_REGRAS_DA_ABERTURA,
  calcularSaidas,
  documentosDasRegras,
  emitirParecer,
  parecerDasRegras,
  executarSaida,
  parecerVigente,
  regrasDoCaso,
  regrasDoPais,
} from "./decisao";
