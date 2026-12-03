// Checagens "e se": o ensaio de hoje roda de novo em futuros de morte simultânea (o titular e mais uma pessoa
// da família morrem no mesmo evento). Uma checagem quebra quando um desses futuros traz um alerta grave que o
// ensaio de hoje não tem. Os futuros são enumerados um a um, sem sorteio: o motor segue puro e determinístico.
// Mudança de país não entra aqui: ela chega pelos sinais e refaz o próprio ensaio.
import type { Familia, Plano } from "../cadastro";
import { type Citacao, type Regra, regrasVigentes } from "../regras";
import { EnsaioImpossivel, ensaiar, partilhar } from "./ensaiar";
import type { Alerta, Checagem, Checagens, TipoChecagem } from "./tipos";

const CHECAGEM: Partial<Record<Alerta["tipo"], TipoChecagem>> = {
  "tutor-ausente": "tutor-unico",
  "representante-local-ausente": "herdeiro-no-exterior",
  "uniao-sem-escritura": "uniao-sem-escritura",
};

const chave = (tipo: string, herdeiroId: string) => `${tipo}|${herdeiroId}`;

export function checar(familia: Familia, plano: Plano | null, regras: readonly Regra[], data: string): Checagens {
  const hoje = new Set(ensaiar(familia, plano, regras, data).alertas.map((a) => chave(a.tipo, a.herdeiroId)));
  const partilha = partilhaPadraoDe(familia, regras, data);
  // Na frase, as pessoas aparecem pelo primeiro nome, como o assessor fala delas.
  const primeiro = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;
  const nome = (id: string) => primeiro(familia.pessoas.find((p) => p.id === id)?.nome ?? id);
  const quebradas = new Map<string, Checagem>();
  const quebrar = (c: Omit<Checagem, "morremJunto" | "explicacao">, morto: string, explicar: () => string) => {
    const k = chave(c.tipo, c.herdeiroId);
    const ja = quebradas.get(k);
    if (ja) ja.morremJunto.push(morto);
    else quebradas.set(k, { ...c, morremJunto: [morto], explicacao: explicar() });
  };

  for (const morto of familia.pessoas) {
    const se = `Se ${nome(morto.id)} e ${primeiro(familia.titular.nome)} faltarem juntos`;
    let alertas: Alerta[];
    try {
      const futuro = retirarPessoa(familia, plano, morto.id, partilha);
      alertas = ensaiar(futuro.familia, futuro.plano, regras, data).alertas;
    } catch (erro) {
      if (!(erro instanceof EnsaioImpossivel) || !partilha) throw erro;
      quebrar({ tipo: "morte-simultanea", herdeiroId: morto.id, gravidade: "alta", regra: citar(partilha) }, morto.id, () =>
        `${se}, ninguém fica para receber a parte de ${nome(morto.id)}. Ela vai à Justiça.`,
      );
      continue;
    }
    for (const a of alertas) {
      const tipo = CHECAGEM[a.tipo];
      if (!tipo || a.gravidade !== "alta" || hoje.has(chave(a.tipo, a.herdeiroId))) continue;
      quebrar({ tipo, herdeiroId: a.herdeiroId, gravidade: "alta", regra: a.regra }, morto.id, () =>
        tipo === "tutor-unico"
          ? `${se}, ${nome(a.herdeiroId)} fica sem tutor. O juiz escolhe um, e a parte de ${nome(a.herdeiroId)} demora a sair.`
          : `${se}, a parte de ${nome(morto.id)} segue a partilha sem plano${partilha ? ` (regra ${partilha.id})` : ""}. ${a.explicacao}`,
      );
    }
  }
  // Na ordem das pessoas na família, para a tela ler como a ficha.
  const ordem = (id: string) => familia.pessoas.findIndex((p) => p.id === id);
  const lista = [...quebradas.values()].sort((a, b) => ordem(a.herdeiroId) - ordem(b.herdeiroId));
  return { futuros: familia.pessoas.length, quebradas: lista };
}

const citar = (r: Regra): Citacao => ({ id: r.id, versao: r.versao });

/** A regra de partilha sem plano do país do titular, vigente na data (a que decide a parte de quem sai). */
export function partilhaPadraoDe(familia: Familia, regras: readonly Regra[], data: string): Regra | undefined {
  return regrasVigentes(regras, data).find((r) => r.pais === familia.titular.residencia && r.efeito.tipo === "partilha-padrao");
}

/**
 * Os fatos sem `morto`, seja num futuro (morre junto com o titular) ou num óbito confirmado: ele sai da família, dos tutores, dos representantes e das
 * designações, e a parte dele no plano segue a partilha sem plano do país do titular entre os que ficam.
 * Sem cônjuge, companheiro ou filho vivo para receber, o ensaio desse futuro é impossível.
 */
export function retirarPessoa(familia: Familia, plano: Plano | null, morto: string, partilha: Regra | undefined) {
  const vinculos = familia.vinculos.filter((v) => v.pessoaId !== morto);
  const futuro: Familia = {
    ...familia,
    pessoas: familia.pessoas.filter((p) => p.id !== morto),
    vinculos,
    bens: familia.bens.map((b) => {
      if (b.beneficiarioDesignado !== morto) return b;
      const { beneficiarioDesignado: _, ...semDesignacao } = b;
      return semDesignacao;
    }),
  };
  if (!plano) return { familia: futuro, plano: null };

  const parte = plano.beneficiarios.find((b) => b.pessoaId === morto)?.percentual ?? 0;
  const ficam = new Map(plano.beneficiarios.filter((b) => b.pessoaId !== morto).map((b) => [b.pessoaId, b.percentual]));
  if (parte > 0) {
    if (!partilha || partilha.efeito.tipo !== "partilha-padrao") throw new EnsaioImpossivel("Sem regra de partilha padrão.");
    const partes = partilhar(vinculos, partilha.efeito.fracaoConjuge);
    if (partes.length === 0) throw new EnsaioImpossivel(`A parte de ${morto} fica sem destino.`);
    for (const p of partes) ficam.set(p.pessoaId, (ficam.get(p.pessoaId) ?? 0) + parte * p.fracao);
  }
  return {
    familia: futuro,
    plano: {
      ...plano,
      beneficiarios: [...ficam].map(([pessoaId, percentual]) => ({ pessoaId, percentual })),
      tutores: plano.tutores.filter((t) => t !== morto),
      representantes: plano.representantes.filter((r) => r.herdeiroId !== morto),
    },
  };
}
