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
- **Estado = cor + ícone + texto**, nunca só cor: na carteira, "Ok até a última mudança", "A rever", "Pendência grave". O sistema nunca diz "plano em dia".
- **FICTÍCIO** visível em toda tela. Uma **entrada** com as contas da história (1 clique, sem senha) e um **menu da conta** no cabeçalho, que troca de conta, reinicia a demonstração e sai.
- **Acessibilidade:** contraste AA, navegação por teclado, foco visível e alvos de toque ≥ 44 px. Funciona no celular, porque o avaliador pode abrir por lá.
- **Performance:** a primeira tela abre rápido. As imagens da Lina são reduzidas (WebP de ~400 px). Os PNGs originais têm mais de 1 MB cada.

## Visual (refeito em 30/11, à noite: "instrumento de precisão")
**Por que refazer.** A 2ª versão era um painel de administração genérico: a tela não respondia "e se fosse hoje?" em uma frase; tudo ficava em caixas brancas iguais; havia selos coloridos repetidos; o gráfico de prazo estava espremido numa coluna; a comparação entre os cenários ficava escondida num `<select>`; não havia escala tipográfica; e a árvore usava avatares de iniciais.

**Conceito.** O prumo é o instrumento que mede a vertical. A tela é um instrumento de precisão de private bank: sóbria, exata e com **uma única ousadia**, que é a régua do tempo com o **fio de prumo**.

- **Tom sóbrio da Glina (03/12, pedido do P1):** herança, óbito e o dinheiro de uma família pedem o tom de private bank do site da Glina, não o de fintech. A paleta saiu do petróleo com laranja para **carvão quente `#2c2924`, grafite `#3d3934`, cinzas e filetes quentes (`#f4f2ed`, `#e8e4dc`) e bronze `#b38b5d` só no peso**. Os títulos grandes ficaram mais leves (peso 500). A página continua branca (nada de creme), a fonte continua a do sistema e as cores de estado (tijolo, âmbar, verde) não mudaram. Os tokens `--petroleo-*` guardam o nome antigo para a troca ficar só no `:root`.

- **Cabeçalho do cliente** em carvão quente (`#2c2924`). Tem marca, trilha e o selo "Dados FICTÍCIOS" numa linha; embaixo vêm o nome da família em 34 px e os dados em lista (Titular, Residência, Patrimônio, Herdeiros, Plano, Última mudança; no celular, só Titular, Patrimônio e Plano). As abas são "orelhas" que se fundem com a página branca.
- **Página branca, sem caixas.** As seções se separam por espaço e por um filete escuro de 1,5 px no topo (como tabela de relatório financeiro). Borda e cantos arredondados só em controles clicáveis.
- **Ensaio, de cima para baixo:**
  1. **Resposta em uma frase** (28 px, peso normal; os números em seminegrito, como num relatório), à esquerda: "Se Carlos faltasse hoje, **R$ 2,7 milhões** chegariam a **4 pessoas** em até **3 anos**." Embaixo, quem atrasa e por quê ("Helena recebe com atraso, e Sofia tem um só tutor."); depois, separada por um filete e marcada com o mesmo tracejado do outro cenário na régua, **a diferença que o plano faz** ("Sem plano, custaria de R$ 6 mil a R$ 13 mil a mais, e Sofia não receberia nada."). O custo fica no cartão do cenário. Os textos saem de `veredito()` e `comparar()` em `formato.ts`, que têm teste.
  2. **Cenários** à direita, como dois cartões de opção (rádio), cada um com o próprio resumo (prazo final e custo). A comparação fica à vista; nunca usar `<select>` para ela.
  3. **Régua do tempo:** três colunas (quem, tempo, "valor e custo" empilhados à direita), para a régua ficar com a maior largura; uma raia por herdeiro; grade a cada 6 meses; marcas por ano; barras de faixa (mín. a máx.) com o rótulo acima. O **fio de prumo** (linha vertical cheia, com o peso bronze no topo) marca o mês em que o último termina de receber. Se o outro cenário termina em outro mês, ele aparece tracejado. Trocar de cenário **anima** barras e fio (520 ms; desligado com `prefers-reduced-motion`): é o momento do vídeo, quando o fio anda para a esquerda.
  4. **Pendências** em lista de relatório: estado (ícone + palavra colorida) numa coluna, o primeiro nome da pessoa como título e a explicação visível, botão "Ver regra X" que abre a citação.
  5. **As partes conversam:** passar o mouse (ou o foco) numa pendência acende a raia da pessoa na régua com a cor do estado; o estado na raia é um link para a pendência.
- **Cor só onde há atenção.** O normal é grafite (`#3d3934`). O atraso é vermelho tijolo (`#9c2f1d` no texto, `#b6432c` na barra). O risco é âmbar (`#7f5200` no texto, `#b07a12` na barra). Nada de pílula colorida: o estado é sempre ícone + palavra na cor.
- **Bronze (`#b38b5d`) só no peso do prumo:** na marca e no topo do fio.
- **Tipografia:** uma família só, a do sistema (sem fonte externa: as boas são OFL, que é copyleft de fonte). A escala é 12,5 / 13,5 / 15 / 19 / 28 / 34 px, com pesos 400, 500 e 650 e números tabulares na página inteira. Rótulos em caixa normal, nunca em maiúsculas.
- **Árvore genealógica:** placas de nome (nome e idade; "mora no país B" em negrito quando a pessoa mora fora) sobre um fundo cinza-claro, com o titular em placa escura. A união sem escritura é tracejada em vermelho, com "sem escritura" escrito na linha. "Outra pessoa" fica ao lado do casal, sem linha. Na família ainda incompleta (passo 1 do cadastro), a placa diz "idade a conferir", e quem não tem vínculo fica fora do desenho, na linha "Falta o vínculo de…".
- **Guardas (nunca):** creme + serifa + terracota; avatar de iniciais; pílula colorida em toda linha; caixa branca para tudo; número gigante como herói; seta ">" ou "→" em link; rótulo em MAIÚSCULAS; pontinhos decorativos de fundo; `<select>` para comparar cenários.
- **A Lina** não aparece na tela do assessor, com uma exceção: a aba **Ajuda da Lina** (02/12), igual em todas as contas. Fora dela, entra só nas telas para a família (explicação do ensaio, aviso ao herdeiro, parecer), em tamanho pequeno. As poses estão em `Docs/Arquivos Brutos/mascote-lina/`, com proporções e cores mantidas. Os PNGs têm um brilho escuro em volta: recortar antes de usar.
- **Marca (refeita em 01/12; o time também se chama Prumo):** o prumo de verdade, com fio fino, tampa estreita, corpo reto, **sulco** e cone com a ponta no eixo, ao lado do nome "Prumo" em contorno da Droid Serif Regular (Apache-2.0; só o desenho das cinco letras, nenhuma fonte é carregada). A serifa é só do nome: a tela continua na fonte do sistema. O sulco evita a leitura de ponta de lápis, e o fio fino evita a de desentupidor. **Um único bronze:** em qualquer peça, só o peso é bronze. A versão escura vem primeiro, porque o bronze sobre o branco dá 3,1:1 e sobre o carvão dá 4,7:1. Serve aos dois sentidos do nome: o fio do pedreiro e o prumo de sonda do marinheiro ("sondar o fundo antes de passar"). Arquivos, favicon, avatar e capa ficam em `docs/marca/`, e o gerador `gera_marca.py` é a fonte: nunca edite o SVG à mão. Nada de travessa em T, que lia como cruz ou espada.
- **Entrada (02/12, depois do retorno de que a faixa "Ver como" confundia):** fundo carvão da marca, o fio de prumo desce do topo da página e passa pelas contas, na ordem em que a herança acontece. O peso para em quem recebe. **Pouca coisa à direita (02/12, retorno do P1: "várias opções expostas, feio"):** uma lista de cinco linhas (nome e papel); só uma fica aberta, em branco, com o que a pessoa faz e um botão "Entrar". De início é a assessora, porque a demonstração começa por ela; tocar em outro nome abre aquele e fecha o anterior (o foco vai para a conta aberta). Sem botão repetido nem descrição nas linhas fechadas. Um só movimento: o fio oscila e assenta ao abrir (desligado com `prefers-reduced-motion`). Sem campo de e-mail ou senha: seria um login de mentira, e o edital pede acesso sem login. A Lina aparece pequena, porque a entrada é de todos.
- **Barra e largura (02/12, retorno do P1):** a barra vai de ponta a ponta, com o logo de 42 px à esquerda, o carimbo e a conta à direita. Nada ao lado do logo: o caminho ("Carteira / Família Rivera") fica acima do nome da família. A página usa a tela (até 1.760 px, margem de 48 px, 16 px no celular), e barra, título e conteúdo começam no mesmo ponto. Texto corrido continua em até 65 caracteres.
- **Menu da conta:** nome e papel à direita do cabeçalho, como em qualquer sistema. Não existe faixa de demonstração acima do cabeçalho. Cada conta vê o que lhe cabe: a pessoa de confiança não vê patrimônio, herdeiros nem plano.
- **Carimbo de demonstração:** "Demonstração, dados FICTÍCIOS" com borda tracejada e cantos retos, como o "cópia sem valor" de cartório. Não é pílula.
- **Remissão a regra:** "§ Ver regra A-5", um link de texto sublinhado com alvo de 44 px. Nunca botão com contorno repetido em cada linha. Na tabela de parcelas, o id da regra aparece visível e uma legenda abaixo dá o título (sem `title` nem `abbr`, que não funcionam no toque).
- **Rodapé de laudo** ao fim do ensaio: data, plano e regras usadas (com versão) e "FICTÍCIAS". É o rastro que a auditoria pede.
- **Celular:** a resposta em uma frase vem antes dos cenários; os dados do cabeçalho ficam em duas colunas; todo alvo de toque tem pelo menos 44 px; nada rola na horizontal.
- **Tokens a mais (30/11, auditoria):** `--linha-controle` (borda de controle clicável), `--sobre-escuro*` (texto no cabeçalho), `--r-controle` 6 px (só em controle) e `--r-marca` 2 px (barras). A barra de risco é `#b07a12`, porque o `#c8922b` não chegava a 3:1. Animação só na régua (faixas e fio); hover sem transição.
- **Ajuda da Lina (02/12):** aba de fichário na borda de baixo, à direita: carvão, 44 px, só os cantos de cima arredondados. Abre um painel de 388 px (no celular, folha de baixo), sem sombra. A pergunta em cinza, a resposta com o filete bronze, a regra aberta embaixo e um link para a tela. Antes da primeira pergunta, uma linha diz o que dá para perguntar naquela conta (sem "Olá"). Três perguntas prontas, conforme a tela. Nada de bolha, brilho, "digitando…" ou saudação. Esc fecha e devolve o foco. Depois de ler um texto, o painel se recolhe. Falar da demonstração só quando perguntam ("As leis são reais?"), exceção à regra 5 da Voz. Conselho se recusa com "Conselho eu não dou" (a forma "não aconselho" cai no detector da invariante 8).
- **Como usar (03/12, pedido do P1: "quem abrir o site não vai saber usar"):** guia em balões, um por vez, preso ao elemento que explica, com o resto da tela escurecido (`Guia.tsx`; texto e alvos em `guiaDasTelas.ts`, com teste). Abre só a pedido: botão **Como usar a demonstração** na entrada e item **Como usar esta tela** no menu da conta; nunca sozinho (atrapalharia a gravação do vídeo). De 2 a 5 balões por tela, cada um com título e até 30 palavras na Voz da tela; "2 de 4", **Voltar**, **Próximo**, **Fechar**; Esc fecha, setas andam. Um balão só aparece se a parte que ele explica está na tela (o inventário ainda fechado não fala da verificação); o que pede um toque ("Abra o inventário", "Ana prova quem é") destaca o botão e anda sozinho quando o toque acontece. O último balão leva ao próximo passo da história (Renata, família Rivera, Mudanças, Plano, Cartório, Marta, edital do Renato, analista, Auditoria, Ana, Testes). Balão branco com filete grafite no topo, sem seta nem sombra; no celular, folha de baixo. Sem biblioteca: as boas (Shepherd, Intro.js) são AGPL.
- **Tela nova:** reaproveitar os tokens e as classes de `src/ui/estilo.css` (`.secao__topo`, `.estado`, `.tabela`, `.botao-texto`, `.cenario`). Não criar uma paleta paralela.

## Voz (02/12: o P1 reprovou os textos por "esquisitos", sem cara de site bom e humano)
Vale para **todo texto de tela**. O código e o `dominio.md` mantêm os nomes do domínio; só a tela muda.

**Quem fala:** um colega experiente de private bank, falando com o assessor na mesa ao lado, que vai virar a tela para o cliente. Direto, específico e calmo. Fala de pessoas e de dinheiro, nunca do sistema.

1. **O fato, não o mecanismo.** A tela nunca explica como o Prumo funciona por dentro. "Não deu para simular: falta o percentual de um bem", nunca "O motor recusou este ensaio". "Inventário aberto em 12/03/2026. A família fica como estava nessa data."
2. **Palavra do assessor.** Um nome só por conceito, o do glossário abaixo. Teste: um assessor diria essa palavra numa reunião com o cliente? Id de regra não vai no meio da frase: fica no botão "Ver regra A-5", na tabela de parcelas e no laudo.
3. **Curto.** Uma ideia por frase, até ~15 palavras. Ajuda de uma linha, em cinza, embaixo do controle; o resto abre ao toque. Título é substantivo ("Pendências", "Quem recebe"); botão é verbo ("Confirmar mudança").
4. **Pessoas primeiro, pelo primeiro nome** nas frases ("Ana recebe em 8 meses"); nome completo só onde a pessoa é identificada (placa da árvore, raia da régua, tabela). A morte se diz com respeito e sem rodeio: "Se Carlos faltasse hoje", "Se Bruno e Carlos faltarem juntos". O vínculo usa o gênero do cadastro ("Filha", "Neta, filha de Bruno", "Companheira, sem escritura").
5. **Evitar nos textos:** travessão decorativo; dois-pontos em cadeia ou "Título: subtítulo" em frase; tríade retórica ("quem recebe, quando e quanto custa"); "não é X, é Y"; slogan ("o histórico só cresce"); pergunta retórica (exceção: a aba "E se fosse hoje?", que é a assinatura); exclamação; adjetivo vazio (simples, poderoso, inteligente, completo, robusto); "Aqui você pode", "Vamos", "Olá"; emoji; parênteses explicativos em toda frase; a tela falando da demonstração fora do carimbo FICTÍCIO, da entrada e do menu da conta.
6. **Número e data à moda do Brasil:** "R$ 2,7 milhões", "R$ 151 mil", "R$ 126,8 milhões", "02/12/2026". Nunca centavos fora do cartório, nunca "R$ 151.200". Prazo: ano inteiro vira ano ("em até 3 anos"); o resto fica em meses ("18 a 36 meses"). Tudo isso sai de `formato.ts` (`reais`, `faixaDeReais`, `prazoPorExtenso`, `dataPorExtenso`): não formate à mão.
7. **Vazio e erro dizem o que há ou o que fazer:** "Nenhuma pendência. Todos recebem no prazo." / "Falta o país de residência da Ana."
8. **Teste final:** leia em voz alta. Se um assessor não falaria assim com o cliente, reescreva. Corte metade das palavras; se o sentido fica, corte de vez.

### Glossário de tela (conceito → palavra na tela)
| Conceito (domínio) | Na tela | Nunca na tela |
|---|---|---|
| Ensaio | aba **"E se fosse hoje?"**; no texto, **simulação** ("Simulação de 02/12/2026") | ensaio, motor, ensaiar |
| Ficha da família | aba **Família** | ficha, Família e plano |
| Versões do plano | aba **Plano**; "versão 1", "versão 2" por extenso | v1, v2 (fora de tabela estreita), Corrigir |
| Herdeiro / beneficiário | **herdeiro**; bem com beneficiário designado: "vai direto para Helena" | beneficiário designado, indicado, beneficiário 2 |
| Alerta | **pendência**; a grave é "pendência grave" | alerta, problema, quebrado, item |
| Gravidade de um herdeiro | **Atrasa** · **Em risco** · **No prazo** | Prazo normal |
| Rascunho lido de um texto | botão **Colar um texto**, **Ler o texto**; carimbo **Lida pela IA** ou **Leitura de exemplo**; **por conferir** (âmbar, ícone e texto no campo); **Ficou de fora**; **Nada foi cadastrado** | rascunho, extração, importar |
| Estado do plano (carteira) | **Sem plano** (família cadastrada, plano ainda não feito; ícone tracejado) · **A rever** (mudança por conferir) · **Pendência grave** · **Ok até a última mudança** | pode estar velho, quebrado, em dia |
| Sinal, suspeita, evento de vida | **mudança**: "por conferir" (suspeita aberta) ou confirmada; aba **Mudanças** | sinal, suspeita, evento |
| Último evento confirmado | **Última mudança** | último evento confirmado |
| Checagem "e se" | **"Se alguém faltar junto com Carlos"**; cada futuro é um **caso** | futuro, quebra, morrer junto |
| Caso sucessório | **inventário** (aberto, em andamento, pago); a aba continua **Cartório** | caso sucessório, caso |
| Confirmador | **pessoa de confiança** | confirmador |
| Saída executada | **pago** ("Pago em 02/01/2027"; "mantendo o investimento" só na tabela de saída) | executado |
| Data-base | não aparece; a data fica no laudo ("Simulação de 02/12/2026") | data-base |
| Partilha padrão | **regra do país A** ("Sem plano, vale a regra do país A") | partilha padrão |
| Parecer por país | **Pareceres**; cada país à espera fica **Aguardando**; a assinatura é "Analista, 02/01/2027" | parecer por país, falta parecer |
| Custo da simulação (regra A-2: imposto de transmissão e custas) | **custo**, explicado uma vez na régua ("O custo soma imposto de transmissão e custas"); na página do herdeiro e na Lina, **impostos e custas** | custo sem dizer de quê ao lado da taxa de venda |
| Penalidade de resgate | **taxa de venda** (coluna da tabela do pagamento); o imóvel é **Receber o imóvel**, nunca "manter o investimento" | custo (confunde com o da simulação) |
| Saída (manter o investimento ou receber em dinheiro) | **Como cada um recebe** (coluna "Como recebe") | saída, saída executada |
| Id de regra fora da frase | **§ A-5** ao lado do nome ou na lista de regras citadas; o botão é "Ver regra A-5" | "regra A-5" no meio da frase, "pela regra A-5" |
| Estados do caso (trilho) | **Aberto · Verificação · Prazo para contestar · Pareceres · Pago**; fora do trilho, **Documento pedido**, **Negado**, **Revogado** | em verificação, em contestação, em decisão, executado, pendente |
| Eventos do caso | **Histórico do inventário**, uma linha por fato ("Bruno abriu o inventário", "Marta confirmou o óbito", "Operações pagou os herdeiros") | registro do caso, eventos |
| Execução | **pagamento**, **pagar** ("Falta Operações pagar", "Pago em 02/01/2027") | executar, execução |
| Recusa do motor | **Recusado.** e o motivo, na voz da tela | "Recusado pelo motor" |
| Alavanca da demonstração | rótulo cinza **Simular** antes do grupo; o botão diz quem faz o quê ("Bruno envia a certidão de óbito", "Analista aprova", "Operações paga"); a ação seguinte da história em destaque; o que só prova uma recusa fica em **Ver casos-limite** | "Simular:" em cada botão |
| O que já passou no inventário | recolhido em **Ver documentos e confirmações**, **Ver o histórico** | blocos concluídos abertos |
| Trilha de auditoria | **Auditoria do inventário**; **Registros**; botões em **Testar adulteração**; hashes em **Mostrar os hashes** | cadeia, trilha (como título), "cadeia íntegra" |
| Âncora da auditoria | **ponto de controle** (guardado fora do sistema) | âncora |
| Invariante (aba **Testes**, id `provas`) | **o que nunca pode acontecer**, pelo nome ("Pagar diferente do simulado", "Pagar duas vezes", "Pagar fora das regras"), com o estado **Nunca aconteceu** ou **Aconteceu em N**; o resultado diz "1.000 inventários testados. Nenhum pagamento errado." e explica por que os outros pararam antes; o número da invariante só no "Detalhe técnico". Revisto em 03/12: "Provas" e "garantia" confundiam (prova jurídica, garantia financeira) | Invariante 6, quebrou, garantia, provas, famílias inventadas |
| Página do herdeiro | antes de provar quem é, só o aviso: "Ana, este aviso é para você." e **Simular** "Ana prova quem é"; depois, fala com "você": **O que você recebe**, **O que Carlos deixou escrito**, **Andamento**, **Se você discordar**; o valor é o daquele herdeiro, nunca o total da família | o seu nome está entre, Em que pé está o caso |
| Prazo depois do pagamento (o calendário do cartório é simulado) | ao lado do selo: "Na simulação, todos recebem em 6 a 12 meses, o prazo de um inventário de verdade. Aqui o tempo passa num toque." e "A parte de Ana ficaria parada até chegar a procuração…"; na página do herdeiro, "Quando" vira **Num inventário de verdade**. Prazo e documento saem da simulação (`formatoCartorio.ts`). É a única frase fora do carimbo FICTÍCIO que fala do relógio da demonstração (exceção à regra 5, decidida pelo P1 em 02/12) | "Quando" ao lado de "Pago em", "Falta" depois de pago |

## Como verificar
Para cada tela nova, use o Chrome DevTools MCP:
- print em desktop (1440 px) e em celular (390 px);
- skill `chrome-devtools-mcp:a11y-debugging` para contraste e foco;
- Lighthouse na URL de produção antes de cada envio (em 30/11, local: acessibilidade 100, boas práticas 100).

Os prints bons vão para `docs/prints/`, pela skill `/evidencia`.
