# Falsos positivos / não-problemas — Bug Hunt DSI_Liceu (2026-12-16)

Hipóteses investigadas e rejeitadas por não constituírem defeitos exploráveis ou por corresponderem a comportamento intencional.

| Hipótese | Verificação | Motivo da rejeição |
| --- | --- | --- |
| Bypass de autenticação em `/api/state`, `/api/control`, `/api/answer`, `/api/question` | Matriz de papéis host/jogador, tokens curtos/64 hex inválidos, sem token, SSE de outra sessão | Todos os acessos indevidos devolvem 401/403; o estado do host não expõe `hostToken`; respostas corretas nunca saem na API. |
| `GET /api/question?island=0x1` ou `island=" 1 "` aceites | `Number('0x1')===1`, `Number(' 1 ')===1`; validado contra o catálogo de 11 ilhas | Normalização benigna do parâmetro para um id válido existente; não permite ilhas fora do catálogo. |
| Path traversal em ficheiros estáticos (`/..%2fserver/index.js`, `%2e%2e`, `%C0%AF`) | Sondas HTTP raw e repro BH-ORCH-003 | `resolve` + `startsWith(root+sep)` bloqueia com 403/404; tentativas malformadas devolvem 400 após BH-ORCH-003. |
| Bypass de `Origin` com userinfo, `@`, `#`, sufixo `.evil`, `null` ou cabeçalhos duplicados | Sondas adversariais (`http://host@evil`, `http://host.evil`, `#`, duplicado) | Todos rejeitados com 403/400; a origem válida na mesma origem continua aceite. A lacuna de esquema/proxy está registada em OPEN-03. |
| Ausência de cabeçalhos CORS como falha de segurança | Revisão de `server/index.js` e `public/app.js` | API same-origin; browsers bloqueiam leitura cross-origin sem CORS; tokens vão em `Authorization: Bearer` (não cookies), e POST valida `Origin`. |
| CSRF por omissão do cabeçalho `Origin` | POST sem `Origin` permitido; autenticação apenas por Bearer em `sessionStorage` | Um formulário cross-site não consegue definir `Authorization`; sem cookie de sessão não há CSRF explorável. |
| Reenvio do mesmo `attemptId` com corpo diferente | `game.answer`: devolve resultado guardado com `duplicate:true` | Idempotência intencional; não duplica pontos nem tentativas. |
| Pergunta fora de ordem devolve HTTP 200 com `stale:true` | Exploração dinâmica e `tests/game.test.js` | Comportamento concorrente intencional; o cliente recarrega a pergunta atual. |
| Responder/perguntar após fim da sessão | Exploração dinâmica | Devolve 400 "A sessão não está ativa."; bloqueio esperado. |
| `/api/demo` público e sem autenticação | Código `server/index.js`/`game.js` | Funcionalidade intencional "Experimentar agora"; o crescimento sem limite está tratado em OPEN-05, não como bug de autorização. |
| XSS em nomes de equipa/jogador no frontend | Revisão de `public/app.js` (`esc()` em template strings/atributos) e `public/scene.js` (`textContent`/atributos) | Campos controlados pelo utilizador são escapados; dados de cena vêm de `state` e são usados em `setAttribute`/DOM, sem HTML cru. |
| Injeção de fórmulas no CSV exportado | `public/app.js:34`: prefixo `'` em `=`, `+`, `@`, `-` e aspas duplicadas | Mitigação presente e correta. |
| `npm test` a partir da raiz do repositório falha | `package.json` define `npm test` para a pasta da app; README indica `cd` para essa pasta | Uso esperado é dentro de `cyber-archipelago-completo/`; a portabilidade Windows/Node 20 foi corrigida em BH-CONF-001. |
| Protótipo legado sem RLS/escrita | `001_schema.sql` + README do protótipo | RLS ativa, `answer_keys` revogado e RPC protegido; ausência de auth/write policies é limitação explicitamente documentada (OPEN-09). |
