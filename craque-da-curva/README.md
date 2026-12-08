# Craque da Curva

Jogo de futebol 3D para Android, em modo retrato, no estilo "deslize o dedo e a bola faz a curva". Você desenha o
caminho da bola com o dedo, e ela segue exatamente essa curva: por cima ou em volta da barreira, até o ângulo.

- **APK pronto:** [`../release/CraqueDaCurva.apk`](../release/CraqueDaCurva.apk) (um único arquivo, funciona offline)
- O cenário usa **fotos reais com licença livre (CC0)**: o estádio ao fundo, o céu, os reflexos e o gramado vêm de
  panoramas fotográficos, e a bola "Retrô de Couro" é um modelo escaneado de uma bola de verdade. Veja os créditos abaixo.
- Jogadores 3D (malhas, cabelos, uniformes e rostos), escudos e sons são gerados por código. O ícone do app é uma
  imagem renderizada pelo próprio jogo.
- Times, escudos e patrocinadores são **fictícios**, para não usar marcas registradas de clubes reais.

## Como jogar
| Ação | Gesto |
|---|---|
| Chutar | Deslize **da bola até o gol**. O traço é o caminho da bola: faça uma curva com o dedo e a bola faz a mesma curva. |
| Força | Quanto mais rápido o deslize, mais forte o chute. |
| Conduzir (modo Jogada) | Deslize curto pelo gramado: o jogador toca a bola e corre atrás dela. Desvie dos zagueiros. |
| Pausar | Botão de pausa no canto, ou o botão voltar do Android. |

Bônus de pontos: no ângulo, cantinho, curva insana ou impossível, de longe, por baixo da barreira, trave e gol, no
alvo, sequência de gols (até x2).

## Modos
- **Carreira:** 100 fases em 10 mundos (de Várzea a Lendas). Faltas, pênaltis, jogadas individuais,
  tiro ao alvo, barreira que pula e se mexe, e faltas quase da linha de fundo. Até 3 estrelas por fase.
- **Campeonatos:** Copa Regional, Liga Nacional, Copa Continental e Mundial de Clubes. Chave com 8 times (quartas,
  semifinal e final). Em cada jogo você tem 5 chances e o adversário também ataca. Empate vai para os pênaltis.
  O Mundial dá a Coroa de Louros.
- **Treino:** faltas, chutes impossíveis (curva extra liberada), tiro ao alvo, pênaltis e jogadas.

## Progressão
- **Nível e XP:** cada gol dá pontos; os pontos viram moedas e XP. A cada nível você ganha moedas e 1 ponto de habilidade.
- **Habilidades:** Força (chute mais rápido), Curva (curvas maiores) e Precisão (menos desvio do traço).
- **Loja (com prova no jogador 3D):** chapéus (bonés, gorros, cartola, caubói, viking, coroa, auréola...), máscaras
  (óculos, viseira, herói, ninja, luchador, pintura de guerra...), chuteiras, bolas e rastros.
- **Seu craque:** escolha o time, nome, número, pele, cabelo, cor do cabelo, barba e olhos.
- Recompensa diária, estatísticas e troféus. O progresso fica salvo no aparelho.

## Desenvolvimento
```bash
cd craque-da-curva
npm install                 # three + esbuild
npm run gen                 # (opcional) regenera as malhas dos jogadores em src/assets/*.bin
npm run build               # dist/index.html + dist/game.js
node tools/smoke.mjs        # teste de fumaça: percorre os menus e procura erros
npm run apk                 # gera ../release/CraqueDaCurva.apk (Android SDK em /opt/android-sdk)
```
Atalhos de teste no navegador: `dist/index.html?debug=falta` (também `penalti`, `jogada`, `fase&n=12`, `home`,
`shop&cat=mask`, `career`, `cups`, `training`, `profile`) e `&q=baixa` para gráficos leves.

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
| `tools/gen_models.mjs` | Gera os personagens: anatomia por SDF, malha por *surface nets*, pesos de esqueleto, cabelos e barbas |
| `src/chars/` | Esqueleto, material dos uniformes (padrões, números, nomes, escudo), poses e animações, cosméticos 3D |
| `src/world/` | Gramado com linhas e textura real, traves e rede que balança, bola (8 modelos), fundo fotográfico do estádio (`backdrop.js`) e placas de LED |
| `src/game/shot.js` | Converte o traço do dedo no caminho 3D da bola (a curva da tela vira a curva no ar) |
| `src/game/` | Batedor, goleiro, barreira, zagueiros, câmera, efeitos e o controlador da partida |
| `src/meta/` | Times, escudos, salvamento, XP, loja, fases da carreira e campeonatos |
| `src/ui/` + `src/app.js` | Interface (telas, HUD, miniaturas 3D da loja) |
| `android/` | Atividade WebView em tela cheia (retrato), ícones e script de build sem Gradle |
