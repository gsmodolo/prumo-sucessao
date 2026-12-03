// Como a tela escreve o que o motor calculou. Nenhuma regra aqui: só texto a partir do ensaio.
// O ensaio nunca promete número exato; a formatação também não.
import { type Alerta, type Citacao, type Ensaio, type Faixa, type Familia, type Parcela, type Pessoa, type Plano, type Recebimento, type Vinculo, faixaDeReais, prazoPorExtenso, primeiroNome, reais } from "../dominio";

// Valores, prazos e nomes por extenso vêm do motor, para a Lina escrever igual à tela.
export { faixaDeReais, prazoPorExtenso, primeiroNome, reais };

export function faixaDeMeses({ min, max }: Faixa): string {
  if (min === max) return `cerca de ${min} ${min === 1 ? "mês" : "meses"}`;
  return `${min} a ${max} meses`;
}

export const citacao = (c: Citacao) => `${c.id}, versão ${c.versao}`;

/** Parcelas que chegam no mesmo intervalo de tempo, juntas: um "momento" na linha do tempo. */
export interface Momento {
  prazoMeses: Faixa;
  descricoes: string[];
  valor: number;
  custo: Faixa;
  regras: Citacao[];
}

export function agruparPorPrazo(parcelas: readonly Parcela[]): Momento[] {
  const grupos = new Map<string, Momento>();
  for (const p of parcelas) {
    const chave = `${p.prazoMeses.min}-${p.prazoMeses.max}`;
    const g = grupos.get(chave);
    if (!g) {
      grupos.set(chave, { prazoMeses: p.prazoMeses, descricoes: [p.descricao], valor: p.valor, custo: { ...p.custo }, regras: [...p.regras] });
      continue;
    }
    g.descricoes.push(p.descricao);
    g.valor += p.valor;
    g.custo = { min: g.custo.min + p.custo.min, max: g.custo.max + p.custo.max };
    for (const r of p.regras) if (!g.regras.some((x) => x.id === r.id && x.versao === r.versao)) g.regras.push(r);
  }
  return [...grupos.values()].sort((a, b) => a.prazoMeses.min - b.prazoMeses.min || a.prazoMeses.max - b.prazoMeses.max);
}

/**
 * Onde vai o rótulo de cada faixa da raia, para dois não se sobreporem. Posições em fração da régua; a largura
 * do texto é estimada (~7 px por letra numa régua de ~600 px). Perto do fim, o rótulo fica antes do fim da barra;
 * se ainda colidir com o anterior, desce para baixo dela.
 */
export function lugarDosRotulos(
  faixas: readonly { ini: number; fim: number; texto: string }[],
  larguraPx = 600,
): { abaixo: boolean; antes: boolean }[] {
  const fimAcima = { acima: -Infinity, abaixo: -Infinity };
  return faixas.map(({ ini, fim, texto }) => {
    const antes = fim > 0.62;
    const w = (texto.length * 7) / larguraPx;
    const [de, ate] = antes ? [fim - w, fim] : [ini, ini + w];
    const folga = 8 / larguraPx;
    const abaixo = de < fimAcima.acima + folga && de >= fimAcima.abaixo + folga;
    if (abaixo) fimAcima.abaixo = ate;
    else fimAcima.acima = Math.max(fimAcima.acima, ate);
    return { abaixo, antes };
  });
}

/** O vínculo dito como o assessor diria: "Filha", "Neta, filha de Bruno". Sem gênero no cadastro, a forma é neutra. */
export function vinculoPorExtenso(v: Vinculo | undefined, nomeDe: (id: string) => string, genero?: Pessoa["genero"]): string {
  if (!v) return "Sem vínculo cadastrado";
  const g = (masculino: string, feminino: string, neutro: string) =>
    genero === "feminino" ? feminino : genero === "masculino" ? masculino : neutro;
  switch (v.tipo) {
    case "conjuge":
      return "Cônjuge";
    case "companheiro":
      return `${g("Companheiro", "Companheira", "União estável")}, ${v.comEscritura ? "com" : "sem"} escritura`;
    case "filho":
      return g("Filho", "Filha", "Filho(a)");
    case "neto":
      return `${g("Neto", "Neta", "Neto(a)")}, ${g("filho", "filha", "filho(a)")} de ${primeiroNome(nomeDe(v.filhoDe))}`;
    case "outro":
      return "Outro vínculo";
  }
}

export function idadeEm(nascimento: string, data: string): number {
  const anos = Number(data.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return data.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

/** A idade na placa da árvore; sem data que sirva (família ainda por completar), diz que falta conferir. */
export function idadePorExtenso(nascimento: string, data: string): string {
  const idade = /^\d{4}-\d{2}-\d{2}$/.test(nascimento) ? idadeEm(nascimento, data) : Number.NaN;
  if (!(idade >= 0 && idade <= 120)) return "idade a conferir";
  return `${idade} ${idade === 1 ? "ano" : "anos"}`;
}

export function dataPorExtenso(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** O nome de quem está na família, titular incluído. */
export function nomeNaFamilia(familia: Familia, id: string): string {
  if (id === familia.titular.id) return familia.titular.nome;
  // Quem saiu da família (óbito confirmado) ainda aparece no vínculo de outros: o id, com maiúscula.
  return familia.pessoas.find((p) => p.id === id)?.nome ?? id.charAt(0).toUpperCase() + id.slice(1);
}

/** Nomes ditos como se fala: "Helena, Ana e Sofia". */
export function juntar(nomes: readonly string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

/**
 * Quando chega a última parte de um herdeiro: a faixa das parcelas que terminam por último. É a última faixa da
 * régua do ensaio ("18 a 36 meses"), e não o intervalo do primeiro ao último bem ("1 a 36 meses").
 */
export function prazoDaUltimaParte(r: Recebimento): Faixa {
  const ultimas = r.parcelas.filter((p) => p.prazoMeses.max === r.prazoMeses.max);
  if (ultimas.length === 0) return r.prazoMeses;
  return { min: Math.min(...ultimas.map((p) => p.prazoMeses.min)), max: r.prazoMeses.max };
}

/** O prazo em que o último herdeiro termina de receber: onde cai o fio de prumo. */
export const ultimoMes = (ensaio: Ensaio) => Math.max(0, ...ensaio.recebimentos.map((r) => r.prazoMeses.max));

/**
 * O começo da frase do prazo final do cenário. Com alguém recebendo com atraso, diz que o prazo já o conta:
 * "Todos recebem em até 3 anos" sozinho soava como "ninguém atrasa" ao lado de "Helena recebe com atraso".
 */
export const inicioDoPrazoFinal = (ensaio: Ensaio) =>
  ensaio.alertas.some((a) => a.gravidade === "alta") ? "Com o atraso, todos recebem em até" : "Todos recebem em até";

/** O rótulo do fio de prumo na régua: a mesma ideia do cartão, curta para caber no celular. */
export const rotuloDoPrumo = (ensaio: Ensaio) =>
  ensaio.alertas.some((a) => a.gravidade === "alta") ? "Com o atraso, até" : "Todos recebem em até";

export const custoTotal = (ensaio: Ensaio): Faixa =>
  ensaio.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });

/**
 * A resposta à pergunta da tela ("e se fosse hoje?"): quanto chega, a quantas pessoas e em quanto tempo,
 * e depois quem pede atenção e por quê. O custo fica no cartão do cenário. Só lê o ensaio; não julga nem recomenda.
 */
export function veredito(ensaio: Ensaio, familia: Familia): { resumo: string; atencao: string; dados: string[] } {
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const n = ensaio.recebimentos.length;
  const pessoas = `${n} ${n === 1 ? "pessoa" : "pessoas"}`;
  const prazo = prazoPorExtenso(ultimoMes(ensaio));
  const resumo =
    `Se ${primeiroNome(familia.titular.nome)} faltasse hoje, ${reais(total)} ${reais(total).endsWith("milhão") ? "chegaria" : "chegariam"} ` +
    `a ${pessoas} em até ${prazo}.`;

  const nomes = (filtro: (a: Alerta) => boolean) => [
    ...new Set(ensaio.alertas.filter(filtro).map((a) => primeiroNome(nomeNaFamilia(familia, a.herdeiroId)))),
  ];
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const fora = familia.pessoas.filter((p) => !recebem.has(p.id)).map((p) => primeiroNome(p.nome));
  const atrasam = nomes((a) => a.gravidade === "alta");
  const soUmTutor = nomes((a) => a.gravidade === "media" && a.tipo === "tutor-reserva-ausente").filter((x) => !atrasam.includes(x));
  const risco = nomes((a) => a.gravidade === "media" && a.tipo !== "tutor-reserva-ausente").filter((x) => !atrasam.includes(x) && !soUmTutor.includes(x));
  const verbo = (lista: string[], um: string, varios: string) => `${juntar(lista)} ${lista.length === 1 ? um : varios}`;

  const partes: string[] = [];
  if (atrasam.length) partes.push(verbo(atrasam, "recebe com atraso", "recebem com atraso"));
  if (soUmTutor.length) partes.push(verbo(soUmTutor, "tem um só tutor", "têm um só tutor"));
  if (risco.length) partes.push(verbo(risco, "fica em risco", "ficam em risco"));
  if (fora.length) partes.push(verbo(fora, "não recebe", "não recebem") + (ensaio.modo === "sem-plano" ? " sem plano" : ""));
  const atencao = partes.length ? `${emFrase(partes)}.` : "Nenhuma pendência. Todos recebem no prazo.";
  return { resumo, atencao, dados: [reais(total), pessoas, prazo] };
}

/** Partes de uma frase: duas com ", e"; três ou mais com vírgulas e "e" no fim. */
const emFrase = (partes: readonly string[]) => (partes.length === 2 ? `${partes[0]}, e ${partes[1]}` : juntar(partes));

/**
 * O que muda do cenário que está na tela para o outro: custo, prazo final (só se mudar) e quem entra ou sai.
 * É a diferença que o plano faz, dita sem julgamento.
 */
export function comparar(atual: Ensaio, outro: Ensaio, familia: Familia): string {
  const condicao = outro.modo === "sem-plano" ? "Sem plano" : "Com o plano";
  const a = custoTotal(atual);
  const b = custoTotal(outro);
  const d = [b.min - a.min, b.max - a.max].sort((x, y) => x - y) as [number, number];
  const custo =
    d[0] >= 0 && d[1] > 0
      ? `custaria de ${faixaDeReais({ min: d[0], max: d[1] })} a mais`
      : d[1] <= 0 && d[0] < 0
        ? `custaria de ${faixaDeReais({ min: -d[1], max: -d[0] })} a menos`
        : "custaria quase o mesmo";
  const meses = ultimoMes(outro) - ultimoMes(atual);

  const ids = (e: Ensaio) => new Set(e.recebimentos.map((r) => r.herdeiroId));
  const [emA, emB] = [ids(atual), ids(outro)];
  const nome = (id: string) => primeiroNome(nomeNaFamilia(familia, id));
  const saem = [...emA].filter((id) => !emB.has(id)).map(nome);
  const entram = [...emB].filter((id) => !emA.has(id)).map(nome);
  const partes = [custo];
  if (meses !== 0) partes.push(`todos receberiam ${prazoPorExtenso(Math.abs(meses))} ${meses > 0 ? "depois" : "antes"}`);
  if (saem.length) partes.push(`${juntar(saem)} não ${saem.length === 1 ? "receberia" : "receberiam"} nada`);
  if (entram.length) partes.push(`${juntar(entram)} ${entram.length === 1 ? "passaria" : "passariam"} a receber`);
  return `${condicao}, ${emFrase(partes)}.`;
}

/**
 * Depois de uma separação confirmada, o que o cônjuge ou companheiro do titular ainda recebe pelo plano e pelos bens
 * que vão direto. Nada disso muda sozinho: muda quando alguém muda. `null` se a separação não é do titular.
 */
export function aindaRecebeDepoisDaSeparacao(familia: Familia, plano: Plano, pessoaId: string): string | null {
  const par = familia.vinculos.find((v) => v.tipo === "conjuge" || v.tipo === "companheiro")?.pessoaId;
  if (!par || (pessoaId !== par && pessoaId !== familia.titular.id)) return null;
  const nome = primeiroNome(nomeNaFamilia(familia, par));
  const percentual = plano.beneficiarios.find((b) => b.pessoaId === par)?.percentual ?? 0;
  const diretos = familia.bens.filter((b) => b.beneficiarioDesignado === par).map((b) => `a ${b.descricao.charAt(0).toLowerCase()}${b.descricao.slice(1)}`);
  const doPlano = percentual > 0 ? `${nome} continua com ${percentual}% no plano` : "";
  const direto = diretos.length > 0 ? `${juntar(diretos)} ainda ${diretos.length === 1 ? "vai" : "vão"} direto para ${nome}` : "";
  const fatos = [doPlano, direto].filter(Boolean).join(", e ");
  if (!fatos) return null;
  return `${fatos.charAt(0).toUpperCase()}${fatos.slice(1)}. A simulação ainda conta com isso.`;
}
