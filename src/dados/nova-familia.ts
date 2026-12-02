// Exemplo para o cadastro de família nova (botão "Preencher com exemplo"): FICTÍCIO. Nomes, datas, valores e
// países são inventados. Quatro pessoas e dois bens, com o titular no país B e o imóvel no país A: a segunda
// família da demo vive sob as regras do outro país, e a simulação já mostra uma pendência (a B-3). Os ids das pessoas e dos bens são os que a tela daria.
import type { RascunhoDeFamilia } from "../dominio";

export const exemploDeFamiliaNova: Omit<RascunhoDeFamilia, "id"> = {
  nome: "Moura",
  titular: { id: "titular", nome: "Jorge Moura", nascimento: "1956-04-10", residencia: "B", genero: "masculino" },
  pessoas: [
    { id: "pessoa-1", nome: "Lia Moura", nascimento: "1959-09-01", residencia: "B", genero: "feminino", vinculo: "conjuge" },
    { id: "pessoa-2", nome: "Davi Moura", nascimento: "1984-02-20", residencia: "B", genero: "masculino", vinculo: "filho" },
    { id: "pessoa-3", nome: "Rosa Moura", nascimento: "1988-07-15", residencia: "A", genero: "feminino", vinculo: "filho" },
  ],
  bens: [
    { id: "bem-1", descricao: "Previdência privada", tipo: "previdencia", pais: "B", valor: 450_000 },
    { id: "bem-2", descricao: "Apartamento em Vila Serena", tipo: "imovel", pais: "A", valor: 1_200_000 },
  ],
};
