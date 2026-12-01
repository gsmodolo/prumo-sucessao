// A marca: um prumo (o fio com o peso que o pedreiro usa para achar a vertical) e o nome.
// "Fora de prumo" é o plano que a vida entortou; o símbolo diz isso sem texto.
// O mesmo peso marca, na régua do ensaio, o mês em que o último herdeiro termina de receber.
export function Marca() {
  return (
    <span className="marca">
      <svg className="marca__simbolo" viewBox="0 0 20 28" width="15" height="21" aria-hidden="true" focusable="false">
        <path d="M3 1.5h14" className="marca__trave" />
        <path d="M10 1.5v8" className="marca__fio" />
        <path d="M10 9 15 15.5 10 26.5 5 15.5Z" className="marca__peso" />
      </svg>
      <span className="marca__nome">Prumo</span>
    </span>
  );
}
