// Fronteira com a LLM: o extrator de suspeitas. Tenta a rota do servidor (a chave fica lá, nunca no
// navegador); sem rota configurada, com falha, demora ou resposta fora do contrato, usa a reserva:
// a leitura por palavras abaixo, sem rede. A tela avisa "modo demonstração" quando a origem é a reserva.
// Nos dois casos o motor confere cada sugestão (`receberSinal`) antes de ela virar suspeita.
import { type ExtratorDeSuspeitas, type Familia, type SuspeitaExtraida, type TipoDeEvento, validarSuspeitasExtraidas } from "../dominio";

const semAcento = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Palavras que indicam cada evento, sem acento. A separação vem antes da união ("separou do marido"). */
const PISTAS: [TipoDeEvento, RegExp][] = [
  ["obito", /\b(faleceu|falecimento|morreu|obito)\b/],
  ["separacao", /\b(separ\w*|divorci\w*|divorcio)\b/],
  ["uniao", /\b(casou|casar|casamento|casaram|uniao estavel|noiv\w*|juntaram)\b/],
  ["nascimento", /\b(nasceu|nascer|nascimento|gravida|gravidez|bebe)\b/],
  ["mudanca-de-pais", /\b(morar|mudar|muda|mudou|mudando|mudanca|emigr\w*)\b/],
];

/**
 * A reserva: lê frase por frase, procura o primeiro nome de alguém da família e uma pista de evento.
 * O trecho é um pedaço contínuo da frase, então sempre está no texto. Na mudança, o país vem de "país X".
 */
export function extrairPorPalavras(texto: string, familia: Familia): SuspeitaExtraida[] {
  const pessoas = [familia.titular, ...familia.pessoas].map((p) => ({ id: p.id, primeiro: semAcento(p.nome.split(" ")[0]!) }));
  const achadas: SuspeitaExtraida[] = [];
  for (const frase of texto.split(/[.!?;\n]+/)) {
    const trecho = frase.trim();
    if (trecho === "") continue;
    const limpa = semAcento(trecho);
    const pista = PISTAS.find(([, re]) => re.test(limpa));
    if (!pista) continue;
    const posPista = limpa.search(pista[1]);
    const citadas = pessoas
      .map((p) => ({ ...p, pos: limpa.search(new RegExp(`\\b${p.primeiro.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`)) }))
      .filter((p) => p.pos >= 0);
    // Quem vem antes da pista é o sujeito ("a Ana vai morar"); sem ninguém antes, o primeiro citado.
    const antes = citadas.filter((p) => p.pos < posPista).sort((a, b) => b.pos - a.pos)[0];
    const pessoa = antes ?? citadas.sort((a, b) => a.pos - b.pos)[0];
    if (!pessoa) continue;
    const [tipo] = pista;
    const doPais = tipo === "mudanca-de-pais" ? /\bpa[ií]s ([A-Z])\b/.exec(trecho) : null;
    const pais = doPais?.[1];
    // O trecho vai até a primeira vírgula depois da pessoa, da pista e do país: o resto da frase é contexto.
    const fim = Math.max(pessoa.pos + pessoa.primeiro.length, posPista + 1, doPais ? doPais.index + doPais[0].length : 0);
    const virgula = trecho.indexOf(",", fim);
    const recorte = (virgula < 0 ? trecho : trecho.slice(0, virgula)).trim();
    achadas.push({ tipo, pessoaId: pessoa.id, ...(pais ? { pais } : {}), trecho: recorte });
  }
  return achadas;
}

export interface OpcoesDoExtrator {
  /** A função de busca da rede; `null` desliga a rede (reserva sempre). */
  buscar: typeof fetch | null;
  /** Rota do servidor que fala com a LLM. */
  rota?: string;
  tempoLimiteMs?: number;
}

export function criarExtrator({ buscar, rota = "/api/suspeitas", tempoLimiteMs = 8000 }: OpcoesDoExtrator): ExtratorDeSuspeitas {
  return async (texto, familia) => {
    const reserva = () => ({ origem: "reserva" as const, extraidas: extrairPorPalavras(texto, familia) });
    if (!buscar) return reserva();
    const pessoas = [familia.titular, ...familia.pessoas].map((p) => ({ id: p.id, nome: p.nome, residencia: p.residencia }));
    const controle = new AbortController();
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<null>((resolver) => {
      relogio = setTimeout(() => {
        controle.abort();
        resolver(null);
      }, tempoLimiteMs);
    });
    try {
      const pedido = buscar(rota, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto, pessoas }),
        signal: controle.signal,
      }).then(async (r) => (r.ok ? ((await r.json()) as unknown) : null));
      const json = await Promise.race([pedido, limite]);
      const lido = validarSuspeitasExtraidas(json);
      return lido.ok ? { origem: "llm" as const, extraidas: lido.extraidas } : reserva();
    } catch {
      return reserva();
    } finally {
      clearTimeout(relogio);
    }
  };
}
