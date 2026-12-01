// A marca: um prumo, o peso de corpo reto e ponta cônica pendurado num fio. O pedreiro o usa para achar a vertical; o
// marinheiro, para sondar o fundo antes de passar. "Fora de prumo" é o plano que a vida entortou.
// O mesmo peso laranja marca, na régua do ensaio, o mês em que o último herdeiro termina de receber.
// O desenho é o mesmo do favicon (index.html): mudar um, mudar o outro.
export function Marca() {
  return (
    <span className="marca">
      <svg className="marca__simbolo" viewBox="7 0 18 32" width="14" height="25" aria-hidden="true" focusable="false">
        <path d="M16 1.5V8.5" className="marca__fio" />
        <rect x="12.25" y="8" width="7.5" height="3.5" rx="1" className="marca__tampa" />
        <path d="M8.5 12.2h15v6.3L16 31 8.5 18.5Z" className="marca__peso" />
      </svg>
      Prumo
    </span>
  );
}
