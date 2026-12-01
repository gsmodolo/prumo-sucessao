# Direção de design do Prumo

Rascunho 1 (30/11). Vale para toda tela. Antes de criar ou mudar uma tela, carregue a skill `frontend-design` e releia este arquivo.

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
- **Cara de ferramenta, não de página de apresentação.** Trilha de navegação ("Carteira / Família Rivera"), título curto, abas, um seletor de cenário, painéis brancos sobre fundo cinza neutro e **tabelas** com linha de total. É o que um assessor reconhece de um sistema de private bank.
- **Paleta:** fundo `#f3f4f6`, painel branco com borda de 1 px e canto de 8 px, sem sombra. A base é azul-petróleo (`#12404c`): topo, abas, links e barras. O laranja só aparece no símbolo da marca. Estados: verde, âmbar e vermelho sóbrios, sempre com texto ("Normal", "Em risco", "Atrasa").
- **Tipografia:** uma família só, a do sistema (sem serifa), em tamanho de produto (15 px), com números tabulares e alinhados à direita. Sem fonte externa (evita a licença OFL).
- **O desenho entra onde informa:** barra de prazo dentro da célula da tabela, barra de percentual ao lado do número e árvore da família. Nada de número gigante como "herói".
- **Guarda específica:** não voltar ao trio fundo creme + títulos em serifa + destaque terracota, nem a avatar com iniciais em toda linha, selo colorido por todo lado ou seta ">" em tudo.
- **A Lina** aparece só onde ensina ou acolhe: boas-vindas, explicação do ensaio, parecer, estados vazios. As poses ficam em `Docs/Arquivos Brutos/mascote-lina/` (repositório de planejamento), com proporções e cores mantidas.

## Como verificar
Para cada tela nova, use o Chrome DevTools MCP:
- print em desktop (1440 px) e em celular (390 px);
- skill `chrome-devtools-mcp:a11y-debugging` para contraste e foco;
- Lighthouse na URL de produção antes de cada envio.

Os prints bons vão para `docs/prints/`, pela skill `/evidencia`.
