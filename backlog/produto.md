---
produto: Dudes Fantasy — site de decisão (UX v2)
objetivo: O gerente do time decide a semana (escalação, waiver, troca) no site novo, sem precisar do site atual, e os links e capacidades de hoje continuam valendo.
responsavel_prioridade: Mantenedor do DudesApp (gerente do Amparo Bikers)
publicos: [Gerente do time (mantenedor), Membros da liga Dudes que abrem o site]
wip_jornadas: 2
dod_versao: 1
perfis:
- id: R1
  nome: Site novo como padrão, versão clássica de reserva
  publico: Quem abre giulsposito.github.io/DudesFantasyApp, com os dados públicos do bundle semanal; o gerente do Amparo Bikers como usuário principal.
  jornadas: [J01, J02]
  cenarios_essenciais: [SC01, SC02, SC03, SC04, SC05, SC06, SC07, SC08, SC09, SC10, SC11, SC12, SC13, SC14, SC15, SC16, SC17]
  passos_manuais_aceitos:
  - A rodada em andamento (SC06) é validada pelo gerente navegando numa captura posTNF ou preMNF real, registrada como evidência manual.
  - Se o site novo falhar, o visitante usa a versão clássica pelo link fixo até a correção.
  estado: planejado
- id: R2
  nome: Legado removido
  publico: O mesmo de R1, depois de algumas semanas sem depender da versão clássica.
  jornadas: [J02]
  cenarios_essenciais: [SC18]
  passos_manuais_aceitos: []
  estado: planejado
---

# Dudes Fantasy — site de decisão (UX v2)

## Visão e fronteira

O redesign de `docs/DudesFantasyApp-UX-Product-Redesign.md` troca as 14 páginas atuais (4 menus) por 4 áreas orientadas a objetivo (Semana, Meu time, Mercado, Liga) mais o Analytics Lab. Ele já existe como protótipo navegável em `web/ux-v2.qmd` + `web/js/ux/`, publicado em `ux-v2.html` com os dados reais do bundle semanal, sem alterar nenhuma página atual.

Este backlog cobre o caminho do protótipo até ele ser a página inicial do site e, depois, até a remoção da versão clássica.

**Dentro:** o site Quarto em `web/` (shell, visões, estilos, páginas e redirecionamentos), sua publicação no GitHub Pages pelo `quarto publish` do pipeline, testes de `tests/web/` e a documentação do site.

**Fora:** mudanças no motor R (`R/decision/`) e nos marts do bundle (`R/web/`), salvo dependência registrada num item; transações na ESPN (o site é só leitura); cenários combinados de vários movimentos; ligas com outras regras de slot (T13 do documento).

## Objetivos e hipóteses de valor

- G01 — decidir a semana num lugar só · hipótese: com a fila "O que fazer agora", o Explorer e o simulador universal, o gerente chega ao movimento da semana sem abrir o site atual · como medir: número de semanas de R1 em que o gerente precisou da versão clássica (meta: zero após duas semanas).
- G02 — virar sem perder nada · hipótese: toda capacidade atual tem destino no site novo e todo link antigo leva a um destino equivalente · como medir: matriz de rastreabilidade (S002) sem lacunas abertas; nenhum link antigo quebrado.

## Perfis funcionais

- **R1** — o site novo abre na página inicial; as páginas atuais seguem acessíveis como versão clássica, com link para o destino equivalente. Rodada em andamento validada manualmente numa captura real.
- **R2** — os links antigos redirecionam direto para o site novo e o código da versão clássica sai.

## Definition of Done

Versão 1:

- Cenários do item verificados no navegador headless contra o `_site` renderizado, com os dados reais publicados (não simulados), e registrados como evidência.
- `node tests/web/ux.check.mjs`, `compare.check.mjs` e `trade-sim.check.mjs` passando; `quarto render web` sem erro.
- Páginas que o item não toca saem idênticas ao publicado (fora a `site-url` injetada pelo publish).
- Nenhum segredo publicado: bundle com `privacy = "public"`, nada de `config/`, `data/*.rds` ou cookies ESPN.
- Interface em pt-BR (vírgula decimal), tema escuro atual, estados sem depender só de cor.
- `CLAUDE.md`, `README.md`, `docs/PIPELINE_RUNBOOK.md` e `web/DEPLOY.md` atualizados quando o comportamento documentado muda.
- Commit na `main` só com os arquivos do item; push só quando o responsável pedir.

## Decisões

- 2026-12-09 — O protótipo publicado (commits `2ca1231` a `a4c0c30`) é a base: R1 evolui o protótipo, não reescreve. Já atende, sem evidência formal registrada: fila com riscos e conflito D/ST, duelo slot a slot, escalação com titulares e banco, Explorer com chip RB/WR e "Meu elenco" liga/desliga, Oportunidades agrupadas com conflitos, simulador universal com número do motor ao lado.
- 2026-12-09 — Hipótese a confirmar: em R1 os links antigos continuam abrindo a página clássica, com aviso e link para o destino equivalente; o redirecionamento automático fica para R2.
- 2026-12-09 — Hipótese a confirmar: o pipeline R não muda; o site novo usa o mesmo bundle e o mesmo `quarto publish gh-pages web`.
- 2026-12-09 — Hipótese a confirmar: Liga e Lab entram como páginas atuais embutidas e não ganham visão nova em R1; ficam cobertas pela regressão de navegador (S003).
