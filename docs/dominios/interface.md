# Interface e arte

Fontes: src/components, src/features, src/index.css e src/render.
Preserve escala em em, tokens e separação Canvas/React. HP/EXP ao vivo vêm do worldStore.
Mudança de HUD exige verificar tamanho real e interação mobile, incluindo altura disponível.
Tooltip deve funcionar ao toque; title nativo não é explicação acessível no celular.
Tipografia: consulte ../operacao/preservacao-visual.md quando a tarefa exigir preservá-la.
--font-mono já existe em src/index.css; não repetir o diagnóstico do prompt antigo.
Canvas usa ctx.font e não herda CSS. Arte/VFX podem afetar o bundle de authority: confira dependências.

Árvore de Profissões: `src/features/profissoes`; bancada em `scripts/harness/profissoes.html`
(`?tema=escuro`). Os aprendizes no campo são de `src/render/aprendizes.ts`, só desenho.

## Temas da interface

ThemeProvider aplica Claro/Papel ou Escuro/Noite (padrão) na raiz, inclusive
HUD, navegação, chat e portais. Os dois materiais são os do site de apresentação
(site/src/styles.css): paleta papel e tinta, molduras pixeladas sem raio, Pixelify
Sans nos títulos e Atkinson Hyperlegible no texto; ver components/game/identidade.css. Ajuste em Mais → Ajustes → Geral, persistido só no
aparelho por useSecureStorage; falha de storage não impede a troca em memória.
Uma preferência válida salva continua sendo respeitada; ausência/valor inválido usa Escuro.
EquipmentArt mantém pigmentos próprios nos dois temas; controles monocromáticos
continuam herdando contraste. Sala/clima ancoram no centro abaixo do cabeçalho,
sem entrar na altura medida dos atalhos. No Canvas, corpos cobrem informações
com opacidade 1; a passada sobre golpes usa 0,8. Clima mantém sua composição global.
journey.css mantém composição/densidade e themes.css define os materiais. Não
inverter a escala n900/n100 global: dados de combate e raridades conservam sua paleta.
As superfícies são opacas e sem blur; a preferência de reduzir transparência continua
independente do tema.

Cabeçalho e equipe formam uma âncora permanente: gaveta de detalhes, evolução e
placar são camadas absolutas, nunca espaçadores entre ativo e reservas. Cabeçalho
e reservas ficam em z59, acima dos painéis comuns e abaixo das confirmações z60.
Avisos da batalha usam CAMADA_DOS_AVISOS (z28): atrás de todo menu, acima da HUD.
Os retratos de treinador e Pokémon usam a mesma medida (44px no mobile, 2,5em no PC).
O cabeçalho ocupa a largura segura inteira: retrato do treinador na extremidade
direita, nome/carteira à esquerda dele, sem limitar sua âncora em monitores largos.
Painéis reservam a altura medida das reservas no PC e 52px de faixa lateral no
mobile, somente quando há reservas. A coluna de atalhos continua usando só a altura
do cabeçalho. Medidas são transitórias, nunca persistidas nem enviadas ao servidor.
Próximo golpe e nível de aprendizado ficam visíveis sob HP/XP, junto do Pokémon
ativo. A previsão usa nivelDeAprendizado da forma atual; empates mostram +N e todos
os nomes na explicação por toque/foco. Sem futuro, informa o fim do aprendizado.
Skins preservam recortes RGBA nativos; a geometria gerada informa também quantos
quadros originais há na caminhada. Vistas ausentes são espelhadas, sem gerar arte.
Skin com regra e sem arte fica em `SKINS_PLANEJADAS` (`src/data/skinsDoTreinador.ts`) e não aparece;
entra sozinha no jogo quando a folha é importada (`scripts/arte/treinadores-de-campo.json`).
No Hospital, o treinador com a skin selecionada ocupa o tapete, virado para a
câmera, no lugar do Pokémon. Nome legível independe da escala da cena; cura e
Pokémon ativo do cabeçalho continuam usando a entidade original, sem mutação.
O jogador conduz o treinador por toque no chão ou WASD/setas (render/passeio.ts). A posição
é só da cena: não vai para save, WorldState nem rede. Chão e móveis: data/chaoDoHospital.ts.
Na hunt o mesmo controle explora o mapa (render/exploracao.ts) sem tocar no motor; parado
além de PARADO_ATE_VOLTAR, o treinador volta ao POKE. A câmera segue quem o jogador conduz.

Cor de destaque (--journey-primary) é de ação e de "você está aqui"; abas usam
SegmentedTabs (trilho + aba levantada), nunca botão primário. Lista vazia de verdade
usa EstadoVazio; "sem resultado no filtro" segue uma linha curta. Recorte de
lista usa PilulasDeFiltro abaixo das abas; alternância é GameButton com
aria-pressed/aria-expanded (tingido), não troca de variant. Fileira rolável
mostra degradê só quando transborda (useTransborda). Ver
[auditoria dos menus](../planos/2026-11-26-auditoria-dos-menus.md).

## Cura visual

Cura de HP usa render/cura.ts: pulso mentolado, aros abertos e brilhos ascendentes,
desenhados uma única vez após as passadas de corpo e antes do clima. O marcador
vfxCuraHp só arma com ganho real; Poison Heal, Rest e Pain Split usam também heal.
Casts puramente curativos não empilham cruzes antigas; Wish aguarda a cura real.
Cura de status mantém a arte anterior. Timers visuais expiram inclusive no Hospital
e em silent, sem descontar cooldowns nem introduzir combate no saguão.
No Centro, a confirmação aceita dispara uma sequência rosada na máquina com uma
Poké Bola por membro (máximo seis), usando relógio visual local do Renderer, nunca
estado persistido. Trocar para hunt descarta a sequência. Poções no Hospital usam
a máquina como âncora; não curam visualmente o treinador.
GameCanvas acompanha prefers-reduced-motion: geometria estática com fade, sem
remover o feedback. Partículas usam o orçamento global de VFX, sem filtro/blur ou
flash de tela. A montagem scripts/harness/cura-quadros.mjs usa código e sprites
reais para contraste/escala; não equivale a uma captura de gameplay.

## Efeitos persistentes

`src/render/persistentes/` desenha no corpo o que está VALENDO (estágios, escudos,
travas, marcas, habilidade) e, no chão, salas, terrenos e armadilhas. Só lê o estado:
não escreve na simulação nem sorteia. `estados.ts` e `habilidades.ts` são o mapa
estado → desenho; `desenhos.ts` e `campo.ts`, a arte; `index.ts`, entrada, saída e cache.
O corpo mostra só contorno, setas (sobe/desce) e condição; o resto tem lugar fixo:
letras sob a barra de HP (atributo e condição), coluna de ícones no lado de fora da luta
(`coluna.ts`: travas, marcas e escudos, com o prazo) e laço no chão entre dois POKEs (`lacos.ts`).
`momentos.ts` compara a lista de efeitos quadro a quadro e anuncia o que ENTROU: sinal que voa
de quem causou e símbolo nos pés, sem texto. Prazo vencido não é anunciado, e origem incerta
fica em branco (`golpes.ts` diz que golpe causa o quê). O texto mora na bolha
`components/InfoDoCampo.tsx`: seta (ou toque) sobre símbolo ou POKE, achado por `Renderer.apontar`. Dano que não é golpe recebido leva `causas` no `damageNumber`.
Ícone novo: `icones.ts`. O POKE do jogador e o alvo mostram tudo; os demais, só o principal.
Golpe, habilidade ou campo volátil novo exige entrada no mapa: `persistentes.test.ts`
cobra. O nome e a explicação do estado ficam em `src/data/efeitosVisiveis.ts`, e o teste também
cobra. Vitrine: `scripts/harness/efeitos-persistentes.html`. Decisões e fontes em
[2026-12-22](../planos/2026-12-22-efeitos-persistentes.md) e, valendo hoje,
[2026-12-24-efeitos-legiveis](../planos/2026-12-24-efeitos-legiveis.md).

## Banner de celebração, cenas e bolinhas (9.78)

- `CamadaDeCelebracao`: um formato só, no topo, 10s (`DURACAO_DO_BANNER_MS`). Nível perde a vez com
  janela aberta; conquista, capítulo e título/skin esperam ela fechar. Níveis em espera se juntam.
- `CamadaDeCena` (evolução e ovo) é o primeiro plano da tela, acima de menus e avisos.
- Bolinha só acende com o dado na memória: fonte nova entra em `useCarregarPendencias`, montado pela
  HUD. Não pode depender de abrir a tela. Atenção ao egress: poucas leituras, e só com a aba visível.
- Bolha de POKE dentro de algo clicável é só de mouse (`apenasHover`); no toque, a habilidade e a
  origem aparecem escritas no que foi selecionado.

## Dicas nas pausas

`DicaDaVez` mostra uma frase onde o jogo já parou: abrir o progresso, viajar (`CenaDeViagem`) e
derrota. Nunca sobre a luta, e nunca na demo. Textos e ordem em `src/data/dicas.ts`: aviso da
situação do jogador primeiro (um por visita), depois a menos vista neste aparelho. Número citado
entra em `dicas.test.ts`; frase nova precisa de EN e ES.

## Descrição da espécie

`components/shared/DescricaoDaEspecie` é o único lugar que mostra a descrição; toda ficha de POKE nova o usa.
Os textos são próprios do projeto (os oficiais têm direitos autorais e não entram no repositório), em
`scripts/pokedex/descricoes-*.txt`, uma linha `chave|categoria pt/en/es|pt|en|es`, em tom de registro. `npm run pokedex:descricoes` gera um JSON por
idioma em `src/data/descricoesDaPokedex/`, baixado só quando a primeira ficha abre. Espécie nova sem texto reprova no teste.

## Espaço útil

Menu inferior mantém uma única fileira: Equipe, Mochila, Pokédex, Social, Hunt,
Loja, Hospital, Mercado e Mais. Hunt ocupa o centro entre dois grupos iguais de
quatro destinos. Laterais têm rolagem horizontal local quando não cabem alvos de
44px; nunca quebram em fileiras nem deslocam Hunt. Ícones compartilham a mesma
linha vertical. Social concentra seu próprio selo, sem duplicação em Mais.

Painel usa snap `conteudo` por padrão: cresce só até o conteúdo ou o limite seguro,
sem reservar altura vazia. Listas longas mantêm rolagem; `cheia` continua explícito.
Durante consultas, `useGestaoAberta` recolhe controles de campo e chat mobile para
liberar altura. Auto não participa desse recolhimento: precisa acompanhar a batalha.
Compactar espaçamentos e duplicações, não reduzir tipografia nem alvos de toque.
Evidência e limites da varredura: [auditoria de densidade](../planos/2026-10-11-espaco-util-interface.md).

## Celular em pé

Largura abaixo de 820px (`compacto`) usa outra casca, `src/components/celular/HudEmPe.tsx`; deitado
e tela larga seguem em `HudLarga`. Regras: cinco abas (Equipe, Mochila, Hunt, Loja, Mais), uma fileira
de golpes, Hospital, Missões e chat sobre o campo, e menu em tela inteira (`TelaMovel`) acima das abas.
Auto continua folha curta, com a batalha à vista. Pisos: texto 12px, campo de digitar 16px, toque 44px.
`ancoraDaCamera.ts` centra o POKE na área livre. Os `data-alvo` das abas são contrato com o roteiro da demo.
Todo destino novo da tela larga precisa de lugar no Mais (`GRUPOS_DO_MAIS`); o teste cobra.
Loja e Mochila: comprar e vender são abas (na tela larga, colunas); `MenuScene encaixe` faz a grade ocupar
o que sobra e só ela rolar; slot com `legenda` mostra nome ou nível/IV e não tem bolha, que no dedo engole o
primeiro toque; a ficha do escolhido usa `FolhaDeDetalhe`. O Voltar fecha a camada de cima da pilha do ESC.
Pokédex: a ficha é folha e só abre no toque. Hunt: na trilha do bioma o mapa e o elenco rolam e a barra com
Entrar fica fixa embaixo; `focusHunt` abre a trilha do estágio pedido. Golpes: `LinhaDeGolpe`, a linha inteira é o
botão. A seta do topo faz o mesmo que o Voltar; tela com nível interno registra o dela em `useFecharComEsc`.
Equipe: `EquipeEmPe` (tocar escolhe, tocar de novo abre a ficha; a barra fixa age sobre o escolhido). Ginásio e
montador de equipe abrem em `FolhaDeDetalhe`; a conversa do Social ocupa a tela e registra o próprio Voltar.
Ação principal de tela longa fica em `.acao-fixa`. Texto pequeno novo de classe própria entra no piso de `celular.css`.
Para medir e fotografar no Brave: `scripts/harness/medir-celular.mjs` (menus), `loja-mochila-celular.mjs`
(mochila cheia, fichas e Voltar), `pokedex-hunt-celular.mjs`, `restante-celular.mjs` (as demais telas) e `percorrer-celular.mjs` (demo real, com toque e pinça).

## Idiomas (inglês e espanhol)

O jogo é escrito em português e os textos continuam direto no JSX e nos dados. A tradução
acontece na saída, em `src/features/traducao`: um `MutationObserver` troca nós de texto e os
atributos `title`, `placeholder`, `aria-label`, `alt`, e o Canvas é coberto por
`fillText`/`strokeText`/`measureText`. A chave do dicionário é o próprio texto em português,
com espaços colapsados, números trocados por `#` e trechos de template como `{0}`.

- Texto sem entrada aparece em português: frase nova nunca quebra a tela, só fica sem tradução.
- Padrão: inglês (`IDIOMA_PADRAO`). A escolha em Ajustes > Geral (`IdiomaSelector`) ou na tela
  inicial fica salva em `poke.idioma` e vale dali em diante.
- O site (`site/`) segue o idioma do navegador: página em português leva quem nunca escolheu para
  a versão dele (inglês se não for pt, en ou es). Buscadores não são redirecionados, e Wiki, Dicas
  e a página do gênero só trocam com escolha salva. O seletor do site salva a escolha e o link Jogar a leva ao jogo
  por `?lang=`, que o jogo salva como escolha.
- `translate="no"` ou `data-sem-traducao` protege um trecho (nomes, chat).
- Os dicionários `dicionarios/en.ts` e `es.ts` carregam sob demanda e ficam fora dos testes de copy.
- Texto novo de tela precisa de entrada nos dois dicionários para sair traduzido.

## Banner de avisos

`features/avisos/BannerDeAvisos` abre uma vez por carregamento ao entrar no jogo: o aviso de
`data/avisos.ts` e o resumo das últimas notas de `data/patchNotes.ts` (as antigas ficam em `patchNotesAntigas.ts`, baixadas só com a tela), com botão para a aba
Patch-notes das Configurações (`abrirPatchNotes`). Espera o relatório do farm offline, tutorial e
tela de carregamento da hunt fecharem, e não aparece na sessão em que o jogador escolheu o
inicial. Aviso novo precisa de entrada nos dicionários de tradução. Bancada:
`scripts/harness/avisos.html?lang=en`.

## Consulta detalhada

- [O fundamento: escala fluida em em](../arquivo/2026-09-08/docs/09-interface.md#o-fundamento-escala-fluida-em-em)
- [Regimes de dispositivo, em JS](../arquivo/2026-09-08/docs/09-interface.md#regimes-de-dispositivo-em-js)
- [A unica media query de layout do projeto](../arquivo/2026-09-08/docs/09-interface.md#a-unica-media-query-de-layout-do-projeto)
- [O rodape e MEDIDO, nao estimado](../arquivo/2026-09-08/docs/09-interface.md#o-rodape-e-medido-nao-estimado)
- [Duas superficies permanentes: trilho e doca](../arquivo/2026-09-08/docs/09-interface.md#duas-superficies-permanentes-trilho-e-doca)
- [Janela no desktop, sheet no celular](../arquivo/2026-09-08/docs/09-interface.md#janela-no-desktop-sheet-no-celular)
- [O que so existe no dedo](../arquivo/2026-09-08/docs/09-interface.md#o-que-so-existe-no-dedo)
- [Vidro preto](../arquivo/2026-09-08/docs/09-interface.md#vidro-preto)
- [Avisos que pertencem ao campo](../arquivo/2026-09-08/docs/09-interface.md#avisos-que-pertencem-ao-campo)
- [Densidade: quantos itens cabem numa tela](../arquivo/2026-09-08/docs/09-interface.md#densidade-quantos-itens-cabem-numa-tela)
- [O eixo que faltava nos paineis: altura util](../arquivo/2026-09-08/docs/09-interface.md#o-eixo-que-faltava-nos-paineis-altura-util)
- [Bug de clique em botão dentro de painel re-renderizado a 60fps](../arquivo/2026-09-08/docs/09-interface.md#bug-de-clique-em-botão-dentro-de-painel-re-renderizado-a-60fps)
- [Tokens](../arquivo/2026-09-08/docs/09-interface.md#tokens)
- [Listas longas: paginação, não virtualização](../arquivo/2026-09-08/docs/09-interface.md#listas-longas-paginação-não-virtualização)
- [Cabeçalho fixo e rolagem preservada](../arquivo/2026-09-08/docs/09-interface.md#cabeçalho-fixo-e-rolagem-preservada)
- [Busca sem perder o foco](../arquivo/2026-09-08/docs/09-interface.md#busca-sem-perder-o-foco)
- [Toasts que mentiam](../arquivo/2026-09-08/docs/09-interface.md#toasts-que-mentiam)
- [Reatividade](../arquivo/2026-09-08/docs/09-interface.md#reatividade)
- [Preload de arte](../arquivo/2026-09-08/docs/09-interface.md#preload-de-arte)
- [Acessibilidade](../arquivo/2026-09-08/docs/09-interface.md#acessibilidade)
- [Telas construídas e telas que ficaram como aviso honesto](../arquivo/2026-09-08/docs/09-interface.md#telas-construídas-e-telas-que-ficaram-como-aviso-honesto)
- [Tooltips](../arquivo/2026-09-08/docs/09-interface.md#tooltips)
- [VFX de combate](../arquivo/2026-09-08/docs/09-interface.md#vfx-de-combate)
- [Ícones de skill por TIPO](../arquivo/2026-09-08/docs/09-interface.md#ícones-de-skill-por-tipo)
- [Retrato do POKE](../arquivo/2026-09-08/docs/09-interface.md#retrato-do-poke)
- [Tutoriais](../arquivo/2026-09-08/docs/09-interface.md#tutoriais)
- [Deploy: dois bugs que só aparecem publicado](../arquivo/2026-09-08/docs/09-interface.md#deploy-dois-bugs-que-só-aparecem-publicado)

As referências detalhadas preservam o texto anterior à reorganização. Leia somente a seção
necessária; datas, medições, comandos operacionais e pendências antigas exigem confirmação
no código/Jira. Regras de execução vêm exclusivamente do [processo](../PROCESSO.md).
