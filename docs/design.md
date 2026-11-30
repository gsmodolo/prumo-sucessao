# Direção de design do Prumo

Rascunho 1 (30/11). Vale para toda tela. Antes de criar ou mudar uma tela, carregue a skill `frontend-design` e releia este arquivo.

## Para quem
O **assessor de investimentos**, no computador, muitas vezes **durante a reunião**, virando a tela para o titular. Ele espera uma ferramenta de wealth management: sóbria, confiável e precisa, sem cara de planilha nem de app de banco popular. O titular e os herdeiros veem as mesmas telas e precisam entender sem ajuda.

## Cinco princípios
1. **Humano antes de número.** A família está no centro: cada pessoa aparece com nome, vínculo e iniciais num avatar. Fala-se de "a Ana recebe", nunca de "beneficiário 2". Os textos são da Lina, em português simples, em frases curtas.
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

## Visual
- **Paleta**, em conversa com a Lina sem copiar a marca da Glina:
  - base: azul-petróleo profundo;
  - superfícies: neutras quentes (bege-claro, cinzas quentes);
  - destaque: laranja queimado, usado com parcimônia (a ação principal);
  - estados: verde-musgo, âmbar e vermelho-terroso.
- **Tipografia:** uma família legível de interface, com números tabulares nos valores. Fonte externa precisa de licença declarada: uma OFL (Google Fonts, `@fontsource`) exige acrescentar `OFL-1.1` em `scripts/licencas.mjs`, de propósito e no README.
- **Respiro:** espaço generoso, cartões com hierarquia clara e no máximo dois níveis de destaque por tela.
- **A Lina** aparece só onde ensina ou acolhe: boas-vindas, explicação do ensaio, parecer, estados vazios. As poses ficam em `Docs/Arquivos Brutos/mascote-lina/` (repositório de planejamento), com proporções e cores mantidas.

## Como verificar
Para cada tela nova, use o Chrome DevTools MCP:
- print em desktop (1440 px) e em celular (390 px);
- skill `chrome-devtools-mcp:a11y-debugging` para contraste e foco;
- Lighthouse na URL de produção antes de cada envio.

Os prints bons vão para `docs/prints/`, pela skill `/evidencia`.
