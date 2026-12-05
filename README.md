# Prumo

**[Abra a demonstração](https://prumo-sucessao.vercel.app/)** · Sem conta ou instalação · Dados fictícios · Hacklab Glina 2026, desafio D-6

<img src="https://prumo-sucessao.vercel.app/og.png" alt="Prumo, com o símbolo do fio de prumo" width="400">

**O Prumo é uma estrutura única para a herança: a assessora ensaia o plano com a família em vida, e no óbito um cartório digital executa exatamente o plano ensaiado, com as regras da data de abertura.** Nada é pago fora das regras, ninguém recebe duas vezes, e cada passo fica numa trilha auditável.

**Provas:** 594 testes automatizados · 1.000 inventários gerados no seu navegador (aba **Testes**) · trilha com cadeia SHA-256 (aba **Auditoria**) · [arquitetura verificada por teste](docs/arquitetura.md#guardas-automáticas-srcarquiteturatestts-rodam-no-ci) · [rastreabilidade do D-6](#atendimento-ao-desafio-d-6)

**Exemplo:** Ana vai morar no país B. Pela regra desse país, ela precisa de um representante local para receber parte da herança. O Prumo mostra a pendência à assessora enquanto a família ainda pode corrigir o plano.

A assessora acompanha as famílias pela carteira. O ensaio mostra quem receberia cada bem, a faixa de prazo, o custo estimado e os documentos que faltariam. Depois de um óbito simulado, o cartório usa o plano e as versões de regra guardadas na abertura. A Lina ajuda a entender o que mudou. As pessoas conferem os dados e tomam as decisões.

## Experimente a demo

1. **Entre como Renata.** A carteira abre com **11 de 50 famílias pedindo atenção**. Se quiser ver o efeito de uma lei nova, vá a **Leis**, leia a lei de exemplo do país C e aprove. O número sobe para **14**, e a prévia mostra o que muda para cada pessoa.
2. **Abra a família Rivera.** Em **Mudanças**, clique em **Ler esta anotação** e confirme a mudança da Ana. A regra B-3 aparece no ensaio. Em **Plano**, registre a escritura, indique um representante local e escolha um tutor reserva. Salve a versão 2 para comparar os dois planos.
3. **Abra o inventário.** Na aba **Cartório**, clique em **Bruno abre o inventário de Carlos** e teste a certidão falsa em **Ver casos-limite**. Depois envie a certidão correta, faça a biometria simulada e confirme com Marta e Jorge. Pelo menu da conta, entre como Renato, clique em **Enviar o pedido** no edital e volte ao cartório da Rivera como Renata.
4. **Siga até o pagamento.** Para continuar o roteiro, clique em **Analista nega a contestação**, **Passar 31 dias** e **Encerrar o prazo**. Na conta **Analista do cartório**, confira os pareceres de A e B. Se faltar um documento, simule a entrega antes da aprovação. Entre como **Ana Rivera**, prove a identidade e veja a taxa antes de escolher o resgate. Volte ao analista, simule a prova dos demais herdeiros e clique em **Operações paga**. O selo confere a distribuição e o líquido de cada saída.
5. **Confira as provas.** Em **Auditoria**, veja os registros e teste uma adulteração. Na aba **Testes** da assessora, rode uma nova sequência de 1.000 inventários fictícios.

O menu da conta tem **Como usar esta tela** e **Reiniciar demonstração**. Para comparar os países, abra também **Ibiapina**, cujo titular mora no país B. [Entrada no celular](docs/prints/entrada-celular.webp) · [Carteira](docs/prints/fatia-7-carteira-desktop.webp) · [Família Ibiapina](docs/prints/familia-ibiapina-desktop.webp)

## Atendimento ao desafio D-6

| O que o desafio pede | O que dá para conferir |
|---|---|
| Cadastro de beneficiários, percentuais, instruções e histórico | A aba **Plano** compara versões. O motor recusa percentuais que não somam 100% e preserva o plano anterior. [Versões](docs/prints/fatia-3-versoes-v1-x-v2-desktop.webp) · [Testes](src/dominio/cadastro/versionar.test.ts) |
| Comunicação com quem tem direito | O cartório prepara um aviso por herdeiro, com um link para consultar a própria parte. O edital recebe pedidos de quem ficou de fora. [Página da Ana](docs/prints/herdeira-antes-desktop.webp) · [Testes](src/dominio/cartorio/propriedades.test.ts) |
| Verificação e contestação | Certidão conferida em registro simulado, biometria, duas de três pessoas de confiança e prazo de contestação. A certidão falsa e a confirmação duplicada não avançam a verificação. [Certidão recusada](docs/prints/fatia-15-certidao-falsa-desktop.webp) · [Contestações](docs/prints/disputa-contestacao-desktop.webp) · [Testes](src/dominio/cartorio/caso.test.ts) |
| Parecer por jurisdição | O motor cita as regras da abertura e pede os documentos que faltam. O analista confere e assina. Uma regra retroativa aprovada depois não muda a versão usada pelo inventário aberto. [Parecer](docs/prints/fatia-5-parecer-e-saida-desktop.webp) · [Testes](src/dominio/cartorio/decisao.test.ts) |
| Portabilidade ou resgate com penalidade | A pessoa se identifica e escolhe como receber a própria parte. Na demonstração, Ana pode resgatar o investimento com taxa fictícia de 1%, calculada e exibida antes do pagamento. [Escolha da herdeira](docs/prints/herdeira-depois-desktop.webp) · [Testes](src/dominio/cartorio/decisao.propriedades.test.ts) |
| Trilha de auditoria | Cada registro identifica quem agiu por um pseudônimo e guarda data, ação e versão da regra. Na aba **Auditoria**, dá para alterar um registro de teste e ver onde a cadeia SHA-256 acusa a diferença. [Exemplo](docs/prints/fatia-5-auditoria-adulterada-desktop.webp) · [Testes](src/dominio/auditoria/cadeia.test.ts) |
| Estados explícitos, testes e limites jurídicos | O motor recusa atalhos como pagar duas vezes, pagar com contestação aberta ou concluir sem que todos se identifiquem. [Modelo do caso](docs/dominio.md#jornada-da-rivera-em-eventos) · [Casos gerados](src/provas/provas.test.ts) · [Tecnologia e lei](docs/tecnologia-x-lei.md) |

O fluxo da Rivera cobre o nível **Médio** completo e quase todo o **Difícil**: revogação, substituição de pessoas de confiança, beneficiária menor e entrada de país novo por regras cadastradas como dados. A integração com o mercado secundário do D-9 fica para uma etapa futura. [Rastreabilidade detalhada](docs/spec.md)

## O que foi verificado

- **594 testes automatizados.** A suíte cobre cadastro, regras, transições, cálculo, auditoria, interface e APIs. Os nove testes que usam o provedor ao vivo ficam fora da execução padrão.
- **1.000 inventários fictícios por rodada.** A aba **Testes** usa o mesmo motor para conferir a distribuição, a execução única e os bloqueios. Os testes incluem casos em que alguém tenta pagar cedo, pagar duas vezes ou adulterar valores.
- **Demonstração publicada.** A leitura da anotação e a proposta de lei foram conferidas no navegador com as funções da Vercel. As duas retornaram HTTP 200 no teste com os exemplos fictícios.
- **Nove contribuições à pesquisa exploratória.** Uma entrevista, seis respostas ao formulário e dois retornos espontâneos à divulgação online. A escuta reuniu participantes do Brasil e do Paraguai e incluiu uma perspectiva do Chile. Cinco das seis respostas viram valor na ideia (quatro afirmaram utilidade e uma viu potencial para esclarecer dúvidas, com ressalvas). A entrevista orientou o pedido por parentesco que a banca pode testar no edital. [Resultados, método e limites](docs/validacao/entrevistas.md)

## Limites da demonstração

Todos os perfis, documentos, jurisdições e regras são **fictícios**. A demo usa um registro civil simulado e um calendário que avança por ação. A saída financeira também é simulada. A mensagem do WhatsApp fica pronta para envio manual.

Na interface, a Rivera percorre o inventário completo. O motor processa qualquer família cadastrada, e os testes automáticos cobrem o inventário de um titular do país B, então levar o cartório às outras famílias na tela é uma extensão direta. A comprovação da identidade e da representação do menor é simulada, e a opção de saída fica guardada no navegador. Uma disputa de parentesco segura o pagamento e exige decisão humana.

O primeiro piloto proposto acompanha um tipo de posição financeira com um assessor parceiro. O Prumo registra pendências e o parceiro confere o resultado em paralelo com seu processo de sucessão. [Como testar a aplicação num piloto](docs/tecnologia-x-lei.md#como-testar-a-aplicação-num-piloto)

Use somente dados fictícios ao colar textos ou fazer perguntas. O texto pode ser enviado ao provedor externo. A Lina pode explicar o que está no caso ou na ficha de fatos autorizada para aquele papel. O motor calcula, e a decisão fica com as pessoas. [Limites técnicos e jurídicos](docs/tecnologia-x-lei.md)

## Como rodar localmente

Use Node.js 24. O projeto usa TypeScript, React, Vite, Vitest e fast-check.

```bash
npm ci
npm run dev
npm run check
```

A demo local usa as leituras de reserva no Vite. Na produção, as cinco funções em [`api/`](api/) intermediam o acesso à DeepSeek. Configure `VITE_EXTRATOR_LLM=1` e `VITE_PROPOSTA_LLM=1` durante o build. A chave `DEEPSEEK_API_KEY` fica no servidor. [Exemplo de ambiente](.env.example) · [Arquitetura e deploy](docs/arquitetura.md#execução-e-deploy)

O motor em [`src/dominio/`](src/dominio/) roda separado da interface, da rede e do relógio do navegador. O [mapa de contextos](docs/arquitetura.md#mapa-de-contextos) mostra como as partes se comunicam e o [teste de arquitetura](src/arquitetura.test.ts) verifica essas fronteiras.

## Licenças e créditos

O código do Prumo usa [MIT](LICENSE). O CI executa `npm run licencas` para conferir as dependências diretas e indiretas. O [lockfile](package-lock.json) registra todas as versões.

| Componente | Versão | Licença |
|---|---|---|
| @types/node | 26.6.11 | MIT |
| @types/react | 19.3.3 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @vitejs/plugin-react | 5.2.0 | MIT |
| fast-check | 4.11.0 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| vite | 7.3.8 | MIT |
| vitest | 5.1.2 | MIT |

- **Dados de build.** `caniuse-lite` usa CC-BY-4.0. A tabela completa pode ser gerada com `npm run licencas -- --tabela`.
- **Marca.** O símbolo é próprio (MIT). O nome usa os contornos da Droid Serif Regular (Apache-2.0). [Arquivos da marca](docs/marca/README.md)
- **Lina.** As imagens vêm do kit oficial do Hacklab Glina 2026, com permissão de uso nos projetos do evento.
- **Serviço externo.** As funções do servidor chamam a API da DeepSeek (`deepseek-flash`) via HTTPS.
- **Vídeo do pitch.** Voz humana do time, fontes Alegreya e IBM Plex (SIL OFL 1.1), trilha e efeitos sintetizados pelo time, montagem com Remotion (fora da demo e deste repositório).
- **Uso de IA no desenvolvimento.** O time usou assistentes de IA para planejar, escrever código e testes e revisar textos, sempre com revisão humana e o CI verde. A declaração completa está na página do projeto na plataforma do Hacklab.
