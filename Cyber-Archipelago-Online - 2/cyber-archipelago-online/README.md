# Cyber Archipelago AR — versão online

Jogo cooperativo para equipas: Porto de Partida + 11 ilhas temáticas + Fortaleza Central. A aplicação web utiliza Node.js, A-Frame, AR.js, WebXR e Supabase. O professor cria uma sala e imprime 11 cartões com QR e código numérico exclusivos da sessão. A equipa conclui o briefing, desbloqueia cada ilha ao ler o seu código e responde às três perguntas. A Fortaleza abre apenas após todas as 11 conquistas; exige 10 respostas corretas, com novas tentativas permitidas. O badge final vale 500 pontos; cada tema vale 100.

## Publicação no Vercel
1. Cria ou escolhe um projeto Supabase. Abre SQL Editor e executa `supabase.sql`.
2. No Vercel, importa este repositório, seleciona a pasta `cyber-archipelago-online` como Root Directory (se o projeto estiver numa subpasta) e Framework Preset **Other**. A pasta de saída é `public`; o ficheiro `vercel.json` configura as funções.
3. Adiciona as variáveis de ambiente no servidor: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (chave privada de serviço, nunca no browser), `TEACHER_CODE` (define o código acordado com os organizadores).
4. Faz Deploy. A URL HTTPS permite utilizar a câmara em dispositivos compatíveis. Não é necessário instalar a aplicação. Confirma `/api/health` antes de iniciar uma sessão.

## Alternativa Netlify
Importa o mesmo repositório, escolhendo a pasta do projeto como Base Directory, com `netlify.toml`, e configura as mesmas três variáveis. A função `game.mjs` responde às rotas da API.

## Teste local
Node.js 20 ou superior. Executa `npm test`. Para arrancar a aplicação local com persistência em disco:
```bash
TEACHER_CODE="o-teu-codigo" npm start
```
PowerShell: `$env:TEACHER_CODE="o-teu-codigo"; npm start`. Abre http://localhost:3000. No telemóvel a câmara exige HTTPS; localhost é exceção.

## Operação
1. Clica exclusivamente no logótipo para abrir a área de professor; introduz o código de acesso.
2. Cria a sessão e partilha o código da sala. Imprime os 11 cartões de ilha e coloca-os nos pontos físicos.
3. Os alunos entram com o código da sala, nome da equipa e nome individual. Inicia o jogo.
4. Cada equipa começa no Porto de Partida. O QR contém os seis algarismos; é lido no scanner interno. A alternativa é introduzir os algarismos.
5. O progresso é partilhado pelos membros da equipa; o dashboard atualiza aproximadamente a cada dois segundos. O mapa e o modo 3D são alternativas ao modo AR, que depende do dispositivo e das permissões.
6. A ilha central abre após 11 badges temáticos; são precisas 10 respostas corretas para o badge final.

## Limites e segurança
O PIN do professor é validado no backend e não aparece no código público. Usa um código forte se o site for exposto abertamente; limita o acesso também por proteção de deployment/WAF quando possível. Os tokens de sessão ficam no navegador. Os códigos QR são reutilizáveis dentro da sessão; destinam-se a estações pedagógicas, não a autenticação de identidade. A persistência usa uma linha JSON versionada (atualização otimista) para um MVP de pequena turma, não para grandes eventos. Não partilhes a chave Supabase nem a introduzas no GitHub. Sem configuração externa a API online devolve erro explícito, não simula sincronização.

## Autores e desenvolvedores
Agostinho Carvalho, João Santos, Paulo Pinguicha, Guilherme Sales, Joel Dionísio, Francisco Nicolau, Ruben Ferreira, José Reis e Sebilson Cristóvão.
Estudantes da Escola Superior de Tecnologia de Castelo Branco da Universidade Politécnica de Castelo Branco, 3.º ano da Licenciatura em Informática e Multimédia.
