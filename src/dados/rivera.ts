// Família Rivera: FICTÍCIA. Nomes, datas, valores e países são inventados para a demonstração.
// Estado da história da demo depois de a Ana se mudar para o país B: a união do Carlos com a Helena
// não tem escritura, e o plano v1 indica um só tutor para a neta Sofia.
import type { Familia, Plano } from "../dominio";

export const familiaRivera: Familia = {
  id: "rivera",
  nome: "Rivera",
  titular: { id: "carlos", nome: "Carlos Rivera", nascimento: "1957-03-12", residencia: "A", genero: "masculino" },
  pessoas: [
    { id: "helena", nome: "Helena Duarte", nascimento: "1962-08-25", residencia: "A", genero: "feminino" },
    { id: "ana", nome: "Ana Rivera", nascimento: "1990-04-17", residencia: "B", genero: "feminino" },
    { id: "bruno", nome: "Bruno Rivera", nascimento: "1987-11-03", residencia: "A", genero: "masculino" },
    { id: "sofia", nome: "Sofia Rivera", nascimento: "2018-06-02", residencia: "A", genero: "feminino" },
  ],
  vinculos: [
    { pessoaId: "helena", tipo: "companheiro", comEscritura: false },
    { pessoaId: "ana", tipo: "filho" },
    { pessoaId: "bruno", tipo: "filho" },
    { pessoaId: "sofia", tipo: "neto", filhoDe: "bruno" },
  ],
  bens: [
    { id: "previdencia", descricao: "Previdência privada", tipo: "previdencia", pais: "A", valor: 600_000, beneficiarioDesignado: "helena" },
    { id: "investimentos", descricao: "Carteira de investimentos", tipo: "investimento", pais: "A", valor: 1_200_000 },
    { id: "apartamento", descricao: "Apartamento da família", tipo: "imovel", pais: "A", valor: 900_000 },
  ],
};

/** Data em que o plano v1 foi feito (FICTÍCIA): a versão 1 do histórico nasce nela. */
export const dataPlanoRiveraV1 = "2025-03-10";

export const planoRiveraV1: Plano = {
  versao: 1,
  beneficiarios: [
    { pessoaId: "helena", percentual: 40 },
    { pessoaId: "ana", percentual: 25 },
    { pessoaId: "bruno", percentual: 25 },
    { pessoaId: "sofia", percentual: 10 },
  ],
  tutores: ["bruno"],
  representantes: [],
  instrucoes: [
    "Avisar os herdeiros primeiro pela assessoria, antes de qualquer outro canal.",
    "Façam tudo com calma e juntos. A Renata conhece cada passo.",
  ],
  // De fora do plano: quem herda não confirma o próprio inventário. Bastam 2 das 3 (regra A-6).
  pessoasDeConfianca: ["marta", "jorge", "paulo"],
};
