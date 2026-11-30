# Em desenvolvimento (sem número de versão)

Notas do que já está no código mas ainda não saiu numa versão. Quando o autor pedir a próxima versão, estas notas viram o `vX.Y.Z.md` e este arquivo é esvaziado.

## Builds: "Minha build" e overlay da build no jogo (branch `overlay-builds`, contribuição de kiwor101)

- Nova sub-aba **Minha build** na aba Builds: importa arquivos `.build` do Build Planner oficial do PoE2 (soltos ou o `.zip` do Mobalytics)
  ou o código do Path of Building, tudo lido no computador, sem rede.
- Etapas da build (Ato 1 … Endgame) com gemas e ícones, equipamento no boneco do inventário com a arte dos itens e a árvore de talentos
  desenhada (zoom, arrastar, tooltip, ascendência), marcando os talentos novos e os que saem em cada etapa.
- **Overlay da build** no jogo (botão "Mostrar no jogo"): abas Gemas, Itens e Árvore, troca de etapa e o que é de nível acima do
  personagem aparece apagado (nível lido do Client.txt).
- Dados novos: `build-planner.json` e `passive-tree.json` (Path of Building PoE2, MIT) e imagens de gemas/itens em `public/art/items`
  (RePoE PoE2, arte da GGG, ~7 MB), com scripts para regerar. Detalhes em [funcionalidades/minha-build.md](../funcionalidades/minha-build.md).
- Nada testado dentro do jogo ainda.
