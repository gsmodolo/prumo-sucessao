// Contexto carteira: o estado do plano de cada família do assessor.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Carteira, CarteiraReensaiada, EstadoDoPlano, FamiliaNaCarteira, FamiliaQueMudou, LinhaDaCarteira, PessoaQueMudou } from "./carteira";
export { avaliarCarteira, avaliarFamilia, reensaiarCarteira } from "./carteira";
