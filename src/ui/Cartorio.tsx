// Cartório digital, na tela do assessor: o inventário da família Rivera (FICTÍCIA). No código e no domínio, é o
// "caso sucessório"; na tela, "inventário" (glossário de docs/design.md). A tela não decide nada: mostra o caso que
// o motor devolveu. As alavancas tracejadas simulam o que as outras pessoas fariam; o motor aceita ou recusa.
import { type ReactNode, useId, useState } from "react";
import { CODIGO_DA_CERTIDAO, CODIGO_FALSO, cartorioRivera } from "../dados";
import { type Caso, type Comando, type EstadoCaso, type EventoCaso, type Familia, type Plano, type Regra, regrasDoCaso } from "../dominio";
import { type Papel, contaDe } from "./rota";
import { destinatarioDoAviso, linkDoWhatsApp, mensagemDoAviso } from "./formatoAviso";
import { abrirCasoDemo, adiantarDias, enviarCertidaoDemo, executar, nomeNoCaso, reiniciarCaso, useCasoDemo } from "./casoDemo";
import { Alavancas, DecisaoDoCaso } from "./Decisao";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { contestacaoQueEncerrou, diasEntre, ENTRADA_NA_ETAPA, eventoPorExtenso, faltasDoCaso, NOME_DO_CANAL, NOME_DO_ESTADO, quantasBastam, resumoDoCaso } from "./formatoCartorio";
import { dataPorExtenso, juntar, vinculoPorExtenso } from "./formato";

const nomeDe = nomeNoCaso;
const ETAPAS: EstadoCaso[] = ["aberto", "em-verificacao", "em-contestacao", "em-decisao", "executado"];
/** Estados em que o caso acabou sem execução: o trilho fica tracejado. */
const INTERROMPIDO: Partial<Record<EstadoCaso, string>> = { revogado: "Revogado", negado: "Negado" };
/** Depois da verificação: o que já passou se recolhe, para a etapa atual ficar à vista. */
const DEPOIS_DA_VERIFICACAO: EstadoCaso[] = ["em-contestacao", "em-decisao", "executado", "negado"];
const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Mostra o conteúdo inteiro ou, recolhido, atrás de um "Ver ..." que abre ao toque. */
function Recolhivel({ recolhido, resumo, children }: { recolhido: boolean; resumo: string; children: ReactNode }) {
  if (!recolhido) return <>{children}</>;
  return (
    <details className="recolhido">
      <summary>{resumo}</summary>
      {children}
    </details>
  );
}

export function Cartorio({ familia, plano, regras, data, papel }: { familia: Familia; plano: Plano; regras: Regra[]; data: string; papel?: Papel }) {
  if (papel === "confirmador") return <ParaPessoaDeConfianca familia={familia} />;
  return <CartorioDoAssessor familia={familia} plano={plano} regras={regras} data={data} enviaAvisos={papel !== "analista"} />;
}

/**
 * O que a pessoa de confiança vê: só o pedido, quem já confirmou e o botão de confirmar. Ela não decide nem paga,
 * então não vê pareceres, pagamento nem casos-limite. Não confirmar é a forma de negar.
 */
function ParaPessoaDeConfianca({ familia }: { familia: Familia }) {
  const demo = useCasoDemo();
  const titular = nomeDe(familia.titular.id);
  if (!demo) {
    return (
      <section className="caso-vazio" aria-labelledby="caso-titulo">
        <h2 id="caso-titulo" className="caso__frase">
          Nenhum pedido de inventário para {titular}.
        </h2>
        <p className="caso__apoio">Se alguém pedir, você confirma aqui se {titular} faleceu.</p>
        <a className="link-texto" href="#cartorio">
          Entrar como Renata, a assessora
        </a>
      </section>
    );
  }
  const { caso, eventos, retorno } = demo;
  const emVerificacao = ["aberto", "em-verificacao", "pendente"].includes(caso.estado);
  const quando = new Map(caso.confirmacoes.map((c) => [c.pessoaId, c.data]));
  const faltam = caso.confirmadores.filter((p) => !quando.has(p));
  return (
    <div className="caso">
      <section className="caso__topo" aria-labelledby="caso-titulo">
        <div>
          <p className="caso__estado">Você é pessoa de confiança de {titular}</p>
          <h2 id="caso-titulo" className="caso__frase">
            {nomeDe(caso.solicitanteId)} pediu o inventário de {titular} em {dataPorExtenso(caso.abertoEm)}.
          </h2>
          <p className="caso__apoio">
            Confirme só se você sabe que {titular} faleceu. Se não for verdade, não confirme: sem {caso.confirmacoesExigidas} confirmações, nada anda e nada é pago.
          </p>
          <p className={`caso__retorno${retorno ? ` caso__retorno--${retorno.tipo}` : ""}`} role="status">
            {retorno && (
              <>
                {retorno.tipo === "recusa" ? <IconeAtencao /> : <IconeOk />}
                {retorno.tipo === "recusa" ? `Recusado. ${retorno.texto}` : retorno.texto}
              </>
            )}
          </p>
        </div>
      </section>

      <section className="caso__secao" aria-labelledby="caso-confirmacoes">
        <div className="secao__topo">
          <h2 id="caso-confirmacoes">Pessoas de confiança</h2>
          <p className="secao__nota">
            Bastam {caso.confirmacoesExigidas} de {caso.confirmadores.length}
          </p>
        </div>
        <ul className="pendencias__lista">
          {caso.confirmadores.map((p) => {
            const em = quando.get(p);
            return <Item key={p} ok={em !== undefined} rotuloOk="Confirmou" titulo={nomeDe(p)} detalhe={em ? `Confirmou em ${dataPorExtenso(em)}.` : "Ainda não confirmou."} />;
          })}
        </ul>
        <p className="caso__texto">{quantasBastam(caso.confirmacoesExigidas, caso.confirmadores.length)}</p>
        {emVerificacao ? (
          faltam.length > 0 && (
            <Alavancas
              principal={faltam.map((p, i) => (
                <Alavanca key={p} forte={i === 0} cmd={{ tipo: "confirmar", por: p, data: SEM_DATA }}>
                  {`${nomeDe(p)} confirma`}
                </Alavanca>
              ))}
            />
          )
        ) : (
          <p className="caso__texto">{resumoDoCaso(caso, nomeDe, demo.dia)}</p>
        )}
      </section>

      <Trilho caso={caso} eventos={eventos} />
    </div>
  );
}

/** `enviaAvisos`: quem fala com a família é a assessora; o analista só vê se o aviso saiu. */
function CartorioDoAssessor({ familia, plano, regras, data, enviaAvisos }: { familia: Familia; plano: Plano; regras: Regra[]; data: string; enviaAvisos: boolean }) {
  const demo = useCasoDemo();
  const [erroAbertura, setErroAbertura] = useState<string | null>(null);
  const titular = nomeDe(familia.titular.id);

  if (!demo) {
    return (
      <section className="caso-vazio" aria-labelledby="caso-titulo">
        <h2 id="caso-titulo" className="caso__frase">
          Nenhum inventário aberto para a família {familia.nome}.
        </h2>
        <p className="caso__apoio">Se {titular} faltar, a família abre o inventário por aqui.</p>
        <Alavancas
          principal={
            <button
              type="button"
              className="alavanca alavanca--forte"
              onClick={() => setErroAbertura(abrirCasoDemo(familia, plano, regras, data))}
            >
              {nomeDe(cartorioRivera.solicitanteId)} abre o inventário de {titular}
            </button>
          }
        />
        {erroAbertura && (
          <p className="caso__retorno caso__retorno--recusa" role="status">
            {erroAbertura}
          </p>
        )}
      </section>
    );
  }

  const { caso, eventos, dia, retorno, escolhas, ensaioNaAbertura = null } = demo;
  const naDecisao = caso.estado === "em-decisao" || caso.estado === "executado" || (caso.estado === "negado" && !contestacaoQueEncerrou(caso));
  const regra = regras.find((r) => r.id === caso.regra.id && r.versao === caso.regra.versao);

  return (
    <div className="caso">
      <section className="caso__topo" aria-labelledby="caso-titulo">
        <div>
          <p className="caso__estado">
            Inventário de {titular}, aberto em {dataPorExtenso(caso.abertoEm)}
          </p>
          <h2 id="caso-titulo" className="caso__frase">
            {resumoDoCaso(caso, nomeDe, dia)}
          </h2>
          <p className={`caso__retorno${retorno ? ` caso__retorno--${retorno.tipo}` : ""}`} role="status">
            {retorno && (
              <>
                {retorno.tipo === "recusa" ? <IconeAtencao /> : <IconeOk />}
                {retorno.tipo === "recusa" ? `Recusado. ${retorno.texto}` : retorno.texto}
              </>
            )}
          </p>
        </div>
        <div className="caso__dia">
          <p>
            Hoje na simulação
            <strong>
              <time dateTime={dia}>{dataPorExtenso(dia)}</time>
            </strong>
          </p>
          <button type="button" className="alavanca" onClick={reiniciarCaso}>
            Recomeçar o inventário
          </button>
        </div>
      </section>

      <Trilho caso={caso} eventos={eventos} />

      {naDecisao && <DecisaoDoCaso caso={caso} familia={familia} plano={plano} regras={regras} escolhas={escolhas} ensaioNaAbertura={ensaioNaAbertura} />}

      <div className="caso__colunas">
        <div>
          <Verificacao caso={caso} eventos={eventos} regra={regra} />
          <Contestacao caso={caso} dia={dia} />
          <Avisos caso={caso} familia={familia} plano={plano} regras={regrasDoCaso(caso, regras) ?? regras} envia={enviaAvisos} />
        </div>
        <Registro eventos={eventos} recolhido={naDecisao} />
      </div>

      <p className="laudo">
        Aberto em {dataPorExtenso(caso.abertoEm)}.{" "}
        {caso.planoVersao === null
          ? `Sem plano, vale a regra do país ${familia.titular.residencia}.`
          : `Plano versão ${caso.planoVersao}, travado até o fim do inventário.`}{" "}
        Regra {caso.regra.id}, versão {caso.regra.versao}
        {regra?.ficticia === false ? "" : ", FICTÍCIA"}.
      </p>
    </div>
  );
}

/** As cinco etapas do inventário, com o peso do prumo pendurado no estado atual. Também aparece na página do herdeiro. */
export function Trilho({ caso, eventos }: { caso: Caso; eventos: EventoCaso[] }) {
  const atual = caso.estado === "pendente" ? "em-verificacao" : caso.estado;
  const posicao = ETAPAS.indexOf(atual as EstadoCaso);
  const interrompido = INTERROMPIDO[caso.estado];
  const revogado = interrompido !== undefined;
  const fim = caso.estado === "revogado" ? caso.revogacao?.data : (contestacaoQueEncerrou(caso)?.decididaEm ?? caso.pareceres.at(-1)?.data);
  const chegada = (e: EstadoCaso) => eventos.find((x) => x.para === e)?.data;
  const legenda = (e: EstadoCaso, i: number): string => {
    if (e === "em-contestacao" && caso.prazoContestacaoAte) return `até ${dataPorExtenso(caso.prazoContestacaoAte)}`;
    const quando = chegada(e);
    if (quando && (i <= posicao || revogado)) return dataPorExtenso(quando);
    return "";
  };
  return (
    <ol className={`trilho${revogado ? " trilho--revogado" : ""}`} aria-label="Andamento do inventário">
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
              {aqui && caso.estado === "pendente" ? NOME_DO_ESTADO.pendente : NOME_DO_ESTADO[e]}
              {feito && <span className="so-leitor"> (concluído)</span>}
              {aqui && <span className="so-leitor"> (etapa atual)</span>}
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

function Alavanca({ cmd, forte = false, children }: { cmd: Comando; forte?: boolean; children: string }) {
  return (
    <button type="button" className={`alavanca${forte ? " alavanca--forte" : ""}`} onClick={() => executar(cmd)}>
      {children}
    </button>
  );
}

const SEM_DATA = "";

function Item({
  ok,
  titulo,
  detalhe,
  rotuloOk = "Feito",
}: {
  ok: boolean;
  titulo: string;
  detalhe: string;
  rotuloOk?: string;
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
      </div>
    </li>
  );
}

/** Os casos-limite de revogação e de plano travado: o cartório recusa e diz por quê. */
function casosDeRevogacao(caso: Caso): ReactNode[] {
  return [
    <Alavanca key="vivo" cmd={{ tipo: "revogar", motivo: "O titular está vivo", por: caso.titularId, data: SEM_DATA }}>
      {`${nomeDe(caso.titularId)} aparece vivo e revoga`}
    </Alavanca>,
    <Alavanca key="ana" cmd={{ tipo: "revogar", motivo: "Quero desfazer o inventário", por: "ana", data: SEM_DATA }}>
      Ana tenta revogar
    </Alavanca>,
    <Alavanca key="plano" cmd={{ tipo: "versionar-plano", versao: (caso.planoVersao ?? 0) + 1, por: "assessor", data: SEM_DATA }}>
      Assessor tenta mudar o plano
    </Alavanca>,
  ];
}

/** Botão da demonstração que não é um comando pronto (a tela consulta o registro civil antes). */
function AlavancaDe({ acao, forte = false, children }: { acao: () => void; forte?: boolean; children: string }) {
  return (
    <button type="button" className={`alavanca${forte ? " alavanca--forte" : ""}`} onClick={acao}>
      {children}
    </button>
  );
}

/** O item da certidão: conferida no registro oficial, recusada por ele, ou ainda por enviar. */
function itemDaCertidao(caso: Caso, eventos: EventoCaso[], solicitante: string): { ok: boolean; detalhe: string } {
  const c = caso.certidao;
  if (c) return { ok: true, detalhe: `Conferida no ${caso.fonteDoObito}: nº ${c.codigo}, falecimento em ${dataPorExtenso(c.dataDoObito)}.` };
  const recusada = eventos.findLast((e) => e.tipo === "CertidaoRecusada");
  if (recusada?.tipo === "CertidaoRecusada") return { ok: false, detalhe: `A certidão nº ${recusada.codigo} foi recusada. ${recusada.motivo}` };
  return { ok: false, detalhe: `${solicitante} envia o número da certidão, e o ${caso.fonteDoObito} confere.` };
}

function Verificacao({ caso, eventos, regra }: { caso: Caso; eventos: EventoCaso[]; regra: Regra | undefined }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const emVerificacao = ["aberto", "em-verificacao", "pendente"].includes(caso.estado);
  const concluida = DEPOIS_DA_VERIFICACAO.includes(caso.estado);
  const solicitante = nomeDe(caso.solicitanteId);
  const confirmaram = caso.confirmacoes.map((c) => c.pessoaId);
  const faltam = caso.confirmadores.filter((p) => !confirmaram.includes(p));
  const confirmados = caso.confirmadores.filter((p) => confirmaram.includes(p));
  const procuracao = "Procuração da Ana para o representante no país B";
  const pedidaProcuracao = caso.documentosPedidos.includes(procuracao);
  const docsFaltando = caso.documentosExigidos.filter((d) => !caso.documentosRecebidos.includes(d));

  // A ação seguinte da história fica à vista (a primeira em destaque); as recusas do cartório, nos casos-limite.
  const comando = (cmd: Comando) => () => executar(cmd);
  const proximas: { acao: () => void; texto: string }[] = [
    ...(caso.certidao ? [] : [{ acao: () => enviarCertidaoDemo(CODIGO_DA_CERTIDAO), texto: `${solicitante} envia a certidão de óbito` }]),
    ...docsFaltando.map((d) => ({ acao: comando({ tipo: "enviar-documento", documento: d, por: caso.solicitanteId, data: SEM_DATA }), texto: `${solicitante} envia a ${minuscula(d)}` })),
    ...(caso.biometria ? [] : [{ acao: comando({ tipo: "biometria", por: caso.solicitanteId, data: SEM_DATA }), texto: `${solicitante} faz a biometria` }]),
    ...faltam.map((p) => ({ acao: comando({ tipo: "confirmar", por: p, data: SEM_DATA }), texto: `${nomeDe(p)} confirma` })),
    ...(pedidaProcuracao ? [{ acao: comando({ tipo: "enviar-documento", documento: procuracao, por: "ana", data: SEM_DATA }), texto: "Ana envia a procuração" }] : []),
  ];
  const principal = proximas.map((p, i) => (
    <AlavancaDe key={p.texto} forte={i === 0} acao={p.acao}>
      {p.texto}
    </AlavancaDe>
  ));
  const certidao = itemDaCertidao(caso, eventos, solicitante);

  const lista = (
    <ul className="pendencias__lista">
      <Item ok={certidao.ok} rotuloOk="Conferida" titulo="Certidão de óbito" detalhe={certidao.detalhe} />
      {caso.documentosExigidos.map((d) => {
        const ok = caso.documentosRecebidos.includes(d);
        return <Item key={d} ok={ok} titulo={d} detalhe={ok ? "Recebida." : `${solicitante} envia pela página do inventário.`} />;
      })}
      <Item
        ok={caso.biometria}
        titulo={`Biometria de ${solicitante}`}
        detalhe={caso.biometria ? "Conferida." : `${solicitante} confirma a própria identidade.`}
      />
      <Item
        ok={confirmaram.length >= caso.confirmacoesExigidas}
        titulo={`${Math.min(confirmaram.length, caso.confirmacoesExigidas)} de ${caso.confirmacoesExigidas} confirmações`}
        detalhe={
          `${juntar(caso.confirmadores.map(nomeDe))} podem confirmar. Bastam ${caso.confirmacoesExigidas}.` +
          (confirmados.length > 0 ? ` ${juntar(confirmados.map(nomeDe))} já ${confirmados.length === 1 ? "confirmou" : "confirmaram"}.` : "")
        }
      />
      {caso.documentosPedidos.length > 0 && (
        <Item
          ok={false}
          titulo="Pedido do analista"
          detalhe={`Falta ${juntar(caso.documentosPedidos.map((d) => `a ${minuscula(d)}`))}.`}
        />
      )}
    </ul>
  );

  return (
    <section className="caso__secao" aria-labelledby="caso-verificacao">
      <div className="secao__topo">
        <h2 id="caso-verificacao">Verificação do óbito</h2>
        <p className="secao__nota">
          {faltasDoCaso(caso, nomeDe).length === 0 ? "Concluída" : `${caso.confirmacoes.length} de ${caso.confirmacoesExigidas} confirmações`}
        </p>
      </div>
      <Recolhivel recolhido={concluida} resumo="Ver documentos e confirmações">
        {lista}
      </Recolhivel>
      {emVerificacao && (
        <Alavancas principal={principal}>
          <AlavancaDe acao={() => enviarCertidaoDemo(CODIGO_FALSO)}>{`${solicitante} envia uma certidão falsa`}</AlavancaDe>
          {confirmados.map((p) => (
            <Alavanca key={p} cmd={{ tipo: "confirmar", por: p, data: SEM_DATA }}>
              {`${nomeDe(p)} confirma de novo`}
            </Alavanca>
          ))}
          <Alavanca cmd={{ tipo: "confirmar", por: caso.solicitanteId, data: SEM_DATA }}>{`${solicitante} tenta confirmar`}</Alavanca>
          {/* A procuração só faz sentido quando a Ana mora no país B (mudança confirmada na aba Mudanças). */}
          {caso.jurisdicoes.includes("B") && !pedidaProcuracao && !caso.documentosRecebidos.includes(procuracao) && (
            <Alavanca cmd={{ tipo: "pedir-documento", documento: procuracao, por: caso.analistaId, data: SEM_DATA }}>
              Analista pede a procuração da Ana
            </Alavanca>
          )}
          {casosDeRevogacao(caso)}
        </Alavancas>
      )}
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
            {aberta ? `Fechar regra ${regra.id}` : `Ver regra ${regra.id}`}
          </button>
          <blockquote id={id} hidden={!aberta} className="citacao">
            <p className="citacao__fonte">
              Regra {regra.id}, versão {regra.versao}, país {regra.pais}
              {regra.ficticia ? ", FICTÍCIA" : ""}
            </p>
            <p>{regra.texto}</p>
            {regra.inspiracao && <p className="citacao__origem">De onde vem: {regra.inspiracao}</p>}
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
  const correndo = noPrazo && !aberta && prazo !== null && dia <= prazo;
  const n = caso.contestacoes.length;
  let situacao: string;
  const encerrou = contestacaoQueEncerrou(caso);
  if (encerrou) situacao = `O inventário parou com a contestação de ${nomeDe(encerrou.pessoaId)}. O plano continua travado.`;
  else if (!prazo) situacao = `Depois da verificação, qualquer interessado tem ${caso.prazoContestacaoDias} dias para contestar.`;
  else if (aberta) situacao = `O prazo fica parado até o analista decidir a contestação de ${nomeDe(aberta.pessoaId)}.`;
  else if (noPrazo) {
    const faltam = diasEntre(dia, prazo);
    situacao =
      faltam > 0
        ? `Prazo até ${dataPorExtenso(prazo)}. ${faltam === 1 ? "Falta 1 dia." : `Faltam ${faltam} dias.`}`
        : faltam === 0
          ? "Hoje é o último dia para contestar."
          : `O prazo acabou em ${dataPorExtenso(prazo)}.`;
  } else situacao = `Prazo encerrado em ${dataPorExtenso(prazo)}.`;

  const principal: ReactNode = aberta ? (
    <>
      <Alavanca forte cmd={{ tipo: "decidir-contestacao", contestacao: aberta.numero, procedente: false, por: caso.analistaId, data: SEM_DATA }}>
        Analista nega a contestação
      </Alavanca>
      <Alavanca cmd={{ tipo: "decidir-contestacao", contestacao: aberta.numero, procedente: true, por: caso.analistaId, data: SEM_DATA }}>
        Analista aceita a contestação
      </Alavanca>
    </>
  ) : correndo ? (
    <>
      <button type="button" className="alavanca alavanca--forte" onClick={() => adiantarDias(caso.prazoContestacaoDias + 1)}>
        Passar {caso.prazoContestacaoDias + 1} dias
      </button>
    </>
  ) : (
    <Alavanca forte cmd={{ tipo: "encerrar-prazo", data: SEM_DATA }}>
      Encerrar o prazo
    </Alavanca>
  );

  return (
    <section className="caso__secao" aria-labelledby="caso-contestacao">
      <div className="secao__topo">
        <h2 id="caso-contestacao">Contestações</h2>
        <p className="secao__nota">{n === 0 ? "Nenhuma" : n === 1 ? "1 contestação" : `${n} contestações`}</p>
      </div>
      <p className="caso__texto">{situacao}</p>
      {/* Quem não foi avisado e acha que tem direito pede pelo edital público, sem conta (ex.: Renato). */}
      <a className="link-texto" href="#/edital">
        Ver o edital público
      </a>
      {n > 0 && (
        <ul className="caso__contestacoes">
          {caso.contestacoes.map((c) => (
            <li key={c.numero}>
              <span className="num">{dataPorExtenso(c.data)}</span>, {nomeDe(c.pessoaId)} contestou: "{c.motivo}"{/[.!?]$/.test(c.motivo) ? "" : "."}{" "}
              <b>{c.decisao === "aberta" ? "Com o analista" : c.decisao === "procedente" ? "Aceita" : "Negada"}</b>
            </li>
          ))}
        </ul>
      )}
      {noPrazo && (
        <Alavancas principal={principal}>
          {correndo && (
            <Alavanca cmd={{ tipo: "contestar", motivo: "Quero conferir a certidão de óbito", por: "ana", data: SEM_DATA }}>
              Ana contesta
            </Alavanca>
          )}
          {correndo && <Alavanca cmd={{ tipo: "encerrar-prazo", data: SEM_DATA }}>Encerrar o prazo antes da hora</Alavanca>}
          {casosDeRevogacao(caso)}
        </Alavancas>
      )}
    </section>
  );
}

/** O endereço desta página, para os links da mensagem (página do herdeiro e edital). */
const enderecoBase = () => (typeof location === "undefined" ? "" : `${location.origin}${location.pathname}`);

function Avisos({ caso, familia, plano, regras, envia }: { caso: Caso; familia: Familia; plano: Plano; regras: Regra[]; envia: boolean }) {
  const assessora = contaDe("assessor").nome;
  return (
    <section className="caso__secao" aria-labelledby="caso-avisos">
      <div className="secao__topo">
        <h2 id="caso-avisos">Avisos</h2>
        <p className="secao__nota">
          {caso.avisos.length} de {caso.herdeiros.length} herdeiros
        </p>
      </div>
      {envia && (
        <p className="caso__texto avisos__nota">
          Na demo, o botão abre o seu WhatsApp com o texto pronto. Num produto real, a mensagem sai do WhatsApp oficial da corretora e por e-mail.
        </p>
      )}
      <ul className="avisos">
        {caso.avisos.map((a) => {
          const d = destinatarioDoAviso(a.herdeiroId, familia, caso.planoVersao === null ? null : plano, regras, caso.abertoEm);
          const texto = mensagemDoAviso(d, familia, assessora, enderecoBase());
          const pessoa = familia.pessoas.find((p) => p.id === a.herdeiroId);
          return (
            <li key={a.herdeiroId} className="aviso">
              <div className="aviso__topo">
                <h3>{pessoa?.nome ?? nomeDe(a.herdeiroId)}</h3>
                <span className="aviso__vinculo">{vinculoPorExtenso(familia.vinculos.find((v) => v.pessoaId === a.herdeiroId), nomeDe, pessoa?.genero)}</span>
              </div>
              <p className="aviso__estado">
                Aviso de <span className="num">{dataPorExtenso(a.data)}</span>, {NOME_DO_CANAL[a.canal]}
                {d.responsavel ? `, para ${nomeDe(d.paraId)}, o responsável` : ""}.{" "}
                {caso.identificados.includes(a.herdeiroId) ? "Já provou quem é." : "Ainda não provou quem é."}
              </p>
              <div className="aviso__acoes">
                {envia && (
                  <>
                    <a className="botao" href={linkDoWhatsApp(texto)} target="_blank" rel="noopener">
                      Abrir no WhatsApp
                    </a>
                    <BotaoCopiar texto={texto} />
                  </>
                )}
                <a className="link-texto" href={`#/indicado/${a.herdeiroId}`}>
                  Abrir a página de {nomeDe(a.herdeiroId)}
                </a>
              </div>
              {envia && (
                <details className="recolhido">
                  <summary>Ver a mensagem</summary>
                  <p className="aviso__mensagem">{texto}</p>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function BotaoCopiar({ texto }: { texto: string }) {
  const [copiada, setCopiada] = useState<boolean | null>(null);
  const copiar = () => {
    if (!navigator.clipboard) return setCopiada(false);
    navigator.clipboard.writeText(texto).then(
      () => setCopiada(true),
      () => setCopiada(false),
    );
  };
  return (
    <>
      <button type="button" className="botao" onClick={copiar}>
        Copiar mensagem
      </button>
      <span className="aviso__copiada" role="status">
        {copiada === true ? "Copiada." : copiada === false ? "Não deu para copiar. Abra a mensagem e copie à mão." : ""}
      </span>
    </>
  );
}

function Registro({ eventos, recolhido }: { eventos: EventoCaso[]; recolhido: boolean }) {
  return (
    <section className="caso__secao caso__registro" aria-labelledby="caso-registro">
      <div className="secao__topo">
        <h2 id="caso-registro">Histórico do inventário</h2>
        <p className="secao__nota">{eventos.length === 1 ? "1 registro" : `${eventos.length} registros`}</p>
      </div>
      <Recolhivel recolhido={recolhido} resumo="Ver o histórico">
        <ol className="registro">
          {eventos.map((e, i) => (
            <li key={i} className="registro__item">
              <span className="registro__data num">{dataPorExtenso(e.data)}</span>
              <span>
                {eventoPorExtenso(e, nomeDe)}
                {e.de !== null && e.de !== e.para && <span className="registro__mudanca">{ENTRADA_NA_ETAPA[e.para]}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Recolhivel>
    </section>
  );
}
