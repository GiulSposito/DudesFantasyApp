---
id: J01
nome: Da captura publicada à decisão da semana
tipo: usuario
objetivo: G01
ator: Gerente do time
participantes: [Bundle semanal publicado, Motor R (números oficiais), ESPN (execução, fora do site)]
gatilho: O gerente abre o site depois de uma captura publicada (preWaivers, posWaivers, preKickoff, posTNF, preMNF ou final).
inicio: Site no ar com o bundle da captura; time gerenciado, semana e captura selecionados.
fim_sucesso: O gerente sabe qual movimento fazer na semana (ou que não há nenhum) e por quê, com o número do motor quando existe, sem abrir o site atual.
exclui: [Executar transações na ESPN, Cenários combinados de vários movimentos, Ligas com outras regras de slot]
passos:
- {id: J01-P1, acao: Ler a situação da semana, capacidades: [C01, C06, C07]}
- {id: J01-P2, acao: Ver o que fazer agora, capacidades: [C02]}
- {id: J01-P3, acao: Investigar alternativas, capacidades: [C03, C04]}
- {id: J01-P4, acao: Validar o movimento, capacidades: [C05]}
- {id: J01-P5, acao: Acompanhar a rodada até o resultado, capacidades: [C01, C07]}
cenarios:
- {id: SC01, nome: Decidir a semana antes dos jogos, tipo: principal}
- {id: SC02, nome: Trocar um titular indisponível por um substituto elegível, tipo: alternativo}
- {id: SC03, nome: Escolher entre variantes de dispensa e movimentos em conflito, tipo: alternativo}
- {id: SC04, nome: Avaliar uma troca pelo meu ganho e pelo do parceiro, tipo: alternativo}
- {id: SC05, nome: Comparar candidatos de waiver no mapa e na matriz dispensar-pegar, tipo: alternativo}
- {id: SC06, nome: Acompanhar a rodada em andamento sem ações travadas, tipo: alternativo}
- {id: SC07, nome: Rever rodada encerrada ou captura antiga sem confundir com ação atual, tipo: alternativo}
- {id: SC08, nome: Erro de carga dos dados aparece como erro, tipo: falha}
- {id: SC09, nome: Indicador sem dado aparece como indisponível, tipo: incerto}
- {id: SC10, nome: Decidir pelo celular ou só com o teclado, tipo: alternativo}
- {id: SC11, nome: Abrir a Semana em tempo comparável ao painel atual, tipo: alternativo}
- {id: SC12, nome: Consultar o elenco de outro time sem trocar o time gerenciado, tipo: alternativo}
---

# J01 — Da captura publicada à decisão da semana

## Narrativa

O pipeline publica uma captura. O gerente abre o site e cai em Semana · Meu confronto: vê o placar esperado, a chance de vitória e o duelo slot a slot, e logo abaixo a fila "O que fazer agora" (riscos, D/ST contra titular, ajuste de escalação, melhor waiver, melhor troca). De cada item ele pivota para investigar: substitutos de um slot no Explorer, variantes de uma aquisição em Oportunidades, o comparador. Valida o movimento no simulador, que mostra a estimativa do navegador e, quando o cenário é uma recomendação, o número oficial do motor. Executa na ESPN (fora do site) e volta para acompanhar a rodada até o resultado. Ao longo do caminho o time, a semana e a captura não mudam sozinhos.

## Mapa

| Passo | R1 — Site novo como padrão |
|---|---|
| J01-P1 Ler a situação | Hero por fase (pré, andamento, encerrada, histórica) + duelo slot a slot + captura e idade |
| J01-P2 Ver o que fazer | Fila fixa: risco → D/ST × titular → escalação → waiver → troca |
| J01-P3 Investigar | Explorer (RB/WR, Meu elenco), comparador, Oportunidades com variantes, conflitos e os mapas que existem hoje |
| J01-P4 Validar | Simulador de escalação, waiver e troca com o motor ao lado |
| J01-P5 Acompanhar | Realizado + previsto, ações travadas fora da fila, Destaques ao encerrar |

## Cenários e exemplos

### SC01 — Decidir a semana antes dos jogos

```gherkin
# language: pt
Cenário: Decidir a semana antes dos jogos
  Dado uma captura posWaivers publicada da semana corrente
  Quando o gerente abre o site
  Então vê a chance de vitória, os pontos esperados dos dois times e o duelo slot a slot
  E a fila "O que fazer agora" lista os itens na ordem risco, D/ST contra titular, escalação, waiver e troca
  E cada item leva ao Explorer, à Escalação ou ao Simulador já com o movimento preenchido
```

### SC02 — Trocar um titular indisponível por um substituto elegível

```gherkin
# language: pt
Cenário: Trocar um titular questionável
  Dado um titular RB questionável na captura
  Quando o gerente escolhe "Avaliar alternativas" no item de risco
  Então o Explorer lista o banco e os free agents elegíveis para aquele slot
  E a posição e o jogador a substituir já vêm filtrados, sem reaplicar filtros
```

### SC03 — Escolher entre variantes de dispensa e movimentos em conflito

```gherkin
# language: pt
Cenário: Aquisição com três alternativas de dispensa
  Dado um free agent recomendado com três jogadores possíveis para dispensar
  Quando o gerente abre Oportunidades
  Então vê uma oportunidade agrupada com as três variantes selecionáveis e simuláveis
  E se outra oportunidade dispensa o mesmo jogador, as duas aparecem marcadas como conflitantes
  E os ganhos das duas não são somados
```

### SC04 — Avaliar uma troca pelo meu ganho e pelo do parceiro

```gherkin
# language: pt
Cenário: Troca que me ajuda e prejudica o parceiro
  Dado uma troca recomendada em que eu ganho e o parceiro perde pontos esperados
  Quando o gerente avalia a troca
  Então vê o próprio ganho e o do parceiro separados
  E vê a troca no mapa "meu ganho × ganho do parceiro" com as demais propostas
  E nenhuma probabilidade de aceite é inferida
```

### SC05 — Comparar candidatos de waiver no mapa e na matriz dispensar-pegar

```gherkin
# language: pt
Cenário: Comparar candidatos de waiver
  Dado recomendações de waiver para o time gerenciado
  Quando o gerente investiga waivers em Oportunidades
  Então encontra o mapa de comparação dos candidatos e a matriz "Dispensar → Pegar"
  E os valores batem com os da página Waivers atual para a mesma captura
```

### SC06 — Acompanhar a rodada em andamento sem ações travadas

```gherkin
# language: pt
Cenário: Rodada em andamento
  Dado uma captura posTNF com titulares cujo jogo já começou
  Quando o gerente abre a Semana
  Então o placar mostra realizado + previsto e quantos titulares já jogaram
  E jogadores travados não aparecem como ação executável na fila
  E o site não usa a expressão "ao vivo"
```

### SC07 — Rever rodada encerrada ou captura antiga sem confundir com ação atual

```gherkin
# language: pt
Cenário: Captura antiga selecionada
  Dado a captura final da semana anterior selecionada
  Quando o gerente abre a Semana
  Então vê o resultado (Vitória ou Derrota) e os pontos finais
  E a fila aparece como "O que o motor recomendava nesta captura", marcada como análise histórica
```

### SC08 — Erro de carga dos dados aparece como erro

```gherkin
# language: pt
Cenário: Falha ao carregar os dados
  Dado que o arquivo de dados de uma visão não pode ser lido no navegador
  Quando o gerente abre essa visão
  Então vê uma mensagem de erro com a opção de tentar de novo
  E não vê "Nenhuma ação prioritária" nem uma lista vazia como se não houvesse oportunidades
```

### SC09 — Indicador sem dado aparece como indisponível

```gherkin
# language: pt
Cenário: Sem quantis ou probabilidade
  Dado um jogador ou confronto sem quantis ou sem probabilidade de vitória na captura
  Quando o gerente consulta esse indicador
  Então ele aparece como indisponível
  E nenhum número é inventado
```

### SC10 — Decidir pelo celular ou só com o teclado

```gherkin
# language: pt
Cenário: Celular
  Dado um celular com 390 px de largura
  Quando o gerente abre a Semana
  Então o duelo, a fila e a ação do primeiro item ficam acessíveis sem rolar além da segunda tela

Cenário: Teclado
  Dado o gerente navegando só com o teclado
  Quando percorre abas, chips, linhas de tabela e o simulador
  Então todo controle recebe foco visível e é acionável por Enter ou Espaço
```

### SC11 — Abrir a Semana em tempo comparável ao painel atual

```gherkin
# language: pt
Cenário: Primeira abertura
  Dado o navegador sem cache
  Quando o gerente abre a Semana
  Então o confronto aparece em no máximo 20% a mais do tempo que o painel atual leva para a mesma captura
```

### SC12 — Consultar o elenco de outro time sem trocar o time gerenciado

```gherkin
# language: pt
Cenário: Elenco do adversário
  Dado o gerente do Amparo Bikers
  Quando abre a ficha de outro time e explora o elenco dele
  Então o time gerenciado continua sendo o Amparo Bikers em todas as áreas
```

## Tratamento operacional

Se uma visão do site novo falhar, o link fixo para a versão clássica (R1) permite seguir decidindo pelas páginas atuais até a correção.

## Perguntas abertas

- Critério de ordenação das trocas e padrões de filtro: decididos em S001.
