// Família Rivera (FICTÍCIA) como estava no cadastro antes da revisão: a Ana ainda constava no país A.
// A anotação da reunião é o sinal da história da demo. Confirmado o evento "a Ana vai morar no país B",
// a família fica igual a `familiaRivera` (provado em rivera-sinais.test.ts).
import type { Familia } from "../dominio";
import { familiaRivera } from "./rivera";

export const familiaRiveraCadastrada: Familia = {
  ...familiaRivera,
  pessoas: familiaRivera.pessoas.map((p) => (p.id === "ana" ? { ...p, residencia: "A" } : p)),
};

export const anotacaoReuniaoRivera = [
  "Revisão semestral com o Carlos (FICTÍCIA).",
  "Perfil de investidor sem mudanças.",
  "Ele contou que a Ana vai morar no país B no ano que vem, por causa do trabalho.",
  "A Sofia começou na escola nova.",
  "Próxima revisão em seis meses.",
].join(" ");
