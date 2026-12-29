# Fúria de Cinzar

Luta 3D em arena num planeta destruído, para Android. APK pronto: [`release/FuriaDeCinzar.apk`](../release/FuriaDeCinzar.apk) (offline).

Seis lutadores em desenho, câmera de lado e golpes de comando.

Modos: Arcade (4 rivais e o chefão), Versus (rival escolhido ou surpresa), Desafio (12 provas), Sobrevivência (um rival atrás do outro) e Prática. Vencer o Arcade libera o Barão.

Dez mapas (`src/mapas.js` e `src/arena.js`), itens de vida, energia e força que caem durante a luta e uma música para cada situação: menu, escolha, três de combate, chefe, vitória e derrota.

| Ação | Celular | Controle | Teclado |
|---|---|---|---|
| Andar | analógico | analógico ou direcional | WASD / setas |
| Combo | Golpe (tocar ou segurar) | X (Y chuta) | J, K |
| Voadora | deslizar Golpe para cima | A, Y | Espaço, K |
| Magia | meia-lua para o rival + Golpe | meia-lua + X | S, D, J |
| Avanço | meia-lua para trás + Golpe | meia-lua + X | S, A, J |
| Antiaéreo | baixo, cima + Golpe | baixo, cima + X | S, W, J |
| Poder, Especial | Poder (energia cheia = Especial) | B, RT | L, I |
| Defesa, Esquiva | Defesa (segurar, tocar) | LB ou LT, RB | U, Shift |
| Pausa | botão no topo | Start | Esc |

Em Opções dá para voltar aos 7 botões. A dificuldade é escolhida antes de cada luta.

```bash
npm install
npm run build   # dist/
npm run arte    # refaz retratos, miniaturas dos mapas e malhas prontas
npm test        # testes em paralelo e capturas em .shots/
npm run apk     # requer Android SDK 35 e JDK 17+
```

Os lutadores são montados com formas simples em `src/fighters.js`; os símbolos dos botões ficam em `src/ui.js`.
Personagens, história, trilha (`tools/musica.py`) e efeitos sonoros são originais e gerados por código.
Texturas de rocha: Poly Haven (CC0): dry_riverbed_rock, dark_rock, broken_wall. Fontes: Saira Condensed e Knewave (OFL). Motor: three.js (MIT).
