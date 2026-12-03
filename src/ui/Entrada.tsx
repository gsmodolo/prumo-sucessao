// A entrada: as seis contas da história, penduradas no fio de prumo na ordem em que a herança acontece. Uma conta
// fica aberta (em branco, com o botão Entrar): de início a assessora, por onde a demonstração começa. Tocar em outro
// nome abre aquele e fecha o anterior; o foco vai para a conta aberta, e Enter entra.
// Entrar é seguir um link, sem senha nem cadastro (checklist 9.2-A). O peso fica em quem recebe.
import { useEffect, useRef, useState } from "react";
import lina from "./imagens/lina-ola.png";
import { Marca } from "./Marca";
import { AVISO_REINICIO } from "./MenuDaConta";
import { abrirGuia } from "./Guia";
import { Rodape } from "./Rodape";
import { CONTAS, contaDe } from "./rota";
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
  // A conta aberta: começa na assessora; tocar em outro nome abre aquele e fecha o anterior.
  const [escolhida, escolher] = useState(contaDe("assessor").id);
  const aberta = useRef<HTMLAnchorElement>(null);
  const [mudou, marcarMudanca] = useState(false);
  useEffect(() => {
    if (mudou) aberta.current?.focus();
  }, [escolhida, mudou]);

  return (
    <div className="portal">
      <div className="portal__dentro">
        <header className="portal__abertura">
          <Marca />
          <h1 className="portal__frase">A vida mudou. O plano, não.</h1>
          <p className="portal__apoio">
            O Prumo avisa quando a família muda e o plano de herança fica para trás. Quando a hora chegar, cada herdeiro recebe exatamente o que foi simulado.
          </p>
          <button type="button" className="portal__guia" onClick={() => abrirGuia("entrada")}>
            Como usar a demonstração
          </button>
          <div className="portal__lina">
            <img src={lina} alt="A Lina, mascote da Glina, acenando" width={72} height={90} />
            <p>
              <b>Lina:</b> eu explico cada tela e cada regra. Conselho de investimento eu não dou.
            </p>
          </div>
        </header>

        <main className="portal__contas">
          <div className="portal__fio" aria-hidden="true">
            <Peso />
          </div>
          <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          <h2 className="portal__titulo">Entrar</h2>
          {reiniciada && (
            <p className="portal__aviso" role="status">
              Demonstração reiniciada.
            </p>
          )}

          <ul className="contas">
            {CONTAS.map((c) =>
              c.id === escolhida ? (
                <li key={c.id}>
                  <a ref={aberta} className="principal" href={c.href}>
                    <span className="principal__nome">{c.nome}</span>
                    <span className="principal__faz">
                      {c.papel && `${c.papel}. `}
                      {c.faz}.
                    </span>
                    <span className="principal__entrar">Entrar</span>
                  </a>
                </li>
              ) : (
                <li key={c.id}>
                  <button
                    type="button"
                    className="outra"
                    onClick={() => {
                      escolher(c.id);
                      marcarMudanca(true);
                    }}
                  >
                    <span className="outra__nome">{c.nome}</span>
                    {c.papel && <span className="outra__papel">{c.papel}</span>}
                  </button>
                </li>
              ),
            )}
          </ul>
        </main>
      </div>
      <footer className="portal__rodape">
        <Rodape />
      </footer>
    </div>
  );
}
