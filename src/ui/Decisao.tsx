// Decisão e saída do inventário (família Rivera, FICTÍCIA): o parecer por país e a saída de cada parte.
// A tela não decide nem calcula: o parecer, o custo e a distribuição vêm do motor, pela mesma conta
// que a execução usa. As alavancas tracejadas simulam o analista e Operações.
import { Children, type ReactNode } from "react";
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
  FALTAM_REGRAS_DA_ABERTURA,
  calcularSaidas,
  ensaiar,
  parecerDasRegras,
  parecerVigente,
  regrasDoCaso,
  regrasDoPais,
} from "../dominio";
import { emitirParecerDemo, executar, executarSaidaDemo, nomeNoCaso } from "./casoDemo";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { dataPorExtenso, juntar } from "./formato";
import { destinatarioDoAviso } from "./formatoAviso";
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
  const regrasDaAbertura = regrasDoCaso(caso, regras);
  const ensaio = ensaioNaAbertura ?? caso.execucao?.distribuicao ?? (regrasDaAbertura && distribuicaoDoCaso(familia, plano, regrasDaAbertura, caso));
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
      {caso.estado !== "negado" && ensaio && (regrasDaAbertura || caso.execucao) && (
        <SaidaDoCaso
          caso={caso}
          familia={familia}
          plano={plano}
          regras={regras}
          regrasDaAbertura={regrasDaAbertura}
          ensaio={ensaio}
          escolhas={escolhas}
          ensaioNaAbertura={ensaioNaAbertura}
        />
      )}
      {caso.estado === "em-decisao" && !regrasDaAbertura && <p role="status" className="caso__texto">{FALTAM_REGRAS_DA_ABERTURA}</p>}
    </>
  );
}

function ParecerDoPais({ caso, pais, regras, citaveis, familia }: { caso: Caso; pais: string; regras: Regra[]; citaveis: Regra[]; familia: Familia }) {
  const parecer = parecerVigente(caso, pais);
  const estado = ESTADO_DO_PARECER[parecer?.decisao ?? "falta"];
  const aberto = caso.estado === "em-decisao" && parecer?.decisao !== "aprova";
  const citadas = (parecer?.regras ?? []).map((c) => regras.find((r) => r.id === c.id && r.versao === c.versao)!).filter(Boolean);
  // O que as regras dão para este país: pedir o documento que falta (a escritura da A-5, a procuração da B-3) ou aprovar.
  const pelasRegras = parecerDasRegras(caso, regras, pais);
  const pedirOuAprovar = {
    pais,
    decisao: pelasRegras.decisao,
    regras: pelasRegras.regras.map(citacaoDe),
    documentos: pelasRegras.documentos,
    justificativa: justificativaDoParecer(pais, pelasRegras.decisao, pelasRegras.regras, pelasRegras.documentos),
  };
  // O documento pedido que ainda não chegou: quem mora no país o envia; sem ninguém lá, quem pediu a abertura.
  const documento = pelasRegras.documentos.find((d) => caso.documentosPedidos.includes(d)) ?? null;
  const quemEnvia = familia.pessoas.find((p) => p.residencia === pais && caso.herdeiros.includes(p.id))?.id ?? caso.solicitanteId;
  const primeiraPalavra = (d: string) => d.split(" ")[0]!.toLowerCase();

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
            ? `${pedirOuAprovar.justificativa} O analista confere e assina.`
            : "Ainda sem parecer."}
        </p>
      )}
      {aberto && (
        <Alavancas
          principal={
            documento ? (
              <button type="button" className="alavanca alavanca--forte" onClick={() => executar({ tipo: "enviar-documento", documento, por: quemEnvia, data: "" })}>
                {nomeDe(quemEnvia)} envia a {primeiraPalavra(documento)}
              </button>
            ) : (
              <button type="button" className="alavanca alavanca--forte" onClick={() => emitirParecerDemo(pedirOuAprovar, regras)}>
                {pelasRegras.decisao === "aprova" ? "Analista aprova" : `Analista pede a ${primeiraPalavra(pelasRegras.documentos[0]!)}`}
              </button>
            )
          }
        >
          {pelasRegras.decisao === "pede-documentos" && (
            <button
              type="button"
              className="alavanca"
              onClick={() => emitirParecerDemo({ pais, decisao: "aprova", regras: citaveis.map(citacaoDe), justificativa: justificativaDoParecer(pais, "aprova", citaveis) }, regras)}
            >
              Analista aprova sem a {primeiraPalavra(pelasRegras.documentos[0]!)}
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

function SaidaDoCaso({
  caso,
  familia,
  plano,
  regras,
  regrasDaAbertura,
  ensaio,
  escolhas,
  ensaioNaAbertura,
}: {
  caso: Caso;
  familia: Familia;
  plano: Plano;
  regras: Regra[];
  regrasDaAbertura: Regra[] | null;
  ensaio: Ensaio;
  escolhas: EscolhaDeSaida[];
  ensaioNaAbertura: Ensaio | null;
}) {
  const executado = caso.execucao;
  const previa = regrasDaAbertura && calcularSaidas(ensaio, familia, regrasDaAbertura, escolhas);
  const saidas: Saida[] = executado ? executado.saidas : previa?.ok ? previa.saidas : [];
  const bem = (id: string) => familia.bens.find((b) => b.id === id)!;
  const soma = (f: (s: Saida) => number) => somarEmCentavos(saidas.map(f));
  const total = { posicao: soma((s) => s.posicao), penalidade: soma((s) => s.penalidade), liquido: soma((s) => s.liquido) };
  const resgates = saidas.filter((s) => s.tipo === "resgate");
  const selo = executado ? pagoComoSimulado(executado.distribuicao, ensaioNaAbertura, {
    pagas: executado.saidas,
    previstas: previa?.ok ? previa.saidas : null,
  }) : null;
  const podeExecutar = caso.estado === "em-decisao";
  // Ninguém recebe sem provar quem é: cada herdeiro prova na própria página (documento e biometria simulados).
  const semProva = caso.herdeiros.filter((h) => !caso.identificados.includes(h));
  // O menor prova pelo responsável, o mesmo que recebeu o aviso por ele.
  const quemProva = semProva.map((h) => {
    const { responsavel } = destinatarioDoAviso(h, familia, caso.planoVersao === null ? null : plano, regrasDaAbertura ?? regras, caso.abertoEm);
    return responsavel ? `${nomeDe(h)} (pelo responsável)` : nomeDe(h);
  });
  // O calendário é simulado: o prazo e os documentos que faltavam saem da simulação guardada (ou da paga, que é a mesma conta).
  const simulacao = executado ? (ensaioNaAbertura ?? executado.distribuicao) : null;
  const relogio = simulacao && prazoDaSimulacao(simulacao, nomeDe);
  const paradas = simulacao ? partesParadas(simulacao, nomeDe, caso.documentosRecebidos) : [];

  return (
    <section className="caso__secao decisao__secao" aria-labelledby="caso-saida">
      <div className="secao__topo">
        <h2 id="caso-saida">Como cada um recebe</h2>
        <p className="secao__nota">
          {executado
            ? `Pago em ${dataPorExtenso(executado.data)}, por ${nomeDe(executado.por)}`
            : "Cada herdeiro escolhe na própria página, depois de provar quem é. Manter o investimento (portabilidade): a parte continua aplicada, agora no nome dele, sem taxa. Receber em dinheiro (resgate): o investimento é vendido, e o país onde ele está cobra uma taxa pela venda."}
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
                    {s.tipo === "resgate" ? "Receber em dinheiro" : bem(s.bemId).tipo === "imovel" ? "Receber o imóvel" : "Manter o investimento"}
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
            const citacao = s.regra!;
            const regra = regras.find((x) => x.id === citacao.id && x.versao === citacao.versao);
            return (
              <li key={`${s.herdeiroId}-${s.bemId}`}>
                {nomeDe(s.herdeiroId)} paga {String(s.percentual).replace(".", ",")}% de {dinheiro(s.posicao)} ao receber em dinheiro{" "}
                {bem(s.bemId).descricao.toLowerCase()}, ou {dinheiro(s.penalidade)} (regra {citacao.id}, versão {citacao.versao}
                {regra?.ficticia ? ", FICTÍCIA" : ""}).
              </li>
            );
          })}
        </ul>
      )}

      {podeExecutar && (
        <Alavancas
          principal={
            semProva.length > 0 ? (
              <button
                type="button"
                className="alavanca alavanca--forte"
                onClick={() => semProva.forEach((por) => executar({ tipo: "identificar", por, data: "" }))}
              >
                {juntar(quemProva)} {semProva.length === 1 ? "prova quem é" : "provam quem são"}
              </button>
            ) : (
              <button type="button" className="alavanca alavanca--forte" onClick={() => executarSaidaDemo(familia, plano, regras, caso.executorId)}>
                Operações paga
              </button>
            )
          }
        >
          {semProva.length > 0 && (
            <button type="button" className="alavanca" onClick={() => executarSaidaDemo(familia, plano, regras, caso.executorId)}>
              Operações tenta pagar antes
            </button>
          )}
          <button type="button" className="alavanca" onClick={() => executarSaidaDemo(familia, plano, regras, caso.analistaId)}>
            Analista tenta pagar
          </button>
        </Alavancas>
      )}
    </section>
  );
}
