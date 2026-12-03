// Decisão e saída do inventário (família Rivera, FICTÍCIA): o parecer por país e a saída de cada parte.
// A tela não decide nem calcula: o parecer, o custo e a distribuição vêm do motor, pela mesma conta
// que a execução usa. As alavancas tracejadas simulam o analista e Operações.
import { Children, type ReactNode, useId } from "react";
import {
  type Caso,
  type Citacao,
  type Decisao as TipoDecisao,
  type Ensaio,
  type EscolhaDeSaida,
  type Familia,
  type Plano,
  type Regra,
  type Saida,
  EnsaioImpossivel,
  calcularSaidas,
  ensaiar,
  parecerVigente,
  regrasDoPais,
} from "../dominio";
import { emitirParecerDemo, escolherSaida, executar, executarSaidaDemo, nomeNoCaso } from "./casoDemo";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { dataPorExtenso } from "./formato";
import { NOME_DA_DECISAO, dinheiro, justificativaDoParecer, pagoComoSimulado, partesParadas, prazoDaSimulacao, somarEmCentavos } from "./formatoCartorio";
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

const ESTADO_DO_PARECER: Record<TipoDecisao | "falta", { classe: string; icone: ReactNode; rotulo: string }> = {
  falta: { classe: "estado--media", icone: <IconeRisco />, rotulo: "Aguardando" },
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
  ensaioNaAbertura,
}: {
  caso: Caso;
  familia: Familia;
  plano: Plano;
  regras: Regra[];
  escolhas: EscolhaDeSaida[];
  /** A simulação guardada quando o inventário abriu: o selo do pagamento compara com ela. */
  ensaioNaAbertura: Ensaio | null;
}) {
  const ensaio = distribuicaoDoCaso(familia, plano, regras, caso);
  return (
    <>
      <section className="caso__secao decisao__secao" aria-labelledby="caso-parecer">
        <div className="secao__topo">
          <h2 id="caso-parecer">Pareceres</h2>
          <p className="secao__nota">Pelas regras de {dataPorExtenso(caso.abertoEm)}, data do óbito</p>
        </div>
        <div className="pareceres">
          {caso.jurisdicoes.map((pais) => (
            <ParecerDoPais key={pais} caso={caso} pais={pais} regras={regras} citaveis={regrasDoPais(caso, regras, pais)} familia={familia} />
          ))}
        </div>
      </section>
      {caso.estado !== "negado" && ensaio && <SaidaDoCaso caso={caso} familia={familia} plano={plano} regras={regras} ensaio={ensaio} escolhas={escolhas} ensaioNaAbertura={ensaioNaAbertura} />}
    </>
  );
}

function ParecerDoPais({ caso, pais, regras, citaveis, familia }: { caso: Caso; pais: string; regras: Regra[]; citaveis: Regra[]; familia: Familia }) {
  const parecer = parecerVigente(caso, pais);
  const estado = ESTADO_DO_PARECER[parecer?.decisao ?? "falta"];
  const aberto = caso.estado === "em-decisao" && parecer?.decisao !== "aprova";
  const citadas = (parecer?.regras ?? []).map((c) => regras.find((r) => r.id === c.id && r.versao === c.versao)!).filter(Boolean);
  // O documento que uma regra do país pede (ex.: a procuração da B-3), para o analista poder pedi-lo.
  const comDocumento = citaveis.find((r) => "documento" in r.efeito);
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
            {maiuscula(nomeDe(parecer.por).replace(/^o /, ""))}, {dataPorExtenso(parecer.data)}
          </p>
        </>
      ) : (
        <p className="parecer__texto parecer__texto--vazio">
          {caso.estado === "em-decisao"
            ? `O analista decide pelas regras ${ids}.`
            : "Ainda sem parecer."}
        </p>
      )}
      {aberto && (
        <Alavancas
          principal={
            pedido ? (
              <button type="button" className="alavanca alavanca--forte" onClick={() => executar({ tipo: "enviar-documento", documento: documento!, por: quemEnvia, data: "" })}>
                {nomeDe(quemEnvia)} envia a {documento!.split(" ")[0]!.toLowerCase()}
              </button>
            ) : (
              <button
                type="button"
                className="alavanca alavanca--forte"
                onClick={() =>
                  emitirParecerDemo({ pais, decisao: "aprova", regras: citaveis.map(citacaoDe), justificativa: justificativaDoParecer(pais, "aprova", citaveis) }, regras)
                }
              >
                Analista aprova
              </button>
            )
          }
        >
          {documento && !pedido && !recebido && comDocumento && (
            <button
              type="button"
              className="alavanca"
              onClick={() =>
                emitirParecerDemo({
                  pais,
                  decisao: "pede-documentos",
                  regras: [citacaoDe(comDocumento)],
                  documentos: [documento],
                  justificativa: justificativaDoParecer(pais, "pede-documentos", [comDocumento], [documento]),
                }, regras)
              }
            >
              Analista pede a {documento.split(" ")[0]!.toLowerCase()}
            </button>
          )}
          <button
            type="button"
            className="alavanca"
            onClick={() => emitirParecerDemo({ pais, decisao: "nega", regras: citaveis.map(citacaoDe), justificativa: justificativaDoParecer(pais, "nega", citaveis) }, regras)}
          >
            Analista nega
          </button>
          <button
            type="button"
            className="alavanca"
            onClick={() => emitirParecerDemo({ pais, decisao: "aprova", regras: [{ id: `${pais}-99`, versao: 1 }], justificativa: "Aprovo." }, regras)}
          >
            Analista aprova citando uma regra que não existe
          </button>
        </Alavancas>
      )}
    </article>
  );
}

const citacaoDe = (r: Regra): Citacao => ({ id: r.id, versao: r.versao });

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * As alavancas da demonstração (tracejadas, como o carimbo): a ação da história fica à vista; os casos-limite,
 * que provam as recusas do cartório, abrem ao toque. Também servem ao cartório e à auditoria.
 */
export function Alavancas({ principal, children, rotulo = "Simular" }: { principal: ReactNode; children?: ReactNode; rotulo?: string }) {
  const limites = Children.toArray(children);
  return (
    <div className="alavancas" role="group" aria-label={rotulo}>
      <span className="alavancas__rotulo" aria-hidden="true">
        {rotulo}
      </span>
      {principal}
      {limites.length > 0 && (
        <details className="casos-limite">
          <summary>Ver casos-limite</summary>
          <div className="alavancas">{limites}</div>
        </details>
      )}
    </div>
  );
}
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
  ensaioNaAbertura,
}: {
  caso: Caso;
  familia: Familia;
  plano: Plano;
  regras: Regra[];
  ensaio: Ensaio;
  escolhas: EscolhaDeSaida[];
  ensaioNaAbertura: Ensaio | null;
}) {
  const executado = caso.execucao;
  const previa = calcularSaidas(ensaio, familia, regras, escolhas);
  const saidas: Saida[] = executado ? executado.saidas : previa.ok ? previa.saidas : [];
  const podeResgatar = (s: Saida) => calcularSaidas(ensaio, familia, regras, [{ herdeiroId: s.herdeiroId, bemId: s.bemId, tipo: "resgate" }]).ok;
  const bem = (id: string) => familia.bens.find((b) => b.id === id)!;
  const soma = (f: (s: Saida) => number) => somarEmCentavos(saidas.map(f));
  const total = { posicao: soma((s) => s.posicao), penalidade: soma((s) => s.penalidade), liquido: soma((s) => s.liquido) };
  const resgates = saidas.filter((s) => s.tipo === "resgate");
  // Compara com a simulação guardada na abertura, nunca com a mesma conta refeita agora (que não teria como diferir).
  const selo = executado ? pagoComoSimulado(executado.distribuicao, ensaioNaAbertura) : null;
  const podeExecutar = caso.estado === "em-decisao";
  // O calendário é simulado: o prazo e os documentos que faltavam saem da simulação guardada (ou da paga, que é a mesma conta).
  const simulacao = executado ? (ensaioNaAbertura ?? executado.distribuicao) : null;
  const relogio = simulacao && prazoDaSimulacao(simulacao, nomeDe);
  const paradas = simulacao ? partesParadas(simulacao, nomeDe) : [];

  return (
    <section className="caso__secao decisao__secao" aria-labelledby="caso-saida">
      <div className="secao__topo">
        <h2 id="caso-saida">Como cada um recebe</h2>
        <p className="secao__nota">
          {executado
            ? `Pago em ${dataPorExtenso(executado.data)}, por ${nomeDe(executado.por)}`
            : "Manter o investimento (portabilidade): a parte continua aplicada, agora no nome do herdeiro, sem taxa. Receber em dinheiro (resgate): o investimento é vendido, e o país onde ele está cobra uma taxa pela venda."}
        </p>
      </div>

      {selo !== null && (
        <p className={`saida__prova${selo === "igual" ? "" : " saida__prova--difere"}`}>
          {selo === "igual" ? <IconeOk /> : <IconeAtencao />}
          {selo === "igual"
            ? `Pago exatamente como na simulação do ${caso.planoVersao === null ? "cenário sem plano" : `plano versão ${caso.planoVersao}`} na data do óbito, parcela por parcela.`
            : "O que foi pago difere da simulação."}
        </p>
      )}
      {relogio && (
        <div className="saida__relogio">
          <p>{relogio}</p>
          {paradas.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      )}

      <div className="rolavel">
        <table className="tabela saida">
          <caption className="so-leitor">Como cada um recebe, por herdeiro e bem</caption>
          <thead>
            <tr>
              <th scope="col">Herdeiro</th>
              <th scope="col">Bem</th>
              <th scope="col" className="num">
                Posição
              </th>
              <th scope="col">Como recebe</th>
              <th scope="col" className="num">
                Taxa de venda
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
                      s.tipo === "resgate" ? "Receber em dinheiro" : bem(s.bemId).tipo === "imovel" ? "Receber o imóvel" : "Manter o investimento"
                    ) : podeResgatar(s) ? (
                      <Escolha saida={s} rotulo={`${nomeDe(s.herdeiroId)}, ${bem(s.bemId).descricao.toLowerCase()}`} />
                    ) : (
                      <span className="saida__so">
                        {bem(s.bemId).tipo === "imovel" ? "Receber o imóvel" : "Manter o investimento"}
                        <span className="saida__motivo">{bem(s.bemId).tipo === "imovel" ? "passa para o nome de quem herda" : `sem receber em dinheiro no país ${s.pais}`}</span>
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
      {resgates.length > 0 && (
        <ul className="saida__contas">
          {resgates.map((s) => {
            const r = regras.find((x) => x.id === s.regra!.id && x.versao === s.regra!.versao)!;
            return (
              <li key={`${s.herdeiroId}-${s.bemId}`}>
                {nomeDe(s.herdeiroId)} paga {String(s.percentual).replace(".", ",")}% de {dinheiro(s.posicao)} ao receber em dinheiro{" "}
                {bem(s.bemId).descricao.toLowerCase()}, ou {dinheiro(s.penalidade)} (regra {r.id}, versão {r.versao}
                {r.ficticia ? ", FICTÍCIA" : ""}).
              </li>
            );
          })}
        </ul>
      )}

      {podeExecutar && (
        <Alavancas
          principal={
            <button type="button" className="alavanca alavanca--forte" onClick={() => executarSaidaDemo(familia, plano, regras, caso.executorId)}>
              Operações paga
            </button>
          }
        >
          <button type="button" className="alavanca" onClick={() => executarSaidaDemo(familia, plano, regras, caso.analistaId)}>
            Analista tenta pagar
          </button>
        </Alavancas>
      )}
    </section>
  );
}

/** Manter o investimento ou receber em dinheiro, para uma parte. Dois rádios: a escolha fica à vista, sem menu. */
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
          {tipo === "portabilidade" ? "Manter o investimento" : "Receber em dinheiro"}
        </label>
      ))}
    </fieldset>
  );
}
