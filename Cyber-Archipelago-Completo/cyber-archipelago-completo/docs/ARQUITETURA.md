# Arquitetura do Cyber Archipelago

## Componentes

Navegador do jogador (A-Frame/AR.js, UI JavaScript) → API HTTP → motor de jogo no servidor Node.js → persistência JSON. O servidor envia estados atualizados por SSE a todos os participantes da mesma sessão. O professor usa o mesmo fluxo autenticado. Cada câmara calcula localmente o seu próprio ponto de vista AR; não são enviados frames para o servidor.

## Modelo de dados

| Entidade | Campos | Relação |
| --- | --- | --- |
| Sessão | code, name, status, startedAt, finishedAt, hostToken | 1:N equipas |
| Equipa | id, name, players, progress, attempts, finishedAt | 1:N jogadores, 1:N progresso |
| Jogador | id, nickname, token | pertence a uma equipa |
| Ilha | id, name, icon, color, badge, questions | 3 perguntas por ilha |
| Pergunta | id, text, options, correct, explanation | pertence a uma ilha; resposta privada |
| Progresso | attempts, correct, solved, completedAt | 1 registo por par equipa/ilha |
| Badge | nome, modelo GLB, ilha | atribuído através de completedAt |
| Tentativa | attemptId com chave por jogador, resposta processada | evita contagem duplicada |

A validação é síncrona no servidor: autenticar, verificar sessão, verificar pergunta atual, detetar duplicação, atualizar progresso, avaliar conclusão, persistir e emitir novo estado. Como existe apenas um processo e a alteração é síncrona, pedidos concorrentes não podem atribuir duas insígnias à mesma equipa.

## Endpoints

| Método | Caminho | Objetivo |
| --- | --- | --- |
| POST | /api/create | Criar sala e devolver token do professor |
| GET | /api/lobby?code= | Consultar nome e equipas públicas de uma sala |
| POST | /api/join | Entrar numa equipa e receber token |
| POST | /api/demo | Criar sessão de treino ativa |
| POST | /api/control | Iniciar ou terminar sala (professor) |
| GET | /api/state | Estado e estatísticas autorizados |
| GET | /api/question?island= | Próxima pergunta não resolvida |
| POST | /api/answer | Validar resposta e atualizar estado |
| GET | /api/events | Canal SSE autenticado |

O token é transmitido num cabeçalho Authorization Bearer; o browser mantém-no em sessionStorage. Não é enviado na URL. O professor não acede às credenciais dos alunos. Os jogadores veem os seus próprios detalhes e o ranking geral, mas não o progresso detalhado de outras equipas.

## Evolução para PostgreSQL/Supabase

Normalizar em sessions, teams, players, islands, questions, answer_keys, attempts, progress, badges e team_badges. Proteger answer_keys de leitura pelo cliente. Usar restrições únicas (team_id, island_id), (team_id, badge_id), (player_id, attempt_id). Realizar validação e recompensa numa única transação, com bloqueio por equipa. Usar RLS e autenticação institucional. Substituir SSE por Realtime Broadcast privado ou Postgres Changes para poucas equipas. Guardar os modelos GLB num storage/CDN. As perguntas e respostas existentes em server/content.js podem ser usadas como seed de desenvolvimento.

## Limites e próximos passos

O serviço utiliza tokens de sala e não contas institucionais. O código de sala serve para ingresso; não deve ser publicado fora da turma. Para produção, fazer autenticação persistente, rotação e revogação de tokens, proteção contra abuso distribuído, política de retenção e consentimento para dados de alunos, cópias de segurança, validação de acessibilidade e load tests. Não é necessário gravar imagens da câmara. Não executar vários processos a escrever no mesmo JSON.
