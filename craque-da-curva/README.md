# Craque da Curva

Jogo de futebol 3D para Android, em modo retrato, no estilo "deslize o dedo e a bola faz a curva". Você desenha o
caminho da bola com o dedo, e ela segue exatamente essa curva: por cima ou em volta da barreira, até o ângulo.

- **APK pronto:** [`../release/CraqueDaCurva.apk`](../release/CraqueDaCurva.apk) (um único arquivo, funciona offline)
- Tudo é gerado por código: jogadores 3D (malhas, cabelos, uniformes e rostos), estádio, torcida, bolas, escudos,
  ícones e sons. Nenhum arquivo de imagem ou áudio externo.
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
- **Carreira:** 40 fases em 4 mundos (Várzea, Estadual, Nacional, Lendas). Faltas, pênaltis, jogadas individuais,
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

### Estrutura
| Pasta | Conteúdo |
|---|---|
| `tools/gen_models.mjs` | Gera os personagens: anatomia por SDF, malha por *surface nets*, pesos de esqueleto, cabelos e barbas |
| `src/chars/` | Esqueleto, material dos uniformes (padrões, números, nomes, escudo), poses e animações, cosméticos 3D |
| `src/world/` | Gramado com linhas, traves e rede que balança, bola (8 modelos), estádio com torcida animada e placas de LED |
| `src/game/shot.js` | Converte o traço do dedo no caminho 3D da bola (a curva da tela vira a curva no ar) |
| `src/game/` | Batedor, goleiro, barreira, zagueiros, câmera, efeitos e o controlador da partida |
| `src/meta/` | Times, escudos, salvamento, XP, loja, fases da carreira e campeonatos |
| `src/ui/` + `src/app.js` | Interface (telas, HUD, miniaturas 3D da loja) |
| `android/` | Atividade WebView em tela cheia (retrato), ícones e script de build sem Gradle |
