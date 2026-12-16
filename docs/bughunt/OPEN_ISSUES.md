# Questões abertas — Bug Hunt DSI_Liceu (2026-12-16)

Itens confirmados ou identificados durante a caça que **não foram corrigidos** nesta ronda por exigirem decisões de arquitetura, configuração de implantação ou políticas de produto. Ficam registados com evidência e recomendação para o mantenedor.

| ID | Sev. | Estado | Local | Resumo |
| --- | --- | --- | --- | --- |
| OPEN-01 | S2 | CONFIRMED | `Cyber-Archipelago-Completo/cyber-archipelago-completo/server/index.js:9` | `DATA_FILE` corrompido impede o arranque |
| OPEN-02 | S3 | CONFIRMED | `server/index.js:11,43` | Falha de persistência deixa mutações em memória |
| OPEN-03 | S2 | CONFIRMED | `server/index.js:35` (ver `README.md:40`) | `Origin`/`Host` atrás de proxy reverso e esquema não comparado |
| OPEN-04 | S2 | CONFIRMED | `server/index.js:17,37` | Rate limit partilhado atrás de proxy/NAT e consumido antes da autenticação |
| OPEN-05 | S2 | CONFIRMED | `server/index.js:11,43`; `server/game.js:16,24` | Sessões/demo sem TTL/limite e reescrita síncrona de todo o JSON |
| OPEN-06 | S2 | CONFIRMED | `server/index.js:12,23-24` | SSE sem limite de ligações nem backpressure |
| OPEN-07 | S3 | CONFIRMED | `server/game.js:14`; `server/index.js:12,30` | Autenticação faz varrimento linear de todas as sessões/jogadores |
| OPEN-08 | S2 | CONFIRMED (estático) | `Cyber-Archipelago-Online.zip` (`server/web-api.js`, `server/index.js`, launchers) | Cópia antiga no ZIP mantém os defeitos HTTP já corrigidos no Completo |
| OPEN-09 | S3 | Documentado | `cyber-archipelago/` (protótipo Vite/Supabase) | Autenticação, entrada em equipas, dashboard e write policies RLS por completar |
| OPEN-10 | S3 | Lacuna de validação | `public/scene.js`, `iniciar-windows.bat` | AR/WebXR/câmara e launcher Windows não validados em hardware/SO reais |

## Detalhe

### OPEN-01 — `DATA_FILE` corrompido impede o arranque
- **Comportamento:** `server/index.js:9` faz `JSON.parse(readFileSync(file,'utf8'))` sem `try/catch` nem validação de esquema. Um ficheiro truncado/inválido termina o processo com `SyntaxError` e código 1; não há cópia de segurança nem recuperação.
- **Evidência observada:** com um `DATA_FILE` contendo `{bad json`, o arranque termina com `SyntaxError: Expected property name or '}' in JSON at position 1` e código de saída 1.
- **Recomendação:** validar o ficheiro no arranque, preservar `.corrupt`/backup e decidir explicitamente entre recuperar ou recusar com mensagem clara; adicionar teste de arranque com estado inválido.

### OPEN-02 — Falha de persistência deixa mutações em memória
- **Comportamento:** os handlers mutam `db` em memória e só depois chamam `persist()`. Se `writeFileSync`/`renameSync` falhar (diretório só de leitura, disco cheio), a API devolve 500 mas a mutação fica aplicada. Um `/api/join` pode criar um jogador fantasma cujo token nunca chegou ao cliente; repetir o nickname devolve 400 "Esse nome já está em uso na equipa."
- **Evidência observada:** com o diretório do `DATA_FILE` em modo `0555`, `POST /api/join` devolveu 500; após restaurar `0755`, repetir o mesmo nickname devolveu 400 "Esse nome já está em uso na equipa." (o jogador fantasma ficou em memória).
- **Recomendação:** persistir um estado candidato antes de o tornar visível (ou snapshot/rollback em caso de erro) e testar falha de escrita simulada.

### OPEN-03 — `Origin`/`Host` atrás de proxy reverso e esquema
- **Comportamento:** o POST compara `new URL(origin).host` com o `Host` recebido. O README recomenda um proxy reverso HTTPS; se o proxy reescrever o `Host` para o upstream (`127.0.0.1:3000`) enquanto o browser envia `Origin: https://class.example`, **todos os POST** devolvem 403. Além disso o esquema não é comparado: `Origin: https://127.0.0.1:port` é aceite por um servidor HTTP na mesma porta.
- **Evidência observada:** `POST /api/create` com `Origin: https://class.example` e `Host: 127.0.0.1:<porta>` → 403; com `Origin: https://127.0.0.1:<porta>` contra um servidor HTTP na mesma porta → 200.
- **Recomendação:** configurar `PUBLIC_ORIGIN` (ou confiar em `X-Forwarded-Host`/`X-Forwarded-Proto` apenas de proxies configurados) e comparar a origem completa (esquema + host + porta).

### OPEN-04 — Rate limit atrás de proxy/NAT e antes da autenticação
- **Comportamento:** a chave é `req.socket.remoteAddress + ':' + path`. Atrás do proxy recomendado, toda a turma partilha o mesmo balde (30/min em `/api/join` e `/api/control`, 180/min em `/api/answer`). Além disso `limit()` corre antes da autenticação: 30 pedidos não autenticados a `/api/control` esgotam o balde desse IP e um professor válido recebe 429.
- **Evidência observada:** 30 pedidos `POST /api/control` sem token seguidos de um pedido válido do professor a partir do mesmo IP → o pedido válido recebeu 429.
- **Recomendação:** distinguir limites pré-autenticação (por IP/proxy confiável) de limites autenticados (por token/jogador/sessão); documentar e testar a configuração de proxy.

### OPEN-05 — Sessões/demo sem TTL/limite e persistência síncrona total
- **Comportamento:** `/api/create` e `/api/demo` são públicos e não existe TTL, limite global ou remoção de sessões; cada POST bem-sucedido reescreve e renomeia o `state.json` completo de forma síncrona. Um cliente pode criar até 60 sessões/min (30 por cada rota) e o custo de cada escrita cresce com o histórico acumulado.
- **Recomendação:** definir retenção/limpeza de sessões terminadas/demo e limite por IP; ponderar persistência incremental/periódica e um tamanho máximo de ficheiro.

### OPEN-06 — SSE sem limite de ligações nem backpressure
- **Comportamento:** qualquer token válido pode abrir ligações `/api/events` sem limite; cada uma cria uma entrada em `streams` e um intervalo de heartbeat. `emit()` ignora o valor de retorno de `res.write()`, pelo que um cliente que não lê pode acumular dados em memória. O soak de 14,5 min com rotação normal de SSE não mostrou fuga de descritores nem crescimento de RSS, mas não cobre abuso deliberado.
- **Recomendação:** limitar ligações por token/IP e no total (429), monitorizar backpressure e terminar clientes lentos acima de um limiar.

### OPEN-07 — Autenticação O(n)
- **Comportamento:** `auth()` percorre todas as sessões, equipas e jogadores por pedido; `emit()` volta a autenticar cada stream e `state()` autentica outra vez. Um token de 64 caracteres inválido em `GET /api/state` (sem rate limit) percorre tudo. Com OPEN-05 o custo cresce com o número de sessões.
- **Recomendação:** manter um `Map<token, {s, role, t?, p?}>` reconstruído/atualizado com as sessões.

### OPEN-08 — Cópia antiga no ZIP online
- **Comportamento:** `Cyber-Archipelago-Online.zip` contém um projecto separado (`cyber-archipelago-online/`) cujo `server/web-api.js` e `server/index.js` mantêm os problemas corrigidos no Completo (Origin/URL/percent-encoding → 500, corpo `null`/não-objeto → 500, UTF-8 dividido em chunks corrompido, `mutationLimits` sem poda, launchers a anunciar 3000). O ZIP não foi alterado nesta ronda (artefacto binário duplicado).
- **Recomendação:** regenerar o ZIP a partir das fontes corrigidas ou removê-lo do repositório para evitar distribuir uma cópia vulnerável.

### OPEN-09 — Protótipo legado Supabase
- **Comportamento:** `cyber-archipelago/README.md` declara explicitamente que autenticação, entrada em equipas, dashboard multi-equipa e ligação UI-backend estão por implementar. A análise estática do SQL encontrou RLS ativa em todas as tabelas, `answer_keys` revogado e RPC `security definer` com validação de membro/bloqueio de equipa, mas faltam políticas de escrita/gestão para organizadores; não foi executado dinamicamente (sem Supabase nem `node_modules`).
- **Recomendação:** manter como protótipo claramente marcado ou completar autenticação/RLS/testes antes de qualquer utilização competitiva.

### OPEN-10 — Lacunas de validação
- **3D:** a cena A-Frame 1.6.0 foi carregada em Chromium headless com WebGL por software (SwiftShader) e CDN acessível; os atributos de geometria corrigidos em `BH-FE-005` foram verificados no DOM/componente. A aparência visual completa, o marcador Hiro/AR.js, a câmara e o WebXR exigem dispositivo/HTTPS reais e não foram validados.
- **Windows:** `iniciar-windows.bat` foi alterado apenas por inspeção estática; não foi executado em Windows.
- **Testes de interface:** os testes em `tests/ui.test.js` são ignorados automaticamente quando não existe Chromium (ou quando não há `WebSocket`/cliente compatível; foi incluído um cliente CDP mínimo para Node 20).
