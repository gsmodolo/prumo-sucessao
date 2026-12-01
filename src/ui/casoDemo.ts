// Estado do caso sucessório da demo (família Rivera, FICTÍCIA), compartilhado pela tela do assessor e pela
// página do herdeiro. O motor decide tudo: aqui só se guarda o que ele devolve e o "dia" simulado do caso.
import { useSyncExternalStore } from "react";
import { gravar, ler } from "../adaptadores/armazenamento";
import { cartorioRivera, familiaRivera, regrasDemo } from "../dados";
import { type Caso, type Comando, type EventoCaso, type Familia, type Plano, abrirCaso, somarDias, transicionar } from "../dominio";

export interface CasoDemo {
  caso: Caso;
  eventos: EventoCaso[];
  /** O dia simulado do caso: cada ação acontece nele; "passar o prazo" o adianta. */
  dia: string;
  /** O retorno da última ação: a recusa do motor (com o porquê) ou "nada mudou" (ação repetida). */
  retorno: { tipo: "recusa" | "nada-mudou"; texto: string } | null;
}

const CHAVE = "prumo:caso-rivera:v2";
/** O que vem do navegador pode estar velho ou adulterado: sem o formato mínimo, a demo recomeça. */
function valido(d: CasoDemo | null): CasoDemo | null {
  const ok = d && typeof d.dia === "string" && Array.isArray(d.eventos) && d.caso && typeof d.caso.estado === "string" && Array.isArray(d.caso.avisos);
  return ok ? d : null;
}

let atual: CasoDemo | null = valido(ler<CasoDemo>(CHAVE));
const ouvintes = new Set<() => void>();

function publicar(novo: CasoDemo | null) {
  atual = novo;
  gravar(CHAVE, novo);
  ouvintes.forEach((o) => o());
}

export function useCasoDemo(): CasoDemo | null {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => atual,
  );
}

/** Simula o óbito do titular na data de hoje e abre o caso sobre o plano vigente, que fica travado. */
export function abrirCasoDemo(familia: Familia, plano: Plano, data: string): string | null {
  const r = abrirCaso({ id: "rivera-1", familia, plano, regras: regrasDemo, data, ...cartorioRivera });
  if (!r.ok) return r.motivo;
  publicar({ caso: r.caso, eventos: r.eventos, dia: data, retorno: null });
  return null;
}

/** Aplica um comando no dia simulado (a data do comando é ignorada e trocada por ele). */
export function executar(cmd: Comando): void {
  if (!atual) return;
  const r = transicionar(atual.caso, { ...cmd, data: atual.dia });
  if (!r.ok) {
    publicar({ ...atual, retorno: { tipo: "recusa", texto: r.motivo } });
    return;
  }
  const retorno = r.eventos.length === 0 ? { tipo: "nada-mudou" as const, texto: "Nada mudou: o caso já tinha esse registro, e cada pessoa conta uma vez." } : null;
  publicar({ caso: r.caso, eventos: [...atual.eventos, ...r.eventos], dia: atual.dia, retorno });
}

export function adiantarDias(dias: number): void {
  if (atual) publicar({ ...atual, dia: somarDias(atual.dia, dias), retorno: null });
}

export function reiniciarCaso(): void {
  publicar(null);
}

/** Quem é quem no caso: família e pessoas de fora. */
export function nomeNoCaso(id: string): string {
  if (id === familiaRivera.titular.id) return familiaRivera.titular.nome.split(" ")[0]!;
  const p = familiaRivera.pessoas.find((x) => x.id === id) ?? cartorioRivera.deFora.find((x) => x.id === id);
  if (!p) return id;
  return id === cartorioRivera.analistaId ? "o analista" : p.nome.split(" ")[0]!;
}
