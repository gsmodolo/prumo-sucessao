// Cartório digital, na tela do assessor: o caso sucessório da família Rivera (FICTÍCIA).
// A tela não decide nada: mostra o caso que o motor devolveu. As "alavancas" tracejadas simulam o que as
// outras pessoas fariam (confirmar, contestar, passar o prazo); o motor aceita ou recusa, e diz por quê.
import { useId, useState } from "react";
import { cartorioRivera } from "../dados";
import type { Caso, Comando, EstadoCaso, EventoCaso, Familia, Plano, Regra } from "../dominio";
import { abrirCasoDemo, adiantarDias, executar, nomeNoCaso, reiniciarCaso, useCasoDemo } from "./casoDemo";
import { DecisaoDoCaso } from "./Decisao";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { dataLonga, diasEntre, eventoPorExtenso, faltasDoCaso, NOME_DO_CANAL, NOME_DO_ESTADO, resumoDoCaso } from "./formatoCartorio";
import { dataPorExtenso, vinculoPorExtenso } from "./formato";

const nomeDe = nomeNoCaso;
const ETAPAS: EstadoCaso[] = ["aberto", "em-verificacao", "em-contestacao", "em-decisao", "executado"];
/** Estados em que o caso acabou sem execução: o trilho fica tracejado. */
const INTERROMPIDO: Partial<Record<EstadoCaso, string>> = { revogado: "Revogado", negado: "Negado" };

export function Cartorio({ familia, plano, regras, data }: { familia: Familia; plano: Plano; regras: Regra[]; data: string }) {
  const demo = useCasoDemo();
  const [erroAbertura, setErroAbertura] = useState<string | null>(null);

  if (!demo) {
    return (
      <section className="caso-vazio" aria-labelledby="caso-titulo">
        <h2 id="caso-titulo" className="caso__frase">
          Não há caso sucessório aberto para a família {familia.nome}.
        </h2>
        <p className="caso__apoio">
          Quando o titular falta, alguém da família pede a abertura. Cada herdeiro recebe um aviso, o óbito passa por verificação e
          abre-se um prazo de contestação, tudo pela regra do país do titular.
        </p>
        <button
          type="button"
          className="alavanca alavanca--forte"
          onClick={() => setErroAbertura(abrirCasoDemo(familia, plano, regras, data))}
        >
          Simular: óbito de {nomeDe(familia.titular.id)}; {nomeDe(cartorioRivera.solicitanteId)} pede a abertura
        </button>
        {erroAbertura && (
          <p className="caso__retorno caso__retorno--recusa" role="status">
            {erroAbertura}
          </p>
        )}
      </section>
    );
  }

  const { caso, eventos, dia, retorno, escolhas } = demo;
  const naDecisao = caso.estado === "em-decisao" || caso.estado === "executado" || caso.estado === "negado";
  const regra = regras.find((r) => r.id === caso.regra.id && r.versao === caso.regra.versao);

  return (
    <div className="caso">
      <section className="caso__topo" aria-labelledby="caso-titulo">
        <div>
          <p className="caso__estado">
            Caso sucessório, {NOME_DO_ESTADO[caso.estado].toLowerCase()}
          </p>
          <h2 id="caso-titulo" className="caso__frase">
            {resumoDoCaso(caso, nomeDe, dia)}
          </h2>
          <p className={`caso__retorno${retorno ? ` caso__retorno--${retorno.tipo}` : ""}`} role="status">
            {retorno && (
              <>
                {retorno.tipo === "recusa" ? <IconeAtencao /> : <IconeOk />}
                {retorno.tipo === "recusa" ? `Recusado pelo motor: ${retorno.texto}` : retorno.texto}
              </>
            )}
          </p>
        </div>
        <div className="caso__dia">
          <p>
            Dia simulado do caso
            <strong>
              <time dateTime={dia}>{dataLonga(dia)}</time>
            </strong>
          </p>
          <button type="button" className="alavanca" onClick={reiniciarCaso}>
            Simular: reiniciar o caso
          </button>
        </div>
      </section>

      <Trilho caso={caso} eventos={eventos} />

      {naDecisao && <DecisaoDoCaso caso={caso} familia={familia} plano={plano} regras={regras} escolhas={escolhas} />}

      <div className="caso__colunas">
        <div>
          <Verificacao caso={caso} regra={regra} />
          <Contestacao caso={caso} dia={dia} />
          <Avisos caso={caso} familia={familia} />
        </div>
        <Registro eventos={eventos} />
      </div>

      <p className="laudo">
        Caso aberto em {dataPorExtenso(caso.abertoEm)} sobre o plano{" "}
        {caso.planoVersao === null ? "padrão (sem plano)" : `versão ${caso.planoVersao}, travado enquanto o caso existir`}, pela regra{" "}
        {caso.regra.id} versão {caso.regra.versao} (FICTÍCIA). Quem pede, quem confirma, quem decide e quem executa são pessoas
        diferentes.
      </p>
    </div>
  );
}

/** Os quatro estados do caso, com o peso do prumo pendurado no estado atual. Também aparece na página do herdeiro. */
export function Trilho({ caso, eventos }: { caso: Caso; eventos: EventoCaso[] }) {
  const atual = caso.estado === "pendente" ? "em-verificacao" : caso.estado;
  const posicao = ETAPAS.indexOf(atual as EstadoCaso);
  const interrompido = INTERROMPIDO[caso.estado];
  const revogado = interrompido !== undefined;
  const fim = caso.estado === "revogado" ? caso.revogacao?.data : caso.pareceres.at(-1)?.data;
  const chegada = (e: EstadoCaso) => eventos.find((x) => x.para === e)?.data;
  const legenda = (e: EstadoCaso, i: number): string => {
    if (e === "em-contestacao" && caso.prazoContestacaoAte) return `até ${dataPorExtenso(caso.prazoContestacaoAte)}`;
    const quando = chegada(e);
    if (quando && (i <= posicao || revogado)) return dataPorExtenso(quando);
    return "";
  };
  return (
    <ol className={`trilho${revogado ? " trilho--revogado" : ""}`} aria-label="Andamento do caso">
      {ETAPAS.map((e, i) => {
        const feito = !revogado && i < posicao;
        const aqui = !revogado && i === posicao;
        return (
          <li
            key={e}
            className={`trilho__etapa${feito ? " trilho__etapa--feita" : ""}${aqui ? " trilho__etapa--atual" : ""}`}
            aria-current={aqui ? "step" : undefined}
          >
            {aqui && <Peso />}
            <span className="trilho__marco" aria-hidden="true" />
            <span className="trilho__nome">
              {aqui && caso.estado === "pendente" ? "Pendente" : NOME_DO_ESTADO[e]}
              {feito && <span className="so-leitor"> (concluído)</span>}
              {aqui && <span className="so-leitor"> (estado atual)</span>}
            </span>
            <span className="trilho__data num">{legenda(e, i)}</span>
          </li>
        );
      })}
      {revogado && (
        <li className="trilho__revogado" aria-current="step">
          <IconeAtencao /> {interrompido} em {dataPorExtenso(fim ?? caso.abertoEm)}
        </li>
      )}
    </ol>
  );
}

const Peso = () => (
  <svg className="trilho__peso" width="14" height="30" viewBox="0 0 14 30" aria-hidden="true" focusable="false">
    <path d="M7 0v13" stroke="currentColor" strokeWidth="1.5" />
    <path d="M1.5 13h11v4.5L7 29 1.5 17.5Z" fill="var(--marca)" />
  </svg>
);

function Alavanca({ cmd, children }: { cmd: Comando; children: string }) {
  return (
    <button type="button" className="alavanca" onClick={() => executar(cmd)}>
      Simular: {children}
    </button>
  );
}

const SEM_DATA = "";

function Item({
  ok,
  titulo,
  detalhe,
  rotuloOk = "Feito",
  children,
}: {
  ok: boolean;
  titulo: string;
  detalhe: string;
  rotuloOk?: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="pendencia pendencia--caso">
      <span className={`estado ${ok ? "estado--ok" : "estado--media"}`}>
        {ok ? <IconeOk /> : <IconeRisco />}
        {ok ? rotuloOk : "Falta"}
      </span>
      <div className="pendencia__corpo">
        <h3>{titulo}</h3>
        <p>{detalhe}</p>
        {children && <div className="alavancas">{children}</div>}
      </div>
    </li>
  );
}

function Verificacao({ caso, regra }: { caso: Caso; regra: Regra | undefined }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const emVerificacao = ["aberto", "em-verificacao", "pendente"].includes(caso.estado);
  const solicitante = nomeDe(caso.solicitanteId);
  const confirmaram = caso.confirmacoes.map((c) => c.pessoaId);
  const faltas = faltasDoCaso(caso, nomeDe);
  const procuracao = "Procuração da Ana para o representante no país B";
  return (
    <section className="caso__secao" aria-labelledby="caso-verificacao">
      <div className="secao__topo">
        <h2 id="caso-verificacao">Verificação do óbito</h2>
        <p className="secao__nota">
          {faltas.length === 0 ? "Concluída" : `${caso.confirmacoes.length} de ${caso.confirmacoesExigidas} confirmações`}
        </p>
      </div>
      <ul className="pendencias__lista">
        {caso.documentosExigidos.map((d) => {
          const ok = caso.documentosRecebidos.includes(d);
          return (
            <Item key={d} ok={ok} titulo={d} detalhe={ok ? "Recebida e anexada ao caso." : `${solicitante} envia pela página do caso.`}>
              {!ok && emVerificacao && (
                <Alavanca cmd={{ tipo: "enviar-documento", documento: d, por: caso.solicitanteId, data: SEM_DATA }}>
                  {`${solicitante} envia a ${d.toLowerCase()}`}
                </Alavanca>
              )}
            </Item>
          );
        })}
        <Item
          ok={caso.biometria}
          titulo={`Biometria de ${solicitante}`}
          detalhe={caso.biometria ? "Conferida (simulada)." : "Quem pede a abertura confirma a própria identidade."}
        >
          {!caso.biometria && emVerificacao && (
            <Alavanca cmd={{ tipo: "biometria", por: caso.solicitanteId, data: SEM_DATA }}>{`biometria de ${solicitante}`}</Alavanca>
          )}
        </Item>
        <Item
          ok={confirmaram.length >= caso.confirmacoesExigidas}
          titulo={`Confirmações: ${Math.min(confirmaram.length, caso.confirmacoesExigidas)} de ${caso.confirmacoesExigidas}`}
          detalhe={`Pessoas de confiança indicadas: ${caso.confirmadores
            .map((p) => `${nomeDe(p)}${confirmaram.includes(p) ? " (confirmou)" : ""}`)
            .join(", ")}. A mesma pessoa conta uma vez.`}
        >
          {emVerificacao && (
            <>
              {caso.confirmadores.map((p) => (
                <Alavanca key={p} cmd={{ tipo: "confirmar", por: p, data: SEM_DATA }}>
                  {`${nomeDe(p)} confirma${confirmaram.includes(p) ? " de novo" : ""}`}
                </Alavanca>
              ))}
              <Alavanca cmd={{ tipo: "confirmar", por: caso.solicitanteId, data: SEM_DATA }}>{`${solicitante} tenta confirmar`}</Alavanca>
            </>
          )}
        </Item>
        {(caso.documentosPedidos.length > 0 || emVerificacao) && (
          <Item
            ok={caso.documentosPedidos.length === 0}
            rotuloOk="Nenhum"
            titulo="Pedidos do analista"
            detalhe={
              caso.documentosPedidos.length > 0
                ? `Pendente: ${caso.documentosPedidos.join("; ")}.`
                : "Nenhum documento extra pedido até agora."
            }
          >
            {/* A procuração só faz sentido quando a Ana mora no país B (evento confirmado na aba Sinais). */}
            {emVerificacao &&
              caso.jurisdicoes.includes("B") &&
              (caso.documentosPedidos.includes(procuracao) ? (
                <Alavanca cmd={{ tipo: "enviar-documento", documento: procuracao, por: "ana", data: SEM_DATA }}>
                  Ana envia a procuração
                </Alavanca>
              ) : (
                !caso.documentosRecebidos.includes(procuracao) && (
                  <Alavanca cmd={{ tipo: "pedir-documento", documento: procuracao, por: caso.analistaId, data: SEM_DATA }}>
                    o analista pede a procuração da Ana
                  </Alavanca>
                )
              ))}
          </Item>
        )}
      </ul>
      {regra && (
        <>
          <button
            type="button"
            className="botao-regra"
            aria-expanded={aberta}
            aria-controls={id}
            onClick={() => setAberta(!aberta)}
          >
            <span className="botao-regra__sinal" aria-hidden="true">
              §
            </span>
            {aberta ? "Fechar a regra" : `Ler a regra ${regra.id}`}
          </button>
          <blockquote id={id} hidden={!aberta} className="citacao">
            <p className="citacao__fonte">
              Regra {regra.id}, versão {regra.versao}, país {regra.pais}
              {regra.ficticia ? " (FICTÍCIA)" : ""}
            </p>
            <p>{regra.texto}</p>
          </blockquote>
        </>
      )}
    </section>
  );
}

function Contestacao({ caso, dia }: { caso: Caso; dia: string }) {
  const prazo = caso.prazoContestacaoAte;
  const aberta = caso.contestacoes.find((c) => c.decisao === "aberta");
  const noPrazo = caso.estado === "em-contestacao";
  const encerrado = ["em-decisao", "executado", "negado", "revogado"].includes(caso.estado);
  let situacao: string;
  if (!prazo) situacao = `Abre quando a verificação terminar: ${caso.prazoContestacaoDias} dias para qualquer interessado contestar.`;
  else if (noPrazo && !aberta) {
    const faltam = diasEntre(dia, prazo);
    situacao =
      faltam >= 0
        ? `Até ${dataLonga(prazo)}: ${faltam === 0 ? "último dia" : `faltam ${faltam} dias`}.`
        : `O prazo acabou em ${dataLonga(prazo)}; o caso pode seguir para decisão.`;
  } else if (aberta) situacao = `Suspenso: ${nomeDe(aberta.pessoaId)} contestou ("${aberta.motivo}"). O prazo não se encerra até o analista decidir.`;
  else situacao = `Prazo até ${dataLonga(prazo)}.`;

  return (
    <section className="caso__secao" aria-labelledby="caso-contestacao">
      <div className="secao__topo">
        <h2 id="caso-contestacao">Contestação e revogação</h2>
        <p className="secao__nota">{caso.contestacoes.length === 0 ? "Nenhuma contestação" : `${caso.contestacoes.length} contestação(ões)`}</p>
      </div>
      <p className="caso__texto">{situacao}</p>
      {caso.contestacoes.length > 0 && (
        <ul className="caso__contestacoes">
          {caso.contestacoes.map((c) => (
            <li key={c.numero}>
              <span className="num">{dataPorExtenso(c.data)}</span> {nomeDe(c.pessoaId)}: "{c.motivo}".{" "}
              <b>{c.decisao === "aberta" ? "Com o analista" : c.decisao === "procedente" ? "Aceita" : "Negada"}</b>
            </li>
          ))}
        </ul>
      )}
      {!encerrado && (
        <div className="alavancas">
          {noPrazo && !aberta && (
            <Alavanca cmd={{ tipo: "contestar", motivo: "Quero conferir a certidão de óbito", por: "ana", data: SEM_DATA }}>
              Ana contesta
            </Alavanca>
          )}
          {noPrazo && (
            <>
              <button type="button" className="alavanca" onClick={() => adiantarDias(caso.prazoContestacaoDias + 1)}>
                Simular: passar {caso.prazoContestacaoDias + 1} dias
              </button>
              <Alavanca cmd={{ tipo: "encerrar-prazo", data: SEM_DATA }}>encerrar o prazo</Alavanca>
            </>
          )}
          {aberta && (
            <>
              <Alavanca cmd={{ tipo: "decidir-contestacao", contestacao: aberta.numero, procedente: false, por: caso.analistaId, data: SEM_DATA }}>
                o analista nega a contestação
              </Alavanca>
              <Alavanca cmd={{ tipo: "decidir-contestacao", contestacao: aberta.numero, procedente: true, por: caso.analistaId, data: SEM_DATA }}>
                o analista aceita a contestação
              </Alavanca>
            </>
          )}
          <Alavanca cmd={{ tipo: "revogar", motivo: "O titular está vivo", por: caso.titularId, data: SEM_DATA }}>
            {`${nomeDe(caso.titularId)} aparece vivo e revoga`}
          </Alavanca>
          <Alavanca cmd={{ tipo: "revogar", motivo: "Quero desfazer o caso", por: "ana", data: SEM_DATA }}>Ana tenta revogar</Alavanca>
          <Alavanca cmd={{ tipo: "versionar-plano", versao: (caso.planoVersao ?? 0) + 1, por: "assessor", data: SEM_DATA }}>
            o assessor tenta corrigir o plano
          </Alavanca>
        </div>
      )}
    </section>
  );
}

function Avisos({ caso, familia }: { caso: Caso; familia: Familia }) {
  return (
    <section className="caso__secao" aria-labelledby="caso-avisos">
      <div className="secao__topo">
        <h2 id="caso-avisos">Herdeiros avisados</h2>
        <p className="secao__nota">
          {caso.avisos.length} de {caso.herdeiros.length}, um aviso por pessoa
        </p>
      </div>
      <div className="rolavel">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Herdeiro</th>
              <th scope="col">Vínculo</th>
              <th scope="col">Aviso</th>
              <th scope="col">
                <span className="so-leitor">Página do herdeiro</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {caso.avisos.map((a) => (
              <tr key={a.herdeiroId}>
                <th scope="row">{nomeDe(a.herdeiroId)}</th>
                <td>{vinculoPorExtenso(familia.vinculos.find((v) => v.pessoaId === a.herdeiroId), nomeDe, familia.pessoas.find((p) => p.id === a.herdeiroId)?.genero)}</td>
                <td>
                  <span className="num">{dataPorExtenso(a.data)}</span>, {NOME_DO_CANAL[a.canal]}
                </td>
                <td>
                  <a className="link-texto" href={`#/indicado/${a.herdeiroId}`}>
                    Ver o que {nomeDe(a.herdeiroId)} recebe
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Registro({ eventos }: { eventos: EventoCaso[] }) {
  return (
    <section className="caso__secao caso__registro" aria-labelledby="caso-registro">
      <div className="secao__topo">
        <h2 id="caso-registro">Registro do caso</h2>
        <p className="secao__nota">{eventos.length} eventos</p>
      </div>
      <ol className="registro">
        {eventos.map((e, i) => (
          <li key={i} className="registro__item">
            <span className="registro__data num">{dataPorExtenso(e.data)}</span>
            <span>
              {eventoPorExtenso(e, nomeDe)}
              {e.de !== null && e.de !== e.para && (
                <span className="registro__mudanca">
                  Estado: {NOME_DO_ESTADO[e.para].toLowerCase()}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
