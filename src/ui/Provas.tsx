// Aba "Testes" (id "provas"): os mesmos testes de propriedade do CI, rodando no navegador de quem avalia.
// Cada traço da régua é um inventário inventado; a tela só conta o que os oráculos de src/provas/ disseram.
// Carregada sob demanda (o fast-check só baixa quando a aba abre).
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CASOS_NO_CI, type Marca, type Resumo, resumoVazio, rodarProvas } from "../provas";
import { comDados } from "./Ensaio";
import { descreverExemplo, fraseDasProvas, garantias, numero } from "./formatoProvas";
import { IconeAtencao, IconeOk } from "./Icones";
import "./provas.css";

const PASSO = 5;
const ESTREITA = "(max-width: 640px)";

/** 200 traços por linha na tela larga; 100 no celular, para cada traço ainda se ver. */
function usePorLinha(): number {
  const estreita = useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(ESTREITA);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(ESTREITA).matches,
  );
  return estreita ? 100 : 200;
}
const ALTURA_LINHA = 34;
const ALTURA: Record<Marca, number> = { executado: 22, parado: 9, falha: 26 };

/** Um caminho por tipo de traço: 1000 traços em 3 elementos. */
function tracos(marcas: readonly Marca[], porLinha: number): Record<Marca, string> {
  const d: Record<Marca, string[]> = { executado: [], parado: [], falha: [] };
  marcas.forEach((m, i) => {
    const x = (i % porLinha) * PASSO + PASSO / 2;
    const base = Math.floor(i / porLinha) * ALTURA_LINHA + 30;
    d[m].push(`M${x} ${base}V${base - ALTURA[m]}`);
  });
  return { executado: d.executado.join(""), parado: d.parado.join(""), falha: d.falha.join("") };
}

function Regua({ resumo, total }: { resumo: Resumo; total: number }) {
  const porLinha = usePorLinha();
  const linhas = Math.ceil(total / porLinha);
  const t = tracos(resumo.marcas, porLinha);
  const parados = resumo.marcas.filter((m) => m === "parado").length;
  const falhas = resumo.marcas.filter((m) => m === "falha").length;
  const rotulo =
    `${numero(resumo.casos)} de ${numero(total)} inventários testados. ${numero(resumo.executados)} terminaram pagos, ` +
    `${numero(parados)} pararam antes e ${numero(falhas)} tiveram pagamento errado.`;
  return (
    <figure className="tapete">
      <svg className="tapete__regua" viewBox={`0 0 ${porLinha * PASSO} ${linhas * ALTURA_LINHA}`} role="img" aria-label={rotulo}>
        {Array.from({ length: linhas }, (_, k) => (
          <line key={k} className="tapete__base" x1="0" x2={porLinha * PASSO} y1={k * ALTURA_LINHA + 30.6} y2={k * ALTURA_LINHA + 30.6} />
        ))}
        <path className="tapete__traco tapete__traco--parado" d={t.parado} />
        <path className="tapete__traco tapete__traco--executado" d={t.executado} />
        <path className="tapete__traco tapete__traco--falha" d={t.falha} />
      </svg>
      <figcaption className="tapete__legenda">
        <span>Cada traço é um inventário.</span>
        <span>
          <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
            <path className="tapete__traco tapete__traco--executado" d="M3 16V2" />
          </svg>
          Alto: terminou pago.
        </span>
        <span>
          <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
            <path className="tapete__traco tapete__traco--parado" d="M3 16V10" />
          </svg>
          Baixo: parou antes do pagamento.
        </span>
        {falhas > 0 && (
          <span className="tapete__legenda-falha">
            <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
              <path className="tapete__traco tapete__traco--falha" d="M3 16V0" />
            </svg>
            Vermelho: pagamento errado.
          </span>
        )}
      </figcaption>
    </figure>
  );
}

const novaSemente = () => 100_000 + Math.floor(Math.random() * 900_000);

export default function Provas({ ativo }: { ativo: boolean }) {
  const total = CASOS_NO_CI;
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [rodando, setRodando] = useState(false);
  // O StrictMode desmonta e remonta em desenvolvimento: o ref volta a true a cada montagem.
  const montado = useRef(true);
  const iniciou = useRef(false);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const rodar = useCallback(async () => {
    const semente = novaSemente();
    setRodando(true);
    setResumo(resumoVazio(semente));
    await rodarProvas(total, semente, (r) => montado.current && setResumo(r));
    if (montado.current) setRodando(false);
  }, [total]);

  // A primeira rodada começa quando a aba abre: é o que o avaliador veio ver.
  useEffect(() => {
    if (!ativo || iniciou.current) return;
    iniciou.current = true;
    void rodar();
  }, [ativo, rodar]);

  const atual = resumo ?? resumoVazio(0);
  const terminou = !rodando && resumo !== null && resumo.casos === total;
  const frase = fraseDasProvas(atual, total);
  const exemplo = terminou ? descreverExemplo(atual) : [];

  return (
    <div className="provas">
      <div className="secao__topo">
        <h2>Teste do cartório</h2>
        <p className="secao__nota">O mesmo teste que roda a cada mudança no código, aqui no seu navegador</p>
      </div>
      <p className="provas__intro">
        O computador inventa {numero(total)} inventários e passa cada um pelo cartório desta demonstração. No meio, põe o que dá errado
        na vida real: certidão falsa, pedido de pagamento repetido, contestação, pessoa sem permissão, regra que muda depois do óbito.
      </p>

      <p className="veredito__resumo provas__frase">{comDados(frase.resumo, frase.dados)}</p>
      {frase.detalhe && <p className="provas__detalhe">{frase.detalhe}</p>}
      <p className="so-leitor" aria-live="polite">
        {terminou ? `${frase.resumo} ${frase.detalhe}` : ""}
      </p>

      <Regua resumo={atual} total={total} />

      <div className="provas__acoes">
        <button type="button" className="botao botao--principal" onClick={() => void rodar()} disabled={rodando}>
          {rodando ? "Testando…" : `Testar outros ${numero(total)}`}
        </button>
        {resumo && <p className="secao__nota num">Sorteio {resumo.semente}</p>}
      </div>

      <section className="pendencias" aria-labelledby="provas-garantias">
        <div className="secao__topo">
          <h2 id="provas-garantias">O que nunca pode acontecer</h2>
          <p className="secao__nota">Conferido em cada inventário</p>
        </div>
        <ul className="pendencias__lista">
          {garantias(atual).map((g) => {
            const falhas = atual.falhas[g.invariante];
            return (
              <li key={g.invariante} className="pendencia provas__garantia">
                {!terminou ? (
                  <span className="estado provas__conferindo">Testando</span>
                ) : falhas === 0 ? (
                  <span className="estado estado--ok">
                    <IconeOk /> Nunca aconteceu
                  </span>
                ) : (
                  <span className="estado estado--alta">
                    <IconeAtencao /> Aconteceu em {numero(falhas)}
                  </span>
                )}
                <div className="pendencia__corpo">
                  <h3>{g.titulo}</h3>
                  <p>{g.explicacao}</p>
                  {terminou && <p className="provas__medida">{g.medida}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {terminou && atual.primeiraFalha && (
        <p className="erro" role="alert">
          {garantias(atual).find((g) => g.invariante === atual.primeiraFalha!.invariante)?.titulo} aconteceu: {atual.primeiraFalha.motivo}. Para
          repetir, rode os testes com o sorteio {atual.semente}.
        </p>
      )}

      {exemplo.length > 0 && (
        <section className="provas__exemplo" aria-labelledby="provas-exemplo">
          <div className="secao__topo">
            <h2 id="provas-exemplo">Um dos inventários testados</h2>
          </div>
          <dl className="provas__dados">
            {exemplo.map((l) => (
              <div key={l.rotulo}>
                <dt>{l.rotulo}</dt>
                <dd>{l.valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <p className="laudo">O teste mostra que o cartório cumpre as regras à risca. Decidir se uma regra é justa continua com as pessoas.</p>
      <p className="laudo">Inventários, pessoas e regras deste teste são FICTÍCIOS.</p>
      <details className="recolhido laudo provas__tecnico">
        <summary>Detalhe técnico</summary>
        <p>
          É um teste de propriedade (fast-check). O mesmo sorteio (semente) gera os mesmos inventários. No CI, cada checagem roda{" "}
          {numero(total)} inventários a cada envio, além das propriedades da família Rivera. Quem confere não usa o código do cartório:
          lê as regras direto do arquivo JSON. O teste está em <code>src/provas/provas.test.ts</code>, e as três checagens são as
          invariantes 6, 4 e 13 de <code>docs/dominio.md</code>.
        </p>
      </details>
    </div>
  );
}
