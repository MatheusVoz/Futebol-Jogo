# Forja — crie jogos no celular, sem programar

Forja é um criador de jogos 2D para Android que funciona com **blocos de eventos** (no estilo do Construct):
você monta "QUANDO isto acontecer → FAÇA aquilo" tocando em blocos, testa na hora e exporta o jogo como um
**APK de verdade, gerado no próprio celular**, sem computador e sem internet.

- **APK da Forja:** [`release/Forja.apk`](../release/Forja.apk) (Android 8.0 ou mais novo, funciona offline)
- Os jogos exportados rodam no Android 7.0 ou mais novo.
- Toda a arte que vem pronta é pixel art original desenhada por código, e os sons são gerados por um sintetizador.

## O que vem pronto

| Recurso | Quantidade |
|---|---|
| Itens na biblioteca (personagens, inimigos, itens, blocos, visão de cima, nave, decoração, controles, formas e texto) | 89 |
| Comportamentos (plataforma, 8 direções, sólido, projétil, patrulha, seguir, câmera, vida, perigo, coletável, atirador, gerador, arrastar, física, trampolim, ondulação, girar, limitar à tela, dar a volta na tela, destruir fora da tela, tempo de vida, plataforma vazada, luz, correr atrás, dar poder) | 25 |
| Blocos de condição | 66 |
| Blocos de ação | 87 |
| Tipos do "O que é isto?" (bola, jogador, adversário, inimigo, moeda, chão, plataforma, perigo, chegada, gol...) | 23 |
| Fundos prontos que emendam sem costura (céu, montanhas, floresta, caverna, espaço, oceano, deserto, cidade, neve, estádio, banheiro, cozinha, quarto, escola...) | 18 |
| Efeitos sonoros prontos + gerador de sons | 20 |
| Músicas prontas (em loop) | 7 |
| Receitas prontas de eventos (pegar item, perigo, objetivo, vitória, tocar, gerar, mensagem, música) | 8 |

**Controles prontos:** analógico virtual, botões de ação (pular, atirar, interagir...), barras de vida e texto de
pontuação. É só arrastar para a cena. No PC, o teclado e o controle também funcionam.

**Dois estilos de arte:** ao criar o jogo, escolha **Pixel art** (sprites 16x16 desenhados à mão, estilo retrô) ou
**Desenhado** (os mesmos personagens, inimigos, itens e blocos feitos com traço vetorial: curvas, contorno de tinta,
luz e sombra, como nos jogos 2D desenhados à mão; o fundo fica suave e desfocado para dar profundidade). Dá para
trocar depois na aba Jogo, em "Estilo da arte".

**Fundos em loop:** ao esticar a cena, montanhas, morros, nuvens e árvores continuam emendando e o sol aparece uma vez
só.

**Cenas sempre à vista:** no topo da aba Cena fica a fileira de cenas. Toque numa para ir até ela; toque na cena atual
para renomear, duplicar ou mudar o fundo; "Nova cena" cria outra.

**"O que é isto?":** no topo dos comportamentos de cada objeto há uma caixinha. Escreva o que o objeto é
(por exemplo "bola") e ele já sai funcionando: a bola quica, rola e qualquer personagem chuta; "adversário" corre
atrás da bola sozinho; "moeda" some e soma pontos; "chão" vira sólido; "gol" conta gols e devolve a bola ao meio;
"chegada" leva para a próxima fase. Não precisa escrever fórmula nenhuma.

**"O que ele faz?":** embaixo dos comportamentos há outra caixinha. Escreva o que o objeto faz, por exemplo "voa de
um lado para o outro e machuca o jogador", "persegue o jogador", "atira no jogador a cada 2 segundos", "gira",
"flutua e pode ser pego", "tem 3 vidas" ou "some depois de 5 segundos". A Forja mostra o que entendeu antes de
aplicar e coloca os comportamentos certos. "Rápido" e "devagar" mudam a velocidade.

**Duplicar encostado:** ao duplicar um bloco (ou vários), a cópia vai exatamente do lado, na largura real dele.

**Tempo sem complicação:** "Esperar" conta segundos de verdade (1, 2, 3...), mesmo com o jogo parado.
"Contagem 3, 2, 1, VAI!" mostra os números bem grandes, e o "Cronômetro" faz o tempo de uma fase cair até 0.

**Poderes:** escreva "poção de velocidade" (ou super pulo, invencível, gigante) em "O que é isto?". O jogador ganha o
poder quando encosta no item ou quando o item é destruído por um evento.

**GIFs e vídeos:** em "Importar" dá para escolher um GIF animado ou um vídeo (MP4, WebM ou MOV). Para vídeo, a Forja
pergunta como usar:

- **Vídeo:** o próprio vídeo toca dentro do jogo, liso, na velocidade certa e **com som** (dá para desligar). **Tirar o
  fundo** deixa transparente a cor lisa das bordas (fundo verde, azul, branco), com força fraca, média ou forte.
  O vídeo entra na qualidade original até 80 MB; maiores são regravados em 1080p, com o som. Com **Tirar o
  fundo**, o fundo é removido pela placa de vídeo do celular (WebGL), em resolução cheia, sem travar. No **Repetir**, a
  volta para o começo não pisca: o último quadro fica na tela até o primeiro voltar. No APK exportado o vídeo
  vai como arquivo de vídeo de verdade (não como texto dentro do jogo), então o jogo abre e toca sem travar. Na tela, o
  vídeo é mostrado pelo próprio celular, atrás do desenho do jogo, em vez de ser copiado quadro a quadro, o que deixa
  ele liso mesmo em aparelhos simples. Objetos iguais criados juntos dividem um só vídeo.
- **GIF (animação):** o vídeo vira quadros de desenho, sem som (até 15 por segundo, no máximo 120), com velocidade
  ajustável e opção de tirar o fundo liso.

**Um vídeo por animação:** cada animação do objeto pode ter o seu vídeo (ex.: parado e atirando). Em **Nova
animação** escolha Importar; e ao importar num objeto que já tem duas ou mais animações, a Forja pergunta em qual
animação colocar. Quando a animação muda nos eventos, o vídeo troca junto, sem piscar.

Nos dois casos dá para escolher o que acontece quando acaba: **Repetir**, **Parar no fim** (fica no último quadro,
como uma imagem) ou **Sumir**.

**Imagens importadas:** a Forja tira o fundo liso sozinha, começando pelas bordas e parando nos contornos. O branco de
dentro de uma bola de futebol continua; só o fundo some.

**Escreva com suas palavras:** na aba Eventos, toque em **Escrever** e digite, por exemplo, "Toda vez que o jogador
pular em cima do inimigo, ele morre". A Forja mostra na hora os blocos que vai criar e o evento funciona de verdade no
jogo. Ela entende tocar, encostar, pegar, pular em cima, cair no buraco, pontos chegarem a 10, a cada 3 segundos e
contagem. Do lado do "faz", entende morrer, sumir, ganhar pontos, perder vida, ir para a próxima fase, mostrar
mensagem, tremer ou piscar a tela, efeitos de cortina, escurecer, clarão e círculo, parar a música, ficar super rápido e
outros. Também entende "quando o vídeo acabar". Quando não entende uma frase, avisa em laranja o que falta.

**Movimento com keyframes (na cena):** toque no objeto na cena e no botão **Movimento**. Mova a barrinha do tempo e
arraste o objeto para onde ele deve estar naquele momento: o keyframe é criado sozinho, e o caminho aparece tracejado
na cena. Também dá para girar e mudar o tamanho em cada keyframe, escolher a duração, se o movimento acontece uma vez,
repete ou vai e volta, e usar movimentos prontos (círculo, oito, vai e volta, pulinho...). Ligando "Cópias criadas nos
eventos também", as cópias criadas pelos eventos (por exemplo, cada ervilha disparada) fazem o mesmo caminho a partir
de onde nasceram.

**Efeito de início:** no objeto, escolha como ele aparece quando a cena começa ou quando é criado: fade in, zoom,
pulo, entrando por um lado, caindo de cima, girando ou caindo e quicando, com duração e espera.

**Pontos (pivô):** no objeto, toque em **Marcar pontos** e arraste o ponto para o lugar certo, como a boca da planta.
Crie quantos pontos quiser, cada um com um nome. Nos eventos, use **Criar outro objeto no ponto (pivô)**, por exemplo:
"A cada 1 segundo, Planta cria Ervilha no ponto Boca". O ponto acompanha o objeto quando ele gira ou é espelhado.

**Pegar com o dedo (como escolher uma carta e plantar):** o bloco **Seguir o dedo** colocado num evento de um toque
só ("Ao tocar em Carta") deixa o objeto grudado no dedo até ser solto. Também: nos eventos, "Ao tocar em Carta" com a ação **Objeto fica no
dedo** faz uma cópia da planta seguir o dedo. Depois, "Ao tocar em Canteiro" com **Soltar o que está no dedo em
Canteiro** coloca a planta no meio do canteiro tocado (e, se quiser, só se ele estiver vazio). Também há o gatilho **Quando o que está no dedo tocar em** (vale tocar ou arrastar e soltar em cima;
depois é só colocar as ações), a condição
**Tem algo no dedo**, o gatilho **Quando colocar o que estava no dedo** e a ação **Tirar do dedo** (cancelar).

**Tipos de cena:** ao criar uma cena, escolha Fase, Menu ou carregamento, ou Cutscene. Toda cena nova começa vazia:
sem objetos e sem eventos prontos, só com o que você colocar.

**Leve no celular:** fotos grandes são reduzidas uma vez só para o tamanho em que aparecem (antes eram reduzidas a
cada quadro), e o jogo desenha no máximo 1920 pixels no lado maior da tela.

**Feito para ser fácil:** na primeira vez um guia de 4 passos explica tudo (e fica no botão de ajuda do topo).
Na aba Eventos, as **Receitas** (no menu de três pontos) montam regras completas em poucos toques, como "Pegar um item dá pontos" ou
"Chegar no objetivo leva para outra fase". Errou? O botão desfazer volta, e tudo é salvo sozinho.

## Como usar

1. **Novo jogo:** escolha o estilo da arte, o nome e a orientação. O jogo começa vazio.
2. **Cena:** toque num objeto da faixa de baixo e pinte na cena (o pincel encaixa na grade). Arrastar é livre: o objeto
   fica onde você soltar (dá para ligar "Encaixar ao arrastar" no botão da grade). Gire, redimensione e use camadas.
   A ferramenta **Área** seleciona vários objetos de uma vez; copie e cole entre cenas (Ctrl+C / Ctrl+V no teclado).
3. **Objetos:** cada objeto tem aparência (animações), comportamentos e variáveis. Desenhe no **editor de pixel art**
   (lápis, balde, linha, retângulo, círculo, espelho, quadros de animação, pele de cebola) ou importe uma imagem
   (o editor remove o fundo sólido de imagens importadas).
4. **Eventos:** toque em **Evento**, escolha a condição (ex.: "Jogador encosta em Moeda") e a ação
   ("Destruir a moeda", "Somar 1 em pontos", "Tocar som"). Há subeventos, "senão", "ou", repetições, espera,
   grupos e eventos que valem para todas as cenas.
5. **Sons:** gere efeitos com o sintetizador (pulo, moeda, explosão...), **grave com o microfone** (com efeitos de voz
   grave, aguda e robô), importe áudio e escolha a música.
   Também há diálogos com nome, retrato e efeito de digitação, transições de cena (escurecer, íris, cortina,
   quadrados, clarão), funções reutilizáveis (com argumentos e valor de retorno), escuridão com luzes e busca na
   folha de eventos.
6. **Testar:** o botão **Testar** roda o jogo em tela cheia, na orientação do jogo. O botão voltar do Android sai do teste.
   O **depurador** mostra FPS, objetos, variáveis (dá para editar ao vivo), caixas de colisão, câmera lenta, pausa e
   avanço quadro a quadro.
7. **Jogo → Exportar:**
   - **Gerar APK:** nome, ícone, ID do aplicativo e versão; depois **Instalar**, **Salvar em Arquivos** ou
     **Compartilhar** (WhatsApp, Drive...). Na primeira vez o Android pede para permitir "instalar apps desta fonte".
   - **Arquivo HTML:** o jogo inteiro em um único arquivo que abre em qualquer navegador.
   - **Projeto .forja:** backup do projeto para continuar editando em outro aparelho.

**Versões:** a Forja guarda uma cópia do projeto ao abrir (no máximo a cada 30 minutos) e você pode guardar versões
com nome em **Jogo > Versões** e voltar para qualquer uma.

Para atualizar um jogo já instalado, gere de novo: a Forja aumenta a versão sozinha e assina sempre com a mesma
chave, então o Android instala por cima mantendo o progresso salvo. A chave é criada na primeira exportação e fica
na pasta privada do app (se a Forja for desinstalada, uma chave nova é criada e o jogo antigo precisa ser
desinstalado antes de instalar a versão nova).

## Desenvolvimento

```bash
cd forja
npm install                 # esbuild
npm run serve               # editor no navegador: http://127.0.0.1:8090/index.html
npm run build               # gera dist/www (editor) e dist/player (motor dos jogos)
bash android/build.sh       # gera ../release/Forja.apk e testa o exportador de APK
```

O `android/build.sh` não usa Gradle: `esbuild → aapt2 → javac → d8 → zipalign → apksigner`. Requer o Android SDK
(`platforms;android-35` e `build-tools;35.0.0`), JDK 17+, Node 18+ e Playwright (para desenhar os ícones).
A chave de assinatura da Forja é criada em `android/keystore/` (fora do git).

### Estrutura

```
src/core/        projeto (formato, normalização), expressões (sem eval), utilitários
src/runtime/     motor do jogo: eventos, comportamentos, colisão, câmera, áudio, partículas, controles de toque
src/assets/      pixel art, fundos, sons, músicas, biblioteca de itens e modelos de jogo
src/editor/      editor (cena, objetos, pixel art, eventos, sons, jogo, teste, exportação, ponte com o Android)
src/main.js      entrada do editor          src/player_main.js   entrada do jogo exportado
android/app/     app Forja (WebView + ponte ForjaNative + exportador de APK)
android/player/  modelo do APK dos jogos (WebView em tela cheia que roda o jogo)
android/test/    teste do exportador no computador (o mesmo código Java do celular)
```

### Como o APK é gerado no celular

O app Forja leva dentro dele um APK modelo (`assets/player-template.apk`) com o motor dos jogos. Ao exportar:

1. o editor monta `game-data.js` (o projeto sem as imagens e sons que não são usados) e os ícones (clássico e adaptável);
2. `ApkBuilder` copia o modelo trocando o `AndroidManifest.xml` binário (`AxmlPatcher` reescreve o pool de textos:
   pacote, nome e versão; e os valores de `versionCode` e `screenOrientation`), o `game-data.js` e os ícones;
   `resources.arsc` fica sem compressão e alinhado, como o Android 11+ exige (`ZipWriter`);
3. `SigningKey` cria (uma vez) uma chave RSA 2048 com certificado X.509 autoassinado (`SelfSignedCert`);
4. o APK é assinado com o esquema v2 pela **apksig**, a mesma biblioteca do `apksigner` do Android SDK;
5. o arquivo fica em `cache/export` e é entregue ao instalador ou a outros apps pelo `ExportProvider`.

O passo 7/8 do `build.sh` roda esse mesmo código no computador e confere o resultado com `apksigner verify` e
`aapt2 dump badging` (pacote, nome com acento, versão, orientação e alinhamento).
