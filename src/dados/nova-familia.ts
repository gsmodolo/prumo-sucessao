// Exemplo para o cadastro de família nova (botão "Preencher com exemplo"): FICTÍCIO. Nomes, datas, valores e
// países são inventados. Quatro pessoas e dois bens, com um filho no país B, para a simulação já mostrar
// uma pendência. Os ids das pessoas e dos bens são os que a tela daria.
import type { RascunhoDeFamilia } from "../dominio";

export const exemploDeFamiliaNova: Omit<RascunhoDeFamilia, "id"> = {
  nome: "Moura",
  titular: { id: "titular", nome: "Jorge Moura", nascimento: "1956-04-10", residencia: "A", genero: "masculino" },
  pessoas: [
    { id: "pessoa-1", nome: "Lia Moura", nascimento: "1959-09-01", residencia: "A", genero: "feminino", vinculo: "conjuge" },
    { id: "pessoa-2", nome: "Davi Moura", nascimento: "1984-02-20", residencia: "B", genero: "masculino", vinculo: "filho" },
    { id: "pessoa-3", nome: "Rosa Moura", nascimento: "1988-07-15", residencia: "A", genero: "feminino", vinculo: "filho" },
  ],
  bens: [
    { id: "bem-1", descricao: "Previdência privada", tipo: "previdencia", pais: "A", valor: 450_000, beneficiarioDesignado: "pessoa-1" },
    { id: "bem-2", descricao: "Apartamento em Vila Serena", tipo: "imovel", pais: "A", valor: 1_200_000 },
  ],
};
