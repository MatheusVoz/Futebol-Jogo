# Fúria de Cinzar

Luta 3D em arena num planeta destruído, para Android. APK pronto: [`release/FuriaDeCinzar.apk`](../release/FuriaDeCinzar.apk) (offline).

Modos: Arcade (4 rivais e o chefão), Versus CPU e Prática. Vencer o Arcade libera o Ferrugem.

| Ação | Celular | Teclado |
|---|---|---|
| Andar | analógico | WASD / setas |
| Combo | Golpe (tocar ou segurar) | J, K |
| Voadora | deslizar Golpe para cima | Espaço, K |
| Poder, Especial | Poder (energia cheia = Especial) | L, I |
| Defesa, Esquiva | Defesa (segurar, tocar) | U, Shift |

Em Opções dá para voltar aos 7 botões. A dificuldade é escolhida antes de cada luta.

```bash
npm install
npm run build   # dist/
npm test        # testes em paralelo e capturas em .shots/
npm run apk     # requer Android SDK 35 e JDK 17+
```

Personagens, história, trilha e efeitos sonoros são originais e gerados por código.
Texturas de rocha: Poly Haven (CC0): dry_riverbed_rock, dark_rock, broken_wall. Fonte: Saira Condensed (OFL). Motor: three.js (MIT).
