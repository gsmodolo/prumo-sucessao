// Texto de exemplo para "Colar um texto" e a leitura gravada dele, no contrato da rota /api/familias. Tudo FICTÍCIO.
// Deixa de propósito uma data sem dizer (o Davi só tem idade) e uma vontade que não é cadastro.
export const textoDeFamilia =
  "Cliente novo, família Souza. A titular é a Irene Souza, nascida em 12/03/1958, mora no país A. " +
  "Casada com Paulo Souza, 20/07/1956, também no país A. " +
  "Têm uma filha, Lia Souza, de 02/11/1988, que mora no país A, e um filho, Davi Souza, 35 anos, que foi morar no país B. " +
  "A Lia tem uma filha, a Nina Souza, nascida em 03/09/2016, país A. " +
  "Bens: um apartamento no país A de R$ 800 mil e uma carteira de investimentos de 1,2 milhão, no país A. " +
  "A Irene quer deixar 70% para a Lia.";

export const leituraDeFamilia: unknown = {
  sobrenome: "Souza",
  titular: { nome: "Irene Souza", nascimento: "12/03/1958", pais: "A" },
  pessoas: [
    { ref: "p1", nome: "Paulo Souza", vinculo: "conjuge", genero: "masculino", nascimento: "20/07/1956", pais: "A" },
    { ref: "p2", nome: "Lia Souza", vinculo: "filho", genero: "feminino", nascimento: "02/11/1988", pais: "A" },
    { ref: "p3", nome: "Davi Souza", vinculo: "filho", genero: "masculino", pais: "B" },
    { ref: "p4", nome: "Nina Souza", vinculo: "neto", genero: "feminino", filhoDe: "p2", nascimento: "03/09/2016", pais: "A" },
  ],
  bens: [
    { descricao: "apartamento", tipo: "imovel", pais: "A", valor: "R$ 800 mil" },
    { descricao: "carteira de investimentos", tipo: "investimento", pais: "A", valor: "1,2 milhão" },
  ],
  fora: [{ trecho: "quer deixar 70% para a Lia", motivo: "plano" }],
};
