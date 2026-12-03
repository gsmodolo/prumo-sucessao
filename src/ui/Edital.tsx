// O edital público: os inventários com prazo correndo, para quem não foi avisado e acha que tem direito. Sem conta,
// sem senha. Mostra só de quem é o inventário e o prazo, nunca valor, plano ou herdeiros. O pedido vira contestação
// no motor; quem decide é o analista. Inspiração: no inventário judicial, o CPC (art. 626, § 1º) manda citar por
// edital os interessados incertos.
import { type FormEvent, useState } from "react";
import { familiaRivera } from "../dados";
import { Barra } from "./Barra";
import { executar, useCasoDemo } from "./casoDemo";
import { dataPorExtenso } from "./formato";
import { contestacaoQueEncerrou } from "./formatoCartorio";
import { type PedidoNoEdital, RENATO, VINCULOS_DO_EDITAL, editalDoCaso, pedidoPeloEdital } from "./formatoEdital";
import { IconeOk } from "./Icones";
import "./versoes.css";
import "./edital.css";

export function Edital() {
  const demo = useCasoDemo();
  const caso = demo?.caso ?? null;
  const edital = editalDoCaso(caso, demo?.dia ?? "");

  return (
    <>
      <header className="mastro">
        <Barra papel="interessado" />
      </header>

      <main className="pagina indicado edital">
        <section className="indicado__abertura edital__abertura" aria-labelledby="edital-titulo">
          <div>
            <p className="caso__estado">Edital público do cartório</p>
            <h1 id="edital-titulo" className="indicado__titulo">
              Inventários abertos
            </h1>
            <p className="caso__apoio">O edital torna o inventário público para quem não foi avisado e acha que tem direito.</p>
          </div>
        </section>

        {edital.tipo === "nenhum" && <p className="caso__texto edital__vazio">Nenhum inventário aberto agora.</p>}
        {edital.tipo === "aguardando" && (
          <p className="caso__texto edital__vazio">
            Há um inventário em verificação. O edital sai quando o óbito for conferido.
          </p>
        )}
        {edital.tipo === "aberto" && caso && (
          <>
            <section className="caso__secao" aria-labelledby="edital-inventario">
              <div className="secao__topo">
                <h2 id="edital-inventario">Inventário de {familiaRivera.titular.nome}</h2>
                <p className="secao__nota">Cartório do país {caso.jurisdicoes[0]}</p>
              </div>
              <dl className="indicado__numeros">
                <div>
                  <dt>Aberto em</dt>
                  <dd className="num">{dataPorExtenso(edital.abertoEm)}</dd>
                </div>
                <div>
                  <dt>Pedidos até</dt>
                  <dd className="num">{dataPorExtenso(edital.prazoAte)}</dd>
                </div>
              </dl>
            </section>
            <Pedido correndo={edital.correndo} prazoAte={edital.prazoAte} />
          </>
        )}
      </main>

      <footer className="rodape">
        <p>Este edital nunca pede senha nem pagamento. Pessoas, países e regras são fictícios.</p>
      </footer>
    </>
  );
}

const INICIAL: PedidoNoEdital = {
  nome: "Renato Lopes",
  vinculo: "filho",
  prova: "Certidão de nascimento com o nome de Carlos como pai",
  contato: "renato.lopes@example.com",
};

function Pedido({ correndo, prazoAte }: { correndo: boolean; prazoAte: string }) {
  const demo = useCasoDemo()!;
  const [pedido, setPedido] = useState(INICIAL);
  const [falta, setFalta] = useState<string | null>(null);
  const meu = demo.caso.contestacoes.find((c) => c.pessoaId === RENATO);
  const mudar = (campo: keyof PedidoNoEdital) => (e: { target: { value: string } }) => setPedido({ ...pedido, [campo]: e.target.value });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const cmd = pedidoPeloEdital(pedido);
    if ("falta" in cmd) return setFalta(cmd.falta);
    setFalta(null);
    executar(cmd);
  };

  let corpo;
  if (meu) {
    const encerrou = contestacaoQueEncerrou(demo.caso);
    corpo = (
      <p className="caso__retorno caso__retorno--nada-mudou" role="status">
        <IconeOk />
        {meu.decisao === "aberta"
          ? "Recebido. O pagamento fica parado até o analista decidir. Você recebe a resposta no contato informado."
          : meu.decisao === "procedente"
            ? `O analista aceitou o seu pedido em ${dataPorExtenso(meu.decididaEm ?? meu.data)}.${encerrou ? " O inventário parou e nada foi pago. Quem é herdeiro, a Justiça decide." : ""}`
            : `O analista negou o seu pedido em ${dataPorExtenso(meu.decididaEm ?? meu.data)}. Você ainda pode procurar a Justiça.`}
      </p>
    );
  } else if (!correndo) {
    corpo = <p className="caso__texto">O prazo para pedir acabou em {dataPorExtenso(prazoAte)}.</p>;
  } else {
    corpo = (
      <form className="edital__form" onSubmit={enviar} noValidate>
        <p className="caso__texto">Se você acha que tem direito e não foi avisado, conte aqui. Até o analista decidir, ninguém recebe.</p>
        <label className="campo">
          Nome
          <input value={pedido.nome} readOnly aria-describedby="edital-nome-nota" />
          <span id="edital-nome-nota" className="campo__ajuda">Na demo, o pedido sai em nome do Renato.</span>
        </label>
        <fieldset className="edital__vinculo">
          <legend>Vínculo com {familiaRivera.titular.nome.split(" ")[0]}</legend>
          {VINCULOS_DO_EDITAL.map((v) => (
            <label key={v.id} className="edital__opcao">
              <input type="radio" name="vinculo" value={v.id} checked={pedido.vinculo === v.id} onChange={() => setPedido({ ...pedido, vinculo: v.id })} />
              {v.rotulo}
            </label>
          ))}
        </fieldset>
        <label className="campo campo--largo edital__campo">
          O que você pode provar
          <textarea rows={2} value={pedido.prova} onChange={mudar("prova")} />
        </label>
        <label className="campo edital__campo">
          Contato para a resposta
          <input value={pedido.contato} onChange={mudar("contato")} autoComplete="off" />
          <span className="campo__ajuda">E-mail ou telefone. Fica com o cartório, fora do inventário.</span>
        </label>
        {falta && (
          <p className="campo__erro" role="alert">
            {falta}
          </p>
        )}
        <p className="edital__acoes">
          <button type="submit" className="botao botao--principal">
            Enviar o pedido
          </button>
        </p>
      </form>
    );
  }

  return (
    <section className="caso__secao" aria-labelledby="edital-pedido">
      <div className="secao__topo">
        <h2 id="edital-pedido">Acho que tenho direito a esta herança</h2>
      </div>
      {corpo}
    </section>
  );
}
