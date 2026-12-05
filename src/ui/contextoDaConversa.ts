// O que a ajuda sabe em cada conta e tela: lido na hora da pergunta e recortado pelo papel no motor
// (`contextoDaAjuda`). Só lê: nenhum adaptador que grave entra aqui (guarda em arquitetura.test.ts).
import { hoje } from "../adaptadores/relogio";
import { familiaRivera } from "../dados";
import { type ContextoDaAjuda, type Ensaio, type Familia, type Plano, type Regra, type TelaDaAjuda, EnsaioImpossivel, avaliarCarteira, contextoDaAjuda, ensaiar, primeiroNome, regrasDoCaso } from "../dominio";
import { lerEntradasDaCarteira } from "./carteiraDemo";
import { casoAgora } from "./casoDemo";
import { ensaioDoCaso } from "./ensaioDoCaso";
import { type Aba, type Rota, ABAS, ABAS_DO_PAPEL, contaDe } from "./rota";

/** O edital é público e não tem a ajuda: fica de fora, como a entrada. */
export type RotaComConta = Exclude<Rota, { tela: "entrada" } | { tela: "edital" }>;

/** Quem está dentro: trocar de conta recomeça a conversa. */
export const contaDaRota = (r: RotaComConta) => (r.tela === "indicado" ? `${r.papel}:${r.herdeiroId}` : r.papel);

/** A tela à vista; na família, a aba que a pessoa abriu. */
export function telaDaRota(r: RotaComConta, aba: Aba): TelaDaAjuda {
  if (r.tela === "indicado") return "parte";
  return r.tela === "familia" ? aba : r.tela;
}

const familiaDaRota = (r: RotaComConta) => (r.tela === "familia" ? r.familiaId : undefined);

/** As telas que a conta abre: as dela e nenhuma outra. */
function telasDaRota(r: RotaComConta): TelaDaAjuda[] {
  if (r.papel === "herdeiro") return ["parte"];
  if (r.papel !== "assessor") return [...ABAS_DO_PAPEL[r.papel]];
  return ["carteira", "leis", "nova-familia", ...(familiaDaRota(r) ? (["ensaio", "familia", "versoes"] as const) : ABAS)];
}

/** O endereço de uma tela da ajuda, para a conta e a família de agora. */
export function enderecoDaTela(tela: TelaDaAjuda, r: RotaComConta): string {
  if (r.tela === "indicado") return `#/indicado/${r.herdeiroId}`;
  if (tela === "carteira" || tela === "leis" || tela === "nova-familia") return `#/${tela}`;
  if (r.papel !== "assessor") return `#/${r.papel}/${tela}`;
  const id = familiaDaRota(r);
  return id ? `#/familia/${id}/${tela}` : `#${tela}`;
}

function tentarEnsaio(familia: Familia, plano: Plano | null, regras: readonly Regra[], data: string): Ensaio | null {
  try {
    return ensaiar(familia, plano, regras, data);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return null;
    throw erro;
  }
}

/** `comCarteira`: a assessora leva a carteira inteira (só na pergunta livre, que precisa dela; custa um ensaio por família). */
export function lerContexto(r: RotaComConta, regras: readonly Regra[], comCarteira = false): ContextoDaAjuda {
  // O inventário da demo (família Rivera): o motor recorta o que cada papel pode ler dele.
  const demo = casoAgora();
  const inventario = demo ? { caso: demo.caso, dia: demo.dia, familia: familiaRivera.nome } : null;
  const base = { telas: telasDaRota(r), regras, data: hoje(), assessora: primeiroNome(contaDe("assessor").nome), inventario };
  if (r.papel === "assessor" || r.papel === "titular") {
    const entradas = lerEntradasDaCarteira(regras);
    const id = familiaDaRota(r) ?? familiaRivera.id;
    const e = entradas.find((x) => x.familia.id === id) ?? entradas[0]!;
    return contextoDaAjuda({
      ...base,
      papel: r.papel,
      familia: e.familia,
      ensaio: tentarEnsaio(e.familia, e.plano, regras, base.data),
      dizerFamilia: r.tela !== "familia",
      carteira:
        comCarteira && r.papel === "assessor"
          ? {
              familias: avaliarCarteira(entradas, regras, base.data).linhas.map(({ nome, estado }) => ({ nome, estado })),
              patrimonio: entradas.reduce((s, x) => s + x.familia.bens.reduce((t, b) => t + b.valor, 0), 0),
            }
          : undefined,
    });
  }
  if (r.tela === "indicado") {
    const caso = casoAgora()?.caso;
    const identificado = caso?.identificados.includes(r.herdeiroId) ?? false;
    return contextoDaAjuda({
      ...base,
      papel: "herdeiro",
      herdeiroId: r.herdeiroId,
      familia: familiaRivera,
      regras: caso ? regrasDoCaso(caso, regras) ?? [] : regras,
      ensaio: caso && identificado ? ensaioDoCaso(caso, regras) : null,
      data: caso?.abertoEm ?? base.data,
    });
  }
  return contextoDaAjuda({ ...base, papel: r.papel, familia: familiaRivera, ensaio: null });
}
