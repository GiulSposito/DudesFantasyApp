---
id: J01
nome: "<resultado alcançado, ex.: Do pedido ao aceite no ERP>"
tipo: usuario
objetivo: G01
ator: "<quem inicia>"
participantes: []
gatilho: "<evento que dispara a jornada>"
inicio: "<condição de partida>"
fim_sucesso: "<condição terminal observável que caracteriza sucesso>"
exclui: []
passos:
- {id: J01-P1, acao: "<verbo + objeto>", capacidades: [C01]}
cenarios:
- {id: SC01, nome: "<caminho principal>", tipo: principal}
- {id: SC02, nome: "<falha conhecida, ex.: rejeição>", tipo: falha}
- {id: SC03, nome: "<resultado incerto, ex.: sem confirmação>", tipo: incerto}
---

# J01 — <nome>

## Narrativa

<Quem, quando, por quê; como a jornada é contada de ponta a ponta. Para jornada de sistema: evento → processamento → estado → consumidores.>

## Mapa

| Passo | R1 | R2 |
|---|---|---|
| J01-P1 <ação> | <versão simples> | <evolução> |

## Cenários e exemplos

### SC01 — <nome>

```gherkin
# language: pt
Cenário: <nome>
  Dado <contexto observável>
  Quando <ação ou evento>
  Então <resultado observável de negócio>
```

### SC02 — <nome>

```gherkin
# language: pt
Cenário: <nome>
  Dado ...
  Quando ...
  Então ...
```

## Tratamento operacional

<Falhas e intervenções humanas previstas: quem faz, quando, como fica rastreável.>

## Perguntas abertas

- <dúvida que bloqueia refinamento, com dono>
