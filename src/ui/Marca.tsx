// A marca: um prumo (fio fino, tampa, corpo reto, sulco e cone) e o nome "Prumo" desenhado em traço único, sem fonte.
// O pedreiro usa o prumo para achar a vertical; o marinheiro, para sondar o fundo antes de passar. "Fora de prumo" é o
// plano que a vida entortou. O peso é o único laranja da peça, o mesmo que marca, na régua do ensaio, o mês em que o
// último herdeiro termina de receber.
// Geometria gerada por `docs/marca/gera_marca.py`: o símbolo está na grade de 32 e o nome tem altura
// de maiúscula 100. A tampa alinha com a altura das maiúsculas, e a ponta desce abaixo da linha de base.
export function Marca() {
  return (
    <span className="marca">
      <svg
        className="marca__desenho"
        viewBox="-1 -44 436 157"
        width="72"
        height="26"
        role="img"
        aria-label="Prumo"
        focusable="false"
      >
        <g transform="translate(-50.45 -42.38) scale(5.045)">
          <path d="M16 0.6V9" className="marca__fio" />
          <rect x="13.6" y="8.4" width="4.8" height="2.7" rx="0.6" className="marca__tampa" />
          <path d="M10 13.1Q10 11.6 11.5 11.6H20.5Q22 11.6 22 13.1V18.2H10Z" className="marca__peso" />
          <path d="M10 19.2H22L16 30.6Z" className="marca__peso" />
        </g>
        <g transform="translate(90.54 0)" className="marca__nome">
          <path d="M7 100V7H33A24.5 24.5 0 0 1 33 56H7" />
          <path transform="translate(75 0)" d="M7 100V28M7 64C7 44 16 35 37 35" />
          <path transform="translate(118 0)" d="M7 28V75A21 21 0 0 0 49 75M49 28V100" />
          <path transform="translate(184 0)" d="M7 28V100M7 53A17.5 17.5 0 0 1 42 53V100M42 53A17.5 17.5 0 0 1 77 53V100" />
          <ellipse cx="309" cy="64" rx="26.5" ry="29" />
        </g>
      </svg>
    </span>
  );
}
