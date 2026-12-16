# Cyber Archipelago AR

Jogo educativo original em português de Portugal, inspirado nos 11 temas do Cyber Siege. O projeto é uma aplicação web mobile-first, com A-Frame, Realidade Aumentada, equipas, desafios, recompensas 3D e painel de acompanhamento.

## Arranque rápido

Requisitos: Node.js 20 ou superior. Não é necessário instalar dependências npm, criar uma conta Supabase ou configurar chaves.

1. Extrai o ZIP.
2. Abre um terminal na pasta que contém este README.
3. Executa:

```bash
npm start
```

4. Abre **http://localhost:3000**. Para testar, escolhe **Experimentar agora**.
5. Para jogar com colegas, escolhe **Sou professor**, cria a sessão, partilha o código ou a ligação e aguarda a entrada das equipas. Clica em **Iniciar jogo**.

O servidor deve continuar ligado enquanto decorre a sessão. O projeto guarda o estado localmente em `data/state.json`. Usa a mesma sessão do navegador para retomar o acesso. O servidor não necessita de Internet para o mapa, perguntas, ranking ou dashboard; a experiência 3D/AR carrega as bibliotecas A-Frame e AR.js através de CDN.

## Jogar em vários dispositivos

Liga os dispositivos à mesma rede Wi-Fi e acede ao endereço IP do computador que executa o servidor, por exemplo `http://192.168.1.20:3000` (substitui pelo IP real). O código da sala é igual para todos. Caso a rede institucional não permita comunicação direta, usa uma rede autorizada ou alojamento HTTPS.

1. Professor: criar sessão e copiar a ligação.
2. Jogadores: introduzir o código, nome da equipa igual e um nome de jogador diferente.
3. Professor: iniciar o jogo.
4. Cada equipa tem de responder corretamente a 3 desafios por ilha. Todas as conquistas são partilhadas imediatamente entre os seus membros.
5. O professor pode terminar a partida e exportar o ranking em CSV.

## Realidade aumentada

- **Mapa:** funciona sem câmara e sem bibliotecas externas.
- **3D:** cena A-Frame, com modelos de ilhas construídos por geometria low-poly.
- **AR:** utiliza AR.js 3.4.7 com A-Frame 1.6.0 e o [marcador Hiro](https://raw.githubusercontent.com/AR-js-org/AR.js/master/data/images/hiro.png). Imprime o marcador em papel mate, coloca-o numa superfície e aponta a câmara. Permite o acesso à câmara e garante boa iluminação.
- **WebXR:** modo experimental de deteção de superfície através de ar-hit-test. Requer navegador/dispositivo que suporte immersive-ar e hit-test. Na sessão AR, toca numa superfície para colocar o arquipélago. Para responder, sai do modo imersivo ou usa a lista de ilhas disponível na interface. Se não for suportado, usa AR com marcador ou o mapa.
- **Badges:** 11 ficheiros GLB originais em `public/models/badges/`. São apresentados num visualizador 3D ao conquistar a ilha ou abrir uma insígnia desbloqueada.

A câmara geralmente exige uma origem HTTPS de confiança (localhost é uma exceção para testes no próprio computador). Em utilização real, usa alojamento HTTPS ou um proxy reverso que forneça um certificado válido e mantenha streaming SSE sem buffering. Para arrancar o próprio servidor em HTTPS, podes configurar `TLS_CERT` e `TLS_KEY` com caminhos para um certificado e chave válidos. Não desatives as proteções do navegador.

## Regras

- Cada ilha vale 100 pontos e desbloqueia uma insígnia, uma única vez.
- As 33 perguntas são validadas no servidor. Respostas incorretas contam para a taxa de acerto, sem retirar pontos.
- Cada equipa deve responder corretamente às 3 perguntas de cada tema, por ordem.
- O ranking ordena pelo número de ilhas, taxa de acerto, tempo final (para equipas que terminaram) e nome.
- O tempo começa quando o professor inicia a sessão. O servidor regista a conclusão da equipa quando todas as 11 ilhas estão conquistadas.

## Estrutura

```
public/
  index.html          Interface de jogador e organizador
  app.js              Controladores, interface e comunicação SSE
  style.css           Design responsivo
  scene.html/js       Ambientes A-Frame, AR.js e visualizador GLB
  archipelago.png     Mapa 2D original
  models/badges/      11 modelos GLB originais
server/
  index.js            Servidor HTTP/HTTPS, persistência e rotas
  game.js             Autorização, sessões, equipas e validação
  content.js          11 temas, 33 perguntas e respostas (privado)
tests/                Testes da lógica e integração HTTP/SSE
tools/                Gerador dos modelos GLB
docs/                 Arquitetura e plano de testes
```

## Decisão técnica

Nesta versão foi escolhido um servidor Node.js com Server-Sent Events (SSE) e persistência local em JSON, em vez de depender de um Supabase configurado externamente. O painel usa JavaScript nativo, não React. Isto permite arrancar o jogo de imediato, sem instalação de pacotes nem credenciais. O servidor deve permanecer num único processo; para produção ou muitas turmas em paralelo, recomenda-se migrar os dados para PostgreSQL/Supabase, acrescentar autenticação institucional, políticas de retenção e limites operacionais. Esta é uma versão académica funcional, não um produto comercial com auditoria de segurança.

## Testes

```bash
npm test
```

Os 17 testes automatizados verificam o conteúdo, autorização, idempotência, conquista em equipa, fim de jogo, persistência, integração HTTP/SSE, regressões de validação HTTP (corpos, Origin, URLs, UTF-8, rotas e launcher) e regressões de interface (cronómetro final, feedback, listeners, sessão expirada e atributos A-Frame). Os testes de interface em Chromium são ignorados automaticamente se o binário não estiver disponível; a câmara e o WebXR continuam a exigir validação manual num dispositivo real (ver `docs/TESTES.md`).

## Alojamento

Este projeto contém um servidor Node.js de longa duração, portanto não basta alojar os ficheiros estáticos. Utiliza um alojamento Node.js que suporte SSE e disco persistente. Configura `PORT` se necessário e `DATA_FILE` para um caminho num volume persistente. A configuração de domínio e HTTPS depende do alojamento.

## Referências

- A-Frame 1.6.0: https://aframe.io/docs/1.6.0/
- AR.js: https://ar-js-org.github.io/AR.js-Docs/
- Deteção de superfície: https://aframe.io/docs/1.6.0/components/ar-hit-test.html
- Referência temática: https://cyber-siege.vercel.app/

Os conteúdos educativos, interface e modelos são originais e não incluem assets do jogo de referência.
