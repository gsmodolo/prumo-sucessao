# Direção de design do Prumo

Rascunho 2 (30/11, noite: a 2ª versão foi reprovada pelo P1 por falta de personalidade). Vale para toda tela. Antes de criar ou mudar uma tela, carregue a skill `frontend-design` e releia este arquivo.

## Para quem
O **assessor de investimentos**, no computador, muitas vezes **durante a reunião**, virando a tela para o titular. Ele espera uma ferramenta de wealth management: sóbria, confiável e precisa, sem cara de planilha nem de app de banco popular. O titular e os herdeiros veem as mesmas telas e precisam entender sem ajuda.

## Feito por gente: clássico, anterior à IA
**Alvo:** parecer obra de um designer de produto experiente, com o rigor do software financeiro sério e do impresso editorial: relatório anual, extrato de private bank, tabela de jornal de economia. É clássico no sentido de atemporal, não de antigo.
- **Grid rigoroso** e alinhamento à esquerda; a hierarquia vem da tipografia, não de efeito.
- **Bordas finas e cores chapadas** no lugar de sombras e gradientes.
- **Densidade honesta:** tabelas e números bem compostos valem mais que cartões vazios.
- **Ícones de linha** de uma só família, usados com parcimônia.
- **Microcopy específico** do domínio, como "A Ana precisa de representante no país B". Nunca frase genérica.

**Evitar no produto:** gradiente roxo-azul, glassmorphism, emoji como ícone, ✨, cartão muito arredondado com sombra grande, hero centralizado com slogan genérico, ilustração 3D genérica, a mesma fonte padrão em tudo.

**Teste:** se a tela pudesse ser de qualquer startup de 2025, refaça.

## Cinco princípios
1. **Humano antes de número.** A família está no centro: cada pessoa aparece com nome e vínculo (placa de nome, nunca avatar de iniciais). Fala-se de "a Ana recebe", nunca de "beneficiário 2". Os textos são da Lina, em português simples, em frases curtas.
2. **Uma pergunta por tela.** A carteira responde "quem precisa de atenção?". A ficha responde "e se fosse hoje?". O caso responde "em que pé está?". O resto fica num segundo nível (abrir, expandir).
3. **Calma num tema delicado.** Falamos de morte e de família. O tom é respeitoso, sem alarmismo: o vermelho é terroso, não o de sirene, e nunca há caveira nem contagem regressiva. Cada problema vem com o caminho para resolvê-lo.
4. **Tudo se explica.** Todo valor, prazo e alerta abre a regra citada (id e versão) e o porquê, na voz da Lina. Nada é caixa-preta. Isso é o "a IA explica, o humano decide" aparecendo na tela.
5. **Interação que mostra a mudança.** Confirmar uma suspeita leva 1 toque. Comparar v1 × v2 lado a lado destaca o que mudou. O ensaio refaz com uma transição curta, para que se **veja** o vermelho virar verde. É o momento do vídeo.

## Regras fixas
- **Governança da Glina:** nada pode parecer consultoria ou corretora. Nenhum selo "recomendado" nem ranking de produto. A Lina explica e nunca recomenda.
- **Estado = cor + ícone + texto**, nunca só cor: "ok até o último evento", "pode estar velho", "quebrado". O sistema nunca diz "plano em dia".
- **FICTÍCIO** visível em toda tela. Um **seletor de papel** com 1 clique, um "reiniciar demo" e nenhum login.
- **Acessibilidade:** contraste AA, navegação por teclado, foco visível e alvos de toque ≥ 44 px. Funciona no celular, porque o avaliador pode abrir por lá.
- **Performance:** a primeira tela abre rápido. As imagens da Lina são reduzidas (WebP de ~400 px). Os PNGs originais têm mais de 1 MB cada.

## Visual (refeito em 30/11, à noite: "instrumento de precisão")
**Por que refazer.** A 2ª versão era um painel de administração genérico: a tela não respondia "e se fosse hoje?" em uma frase; tudo ficava em caixas brancas iguais; havia selos coloridos repetidos; o gráfico de prazo estava espremido numa coluna; a comparação entre os cenários ficava escondida num `<select>`; não havia escala tipográfica; e a árvore usava avatares de iniciais.

**Conceito.** O prumo é o instrumento que mede a vertical. A tela é um instrumento de precisão de private bank: sóbria, exata e com **uma única ousadia**, que é a régua do tempo com o **fio de prumo**.

- **Cabeçalho do cliente** em petróleo profundo (`#0d2e37`). Tem marca, trilha e o selo "Dados FICTÍCIOS" numa linha; embaixo vêm o nome da família em 34 px e os dados em lista (Titular, Residência, Patrimônio, Herdeiros no plano, Plano, Data-base). As abas são "orelhas" que se fundem com a página branca.
- **Página branca, sem caixas.** As seções se separam por espaço e por um filete escuro de 1,5 px no topo (como tabela de relatório financeiro). Borda e cantos arredondados só em controles clicáveis.
- **Ensaio, de cima para baixo:**
  1. **Resposta em uma frase** (28 px, peso normal; os números em seminegrito, como num relatório), à esquerda: "Se Carlos faltasse hoje, **R$ 2,7 milhões** chegariam a **4 pessoas** em até **36 meses**, com custo de…". Embaixo, quem atrasa e quem fica em risco; depois, separada por um filete e marcada com o mesmo tracejado do outro cenário na régua, **a diferença que o plano faz** ("Sem o plano, a família pagaria de R$ 6 mil a R$ 13 mil a mais… e Sofia ficaria de fora."). Os textos saem de `veredito()` e `comparar()` em `formato.ts`, que têm teste.
  2. **Cenários** à direita, como dois cartões de opção (rádio), cada um com o próprio resumo (prazo final e custo). A comparação fica à vista; nunca usar `<select>` para ela.
  3. **Régua do tempo:** três colunas (quem, tempo, "valor e custo" empilhados à direita), para a régua ficar com a maior largura; uma raia por herdeiro; grade a cada 6 meses; marcas por ano; barras de faixa (mín. a máx.) com o rótulo acima. O **fio de prumo** (linha vertical cheia, com o peso laranja no topo) marca o mês em que o último termina de receber. Se o outro cenário termina em outro mês, ele aparece tracejado. Trocar de cenário **anima** barras e fio (520 ms; desligado com `prefers-reduced-motion`): é o momento do vídeo, quando o fio anda para a esquerda.
  4. **Pendências** em lista de relatório: estado (ícone + palavra colorida) numa coluna, título "Nome: regra" e a explicação visível, botão "Ler regra X" que abre a citação.
  5. **As partes conversam:** passar o mouse (ou o foco) numa pendência acende a raia da pessoa na régua com a cor do estado; o estado na raia é um link para a pendência.
- **Cor só onde há atenção.** O normal é petróleo (`#1a5563`). O atraso é vermelho tijolo (`#9c2f1d` no texto, `#b6432c` na barra). O risco é âmbar (`#7f5200` no texto, `#b07a12` na barra). Nada de pílula colorida: o estado é sempre ícone + palavra na cor.
- **Laranja (`#e08a4c`) só no peso do prumo:** na marca e no topo do fio. É o mesmo laranja dos óculos da Lina.
- **Tipografia:** uma família só, a do sistema (sem fonte externa: as boas são OFL, que é copyleft de fonte). A escala é 12,5 / 13,5 / 15 / 19 / 28 / 34 px, com pesos 400, 500 e 650 e números tabulares na página inteira. Rótulos em caixa normal, nunca em maiúsculas.
- **Árvore genealógica:** placas de nome (nome e idade; "mora no país B" em negrito quando a pessoa mora fora) sobre um fundo cinza-claro, com o titular em placa escura. A união sem escritura é tracejada em vermelho, com "sem escritura" escrito na linha.
- **Guardas (nunca):** creme + serifa + terracota; avatar de iniciais; pílula colorida em toda linha; caixa branca para tudo; número gigante como herói; seta ">" ou "→" em link; rótulo em MAIÚSCULAS; pontinhos decorativos de fundo; `<select>` para comparar cenários.
- **A Lina** não aparece na tela do assessor. Ela entra só nas telas para a família (explicação do ensaio, aviso ao herdeiro, parecer), em tamanho pequeno. As poses estão em `Docs/Arquivos Brutos/mascote-lina/`, com proporções e cores mantidas. Os PNGs têm um brilho escuro em volta: recortar antes de usar.
- **Marca (refeita em 01/12; o time também se chama Prumo):** o prumo de verdade, com fio fino, tampa estreita, corpo reto, **sulco** e cone com a ponta no eixo, ao lado do nome "Prumo" desenhado em traço único (sem fonte). O sulco evita a leitura de ponta de lápis, e o fio fino evita a de desentupidor. **Um único laranja:** em qualquer peça, só o peso é laranja. A versão escura vem primeiro, porque o laranja sobre o branco dá 2,7:1 e sobre o petróleo dá 5,4:1. Serve aos dois sentidos do nome: o fio do pedreiro e o prumo de sonda do marinheiro ("sondar o fundo antes de passar"). Arquivos, favicon, avatar e capa ficam em `docs/marca/`, e o gerador `gera_marca.py` é a fonte: nunca edite o SVG à mão. Nada de travessa em T, que lia como cruz ou espada.
- **Carimbo de demonstração:** "Demonstração, dados FICTÍCIOS" com borda tracejada e cantos retos, como o "cópia sem valor" de cartório. Não é pílula.
- **Remissão a regra:** "§ Ler a regra A-5", um link de texto sublinhado com alvo de 44 px. Nunca botão com contorno repetido em cada linha. Na tabela de parcelas, o id da regra aparece visível e uma legenda abaixo dá o título (sem `title` nem `abbr`, que não funcionam no toque).
- **Rodapé de laudo** ao fim do ensaio: data, plano e regras usadas (com versão) e "FICTÍCIAS". É o rastro que a auditoria pede.
- **Celular:** a resposta em uma frase vem antes dos cenários; os dados do cabeçalho ficam em duas colunas; todo alvo de toque tem pelo menos 44 px; nada rola na horizontal.
- **Tokens a mais (30/11, auditoria):** `--linha-controle` (borda de controle clicável), `--sobre-escuro*` (texto no cabeçalho), `--r-controle` 6 px (só em controle) e `--r-marca` 2 px (barras). A barra de risco é `#b07a12`, porque o `#c8922b` não chegava a 3:1. Animação só na régua (faixas e fio); hover sem transição.
- **Tela nova:** reaproveitar os tokens e as classes de `src/ui/estilo.css` (`.secao__topo`, `.estado`, `.tabela`, `.botao-texto`, `.cenario`). Não criar uma paleta paralela.

## Como verificar
Para cada tela nova, use o Chrome DevTools MCP:
- print em desktop (1440 px) e em celular (390 px);
- skill `chrome-devtools-mcp:a11y-debugging` para contraste e foco;
- Lighthouse na URL de produção antes de cada envio (em 30/11, local: acessibilidade 100, boas práticas 100; o SEO baixo vem do `noindex`, que é proposital até a submissão).

Os prints bons vão para `docs/prints/`, pela skill `/evidencia`.
