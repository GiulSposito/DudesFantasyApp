# Backlog por jornadas

Este diretório é o Product Backlog do projeto, versionado junto com o código. É a fonte da verdade sobre **o que** construir, **em que ordem** e **o que já está comprovadamente funcionando**. Se houver espelho em GitHub Issues, ele é só um espelho: edite aqui.

## Ideia em uma frase

Organizar o produto por **jornadas** (o resultado que alguém alcança de ponta a ponta), entregar primeiro uma versão simples e utilizável da jornada inteira e evoluí-la em **slices**. Um slice é uma mudança pequena de comportamento, verificável por cenários, que não pode quebrar o que já funciona.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `produto.md` | Objetivo do produto, responsável pela prioridade, públicos, perfis funcionais (R1, R2…), limite de WIP e Definition of Done versionada. |
| `capacidades.md` | Capacidades compartilhadas (C01…): o que o produto precisa permitir, com variantes. Uma capacidade pode servir a várias jornadas. |
| `jornadas/Jnn-*.md` | Uma jornada por arquivo: ator, gatilho, fim de sucesso, fronteira, passos (com capacidades), cenários (SCnn) e exemplos Gherkin. |
| `itens/Snnn-*.md` | Itens do Product Backlog: `slice`, `habilitador`, `spike` ou `defeito`, com estados separados e evidências. |
| `ordem.yaml` | Ordem canônica do backlog (topo = próximo), com o **porquê** de cada posição. |
| `evidencias/Ennnn.md` | Registros de verificação: cenários exercitados, resultado, commit, ambiente e modo de cada dependência. |
| `status.md` | Relatório gerado (não editar à mão). |
| `_modelos/` | Modelos de jornada e de item para copiar. |

## Convenções

- **IDs estáveis:** Jnn (jornada), Jnn-Pn (passo), SCnn (cenário), Cnn (capacidade), Rn (perfil funcional), Snnn (item), Ennnn (evidência).
- **Passo ≠ história.** Um slice pode atravessar vários passos da jornada. O primeiro costuma atravessar todos com regras simples (walking skeleton).
- **Slice muda comportamento observável** e aponta para cenários. Trabalho só técnico é `habilitador`; investigação com timebox é `spike`. Os dois declaram o resultado que habilitam.
- **Estados separados** (nunca um "status" único):

| Dimensão | Valores | Pergunta |
|---|---|---|
| `execucao` | proposto, em_andamento, implementado | Foi construído? |
| `verificacao` | nao_executada, aprovada, falhou, desconhecida | Foi demonstrado nesta versão? |
| `integracao` | isolada, parcial, verificada | Com as dependências reais? |
| `exposicao` | nao_liberada, piloto, publico | Quem pode usar? |
| `resultado` | nao_medido, observado, refutado | O efeito pretendido ocorreu? |

  `bloqueio` é um atributo à parte (texto do impedimento). Um item está **concluído** quando está implementado, aprovado e com integração verificada (um spike, quando implementado).
- **Jornada operacional** num perfil = todos os cenários essenciais desse perfil com evidência aprovada e sem dependência simulada. "80% das histórias prontas" não significa 80% da jornada funcionando.
- **Evidência tem contexto:** commit, ambiente e modo de cada dependência externa exercitada (`real`, `sandbox`, `simulada`). Mocks demonstram comportamento sob fronteira simulada, não integração. Um cenário que não toca dependência externa (ex.: validação local) é registrado sem dependências e conta como verificado.
- **Critérios não são rebaixados** para transformar falha em sucesso. Mudança legítima de entendimento é registrada em "Decisões e histórico" do item.

## Como trabalhar

| Quero… | Use |
|---|---|
| Criar ou refinar jornadas, fatiar, escrever critérios, reordenar | skill `backlog-jornadas` |
| Implementar o próximo item com verificação e evidência | skill `entregar-slice` |
| Saber o que funciona, o que está travado, preparar review, espelhar no GitHub | skill `status-jornadas` |

Os skills usam o script `backlog.py`, que vem com eles (subcomandos `lint`, `next`, `package`, `set`, `evidence`, `status`, `sync-issues`). O `lint` pode rodar em CI para manter o backlog consistente.
