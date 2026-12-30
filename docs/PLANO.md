# Plano do Mystery OS

Uma etapa por vez, com testes, documentação e envio no fim de cada uma. Sem conteúdo de casos.

| Etapa | Situação |
|---|---|
| M0 a M8 | Feitas |
| N1: busca, visualizador, etiquetas, lembrete de backup | Feita |
| Visual "Sala de perícia" e pasta `casos` | Feitos |
| H1: método para criar histórias | Método pronto. O Delicinha dispensou o caso curto de teste |
| J1: melhorias pedidas depois de jogar | Feita |
| J2: mini jogos e apagar anotações | Feita e testada pelo Delicinha |
| N2: quadro de investigação, e animações no jogo todo | Feita, falta o Delicinha testar |
| M9: caso completo, escrito em outra conversa | Agora pode usar o quadro e as contradições |
| P1 a P12: todas as ideias aprovadas | Em andamento, na ordem abaixo |

## H1. Método para criar histórias

**Objetivo:** gastar menos tempo e menos tokens em cada caso, sem perder qualidade e, se der, com histórias
melhores.

**Já feito**
- Guia único para quem escreve, com o método em oito passos: `docs/CASE_DESIGN.md`. Inclui premissas curtas, história
  em até duas páginas, crítico separado, jogador cego e qual modelo usar em cada parte.
- Modelos prontos de recibo, documento com tabela e bilhete à mão, e uma função que acerta datas e fusos.

**Falta:** usar o método em um caso curto, em outra conversa, e medir. As ideias abaixo ficam como referência.

**Medir primeiro**
- Quanto o primeiro caso gastou em cada fase: ler instruções, escrever, montar arquivos, testar e refazer.
- Medir só números, sem mostrar a história.

**Ideias para gastar menos**
- Um guia único e curto para quem escreve. Hoje é preciso ler o blueprint, o guia de casos e a documentação técnica.
- Modelos prontos de conversa, recibo, extrato, e-mail e foto, para escrever só o conteúdo.
- Programas que montam e conferem as partes mecânicas: datas, fusos, metadados, senhas e referências.
- Testes com respostas curtas e refazer só o trecho que mudou, não o caso inteiro.
- Modelo mais forte para a história e mais barato para a montagem.

**Ideias para a história ficar melhor**
- Escrever várias premissas curtas e desenvolver só a melhor.
- Aprovar a história em uma ou duas páginas antes de criar arquivos: a verdade, as mentiras, as viradas e o que o
  jogador vai querer saber em cada parte. Mudar aqui custa pouco.
- Um crítico separado, que não escreveu a história, procura trechos chatos, previsíveis ou só de leitura.
- Um jogador cego, sem a solução, anota a cada descoberta o que quer saber.
- Guardar o que o Delicinha achou de cada caso, sem spoiler, e usar no próximo.

**Pronto quando**
- O método está escrito e foi usado em um caso curto de teste, feito em outra conversa.
- Gastou menos do que o primeiro caso, em comparação com o tamanho.
- O Delicinha jogou e achou igual ou melhor.

## J1. Melhorias pedidas depois de jogar

Pedidos do Delicinha em 29/12/2026. Não precisam ser feitos todos de uma vez. A ordem abaixo é uma sugestão.

**1. Tentar de novo e ver a resolução (feito)**
- Pedido: se o laudo falhar, poder tentar outra vez e, no final, ver a resolução do caso.
- Hoje: só o modo Relaxado deixa voltar. Nos outros, a entrega encerra o caso. Um laudo errado mostra um final
  genérico, sem explicar o que aconteceu.
- Ideia: "Tentar de novo" em todos os modos, sem dizer qual resposta está errada. A resolução aparece ao acertar
  ou ao escolher "Desistir e ver a resolução", com confirmação.
- Cuidado: o arquivo do caso não tem um texto de resolução. É preciso criar esse campo, e o autor precisa
  escrevê-lo. Por isso vem antes do M9. Casos antigos continuam funcionando e avisam que não têm resolução.

**2. Não misturar casos (feito)**
- Pedido: o jogo mistura arquivos de vários casos.
- Hoje: os dispositivos já são só do caso aberto. O que se mistura é a pasta Casos, com todas as pastas, a pasta
  Documentos, onde ficam as anotações de todos, a Lixeira e as janelas que continuam abertas ao trocar de caso.
- Ideia: cada caso com suas pastas, notas e janelas. Trocar de caso guarda as janelas de um e traz as do outro.
- Cuidado: não perder nem esconder as anotações que já existem.

**3. Bloco de notas abre a mesma anotação (feito)**
- Hoje: o ícone sempre começa uma anotação vazia.
- Ideia: o ícone volta para a última anotação do caso. Uma nova só pelo botão "Nova anotação". Uma lista ao lado
  mostra as outras.

**4. Indicação de novidades (feito)**
- Hoje: há números só nos ícones de E-mail e Mensagens na área de trabalho, e as janelas os cobrem.
- Ideia: números também na barra de tarefas e no menu iniciar, e marca de novo em conversas, dispositivos e
  quesitos, até serem abertos.

**5. Clicar na notificação leva ao item (feito)**
- Ideia: abrir direto o e-mail, o dispositivo ou o quesito de que ela fala. Vale também para a lista Novidades da
  Central de casos.
- Cuidado: hoje o aviso guarda só o texto. Precisa guardar também o destino. Avisos antigos ficam sem clique.

**6. Dividir a tela (feito)**
- Pedido: usar dois aplicativos lado a lado.
- Ideia: arrastar a janela até a borda esquerda ou direita ocupa metade da tela, com uma prévia antes de soltar.
  Também pelo menu da janela.
- Cuidado: algumas janelas têm largura mínima maior que meia tela em monitores pequenos.

**7. Aplicativo Dispositivos (feito)**
- Pedido: celulares, notebooks e outros separados, em um aplicativo que mostra todos os aparelhos a que o jogador
  tem acesso. Quando o caso precisar, ver a mesma conversa pela visão de um personagem e pela de outro.
- Hoje: o Explorador usa o mesmo ícone para todos, e Mensagens junta as conversas de todos os aparelhos.
- Ideia: aparelhos agrupados por tipo, com marca de novo. Abrir um mostra só o que é dele: arquivos, e-mails e
  conversas. Explorador, E-mail e Mensagens continuam existindo e usam os mesmos grupos.
- Duas visões: se os dois aparelhos têm a mesma conversa, um botão troca de visão ou põe as duas lado a lado. Uma
  mensagem que só existe em um deles vira pista, como algo apagado ou nunca entregue.
- Cuidado: o arquivo do caso já aceita a conversa em cada aparelho, mas não diz que as duas são a mesma. É preciso
  criar essa ligação opcional antes do M9. O botão só aparece quando o jogador já recebeu os dois aparelhos, e o
  jogo não aponta as diferenças: achar é trabalho do jogador.

**8. Animações (feito)**
- Pedido: tudo é muito seco.
- Ideia: movimentos curtos ao abrir, fechar, minimizar e dividir janelas, na chegada de avisos, dispositivos e
  evidências, e um momento especial na entrega do laudo.
- Cuidado: não atrasar os cliques e respeitar a opção do Windows de reduzir animações.

**Pronto quando:** cada item escolhido tem testes, o progresso salvo continua funcionando e o Delicinha testou.

## J2. Mini jogos e apagar anotações

Pedidos do Delicinha em 29/12/2026.

- **Mini jogos (feito):** extrair um arquivo ou decodificar um texto pede um jogo curto. São dois de cada, que se
  revezam: cabo e trava para extrair, sinal e discos para decodificar.
- **Para não cansar:** o mesmo conteúdo só pede uma vez, errar não faz perder o caso, dá para pular depois de 25
  segundos e desligar tudo em Configurações.
- **Apagar anotações (feito):** botão de lixeira ao lado de cada uma, no Bloco de notas.

**Pronto quando:** o Delicinha jogou os quatro e disse quais divertem e quais cansam.

## N2. Quadro de investigação

- Mural com pessoas, evidências e notas, ligadas por fios com legenda.
- Linha do tempo que o jogador monta com as datas achadas, com o fuso de cada dispositivo.
- Contradições: juntar duas evidências que não combinam. Se o par importa, o caso reage.

- **Junto (feito):** ficha de cada pessoa com o que faz, opinião e foto; fios com relação, certeza e prova; organizar,
  desfazer, teclado; listas, fichas, fios e janelas com movimento mais suave.

**Pronto quando:** o Delicinha usou o quadro em um caso e disse se ajudou a pensar.

## P1 a P12. Todas as ideias

O Delicinha pediu todas em 29/12/2026. Cada etapa serve a mais de um momento do caso e não quebra os casos antigos.
Tudo que se salva como evidência (página, ficha, fala, linha de registro) usa a mesma cadeia de custódia.

| Etapa | O que entra | Decisões da pesquisa |
|---|---|---|
| P1 (feita) | Laudo errado que gera reação, resumo final com as provas, fio mais grosso com prova | O caso precisa ser resolvível sem errar |
| P2 (feita) | Fichas confirmadas de três em três | O grupo final só confirma inteiro, para não virar chute |
| P3 (feita) | Interrogatório | A prova é mostrada sobre uma frase específica. Errar tem efeito visível e nunca trava o caso |
| P4 (feita) | Pedidos oficiais | O pedido precisa de evidência que o justifique |
| P5 (feita) | Internet do caso | A busca mostra no máximo cinco resultados |
| P6 (feita) | Arquivo policial | Os nomes só aparecem depois de filtrar |
| P7 (feita) | Histórico do navegador, registros do sistema e pen drives conectados | Mesmas tabelas do arquivo policial |
| P8 (feita) | Arquivos apagados, com pedaços faltando | O que se perdeu não está no pacote |
| P9 (feita) | Câmera de segurança | Gravação é um arquivo do aparelho, que também se extrai |
| P10 (feita) | Mapa sem internet, com os lugares das fotos | Desenhado com dados do caso |
| P11 (feita) | Áudio com espectrograma, comparação de documentos e cabeçalho de e-mail | Todo áudio tem transcrição |
| P12, finais (feita) | Mais finais, conforme o caminho | Feita junto com F5 e F7 |
| P12, PDF (feita) | Leitor de PDF | Usa a `pdfjs-dist`, aprovada pelo Delicinha em 29/12/2026 |

## F1 a F9. Ideias do arquivo de features

O texto inteiro está em `docs/FEATURES.md`. Regra para todas: o jogo nunca indica que um item é importante, por som,
cor, ordem, ícone, contador ou mensagem.

| Etapa | O que entra |
|---|---|
| F5 e F7 (feitas) | Quesitos conferidos em grupo, decisões do perito e finais que respondem a elas, ao caminho e às provas |
| F6 (feita) | Busca com filtros de dispositivo, tipo, data e pessoa, também nas anotações |
| F8 (feita) | Aparelhos com dono, papel de parede, aplicativos, armazenamento e histórico. Celular com visualizador próprio |
| F9 (feita) | Ambiente, efeitos e música, com volumes separados e mudo |
| F1 (feita) | Toda ferramenta abre todo arquivo, diz o que examinou e salva o resultado |
| F2, F3 e F4 (feitas) | Guia do autor e verificador: mundo com vida própria, senhas da pessoa e travas com motivo |

## D1 a D3. Pedidos depois de jogar

| Etapa | O que entra |
|---|---|
| D1 (feita) | Aplicativo Dicas, botão "Preso?" e uma oferta de ajuda depois de um tempo sem novidade |
| D2 (feita) | Trilha sonora gerada pelo jogo, sons da sala e efeitos. Falta o Delicinha ouvir |
| D3 (feita) | Um clique para abrir, acesso rápido, setas entre arquivos, menu por digitação e arrasto leve |
| D4 (feita) | Saber o que fazer: quesitos e próximo passo na parede, gavetas, busca de ferramentas, menus por intenção, primeiros passos e regra de começo claro para os casos novos. Falta o Delicinha jogar |
| D5 (feita) | Guia do autor: histórias mais fáceis de seguir, temas mais pesados permitidos e textos sem cara de IA. Falta usar em um caso novo |

## N3. Coisas novas para descobrir

- Recuperar arquivos apagados, com pedaços faltando.
- Histórico do navegador, registros do sistema e pen drives já conectados.
- Mapa com os lugares das fotos, desenhado sem internet.
- Leitor de PDF, comparação de documentos e cabeçalho completo de e-mail.

## N4. Caso vivo

- Interrogatórios: escolher perguntas e mostrar evidências. A pessoa muda a versão.
- Pedidos oficiais, como extrato ou lista de ligações, que chegam depois de certas ações.
- Áudio: ouvir recados e ver o espectrograma.
- Mais finais, conforme o que o jogador fez no caminho.

## Ideias da pesquisa (29/12/2026)

Nada aqui está aprovado. A ordem é a recomendada.

| Ideia | De onde veio | O que exige |
|---|---|---|
| **Fichas confirmadas de três em três:** ao acertar três pessoas, o jogo carimba as três. Dá certeza no meio do caso sem permitir chute | The Roottrees are Dead | Respostas novas no caso, lacradas como as do laudo |
| **Interrogatório com evidências:** mostrar uma prova e ver a pessoa mudar a versão (já está no N4) | Ace Attorney | Conversas com escolhas no caso |
| **Internet do caso:** um navegador com buscador e páginas inventadas, sem internet de verdade | Roottrees, Hypnospace Outlaw, Database Detective | Formato de páginas e mais texto por caso |
| **Arquivo policial:** cruzar placas, telefones e endereços com filtros, até sobrar uma pessoa | Database Detective | Tabelas no caso e um aplicativo |
| **Câmera de segurança:** avançar quadro a quadro, clarear e achar o detalhe | The Operator | Quadros prontos no caso |
| **Errar faz a história andar:** depois de uma entrega errada, chega um recado que aponta outro caminho | Lacuna | Uma condição nova nas regras |
| **Resumo final com as provas:** no fim, cada revelação mostra de qual arquivo saiu | Roottrees | Ligar a resolução aos itens |
| **Fio mais grosso quando há prova** | Shadows of Doubt | Só o quadro |

Cuidado aprendido com The Operator: a crítica foi que cada ferramenta servia uma vez só. Ferramenta nova precisa
servir em mais de um momento do caso.

**Em cada etapa N:** o `smoke-case` ganha exemplos, o verificador e o `case-play` aprendem a novidade, e os casos
antigos e o progresso continuam funcionando.

**Fora por enquanto:** memória, captura de rede e desbloqueio de ferramentas.
