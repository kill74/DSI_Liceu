# Testes do projeto

## Automatizados

Executar npm test. São 17 testes com Node Test Runner, incluindo API HTTP real e streaming SSE entre dois jogadores. Validam: 11 ilhas e 33 perguntas; respostas privadas; tentativa incorreta; idempotência; autorização; sincronização de equipa; conquista única; fim de jogo; ranking; persistência após reiniciar o servidor; regressões de validação HTTP (corpos JSON, Origin, URLs/percent-encoding, UTF-8 entre chunks, rotas POST desconhecidas e launcher POSIX); e regressões de interface (cronómetro final da equipa, feedback entre perguntas, listeners de cenas, sessão expirada via SSE e atributos de geometria A-Frame). Os testes de interface abrem Chromium headless (detetado em `CHROMIUM` ou caminhos comuns); se não estiver disponível, são ignorados e os restantes continuam a correr.

## Manual em navegador

1. Abrir o jogo no computador. Confirmar que a página de entrada mostra o mapa.
2. Criar uma sessão de professor e abrir dois separadores ou dois telemóveis; entrar na mesma equipa com nomes diferentes.
3. Iniciar a sessão no professor e responder à primeira pergunta num jogador. O outro deve receber o progresso atualizado.
4. Concluir as três perguntas de uma ilha. Verificar os 100 pontos, o badge, ranking e taxa de acerto no dashboard.
5. Abrir a insígnia e testar a rotação do ficheiro GLB.
6. Selecionar modo 3D, testar seleção das ilhas.
7. Testar AR através de HTTPS num telemóvel Android e iOS, com marcador Hiro. Testar caso de perda do marcador e retorno ao mapa.
8. Num dispositivo compatível com WebXR, testar colocação numa mesa usando hit-test. Confirmar que a saída da sessão XR mantém o progresso.
9. Terminar sala; verificar bloqueio de novas respostas e exportação CSV.
10. Reiniciar servidor e confirmar que os dados da sessão continuam disponíveis.

## Estado da validação

Os testes automatizados e a integração HTTP/SSE passaram no ambiente de desenvolvimento, incluindo os testes de interface em Chromium headless quando disponível. A câmara, os modos AR/WebXR num dispositivo real e os testes manuais com as bibliotecas remotas continuam no plano manual.
