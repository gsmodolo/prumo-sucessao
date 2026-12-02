// A faixa da demonstração, no topo de toda tela: ver como cada papel (1 clique, sem login) e reiniciar.
import { reiniciarDemo } from "../adaptadores/reiniciar";
import { PAPEIS, type Papel } from "./rota";

/** Aviso de uma linha que sobrevive ao recarregar: a carteira mostra "a demo voltou ao começo". */
export const AVISO_REINICIO = "prumo-reiniciada";

function reiniciar() {
  reiniciarDemo();
  try {
    sessionStorage.setItem(AVISO_REINICIO, "1");
  } catch {
    // sem armazenamento: recomeça sem o aviso
  }
  // O estado em memória (caso, histórico, sinais) também volta ao começo: recarrega na carteira.
  history.replaceState(null, "", `${location.pathname}#/carteira`);
  location.reload();
}

const IconeRecomecar = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.78" />
    <path d="M2.5 2.5v2.75h2.75" />
  </svg>
);

export function BarraDaDemo({ papel }: { papel: Papel }) {
  return (
    <div className="demo">
      <div className="demo__dentro">
        <nav className="demo__papeis" aria-label="Ver a demonstração como">
          <span className="demo__rotulo" aria-hidden="true">
            Ver como
          </span>
          <ul>
            {PAPEIS.map((p) => (
              <li key={p.id}>
                <a className="demo__papel" href={p.href} aria-label={`${p.rotulo}, ${p.quem}`} aria-current={p.id === papel ? "page" : undefined}>
                  {p.rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button type="button" className="demo__reiniciar" onClick={reiniciar}>
          <IconeRecomecar />
          Reiniciar demo
        </button>
      </div>
    </div>
  );
}
