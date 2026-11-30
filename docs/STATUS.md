# Estado do projeto

Última atualização: 30/11/2026 · versão **0.5.5** (notas em [releases/v0.5.5.md](releases/v0.5.5.md)); última Release publicada: **v0.5.5**

Este arquivo é o ponto de partida para retomar o trabalho (inclusive num chat novo). **Mantenha-o curto (até ~70 linhas)**: o que
não for "estado atual" tem lugar próprio, listado em "Onde está cada coisa".

## Para retomar rápido

1. **A última Release é a v0.5.5** (portátil + instalador; tag `v0.5.5` no commit da versão). Código e docs estão em `main`. Próxima versão:
   só quando o autor pedir. Este chat ficou para **caçar bugs** (relatos de jogadores); as melhorias são tratadas em outro chat.
2. **Subir só quando o autor mandar.** Fluxo: varredura de privacidade → commit (identidade `zahduk`, termina com a linha
   `Co-Authored-By` pedida pelo ambiente) → `git push origin main` → `scripts/publish-release.ps1 -Tag vX.Y.Z -NotesFile docs/releases/vX.Y.Z.md`
   (envia o portátil e o instalador; o script envia uma cópia, então funciona mesmo com o EXE aberto). Detalhes em [REGRAS](REGRAS.md).
3. **EXE de teste**: `npm run dist:teste` gera em `release-teste/` sem mexer na versão. **Não suba o número da versão a cada teste**:
   só quando o autor pedir uma versão. Confira o log do build (não só o fim) e a data dos arquivos gerados: já houve build com erro que deixou o portátil antigo.
4. **Testar sem tocar na config real**: `GDE_USER_DATA=<pasta> GDE_SNAPSHOT_DIR=<pasta> GDE_SNAPSHOT_ROUTES=campanha,regex npx electron .`
   captura as janelas em PNG (ver [ARQUITETURA](ARQUITETURA.md)). Há também uma simulação do `GuideEngine` (serviços falsos) usada
   para validar respawn, troca de personagem e sincronização; os cenários estão em [funcionalidades/guide-engine.md](funcionalidades/guide-engine.md).
5. **Nada foi testado dentro do jogo** desde a 0.3.8 (a checagem de preço foi validada só com buscas reais fora do jogo e capturas).
   O que o autor precisa conferir está em [TESTES_PENDENTES.md](TESTES_PENDENTES.md).

## Em desenvolvimento (sem número)

Aba **Guias** redesenhada, 3 guias novos, rodapé com Discord, a aba **Builds** e a **Central de ajuda** (botão ? ao lado da engrenagem de Configurações) (catálogo de 10 builds de criadores, com a arte oficial das ascendências).
**Minha build + overlay da build** (branch `overlay-builds`, contribuição de kiwor101, ainda sem PR): importa `.build`/`.zip` do Build Planner ou código do PoB, mostra etapas, gemas, boneco de itens e a árvore desenhada, e um overlay no jogo. Tudo em [funcionalidades/minha-build.md](funcionalidades/minha-build.md) (o que mudou, arquivos, dados, próximos passos).
Detalhes em [releases/EM_DESENVOLVIMENTO.md](releases/EM_DESENVOLVIMENTO.md); como criar um guia em [funcionalidades/guias.md](funcionalidades/guias.md); como cadastrar uma build em [funcionalidades/builds.md](funcionalidades/builds.md).

## Bugs em investigação

- **Selo da live (corrigido, falta confirmar numa live de verdade):** o robô do GitHub Actions rodava a cada 4–9 h e o app mostrava
  offline. Agora o app lê o **Cloudflare Worker** do autor (`https://guia-twitch-status.zahduk.workers.dev/`, código em
  [cloudflare/twitch-status/](../cloudflare/twitch-status/)) a cada 3 min, com o arquivo do GitHub como reserva (`WORKER_URL` em `electron/channel.cjs`).
  `docs/PRIVACIDADE.md` já foi atualizada. Se o selo não acender numa live, abrir o endereço do Worker e ver se há erro (README do Worker).
- **Atalhos / price check "não acontece nada" para 2 jogadores** (um no Discord, outro em mensagem), enquanto funciona para o autor e outros.
  Hipóteses: tecla já usada por outro programa (overlay da placa de vídeo, Discord, AHK), janela do jogo não reconhecida (título/classe),
  jogo rodando como administrador (o Guia precisaria de admin; o EE2 e o Awakened mostram um aviso, o Guia ainda **não detecta** isso),
  jogo em tela cheia exclusiva (overlays não aparecem; precisa ser janela sem bordas). A 0.5.4 já registra o motivo no `debug.log`
  (`%APPDATA%\guia-do-exilado\debug.log`: "atalho NÃO registrado", "jogo reconhecido por estratégia alternativa") e avisa em
  Configurações → Atalhos. **Próximo passo:** pedir o `debug.log` a quem continuar com o problema e perguntar se o jogo roda como
  administrador, em que modo de tela e se usa Steam/Epic/GeForce NOW.
- **Cliente em português:** o formato real do Ctrl+Alt+C (cabeçalho `{ Modificador de Prefixo "X" (Nível: N) }`, "(aumentado)",
  "Requisitos") é suposição baseada nos textos do EE2; pedir cópias reais (item raro e waystone) e ajustar `item-lang.ts`. O `Client.txt`
  em português (linhas de nível e morte) também não foi verificado.

## Próximos passos

- **Checagem de preço, próximas fases:** marcar enchants/anoints ("Allocates ..." com preço dos óleos, como o EE2), histórico de preço, ligas privadas (login), atalho extra de wiki. (Editor de runas e texto do item em português já existem.) A primeira versão saiu na 0.5.3; estudo do Exiled Exchange 2 em [ESTUDO_PRICE_CHECK.md](ESTUDO_PRICE_CHECK.md) (referência clonada em `_referencia\Exiled-Exchange-2`, fora do projeto).
- **Detectar jogo como administrador** e avisar no app (hoje silencioso); regex de vendedor/gemas em português (os padrões são do texto em inglês).
- **Coleções de regex por build**: trocar a coleção muda as favoritas do F6 e da Campanha (ideia do wireframe; fora das versões atuais).
- **Profit Calculator** e **Craft**: hoje só "em breve" dentro de Ferramentas (o autor ainda não definiu o que cada uma faz).
- **Atos 5 e 6** do poe2db, quando o jogo trouxer áreas e IDs.
- **Minor QoL tools** do `qol tools.ahk` que ainda faltam (alarme/timer e notas já foram feitos na 0.4.12; ver [migracao-exile-ui.md](migracao-exile-ui.md)).
- Aplicar o visual novo (linhas compactas, ícones) a outras páginas, se o autor aprovar.
- Os 2 guias pedidos estão prontos (Equipamentos na campanha; Defesas e resistências), e o Worker da live está publicado; as capas dos 3 guias novos já são as do autor.
- **Builds:** faltam, se o autor quiser, o `status` de atualização de cada build, um vídeo do Peuget2 para a Oil Barrage (hoje o vídeo é do J_Macc) e cadastrar a **Ice Shot Pathfinder**; ver [funcionalidades/builds.md](funcionalidades/builds.md).
- Novos guias para a aba Guias (Campanha, Endgame, Farm, Crafting, Economia).

## Onde está cada coisa

| Assunto | Arquivo |
| --- | --- |
| O que o app faz (visão do usuário) | [README](../README.md) |
| Como o código é organizado | [ARQUITETURA.md](ARQUITETURA.md) |
| Regras do projeto e como trabalhar | [REGRAS.md](REGRAS.md) |
| Segurança, privacidade, regras da GGG | [SEGURANCA.md](SEGURANCA.md) · [PRIVACIDADE.md](PRIVACIDADE.md) · [POLITICAS_GGG.md](POLITICAS_GGG.md) |
| O que existe em cada aba | [funcionalidades/visao-por-aba.md](funcionalidades/visao-por-aba.md) |
| Checagem de preço · GuideEngine · Guias · Builds | [checagem-preco](funcionalidades/checagem-preco.md) · [guide-engine](funcionalidades/guide-engine.md) · [guias](funcionalidades/guias.md) · [builds](funcionalidades/builds.md) |
| Minha build e overlay da build (PoB, Build Planner, árvore) | [funcionalidades/minha-build.md](funcionalidades/minha-build.md) |
| Limitações conhecidas | [LIMITACOES.md](LIMITACOES.md) |
| O que o autor ainda precisa testar no jogo | [TESTES_PENDENTES.md](TESTES_PENDENTES.md) |
| Migração dos módulos do Exile-UI | [migracao-exile-ui.md](migracao-exile-ui.md) |
| Histórico de versões e notas | [CHANGELOG.md](CHANGELOG.md) · `releases/` (inclui `EM_DESENVOLVIMENTO.md` e `NOTAS_TECNICAS_0.4-0.5.md`) |
| Outros | [TWITCH_STATUS.md](TWITCH_STATUS.md) · [ESTUDO_PRICE_CHECK.md](ESTUDO_PRICE_CHECK.md) · [ARTE_PROMPTS.md](ARTE_PROMPTS.md) |

Depois de cada entrega: atualizar este arquivo, `releases/EM_DESENVOLVIMENTO.md`, [TESTES_PENDENTES.md](TESTES_PENDENTES.md) e, se mudar a
estrutura do código, a ARQUITETURA.
