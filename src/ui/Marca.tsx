// A marca: um prumo (o fio com o peso que o pedreiro usa para achar a vertical) e o nome.
// "Fora de prumo" é o plano que a vida entortou; o símbolo diz isso sem texto.
export function Marca() {
  return (
    <span className="marca">
      <svg className="marca__simbolo" viewBox="0 0 32 32" width="34" height="34" aria-hidden="true" focusable="false">
        <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="4" className="marca__fundo" />
        <path d="M8 5.5h16" className="marca__trave" />
        <path d="M16 5.5v8" className="marca__fio" />
        <path d="M16 12.5 21 17.5 16 27 11 17.5Z" className="marca__peso" />
        <path d="M11 17.5h10" className="marca__cinta" />
      </svg>
      <span className="marca__nome">Prumo</span>
      <span className="marca__linha">Ensaio da herança</span>
    </span>
  );
}
