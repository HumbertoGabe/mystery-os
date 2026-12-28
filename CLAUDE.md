# Mystery OS

Jogo pessoal de perícia digital no navegador, para um único jogador: o Delicinha, dono do projeto. A especificação é `docs/Mystery_OS_Blueprint_v2.1.md`. Leia as seções da etapa atual antes de mudar código.

Esta pasta começa só com instruções. Crie o código aqui quando ele pedir, a partir do M0.

## Quando usar cada skill

O Delicinha não quer chamar skills nem decidir quando usá-las. Isso é trabalho seu.

1. No começo de qualquer tarefa, carregue `mystery-os-dev`, se existir na sessão.
2. Antes de cada parte do trabalho, compare com a tabela e carregue a skill que se aplica.
3. Compare de novo quando o trabalho mudar de tipo, como de interface para teste ou de código novo para bug.
4. Não pergunte se deve usar, não peça que ele digite um comando e não narre a escolha.
5. Carregue só o que a parte atual exige. O nome pode ter prefixo, como `anthropic-skills:`.
6. Se a skill não existir, siga a última coluna e continue.

| Momento | Skill | Se não existir |
|---|---|---|
| Começar uma etapa | `writing-plans` | Liste passos pequenos, cada um com seu teste |
| Escrever lógica nova ou mudar comportamento | `test-driven-development` | Teste falhando primeiro, depois o código |
| Mexer em senhas, respostas, cifras, ZIP, codecs ou sistema de arquivos | `property-based-testing` | Teste ida e volta, repetição e entradas estranhas |
| Criar ou mudar algo visual | `frontend-design` e `frontend-ui-engineering` | Siga a seção 11.3 do blueprint |
| Escrever ou consertar teste no navegador | `playwright-best-practices` | Localize por papel e texto, sem esperas fixas |
| Bug, teste falhando ou resultado inesperado | `systematic-debugging` | Ache a causa antes de corrigir |
| Antes de dizer que algo está pronto | `verification-before-completion` | Rode tudo e leia a saída |
| Fim de uma etapa | `spec-to-code-compliance`, só nas seções da etapa e com até 10 requisitos | Confira cada item de "Done when" contra o código |
| Portão do M5 ou mudança no ciclo do jogo | `game-design-skill`, sem conteúdo de casos lacrados | Use as seções 1 e 7 do blueprint |
| Conversa longa ou troca de conversa | `handoff` | Resuma estado, decisões e próximo passo |

Em conflito, valem nesta ordem: o pedido do Delicinha, as regras de spoiler, o blueprint e as skills.

## Regras de spoiler

- Nunca abra, decifre, imprima, resuma ou busque texto em arquivos `.mystery` ou `.mystery-author`. A única exceção é a fixture pública `smoke-case`.
- Se um bug exigir isso, avise sobre o risco e espere a resposta.
- Não crie história no projeto. Casos são escritos em outra conversa.

## Regras de trabalho

- Uma etapa por vez, de M0 a M9.
- No fim de cada etapa sem nenhum erro, faça commit, envie para o GitHub e comece a próxima, sem perguntar. Decida sozinho o que for detalhe.
- Com erro ou teste falhando, conserte antes. Não envie nem avance.
- Pare no portão do M5, que depende da resposta dele, e quando faltar uma decisão que só ele pode tomar. Os casos do M5 e do M9 são escritos em outra conversa.
- Não diga que algo funciona sem ter rodado.
- Não adicione funções da fase 2, dependências fora do blueprint nem botões sem função.
- Interface em português do Brasil. Código e documentação técnica em inglês. Respostas em português, no masculino.
- Portas fixas com `strictPort: true`: `localhost:5190` para programar e `localhost:4190` para jogar.

## Documentação

No fim de cada etapa, antes de dizer que ela está pronta, atualize:

| Arquivo | Conteúdo | Idioma |
|---|---|---|
| `docs/TECHNICAL.md` | Como o projeto está organizado e as decisões que o código não explica | Inglês |
| `docs/DEPENDENCIES.md` | Cada dependência, sua versão, para que serve e por que está presa, se estiver | Inglês |
| `docs/TROUBLESHOOTING.md` | Guia de conserto: sintoma, causa e correção | Inglês |

- No M8, escreva também o guia do usuário em português, em `docs/GUIA_DO_USUARIO.md`. Depois do M8, atualize-o junto com os outros.
- Documente só o que existe e foi conferido, sem funções futuras.
- O guia do usuário e os outros documentos seguem as regras de spoiler: nenhum conteúdo de caso lacrado.
