// A entrada: as cinco contas da história, penduradas no fio de prumo na ordem em que a herança acontece.
// Entrar é seguir um link, sem senha nem cadastro (checklist 9.2-A). O peso fica em quem recebe.
import { useState } from "react";
import { useCasoDemo } from "./casoDemo";
import lina from "./imagens/lina-ola.png";
import { Marca } from "./Marca";
import { AVISO_REINICIO } from "./MenuDaConta";
import { Rodape } from "./Rodape";
import { MOMENTOS } from "./rota";
import "./portal.css";

function lerAvisoDeReinicio(): boolean {
  try {
    const havia = sessionStorage.getItem(AVISO_REINICIO) !== null;
    sessionStorage.removeItem(AVISO_REINICIO);
    return havia;
  } catch {
    return false;
  }
}

/** O peso do prumo, na mesma geometria da marca (sem o fio, que é a linha da página). */
const Peso = () => (
  <svg className="portal__peso" viewBox="9 8 14 23" width="28" height="46" aria-hidden="true" focusable="false">
    <rect x="13.6" y="8.4" width="4.8" height="2.7" rx="0.6" className="marca__tampa" />
    <path d="M10 13.1Q10 11.6 11.5 11.6H20.5Q22 11.6 22 13.1V18.2H10Z" className="marca__peso" />
    <path d="M10 19.2H22L16 30.6Z" className="marca__peso" />
  </svg>
);

export function Entrada() {
  const [reiniciada] = useState(lerAvisoDeReinicio);
  const semInventario = useCasoDemo() === null;

  return (
    <div className="portal">
      <div className="portal__dentro">
        <header className="portal__abertura">
          <Marca />
          <h1 className="portal__frase">A vida mudou. O plano, não.</h1>
          <p className="portal__apoio">
            Veja hoje o que cada herdeiro receberia. Quando a hora chegar, o cartório paga o mesmo plano.
          </p>
          <div className="portal__lina">
            <img src={lina} alt="A Lina, mascote da Glina, acenando" width={72} height={90} />
            <p>
              <b>Lina:</b> eu explico cada regra. Quem decide são as pessoas.
            </p>
          </div>
        </header>

        <main className="portal__contas">
          <div className="portal__fio" aria-hidden="true">
            <Peso />
          </div>
          <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          <h2 className="portal__titulo">Entrar</h2>
          <p className="portal__apoio">Escolha uma conta. Nenhuma pede senha.</p>
          {reiniciada && (
            <p className="portal__aviso" role="status">
              Demonstração reiniciada.
            </p>
          )}

          {MOMENTOS.map((m) => (
            <section key={m.id} className="momento" aria-labelledby={`momento-${m.id}`}>
              <h3 id={`momento-${m.id}`} className="momento__titulo">
                {m.titulo}
              </h3>
              <ul>
                {m.contas.map((c) => (
                  <li key={c.id}>
                    <a className="acesso" href={c.href}>
                      <span className="acesso__quem">
                        <span className="acesso__nome">{c.nome}</span>
                        {c.papel && <span className="acesso__papel">{c.papel}</span>}
                      </span>
                      <span className="acesso__faz">{c.faz}</span>
                      <span className={`acesso__entrar${c.id === "assessor" ? " acesso__entrar--forte" : ""}`}>Entrar</span>
                    </a>
                  </li>
                ))}
              </ul>
              {m.id === "inventario" && semInventario && (
                <p className="momento__nota">O inventário ainda não foi aberto. Renata abre na família Rivera, aba Cartório.</p>
              )}
            </section>
          ))}
        </main>
      </div>
      <footer className="portal__rodape">
        <Rodape />
      </footer>
    </div>
  );
}
