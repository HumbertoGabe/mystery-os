# Plano do Mystery OS

Uma etapa por vez, com testes, documentação e envio no fim de cada uma. Sem conteúdo de casos.

| Etapa | Situação |
|---|---|
| M0 a M8 | Feitas |
| N1: busca, visualizador, etiquetas, lembrete de backup | Feita |
| Visual "Sala de perícia" e pasta `casos` | Feitos |
| **H1: método para criar histórias** | **Método pronto, falta testar em um caso curto** |
| J1: melhorias pedidas depois de jogar | Feita, falta o Delicinha testar |
| J2: mini jogos e apagar anotações | Feita, falta o Delicinha testar |
| M9: caso completo, escrito em outra conversa | Depois do H1 e do J1 |
| N2 a N4 | Depois de jogar o M9 |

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

## N3. Coisas novas para descobrir

- Recuperar arquivos apagados, com pedaços faltando.
- Histórico do navegador, registros do sistema e pen drives já conectados.
- Mapa com os lugares das fotos, desenhado sem internet.
- Leitor de PDF (exige aprovar uma dependência), comparação de documentos e cabeçalho completo de e-mail.

## N4. Caso vivo

- Interrogatórios: escolher perguntas e mostrar evidências. A pessoa muda a versão.
- Pedidos oficiais, como extrato ou lista de ligações, que chegam depois de certas ações.
- Áudio: ouvir recados e ver o espectrograma.
- Mais finais, conforme o que o jogador fez no caminho.

**Em cada etapa N:** o `smoke-case` ganha exemplos, o verificador e o `case-play` aprendem a novidade, e os casos
antigos e o progresso continuam funcionando.

**Fora por enquanto:** memória, captura de rede e desbloqueio de ferramentas.
