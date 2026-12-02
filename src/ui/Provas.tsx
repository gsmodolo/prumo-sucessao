// Aba "Provas": os mesmos testes de propriedade do CI, rodando no navegador de quem avalia.
// Cada traço da régua é uma família inventada; a tela só conta o que os oráculos de src/provas/ disseram.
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
    `${numero(resumo.casos)} de ${numero(total)} famílias conferidas. ${numero(resumo.executados)} chegaram ao pagamento, ` +
    `${numero(parados)} pararam antes e ${numero(falhas)} falharam numa garantia.`;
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
        <span>Cada traço é uma família inventada.</span>
        <span>
          <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
            <path className="tapete__traco tapete__traco--executado" d="M3 16V2" />
          </svg>
          Alto: chegou ao pagamento.
        </span>
        <span>
          <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
            <path className="tapete__traco tapete__traco--parado" d="M3 16V10" />
          </svg>
          Baixo: parou antes, revogado, negado ou incompleto.
        </span>
        {falhas > 0 && (
          <span className="tapete__legenda-falha">
            <svg width="6" height="16" viewBox="0 0 6 16" aria-hidden="true">
              <path className="tapete__traco tapete__traco--falha" d="M3 16V0" />
            </svg>
            Vermelho: falhou numa garantia.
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
        <h2>Provas do cartório</h2>
        <p className="secao__nota">Os testes automáticos do repositório, rodando no seu navegador</p>
      </div>

      <p className="veredito__resumo provas__frase">{comDados(frase.resumo, frase.dados)}</p>
      <p className="so-leitor" aria-live="polite">
        {terminou ? frase.resumo : ""}
      </p>

      <Regua resumo={atual} total={total} />

      <div className="provas__acoes">
        <button type="button" className="botao botao--principal" onClick={() => void rodar()} disabled={rodando}>
          {rodando ? "Conferindo…" : `Rodar outras ${numero(total)} famílias`}
        </button>
        {resumo && <p className="secao__nota num">Semente {resumo.semente}</p>}
      </div>

      <section className="pendencias" aria-labelledby="provas-garantias">
        <div className="secao__topo">
          <h2 id="provas-garantias">Garantias</h2>
          <p className="secao__nota">Conferidas em cada família</p>
        </div>
        <ul className="pendencias__lista">
          {garantias(atual).map((g) => {
            const falhas = atual.falhas[g.invariante];
            return (
              <li key={g.invariante} className="pendencia provas__garantia">
                {!terminou ? (
                  <span className="estado provas__conferindo">Conferindo</span>
                ) : falhas === 0 ? (
                  <span className="estado estado--ok">
                    <IconeOk /> Mantida
                  </span>
                ) : (
                  <span className="estado estado--alta">
                    <IconeAtencao /> Falhou em {numero(falhas)}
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
          {garantias(atual).find((g) => g.invariante === atual.primeiraFalha!.invariante)?.titulo} falhou. {atual.primeiraFalha.motivo}. Para
          reproduzir, rode os testes com a semente {atual.semente}.
        </p>
      )}

      {exemplo.length > 0 && (
        <section className="provas__exemplo" aria-labelledby="provas-exemplo">
          <div className="secao__topo">
            <h2 id="provas-exemplo">Uma família desta rodada</h2>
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
      <p className="laudo">Isto não prova que a regra está certa. Quem escreve e aprova a regra é uma pessoa.</p>
      <p className="laudo">Famílias, pessoas e regras desta rodada são FICTÍCIAS.</p>
      <details className="recolhido laudo provas__tecnico">
        <summary>Detalhe técnico</summary>
        <p>
          A mesma semente gera as mesmas famílias. No CI, cada garantia roda {numero(total)} famílias a cada envio, além das propriedades
          da família Rivera. O teste está em <code>src/provas/provas.test.ts</code>. As garantias são as invariantes 6, 4 e 13 de{" "}
          <code>docs/dominio.md</code>.
        </p>
      </details>
    </div>
  );
}
