// Contexto explicacao: a Lina: transforma o resultado do motor em texto, sem recomendar.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { ExplicacaoDaLina, PontoDaLina } from "./lina";
export { explicarDiferenca, linguagemDeRecomendacao } from "./lina";
export { faixaDeReais, prazoPorExtenso, primeiroNome, reais } from "./texto";
export type { CarteiraDaAjuda, ContextoDaAjuda, DadosDaAjuda, InventarioDaAjuda, PapelNaAjuda, PedidoDeAjuda, RecadoDaAjuda, RespostaDaAjuda, SugestaoDaAjuda, TelaDaAjuda, TemaDaAjuda } from "./ajuda";
export { RECADOS_DA_AJUDA, TEMAS_DA_AJUDA, contextoDaAjuda, responder, sugestoesDaAjuda } from "./ajuda";
export type { Fato, RecadoDaRedacao, Redacao } from "./fatos";
export { RECADOS_DA_REDACAO, REDACAO_MAX, conferirRedacao, fatosDaAjuda } from "./fatos";
