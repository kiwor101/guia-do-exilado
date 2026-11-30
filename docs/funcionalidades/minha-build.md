# Minha build e overlay da build (aba Builds)

Contribuição em andamento (branch `overlay-builds` do fork `kiwor101/guia-do-exilado`, 30/11/2026). **Nada foi testado dentro do jogo
ainda**; o que conferir está em [TESTES_PENDENTES.md](../TESTES_PENDENTES.md). Ainda não há número de versão nem pull request.

## Por que existe

A aba Builds era só biblioteca (leva ao conteúdo do criador, ver [builds.md](builds.md)). A ideia aqui é o jogador **acompanhar a build
dentro do jogo**: ver gemas, itens e talentos da etapa em que está, num overlay, sem trocar de tela. O autor do Guia concordou em receber
a função se ela funcionar. A biblioteca continua igual; a sub-aba nova fica ao lado dela.

## O que faz

- **Sub-aba "Minha build"** em Builds (`Biblioteca | Minha build`).
- **Importar** (tudo lido neste computador, sem rede):
  - arquivos `.build` do **Build Planner oficial do PoE2** (0.5+), soltos ou o `.zip` que o Mobalytics baixa (vários arquivos = etapas);
  - **código do Path of Building** colado (Import/Export → Generate → Copy; pobb.in e poe.ninja têm botão de copiar). Links ainda não.
- **Etapas** (ACT 1, ACT 2 … Early/Mid/Uber Endgame) em abas, na ordem certa (pelo nome; se não reconhecer, menos talentos primeiro).
- **Gemas** com ícone: habilidade principal e suportes, nível/qualidade (PoB) ou "a partir do nv. X" (Build Planner).
- **Equipamento** num boneco igual ao inventário do jogo, com a arte de cada item; ao passar o mouse/clicar, o cartão mostra nome, base e
  modificadores nas cores do jogo e o nível a partir do qual usar. Únicos e bases seguem o idioma do jogo (`DataService.gameName`).
- **Árvore de talentos desenhada** (canvas): árvore inteira com a build acesa, **novos da etapa em verde**, **removidos (respec) em
  vermelho**, tooltip com nome e atributos, zoom na roda, arrastar, duplo clique para centralizar. A ascendência aparece ao lado.
  Embaixo, a lista por grupo (ascendência, keystones, notáveis, joias; pequenos sob demanda).
- **Overlay no jogo** ("Mostrar no jogo"): widget `build`, igual aos de alarme e notas (só com o jogo em foco, arrasta pela alça, posição
  salva). Setas trocam a etapa (a mesma do app); abas Gemas / Itens / Árvore. Usa o **nível do personagem do Client.txt**
  (`LevelService.charLevel`) para apagar o que é de nível acima ("nv. X"). Só mostra informação: não lê tela/memória nem envia teclas.

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `src/app/core/pob/pob.ts` | Código do PoB: base64 de URL + zlib (`DecompressionStream`) → XML `PathOfBuilding2` → build (gemas, itens por slot, ids da árvore) |
| `src/app/core/pob/build-file.ts` | Leitor tolerante do `.build` (formato v1 "experimental" da GGG) e `stripMarkup` (`<cor>{texto}`) |
| `src/app/core/pob/zip.ts` | Leitor mínimo de `.zip` (store/deflate) só para o pacote de `.build` |
| `src/app/core/pob/my-build.ts` | Modelo único (`MyBuild` → etapas → gemas, itens, talentos), conversões `fromPob` / `fromPlanner`, ordem das etapas, novos/removidos |
| `src/app/core/pob/my-build.service.ts` | Importa, guarda e restaura (`localStorage`: `gde.mybuild.v1` = build, `gde.mybuild.ui.v1` = etapa, overlay ligado, aba) |
| `src/app/core/pob/build-art.service.ts` | Índice de imagens (gemas por id do jogo, itens por único/base) |
| `src/app/pages/builds/my-build-view.component.*` | Tela "Minha build" |
| `src/app/pages/builds/passive-tree.component.ts` | Árvore em canvas (mesma conta de posição do PoB) |
| `src/app/widgets/widget-build.component.*` | Overlay no jogo |
| `src/app/core/widget-sync.service.ts` | Monta o `build` do `WidgetSnapshot` (nomes já no idioma do jogo) e executa os botões (`build-close`, `build-stage`, `build-tab`) |
| `src/app/core/models.ts` | `WidgetKind` ganhou `build`; tipos `BuildWidget` e comandos |
| `electron/main.cjs` | Só registra o terceiro widget: `WIDGET_KINDS`/`WIDGET_WIDTH`/`widgetSize`, posição padrão (direita, abaixo do alarme), regra de visibilidade e o espelho do OBS |
| `src/app/app.routes.ts` | Rota `widget/build` |
| Textos | Chaves `builds.tab.*`, `mb.*` e `widget.build*` em `i18n/pt-BR.ts` e `i18n/en.ts` |

## Dados e imagens

| Arquivo | Origem | Como regerar |
| --- | --- | --- |
| `public/data/build-planner.json` | Path of Building PoE2 (MIT): nomes e atributos dos talentos (`stringId` ↔ número do PoB), classes/ascendências, nomes das gemas por id do jogo | `node scripts/import-build-planner-data.mjs <pasta do PathOfBuilding-PoE2> [0_5]` |
| `public/data/passive-tree.json` | Mesmo script: posição de cada talento e ligações (retas e arcos) para desenhar a árvore | (gerado junto) |
| `public/art/items/**` + `public/data/build-art.json` | RePoE PoE2 (github.com/repoe-fork/poe2, 0.5.5), arte da GGG; ~1.750 imagens reduzidas (gemas 64 px, itens 50%), ~7 MB | `python scripts/import-build-art.py <pasta do repoe-fork/poe2>` (precisa do Pillow) |

Créditos no [NOTICE.md](../../NOTICE.md). O `.build` é o formato oficial da GGG (pathofexile.com/developer/docs/game); o jogo lê esses
arquivos de `Documentos\My Games\Path of Exile 2\BuildPlanner`. Os `.build` do Mobalytics trazem um arquivo por etapa, talentos
repetidos (o app descarta) e nenhum `level_interval` nos talentos. Os ids de gema com `Gem/` no singular são o id real do jogo.

## Limitações conhecidas

- Nomes de gemas e talentos só em inglês (sem tradução ainda); únicos e bases seguem o idioma do jogo.
- Talentos aparecem como círculos (a arte deles está no PoB em textura `.dds`; dá para converter depois).
- Algumas gemas sem ícone no RePoE (ex.: Mirage Archer) usam o ícone padrão.
- Links do pobb.in/poe.ninja não são aceitos (só o código), para não abrir acesso novo à rede.
- Comparação de itens ainda não existe.

## Próximos passos (ideias combinadas)

1. Testar no jogo (lista em TESTES_PENDENTES) e ajustar tamanho/posição do overlay.
2. Tecla de atalho para mostrar/esconder o overlay (Configurações → Atalhos).
3. **Comparação de item**: Ctrl+Alt+C num item → "melhor/pior" em relação ao item da build e ao equipado (equipado registrado com
   Ctrl+Alt+C ou importado do PoB do próprio personagem). Sem cálculo de DPS: pesos pelos modificadores que a build pede.
4. Escolher a etapa sozinho pelo nível do personagem.
5. Gerar/juntar `.build` para o jogo (uma etapa só com `level_interval`, sem duplicatas, texto com cores) e gerenciar a pasta BuildPlanner
   (gravar ali precisa ser declarado em SEGURANCA/PRIVACIDADE).
6. Antes do pull request: atualizar README/wiki se o autor quiser e conferir a checklist da seção 9 de [REGRAS.md](../REGRAS.md).

## Como testar sem o jogo

`npm run dev` (no Windows onde o `ng serve` só atende em `::1`, os overlays falham com `ERR_CONNECTION_REFUSED`; usar
`npx concurrently -k -n ng,electron "ng serve --port 4300 --host ::" "wait-on http-get://localhost:4300 && node scripts/dev-electron.mjs"`).
Abrir Builds → Minha build, importar um `.zip` do Mobalytics ou um código do PoB, trocar etapas e ligar "Mostrar no jogo".
