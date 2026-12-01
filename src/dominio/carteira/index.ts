// Contexto carteira: o estado do plano de cada família do assessor.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Carteira, EstadoDoPlano, FamiliaNaCarteira, LinhaDaCarteira } from "./carteira";
export { avaliarCarteira, avaliarFamilia } from "./carteira";
