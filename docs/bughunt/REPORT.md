# Relatório de Bug Hunt — DSI_Liceu (Cyber Archipelago)

- **Data:** 2026-12-16
- **Base:** `main` @ `f6eed48` («segunda versao»)
- **Branch de trabalho:** `bughunt/20261216`
- **Modo de entrega:** `pr_merge`
- **Aplicação principal:** `Cyber-Archipelago-Completo/cyber-archipelago-completo/` (Node.js ≥ 20, zero dependências npm, HTTP/HTTPS + SSE + persistência JSON)
- **Ambiente de ensaio:** Linux, Node.js `v26.15.0`; compatibilidade verificada também com Node.js `20.20.2`; Chromium `159.0.8154.58` headless (CDP); Docker indisponível (socket sem permissão), pelo que o sandbox foi um processo Node local isolado com porta e `DATA_FILE` dedicados.

## 1. Resumo executivo

Foram confirmados e corrigidos **15 defeitos**, todos com reprodução determinística antes/depois e teste de regressão associado:

- **8** no servidor, launchers, documentação e configuração (`BH-ORCH-001` a `BH-ORCH-008`);
- **5** na interface e cena A-Frame (`BH-FE-001` a `BH-FE-005`);
- **2** na infraestrutura de testes (`BH-CONF-001`, `BH-TEST-001`).

Estado da suíte:

| Momento | Testes | Resultado |
| --- | --- | --- |
| Baseline (`f6eed48`) | 6 | 6/6 pass |
| Final (HEAD) | 17 | 17/17 pass |
| Final em Node.js 20.20.2 | 17 | 17/17 pass |

A cobertura de linhas de `server/content.js` e `server/game.js` manteve-se em **100%** (94,23% de ramos e 97,62% de funções no total). O soak de 14,5 minutos em porto/estado isolados completou **10 440 pedidos com 0 erros**, sem fuga de descritores de ficheiro e com RSS estabilizado após o aquecimento inicial.

Foram ainda registados **10 itens em aberto** em [`OPEN_ISSUES.md`](OPEN_ISSUES.md) (requerem decisões de arquitetura, implantação ou produto) e **13 hipóteses rejeitadas** em [`REJECTED.md`](REJECTED.md).

## 2. Escopo e método

### 2.1 Escopo

- **Revisão estática** de todo o repositório: servidor, lógica de jogo, conteúdo, frontend, testes, documentação, launchers, `.gitignore`, protótipo legado `cyber-archipelago/` (Vite/Supabase) e conteúdo do `Cyber-Archipelago-Online.zip` (cópia antiga/autónoma do projecto).
- **Caça dinâmica** na aplicação principal, em sandbox local: matriz de autenticação/papéis, validação de entradas, fuzz de corpos e parâmetros, path traversal, cabeçalhos, streaming SSE, persistência/recarregamento, fluxo de jogo completo, interface em Chromium headless e cena A-Frame 1.6.0 real.
- **Fora de escopo:** alteração do ZIP binário, do protótipo legado ou dos PDFs; validação em hardware de câmara/AR/WebXR; execução em Windows; instalação de `node_modules` no protótipo Supabase.

### 2.2 Método e critérios de evidência

1. Perfil do projeto e baseline (`npm test`: 6/6, cobertura registada).
2. Caça paralela (máx. 3 agentes): revisão estática de servidor/jogo/segurança e de frontend/testes/documentação, mais exploração dinâmica no sandbox.
3. Triagem com três níveis: `CONFIRMED` (reprodução determinística), `LIKELY` (só corrigido se trivial e testável) e rejeitado.
4. Para cada `CONFIRMED`, repro mínimo executado contra o snapshot baseline `f6eed48` (falha) e contra o código corrigido (passa), seguido de correção e teste de regressão no repositório.
5. Revisão adversarial das correções (incluindo limites de tamanho, origens duplicadas/malformadas, UTF-8 dividido, rotas desconhecidas e travessia de caminhos).
6. Verificação final: suíte completa, Node 20, cobertura, repros 3×, UI smoke, soak 14,5 min e inspeção do diff.

### 2.3 Sandbox

- Servidor principal: `127.0.0.1:39123`, `DATA_FILE` dentro de `bughunt/sandbox/` (ignorado por git), logs em `bughunt/logs/`.
- Soak: porta `39200` e estado próprio, independente do sandbox de testes.
- Snapshot baseline: `git archive f6eed48` extraído para `/tmp/opencode/baseline`.
- Scripts, repros e evidências detalhadas ficaram no diretório local ignorado `bughunt/` (conforme a política de não versionar scratch); os testes de regressão definitivos estão commitados em `Cyber-Archipelago-Completo/cyber-archipelago-completo/tests/`.

## 3. Números reais

### 3.1 Testes e cobertura

- **Baseline:** `npm test` → 6/6 pass (≈0,85 s).
- **Final:** `npm test` → 17/17 pass (≈10,3 s), repartidos em:
  - 5 testes de lógica (`tests/game.test.js`);
  - 1 teste de integração HTTP/SSE (`tests/http.test.js`);
  - 6 testes de regressão (`tests/regression.test.js`);
  - 5 testes de interface/geometria (`tests/ui.test.js`; 4 abrem Chromium headless e 1 valida estaticamente os atributos A-Frame).
- **Node 20.20.2:** 17/17 pass (≈22,4 s), incluindo um cliente WebSocket mínimo para CDP por o Node 20 não ter `WebSocket` global.
- **Cobertura (`server/content.js`, `server/game.js`):** 100% linhas / 94,23% ramos / 97,62% funções — igual ao baseline (sem regressão).

### 3.2 Reprodutores e verificações adversariais

- **5 repros determinísticos (`BH-ORCH-001..005`):** todos falham no baseline e passam no código corrigido. `BH-ORCH-001..004` passaram 3/3 rondas em sandbox limpo; `BH-ORCH-005` passou com 100 000 rotas desconhecidas (resposta 404 para corpo de 17 KB; crescimento de RSS de +13,5 MB de aquecimento, contra +48,2 MB no baseline).
- **Repro UI baseline (`f6eed48`):**
  - listeners `message` após login/logout/relogin: `1 → 2`;
  - feedback de resposta errada visível na pergunta seguinte: `"Resposta incorreta. Analisa as opções e tenta novamente."`;
  - cronómetro de equipa concluída: `"00:00" → "00:02"` após 2,3 s;
  - token expirado/reinício do servidor: mantém o ecrã de jogador e `"● A reconectar"` em ciclo.
- **Repro A-Frame baseline (A-Frame 1.6.0 em Chromium headless):** `a-cone` com `radius-bottom=0.24`/`radius-top=0.08` ficava com o componente `geometry` nos valores por omissão `radiusBottom=1`/`radiusTop=0.01`; `a-torus` ignorava `radius-tubular`. Após correção: cone `0.24/0.08`, `a-cone` de árvore `0.16/0`, torus `radius=0.12`/`radiusTubular=0.03`.
- **Verificação adversarial:** `ADVERSARIAL PASS` — corpos `null`/primitivos/arrays/malformados → 400; fronteira exata 16 000 bytes aceite e 16 001 → 413; origens malformadas/opacas/duplicadas → 403/400; URLs/percent-encoding malformados sem 5xx; travessia de caminhos bloqueada; UTF-8 (emoji de 4 bytes, acento de 2 bytes) dividido entre chunks preservado; rotas POST desconhecidas → 404 sem leitura do corpo.
- **Fuzz de corpus:** 0 respostas 5xx em 5 endpoints POST × 21 corpos, cabeçalhos de autenticação variados e 13 variantes de `island`.
- **UI smoke:** fluxo completo landing → demo → resposta errada → resposta correta → próxima pergunta → ilha conquistada → insígnia, 0 exceções/erros de consola.

### 3.3 Soak (D5)

Execução de 2026-12-16 15:18:01 a 15:32:32 (14,5 min), porta `39200`, 4 sessões × 3 jogadores, ligações SSE persistentes + rotação periódica, 2 mutações de resposta/s e 8 leituras/s:

| Métrica | Valor |
| --- | --- |
| Pedidos totais | 10 440 |
| Erros | 0 |
| RSS inicial → final | 76 208 kB → 88 612 kB (pico 89 292 kB ao minuto 14; estável em ~88–89 MB desde o minuto 7) |
| Descritores de ficheiro | 37–38 durante toda a execução |
| Latência média por iteração | 0,7–0,9 ms em regime (1,1 ms ao minuto 2) |
| Latência por lote (p50 / p95) | 0,9 ms / 2,5 ms |

O crescimento inicial de RSS (~+8–10 MB) ocorre até ao minuto 7 e depois estabiliza; não houve crescimento contínuo nem fuga de descritores. Isto não constitui prova contra abuso deliberado de SSE/sessões (ver `OPEN-06`).

## 4. Defeitos confirmados e corrigidos

| ID | Sev. | Área | Defeito | Correção | Commit |
| --- | --- | --- | --- | --- | --- |
| BH-ORCH-001 | S2 | API | Corpo JSON `null`/não-objeto causava 500 em todas as rotas POST | Validar objeto simples em `body()` → 400 | `ed20ce3` |
| BH-ORCH-002 | S2 | Segurança | `Origin` inválido/opaco (`null`, `not a url`, `http://[`) causava 500 | `try/catch` no parsing → 403 sem bypass | `db5e7f7` |
| BH-ORCH-003 | S2 | API | Alvo HTTP malformado (`//[`) ou percent-encoding inválido (`/%E0%A4%A`) causava 500 | Parsing/conversão protegidos → 400 | `0d7fd06` |
| BH-ORCH-004 | S2 | Dados | UTF-8 dividido entre chunks HTTP era substituído por U+FFFD (ex.: `João` → `Jo��o`) | Acumular `Buffer`, validar tamanho em bytes e descodificar uma vez | `6bdf546` |
| BH-ORCH-005 | S1 | Recursos | Rotas POST desconhecidas alimentavam `Map` de rate-limit sem poda; corpo lido antes do 404; +48 MB RSS com 100k paths | Validar rota antes de rate-limit/corpo; podar entradas expiradas | `4f0fa84` |
| BH-ORCH-006 | S3 | Scripts | Launcher POSIX sem bit executável; launchers anunciavam `localhost:3000` mesmo com outra `PORT` | Modo `100755`; anunciar `${PORT:-3000}` (POSIX) e `%PORT%` (Windows) | `1388706` |
| BH-ORCH-007 | S3 | Docs | `README.md` raiz e `cyber-archipelago/README.md` em UTF-16 LE corrompido com placeholder | Substituídos por Markdown UTF-8 com ligações válidas | `291f093` |
| BH-ORCH-008 | S2 | Config | Sem `.gitignore`: `data/state.json` (tokens), `node_modules/` e `.env` podiam ser versionados | `.gitignore` para `node_modules/`, `data/`, `.env`, `.env.*`, `!.env.example`, `/bughunt/` | `c47e02b` |
| BH-FE-001 | S3 | UI | Relógio de equipa concluída era sobrescrito pelo intervalo de 1 s e continuava a subir | Usar `completionSeconds` da equipa quando existir | `6ae2d4c` |
| BH-FE-002 | S3 | UI | Mensagem de resposta errada passava para a pergunta seguinte | Limpar `feedback` ao carregar a pergunta seguinte | `0f635b1` |
| BH-FE-003 | S3 | UI | `addEventListener('message', …)` era registado em cada login, acumulando handlers duplicados | Registar uma única vez ao nível do módulo | `03a409d` |
| BH-FE-004 | S3 | UI | SSE 401/403 entrava em ciclo de reconexão com token/estado obsoletos; `home()` não limpava o relógio | Terminar ligação, limpar `sessionStorage`/estado, voltar ao início com aviso; limpar intervalo | `421e5c5` |
| BH-FE-005 | S2 | Cena 3D | Atributos `radiusBottom`/`radiusTop`/`radiusTubular` em camelCase eram ignorados por primitivas A-Frame; cones/torus com dimensões erradas | Usar `'radius-bottom'`, `'radius-top'`, `'radius-tubular'` | `be8b65d` |
| BH-CONF-001 | S2 | Testes | `node --test tests/*.test.js` falhava em Node 20/Windows (cmd.exe não expande globs; Node 20 também não) | Listar explicitamente os ficheiros de teste; limpeza de perfil robusta | `84f2929` |
| BH-TEST-001 | S3 | Testes | Teste SSE descartava o primeiro chunk e descodificava sem `{stream:true}`, podendo falhar por fronteira de chunk/UTF-8 | Buffer de eventos completos, `TextDecoder` em streaming, filtro de comentários | `be74e33` |

Os testes de regressão correspondentes estão em:

- `tests/regression.test.js`: corpos não-objetos em todas as rotas POST (incluindo `/api/demo`), Origin inválido/opaco, alvos HTTP malformados, UTF-8 dividido, rotas desconhecidas (35 paths únicos antes de verificar o 429 de rota conhecida), launcher executável/porta efetiva.
- `tests/ui.test.js`: cronómetro final da equipa, feedback entre perguntas, acumulação de listeners em relogin, sessão expirada via SSE, atributos de geometria A-Frame em kebab-case. Os testes que abrem Chromium são ignorados automaticamente se o binário não existir.

Documentação actualizada para reflectir os 17 testes e o comportamento actual: `README.md`, `docs/TESTES.md` (commits `e8aa484` e `e126f48`).

## 5. Questões abertas

Detalhe completo, reprodução observada e recomendações em [`OPEN_ISSUES.md`](OPEN_ISSUES.md):

- **OPEN-01 (S2):** `DATA_FILE` corrompido impede o arranque sem recuperação nem mensagem amigável.
- **OPEN-02 (S3):** falha de persistência após mutação devolve 500 mas deixa estado fantasma em memória.
- **OPEN-03 (S2):** validação de `Origin`/`Host` atrás de proxy reverso e esquema HTTP/HTTPS não comparado.
- **OPEN-04 (S2):** rate limit por IP+path partilhado atrás de proxy/NAT e consumido antes da autenticação.
- **OPEN-05 (S2):** sessões/demos sem TTL ou limite global; persistência síncrona reescreve todo o JSON em cada POST.
- **OPEN-06 (S2):** SSE sem limite de ligações nem backpressure.
- **OPEN-07 (S3):** autenticação faz varrimento linear de sessões/equipas/jogadores.
- **OPEN-08 (S2):** `Cyber-Archipelago-Online.zip` contém cópia antiga com os defeitos HTTP corrigidos no Completo.
- **OPEN-09 (S3):** protótipo legado Supabase sem autenticação/entrada em equipas/dashboard e write policies completas (documentado no próprio README).
- **OPEN-10 (S3):** lacunas de validação em câmara/AR/WebXR reais e launcher Windows.

## 6. Falsos positivos rejeitados

Registo em [`REJECTED.md`](REJECTED.md), incluindo: bypass de autenticação/papéis, normalização benigna de `island` (`0x1`, espaços), path traversal em estáticos, bypass de `Origin` por userinfo/sufixo/duplicados, ausência de CORS/CSRF por cookies, idempotência de `attemptId` com corpo diferente, respostas fora de ordem (`stale:true`), acções após fim da sessão, `/api/demo` público, XSS em nomes, injecção de fórmulas no CSV e RLS do protótipo legado.

## 7. O que não foi coberto

- **AR.js/câmara/marcador Hiro/WebXR:** a cena A-Frame 1.6.0 foi carregada em Chromium headless com WebGL por software (SwiftShader) e CDN acessível, e os atributos de geometria foram verificados no DOM/componente; a experiência visual completa, permissões de câmara e WebXR exigem dispositivo e HTTPS reais.
- **Windows:** `iniciar-windows.bat` foi alterado por inspecção estática; não foi executado em Windows. A portabilidade de `npm test` foi validada em Node 20.20.2 neste Linux, não em `cmd.exe`.
- **Protótipo legado e ZIP online:** revisão estática apenas (ZIP não alterado; protótipo sem `node_modules`/Supabase). O ZIP continua a distribuir código antigo com os defeitos HTTP corrigidos no Completo (`OPEN-08`).
- **Proxy reverso/TLS:** não foram testados certificados TLS nem proxies reais; as limitações correspondentes estão em `OPEN-03` e `OPEN-04`.
- **Duração/abuso:** o soak durou 14,5 min com carga mista normal, não horas/dias nem ataques deliberados de exaustão de sessões, SSE lento ou memória.
- **Hardware/PDFs/GLBs:** os 11 GLB e URLs CDN foram verificados quanto a existência/ligação; não houve validação visual detalhada dos modelos nem revisão dos manuais PDF.

## 8. Reprodutibilidade

```bash
cd Cyber-Archipelago-Completo/cyber-archipelago-completo
npm test
```

Os testes de interface detectam Chromium em `CHROMIUM` ou caminhos comuns; sem navegador são ignorados (`skip`) e os restantes continuam a correr. Para reproduzir manualmente a aplicação:

```bash
PORT=39123 DATA_FILE=/tmp/cyber-state.json npm start
```

Para os itens em aberto, os passos mínimos observados estão descritos em [`OPEN_ISSUES.md`](OPEN_ISSUES.md).
