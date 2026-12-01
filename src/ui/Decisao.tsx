// Decisão e saída do caso sucessório (família Rivera, FICTÍCIA): o parecer por país e a saída de cada parte.
// A tela não decide nem calcula: o parecer, a penalidade e a distribuição vêm do motor, pela mesma conta
// que a execução usa. As alavancas tracejadas simulam o analista e Operações.
import { type ReactNode, useId } from "react";
import {
  type Caso,
  type Citacao,
  type Decisao as TipoDecisao,
  type Ensaio,
  type Familia,
  type Plano,
  type Regra,
  type Saida,
  EnsaioImpossivel,
  calcularSaidas,
  ensaiar,
  parecerVigente,
} from "../dominio";
import { emitirParecerDemo, escolherSaida, executar, executarSaidaDemo, nomeNoCaso } from "./casoDemo";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { dataPorExtenso } from "./formato";
import { NOME_DA_DECISAO, dinheiro, justificativaDoParecer } from "./formatoCartorio";
import "./decisao.css";

const nomeDe = nomeNoCaso;
const chave = (c: Citacao) => `${c.id}@${c.versao}`;

function distribuicaoDoCaso(familia: Familia, plano: Plano, regras: Regra[], caso: Caso): Ensaio | null {
  try {
    return ensaiar(familia, plano, regras, caso.abertoEm);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return null;
    throw erro;
  }
}

/** As regras do país que o ensaio do caso aplicou (e a regra de verificação, no país do titular). */
function regrasDoPais(caso: Caso, ensaio: Ensaio | null, regras: Regra[], pais: string): Regra[] {
  const citadas = [caso.regra, ...(ensaio?.recebimentos.flatMap((r) => r.regras) ?? []), ...(ensaio?.alertas.map((a) => a.regra) ?? [])];
  const unicas = new Map<string, Regra>();
  for (const c of citadas) {
    const r = regras.find((x) => x.id === c.id && x.versao === c.versao);
    if (r && r.pais === pais) unicas.set(chave(c), r);
  }
  return [...unicas.values()].sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
}

const ESTADO_DO_PARECER: Record<TipoDecisao | "falta", { classe: string; icone: ReactNode; rotulo: string }> = {
  falta: { classe: "estado--media", icone: <IconeRisco />, rotulo: "Falta parecer" },
  aprova: { classe: "estado--ok", icone: <IconeOk />, rotulo: NOME_DA_DECISAO.aprova },
  "pede-documentos": { classe: "estado--media", icone: <IconeRisco />, rotulo: NOME_DA_DECISAO["pede-documentos"] },
  nega: { classe: "estado--alta", icone: <IconeAtencao />, rotulo: NOME_DA_DECISAO.nega },
};

export function DecisaoDoCaso({
  caso,
  familia,
  plano,
  regras,
  escolhas,
}: {
  caso: Caso;
  familia: Familia;
  plano: Plano;
  regras: Regra[];
  escolhas: { herdeiroId: string; bemId: string; tipo: "portabilidade" | "resgate" }[];
}) {
  const ensaio = distribuicaoDoCaso(familia, plano, regras, caso);
  return (
    <>
      <section className="caso__secao" aria-labelledby="caso-parecer">
        <div className="secao__topo">
          <h2 id="caso-parecer">Parecer por país</h2>
          <p className="secao__nota">Pelas regras vigentes em {dataPorExtenso(caso.abertoEm)}, data do óbito</p>
        </div>
        <div className="pareceres">
          {caso.jurisdicoes.map((pais) => (
            <ParecerDoPais key={pais} caso={caso} pais={pais} regras={regras} citaveis={regrasDoPais(caso, ensaio, regras, pais)} familia={familia} />
          ))}
        </div>
      </section>
      {caso.estado !== "negado" && ensaio && <SaidaDoCaso caso={caso} familia={familia} plano={plano} regras={regras} ensaio={ensaio} escolhas={escolhas} />}
    </>
  );
}

function ParecerDoPais({ caso, pais, regras, citaveis, familia }: { caso: Caso; pais: string; regras: Regra[]; citaveis: Regra[]; familia: Familia }) {
  const parecer = parecerVigente(caso, pais);
  const estado = ESTADO_DO_PARECER[parecer?.decisao ?? "falta"];
  const aberto = caso.estado === "em-decisao" && parecer?.decisao !== "aprova";
  const citadas = (parecer?.regras ?? []).map((c) => regras.find((r) => r.id === c.id && r.versao === c.versao)!).filter(Boolean);
  // O documento que uma regra do país pede (ex.: a procuração da B-3), para o analista poder pedi-lo.
  const comDocumento = regras.find((r) => r.pais === pais && "documento" in r.efeito && citaveis.some((c) => c.id === r.id)) ??
    regras.find((r) => r.pais === pais && r.efeito.tipo === "exige-representante-local");
  const documento = comDocumento && "documento" in comDocumento.efeito ? comDocumento.efeito.documento : null;
  const pedido = documento !== null && caso.documentosPedidos.includes(documento);
  const recebido = documento !== null && caso.documentosRecebidos.includes(documento);
  // Quem manda o documento: o herdeiro que mora no país; sem ele, quem pediu a abertura.
  const quemEnvia = familia.pessoas.find((p) => p.residencia === pais && caso.herdeiros.includes(p.id))?.id ?? caso.solicitanteId;
  const ids = juntarIds(citaveis);

  return (
    <article className="parecer" aria-labelledby={`parecer-${pais}`}>
      <div className="parecer__topo">
        <h3 id={`parecer-${pais}`}>País {pais}</h3>
        <span className={`estado ${estado.classe}`}>
          {estado.icone}
          {estado.rotulo}
        </span>
      </div>
      {parecer ? (
        <>
          <p className="parecer__texto">{parecer.justificativa}</p>
          <ul className="parecer__regras" aria-label="Regras citadas">
            {citadas.map((r) => (
              <li key={chave(r)}>
                <span className="regra-id">§ {r.id}</span> {r.titulo}, versão {r.versao}
                {r.ficticia ? ", FICTÍCIA" : ""}
              </li>
            ))}
          </ul>
          <p className="parecer__assinatura">
            {nomeDe(parecer.por)}, {dataPorExtenso(parecer.data)}
          </p>
        </>
      ) : (
        <p className="parecer__texto parecer__texto--vazio">
          {caso.estado === "em-decisao"
            ? `O analista decide pelas regras que o caso aplica no país ${pais}: ${ids}.`
            : "Sem parecer."}
        </p>
      )}
      {aberto && (
        <div className="alavancas">
          {pedido ? (
            <button type="button" className="alavanca" onClick={() => executar({ tipo: "enviar-documento", documento: documento!, por: quemEnvia, data: "" })}>
              Simular: {nomeDe(quemEnvia)} envia o documento pedido
            </button>
          ) : (
            <button
              type="button"
              className="alavanca alavanca--forte"
              onClick={() =>
                emitirParecerDemo({ pais, decisao: "aprova", regras: citaveis.map(citar), justificativa: justificativaDoParecer(pais, "aprova", citaveis) })
              }
            >
              Simular: o analista aprova ({ids})
            </button>
          )}
          {documento && !pedido && !recebido && comDocumento && (
            <button
              type="button"
              className="alavanca"
              onClick={() =>
                emitirParecerDemo({
                  pais,
                  decisao: "pede-documentos",
                  regras: [citar(comDocumento)],
                  documentos: [documento],
                  justificativa: justificativaDoParecer(pais, "pede-documentos", [comDocumento], [documento]),
                })
              }
            >
              Simular: o analista pede a {documento.split(" ")[0]!.toLowerCase()} ({comDocumento.id})
            </button>
          )}
          <button
            type="button"
            className="alavanca"
            onClick={() => emitirParecerDemo({ pais, decisao: "nega", regras: citaveis.map(citar), justificativa: justificativaDoParecer(pais, "nega", citaveis) })}
          >
            Simular: o analista nega
          </button>
          <button
            type="button"
            className="alavanca"
            onClick={() => emitirParecerDemo({ pais, decisao: "aprova", regras: [{ id: `${pais}-99`, versao: 1 }], justificativa: "Aprovo." })}
          >
            Simular: aprovar citando uma regra que não existe
          </button>
        </div>
      )}
    </article>
  );
}

const citar = (r: Regra): Citacao => ({ id: r.id, versao: r.versao });
const juntarIds = (rs: Regra[]) => {
  const ids = rs.map((r) => r.id);
  return ids.length <= 1 ? (ids[0] ?? "") : `${ids.slice(0, -1).join(", ")} e ${ids.at(-1)}`;
};

function SaidaDoCaso({
  caso,
  familia,
  plano,
  regras,
  ensaio,
  escolhas,
}: {
  caso: Caso;
  familia: Familia;
  plano: Plano;
  regras: Regra[];
  ensaio: Ensaio;
  escolhas: { herdeiroId: string; bemId: string; tipo: "portabilidade" | "resgate" }[];
}) {
  const executado = caso.execucao;
  const previa = calcularSaidas(ensaio, familia, regras, escolhas);
  const saidas: Saida[] = executado ? executado.saidas : previa.ok ? previa.saidas : [];
  const podeResgatar = (s: Saida) => calcularSaidas(ensaio, familia, regras, [{ herdeiroId: s.herdeiroId, bemId: s.bemId, tipo: "resgate" }]).ok;
  const bem = (id: string) => familia.bens.find((b) => b.id === id)!;
  const soma = (f: (s: Saida) => number) => Math.round(saidas.reduce((t, s) => t + Math.round(f(s) * 100), 0)) / 100;
  const total = { posicao: soma((s) => s.posicao), penalidade: soma((s) => s.penalidade), liquido: soma((s) => s.liquido) };
  const resgates = saidas.filter((s) => s.tipo === "resgate");
  const igualAoEnsaio = executado ? JSON.stringify(executado.distribuicao) === JSON.stringify(ensaiar(familia, plano, regras, caso.abertoEm)) : null;
  const podeExecutar = caso.estado === "em-decisao";

  return (
    <section className="caso__secao" aria-labelledby="caso-saida">
      <div className="secao__topo">
        <h2 id="caso-saida">Saída</h2>
        <p className="secao__nota">
          {executado
            ? `Executada em ${dataPorExtenso(executado.data)} por ${nomeDe(executado.por)}`
            : "Portabilidade mantém a posição sem custo; resgate paga a penalidade da regra do país do bem"}
        </p>
      </div>

      {igualAoEnsaio !== null && (
        <p className={`saida__prova${igualAoEnsaio ? "" : " saida__prova--difere"}`}>
          {igualAoEnsaio ? <IconeOk /> : <IconeAtencao />}
          {igualAoEnsaio
            ? `Ensaio = execução: a distribuição executada é a mesma do ensaio do plano versão ${caso.planoVersao} na data do óbito, parcela por parcela.`
            : "A distribuição executada difere do ensaio."}
        </p>
      )}

      <div className="rolavel">
        <table className="tabela saida">
          <caption className="so-leitor">Saída de cada parte, por herdeiro e bem</caption>
          <thead>
            <tr>
              <th scope="col">Herdeiro</th>
              <th scope="col">Bem</th>
              <th scope="col" className="num">
                Posição
              </th>
              <th scope="col">Saída</th>
              <th scope="col" className="num">
                Penalidade
              </th>
              <th scope="col" className="num">
                Recebe
              </th>
            </tr>
          </thead>
          <tbody>
            {saidas.map((s, i) => {
              const primeiro = i === 0 || saidas[i - 1]!.herdeiroId !== s.herdeiroId;
              return (
                <tr key={`${s.herdeiroId}-${s.bemId}`} className={primeiro ? "saida__grupo" : undefined}>
                  <th scope="row">{primeiro ? nomeDe(s.herdeiroId) : <span className="so-leitor">{nomeDe(s.herdeiroId)}</span>}</th>
                  <td>{bem(s.bemId).descricao}</td>
                  <td className="num">{dinheiro(s.posicao)}</td>
                  <td>
                    {executado || !podeExecutar ? (
                      s.tipo === "resgate" ? "Resgate" : "Portabilidade"
                    ) : podeResgatar(s) ? (
                      <Escolha saida={s} rotulo={`${nomeDe(s.herdeiroId)}, ${bem(s.bemId).descricao.toLowerCase()}`} />
                    ) : (
                      <span className="saida__so">
                        Portabilidade<span className="saida__motivo">sem regra de resgate em {s.pais}</span>
                      </span>
                    )}
                  </td>
                  <td className="num">
                    {s.tipo === "resgate" ? (
                      <>
                        {dinheiro(s.penalidade)}
                        <span className="saida__motivo">
                          {String(s.percentual).replace(".", ",")}% pela {s.regra!.id}
                        </span>
                      </>
                    ) : (
                      <span className="saida__zero">{dinheiro(0)}</span>
                    )}
                  </td>
                  <td className="num saida__recebe">{dinheiro(s.liquido)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                Total
              </th>
              <td className="num">{dinheiro(total.posicao)}</td>
              <td />
              <td className="num">{dinheiro(total.penalidade)}</td>
              <td className="num saida__recebe">{dinheiro(total.liquido)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="tabela__nota">
        Penalidade + valor recebido = posição, centavo por centavo: {dinheiro(total.penalidade)} + {dinheiro(total.liquido)} ={" "}
        {dinheiro(total.posicao)}.
      </p>
      {resgates.length > 0 && (
        <ul className="saida__contas">
          {resgates.map((s) => {
            const r = regras.find((x) => x.id === s.regra!.id && x.versao === s.regra!.versao)!;
            return (
              <li key={`${s.herdeiroId}-${s.bemId}`}>
                {nomeDe(s.herdeiroId)} resgata {bem(s.bemId).descricao.toLowerCase()}: {String(s.percentual).replace(".", ",")}% de{" "}
                {dinheiro(s.posicao)} = {dinheiro(s.penalidade)}, pela regra {r.id} ({r.titulo.toLowerCase()}), versão {r.versao}
                {r.ficticia ? ", FICTÍCIA" : ""}.
              </li>
            );
          })}
        </ul>
      )}

      {podeExecutar && (
        <div className="alavancas">
          <button type="button" className="alavanca alavanca--forte" onClick={() => executarSaidaDemo(familia, plano, caso.executorId)}>
            Simular: Operações executa a saída
          </button>
          <button type="button" className="alavanca" onClick={() => executarSaidaDemo(familia, plano, caso.analistaId)}>
            Simular: o analista tenta executar
          </button>
        </div>
      )}
    </section>
  );
}

/** Portabilidade ou resgate, para uma parte. Dois rádios: a escolha fica à vista, sem menu. */
function Escolha({ saida, rotulo }: { saida: Saida; rotulo: string }) {
  const nome = useId();
  const escolher = (tipo: "portabilidade" | "resgate") => escolherSaida({ herdeiroId: saida.herdeiroId, bemId: saida.bemId, tipo });
  return (
    <fieldset className="escolha">
      <legend className="so-leitor">Saída de {rotulo}</legend>
      {(["portabilidade", "resgate"] as const).map((tipo) => (
        <label key={tipo} className="escolha__opcao">
          <input
            type="radio"
            name={nome}
            checked={saida.tipo === tipo}
            onChange={() => escolher(tipo)}
          />
          {tipo === "portabilidade" ? "Portabilidade" : "Resgate"}
        </label>
      ))}
    </fieldset>
  );
}
