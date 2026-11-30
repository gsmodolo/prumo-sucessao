// Página inicial provisória da fatia 0: prova que o deploy público funciona.
// As telas reais (carteira, ficha, ensaio, cartório) chegam a partir da fatia 1.
export function App() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 720, margin: "0 auto", padding: "2rem 1rem" }}>
      <p style={{ background: "#fff3cd", padding: "0.5rem 1rem", borderRadius: 6 }}>
        Demonstração: todos os nomes, países e regras são <strong>FICTÍCIOS</strong>.
      </p>
      <h1>Prumo</h1>
      <p><strong>A vida mudou, o plano não.</strong></p>
      <p>Ensaio da herança: veja hoje quem recebe o quê, quando, quanto custa e o que falta.</p>
      <p>Em construção.</p>
    </main>
  );
}
