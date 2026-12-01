// A correção da reunião na história da demo (FICTÍCIA): assessor e titular resolvem as três pendências da v1.
import type { Mudanca } from "../dominio";

export const correcaoRivera: Mudanca[] = [
  { tipo: "representante", herdeiroId: "ana", pais: "B", nome: "Escritório Lago Azul, no país B (FICTÍCIO)" },
  { tipo: "tutores", tutores: ["bruno", "helena"] },
  { tipo: "escritura-da-uniao", pessoaId: "helena" },
];
