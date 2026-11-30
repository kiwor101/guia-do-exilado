# O que o autor ainda precisa testar no jogo

Lista movida do `STATUS.md`. Quando o autor confirmar um item, apagar a linha (o histórico fica no git). Nada foi testado dentro do jogo desde a 0.3.8, exceto o que estiver marcado como confirmado.

- **Auditoria 2026-11-29:** leitura da área de transferência só com o PoE2 em foco; detecção do jogo em cascata (classe+título,
  título do jogador em Configurações → Jogo, só título, só classe, nome do executável); aviso de atalho recusado em Configurações →
  Atalhos; menu F6 colando mais rápido (15 + 45 ms, **confirmado pelo autor no jogo em 30/11/2026**: ficou ótimo; `PASTE_WAIT_BEFORE_FIND` e `PASTE_WAIT_BEFORE_PASTE` em `electron/main.cjs`); item em português.

- **Pós-0.5.2:** prévia do anúncio ao passar o mouse (posição ao lado da janela de preço, sem piscar), filtros novos de preço (soquetes, raridade, anunciado, moeda), grip/X dos overlays de alarme e notas no jogo, reabrir alarme, novas telas do Regex.
- **Checagem de preço:** os dois atalhos (Ctrl+D fecha sozinho, Ctrl+Alt+D fixa), onde a janela abre (ao lado do painel do jogo), segurar Ctrl
  mantendo aberta, duplo clique nos campos de número (foco volta ao jogo no Enter), se o personagem ainda anda ao usar o atalho, se o
  "Aguarde N s" sumiu depois da correção dos limites, tamanho dos overlays no novo 100%.
- Engasgo do HUD ao passar o mouse/arrastar (a causa provável, o `forward` do mouse, foi trocada por teste de posição).
- "Respawn at checkpoint" não avançar a missão; trocar de personagem (inclusive logo depois de morrer) atualizar o passo.
- Opcional com área própria (Mud Burrow, Venom Crypts, Azak Bog, Molten Vault) virando o objetivo do HUD e voltando ao sair.
- Menu rápido de regex (F6) perto do vendedor: lista compacta, submenu de buscas com mais de uma variação, Ctrl+F e Ctrl+V no campo de busca.
- Menu de macros (F3) no novo visual; hideout rápido (F5).
- Popup do waystone com caveiras e estrelas; busca de waystones no stash.
- Link do OBS (espelho das janelas do Guia) — o autor já testou a versão 0.3.5 e funcionou; falta conferir lag com o HUD novo.
- Campanha nova (progressão, recompensas, desempenho) com um personagem de verdade; recompensas marcadas pelo progresso.
- **Guia "Regex: o que é e como usar" (novo):** colar no jogo cada exemplo do capítulo "Exemplos prontos" (resistências, vida + movimento, tudo para sobreviver, bestas sem aljavas, waystones sem perigosos) e ver se destaca o esperado. O autor confirmou que o vendedor filtra ao colar, sem Enter (o F6 faz Ctrl+F e Ctrl+V sozinho).
- **Aba Guias redesenhada:** grade de 2/3/4 colunas em janelas de tamanhos diferentes, favoritos, ler mais tarde e histórico depois de fechar e abrir o app.
- **Rodapé com Discord:** frases rolando no centro com a live offline (e parando ao vivo), clique no Discord abrindo o convite, janela estreita só com o ícone. Para ver o estado ao vivo sem fazer live: `GDE_FAKE_LIVE=1`.
- **Guia "Equipamentos na campanha":** colar no vendedor `"shortbow"`, `"recurve"`, `"dualstring|cultist"`, `"artillery"` e a busca de todos; conferir se destacam só essas bases (nome da base em item mágico/raro). Conferir os níveis e o dano das bases no jogo (dados do PoE2DB de 30/11/2026). Variações em "Meus RegEx" aparecendo como submenu no F6.
- **Guia "Defesas e resistências":** colar no vendedor `"re res|ld res|ng res"`, `"m life|re res|ld res|ng res"`, `"s: ri|s: am" "re res|ld res|ng res|os res|l ele"` e `"os res"`; conferir no jogo o limite de 75%, a queda de 10% por ato e a meta de 30% de resistência na campanha (dados da Maxroll de 18/09/2026, wiki do PoE2 não lida).
- **Selo da live com o Worker:** depois de publicar o Worker e preencher `WORKER_URL`, fazer uma live e ver o selo acender em até ~3 min, e apagar depois que ela terminar.
- **Guia "Equipamentos na campanha", capítulo de filtros:** colar os dois blocos no topo de um `.filter` em `Documentos\My Games\Path of Exile 2`, recarregar nas Opções e ver se as bases ficam em laranja com som/brilho (e a opcional só com borda); conferir o nome exato das bases no jogo e o caminho dos menus de Opções.
- **Aba Builds (nova):** abrir no app, conferir o menu com 8 abas em janela de 1200 px, filtros, favoritas depois de fechar e abrir o app, e os botões YouTube/Twitch (abrem no navegador). Os botões dos guias (Mobalytics e Maxroll, 11 links) abrem as páginas certas no navegador; a aba abre nas Favoritas quando há alguma.
- **Central de ajuda e engrenagem (novas):** no app instalado/portátil, ver se os botões ? e engrenagem ficam bem posicionados ao lado de minimizar/maximizar/fechar (clique nos botões, não arrastar a janela), se a versão aparece ("Versão 0.5.4"), se os atalhos mostrados batem com os configurados (mude um em Configurações › Atalhos e abra a ajuda), ESC e clique fora fechando, e os links do Discord/GitHub abrindo no navegador.
- **Revisão 30/11:** conferir no jogo que o item info/preço continuam abrindo (a área de transferência agora só é lida depois de uma cópia no jogo), que o HUD guarda a posição depois de arrastar e mudar qualquer ajuste, e que uma macro de chat com texto de uma linha continua funcionando.
- **Minha build e overlay da build (branch `overlay-builds`):** importar o `.zip` do Mobalytics e um código do PoB real (gemas, itens e
  árvore batem com o PoB?); trocar etapas; árvore (zoom, arrastar, tooltip, ascendência, novos em verde e removidos em vermelho);
  "Mostrar no jogo" com o PoE2 em janela sem bordas: o overlay aparece só com o jogo em foco, arrasta e guarda a posição, setas e abas
  funcionam, o "Nv." acompanha o personagem e o que é de nível acima fica apagado, clicar nele não atrapalha o jogo, tamanho do texto.
