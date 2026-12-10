# Craque da Curva

Jogo de futebol 3D para Android, em modo retrato, no estilo "deslize o dedo e a bola faz a curva". Você desenha o
caminho da bola com o dedo, e ela faz a curva: por cima ou em volta da barreira, até o ângulo.

- **APK pronto:** [`../release/CraqueDaCurva.apk`](../release/CraqueDaCurva.apk) (um único arquivo, funciona offline)
- O cenário usa **fotos reais com licença livre (CC0)**: o estádio ao fundo, o céu, os reflexos e o gramado vêm de
  panoramas fotográficos, e a bola "Retrô de Couro" é um modelo escaneado de uma bola de verdade. Veja os créditos abaixo.
- Jogadores 3D em blocos (estilo quadradinho, bem leves: uma malha por jogador), escudos e sons de chute são gerados por código. A logo e o ícone
  do app (`src/assets/logo.jpg`) são uma cena renderizada pelo próprio motor do jogo com `tools/make_logo.mjs` (fogo, faíscas e
  linhas de velocidade). Na tela inicial a logo é animada: entra pulando, flutua, tem raios girando, brilho e letras que balançam.
- Times, escudos e patrocinadores são **fictícios**, para não usar marcas registradas de clubes reais.

## Como jogar
| Ação | Gesto |
|---|---|
| Chutar | Deslize **da bola até o gol**. O traço vira um caminho suave: uma curva grande vira curva de verdade, rabiscos e zigue-zague são ignorados, e uma linha reta ganha uma curvinha bonita no final. |
| Força | Quanto mais rápido o deslize, mais forte o chute. Os chutes são bem fortes e as curvas bem grandes; o goleiro voa mais rápido contra bola muito forte. |
| Conduzir (modo Jogada) | Deslize curto pelo gramado: o jogador toca a bola e corre atrás dela. Desvie dos zagueiros. |
| Passe | Deslize na direção de um companheiro (anel azul). Quando ele recebe, **você passa a controlar ele**, igual ao seu jogador: pode chutar, conduzir ou tocar para outro, inclusive de volta. Quem tocou continua correndo para receber de novo. Gol de companheiro dá o bônus GOL DO COMPANHEIRO. |
| Escanteio | Antes da cobrança, escolha **cabeceio** ou **chute de primeira**. O cruzamento chega em câmera lenta na altura certa. |
| Rebote | Se o goleiro espalmar e a bola ficar perto, o jogador corre até ela e você pode chutar de novo (até 2 vezes). Se a bola for longe, a tentativa acaba. |
| Pausar | Botão de pausa no canto, ou o botão voltar do Android. |

Bônus de pontos: no ângulo, cantinho, curva insana ou impossível, de longe, por baixo da barreira, trave e gol, no
alvo, sequência de gols (até x2). Nas jogadas: de cabeça, de primeira, tabela, drible (por zagueiro passado) e jogada.

### Jogadas
Primeiro você cria a jogada, depois chuta. Cada jogada começa de um jeito:
- **Pelo Meio:** conduza pelo centro e tabele com os companheiros.
- **Pela Ponta:** comece aberto na lateral e corte para dentro.
- **Lateral:** um companheiro cobra o arremesso, você domina e parte para o gol.
- **Escanteio:** a bola é cruzada na área e você finaliza de cabeça ou de primeira.

A área fica cheia: de 4 a 7 jogadores rivais na grande área e na meia-lua. Só 2 ou 3 deles jogam de verdade
(só o mais perto da bola dá o bote; os outros fecham o caminho do gol sem amontoar, e se jogam na frente do chute); os outros ficam parados marcando posição, mas a bola ainda
bate neles.

Os goleiros reagem rápido, leem a direção do chute, saem do gol no mano a mano e voam com os braços esticados
(a sombra fica no chão durante o pulo). O pulo tem fases: agacha, impulsiona com a perna de dentro, voa esticado e
amortece a queda; depois se levanta apoiando no joelho. Quando segura a bola, ela fica abraçada no peito. Só entra
chute bem colocado, perto da trave. A bola sai mais rápida.

### Comemoração
Depois de cada gol aparece a escolha da comemoração: aviãozinho, joelhada, mão na orelha, dancinha, marra
(braços cruzados), soco no ar, apontar pro céu ou pulo. A última escolhida fica como favorita.

## Modos
- **Carreira:** 100 fases em 10 mundos (de Várzea a Lendas). A maioria das fases é de jogadas (meio, ponta,
  lateral e escanteio), com algumas faltas, pênaltis e tiro ao alvo. Até 3 estrelas por fase.
- **Campeonatos:** Copa do Brasil, Brasileirão, Bundesliga, Libertadores, Premier League e Champions League (cada vez mais
  difíceis). Chave com 8 times (quartas, semifinal e final). Em cada jogo você tem 5 chances (quase todas jogadas) e o adversário
  também ataca. Empate vai para os pênaltis. A Champions League dá a Coroa de Louros. Cada copa tem **inscrição** paga na hora
  (150 a 1.500 moedas) e um prêmio maior para o campeão (600 a 4.000). Os campeonatos usam só o nome das competições; os
  times, escudos e troféus do jogo continuam fictícios.
- **Treino:** faltas, chutes impossíveis (curva extra liberada), tiro ao alvo, pênaltis, jogadas e escanteios.

## Progressão
- **Nível e XP:** cada gol dá pontos; os pontos viram moedas e XP. A cada nível você ganha moedas e 1 ponto de habilidade.
- **Habilidades:** Força (chute mais rápido), Curva (curvas maiores) e Precisão (menos desvio do traço).
- As faltas ficam cerca de 30% mais longe (até 40 m) e as jogadas começam mais longe do gol.
- **Loja (com prova no jogador 3D):** chapéus (bonés, gorros, cartola, caubói, viking, coroa, auréola...), máscaras
  (óculos, viseira, herói, ninja, luchador, pintura de guerra...), chuteiras, bolas e rastros.
- **Seu craque:** escolha o time, nome, número, pele, cabelo, cor do cabelo, barba e olhos.
- Recompensa diária, estatísticas e troféus. O progresso fica salvo no aparelho.
- **Uniformes:** cada camisa tem gola em V, painel lateral, marca esportiva fictícia, escudo, patrocinador e textura
  de tecido, com padrões clássicos (listras, aros, faixa diagonal, meio a meio, tricolor, riscas finas).
- **Beira do campo:** bancos de reservas dos dois times (com reservas e auxiliar) e gandulas atrás das placas.

## Desenvolvimento
```bash
cd craque-da-curva
npm install                 # three + esbuild
npm run build               # dist/index.html + dist/game.js
node tools/smoke.mjs        # teste de fumaça: percorre os menus e procura erros
npm run apk                 # gera ../release/CraqueDaCurva.apk (Android SDK em /opt/android-sdk)
```
Atalhos de teste no navegador: `dist/index.html?debug=falta` (também `penalti`, `jogada`, `escanteio`, `lateral`, `ponta`, `fase&n=12`, `home`,
`shop&cat=mask`, `career`, `cups`, `training`, `profile`) e `&q=baixa` para gráficos leves.

Desempenho: o gramado é pré-desenhado numa única textura (linhas, listras e desgaste), o estádio usa materiais leves,
o fundo fotográfico é desenhado por último, os shaders são compilados antes da partida e a resolução cai sozinha
quando o FPS baixa de ~52. O passo de tempo é suavizado para o movimento não tremer, e os bonecos da beira do
campo são malhas estáticas (sem esqueleto). Se o aparelho continuar lento, o jogo passa para a qualidade Baixa automaticamente.
Para refazer a logo: `npm run build && node tools/make_logo.mjs`.

## Créditos das imagens e fontes
Todas as fotos vêm do [Poly Haven](https://polyhaven.com), com licença **CC0** (domínio público). Os créditos também
aparecem no jogo, em Ajustes > Créditos das imagens.

| Onde aparece | Arquivo em `src/assets/photo/` | Origem |
|---|---|---|
| Estádio ao fundo, céu, reflexos | `pano_a.jpg`, `pano_b.jpg`, `pano_sky.jpg`, `env.jpg` | Panorama [Stadium 01](https://polyhaven.com/a/stadium_01), foto de Sergej Majboroda. Faixas de publicidade reais apagadas |
| Textura do gramado | `grass_detail.jpg` | Chão do mesmo panorama Stadium 01, reprojetado de cima e emendado |
| Fundo e cartões do menu | `bg_menu.jpg`, `card_career.jpg`, `card_training.jpg` | Panorama [Orlando Stadium](https://polyhaven.com/a/orlando_stadium), fotos de Dimitrios Savva e processamento de Greg Zaal |
| Cartão de campeonatos | `card_cups.jpg` | Panorama Stadium 01 |
| Bola Retrô de Couro | `ball_leather.bin`, `ball_diff.jpg`, `ball_nor_gl.jpg` | Modelo escaneado [Football](https://polyhaven.com/a/football), de Amal Kumar |

Sons da torcida (`src/assets/sound/`): [Arrowhead Stadium crowd noise](https://commons.wikimedia.org/wiki/File:Arrowhead_Stadium_crowd_noise.wav), de Kj1595 (Wikimedia Commons, CC BY-SA 4.0), e [Ohhh ahhh](https://commons.wikimedia.org/wiki/File:Ohhh_ahhh.ogg), de starlite (domínio público). A torcida nas arquibancadas é desenhada por script sobre a foto do estádio.

Fontes: Barlow e Barlow Condensed (Jeremy Tribby), SIL Open Font License, via `@fontsource`. Motor 3D: three.js (MIT).

### Estrutura
| Pasta | Conteúdo |
|---|---|
| `src/chars/` | Jogadores em blocos (caixas presas ao esqueleto, rosto e camisa pintados numa textura), poses e animações, cosméticos 3D |
| `src/world/` | Gramado com linhas e textura real, traves e rede que balança, bola (8 modelos), fundo fotográfico do estádio (`backdrop.js`) e placas de LED |
| `src/game/shot.js` | Converte o traço do dedo no caminho 3D da bola (a curva da tela vira a curva no ar) |
| `src/game/` | Batedor, goleiro, barreira, zagueiros, câmera, efeitos e o controlador da partida |
| `src/meta/` | Times, escudos, salvamento, XP, loja, fases da carreira e campeonatos |
| `src/ui/` + `src/app.js` | Interface (telas, HUD, miniaturas 3D da loja) |
| `android/` | Atividade WebView em tela cheia (retrato), ícones e script de build sem Gradle |
