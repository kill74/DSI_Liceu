const $ = (selector) => document.querySelector(selector);
const root = $('#app');

let token = sessionStorage.getItem('access');
let state = null;
let stream = null;
let activeIsland = null;
let pending = false;
let sceneMode = 'map';
let feedback = '';
let lastQuestion = null;
let mode = 'home';
let clock = null;
let demoHost = sessionStorage.getItem('demoHost');

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const pct = (value) => value === null || value === undefined ? '—' : Math.round(value) + '%';
const time = (value) => value === null || !Number.isFinite(value) ? '—' : Math.floor(value / 60).toString().padStart(2, '0') + ':' + Math.floor(value % 60).toString().padStart(2, '0');
const elapsed = (session) => session.startedAt ? Math.max(0, ((session.finishedAt || Date.now()) - session.startedAt) / 1000) : 0;

function openDialog(dialog) {
  if (!dialog.open) {
    dialog._returnFocus = document.activeElement;
    dialog.showModal();
  }
}
function restoreDialogFocus(dialog) {
  const target = dialog._returnFocus;
  dialog._returnFocus = null;
  if (target && document.contains(target)) { target.focus({ preventScroll: true }); return; }
  // playerUpdate() recria os botões das ilhas; volta para o controlo da mesma ilha.
  const islandId = target?.dataset?.island;
  const fallback = islandId ? document.querySelector('[data-island="' + islandId + '"]') : null;
  fallback?.focus({ preventScroll: true });
}
function focusInDialog(dialog) {
  if (!dialog.open) return;
  const el = dialog.querySelector('#challenge-title') || dialog.querySelector('h2') || dialog.querySelector('button, input');
  if (!el) return;
  if (el.tagName === 'H2') el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

const idleContent = new WeakMap();
let toastTimer = null;

function setButtonBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    if (!idleContent.has(button)) idleContent.set(button, button.innerHTML);
    button.textContent = busyLabel;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  } else {
    if (idleContent.has(button)) {
      button.innerHTML = idleContent.get(button);
      idleContent.delete(button);
    }
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

function hideToast() {
  const toast = $('#toast');
  if (toast) toast.classList.remove('visible');
}

function notify(message, kind = 'info') {
  const toast = $('#toast');
  if (!toast) return;
  clearTimeout(toastTimer);
  const icon = kind === 'error' ? '!' : kind === 'success' ? '✓' : 'i';
  toast.classList.remove('info', 'success', 'error');
  toast.classList.add('visible', kind);
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  toast.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
  toast.innerHTML = '<span class="toast-icon" aria-hidden="true">' + icon + '</span><span class="toast-message">' + esc(message) + '</span><button type="button" class="toast-dismiss" aria-label="Fechar notificação">✕</button>';
  toast.querySelector('.toast-dismiss').onclick = hideToast;
  toastTimer = setTimeout(hideToast, kind === 'error' ? 6000 : 4500);
}

async function api(path, data, auth = token) {
  let res;
  try {
    res = await fetch('/api/' + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers: {
        ...(auth ? { Authorization: 'Bearer ' + auth } : {}),
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  } catch {
    throw Error('Sem ligação ao servidor. Verifica a ligação e tenta novamente.');
  }
  let result = null;
  try { result = await res.json(); } catch { /* resposta sem JSON */ }
  if (!res.ok) throw Error(result?.error || 'Erro na ligação');
  return result;
}

async function task(fn, errorEl = null) {
  if (errorEl) {
    errorEl.hidden = true;
    errorEl.textContent = '';
  }
  try {
    await fn();
  } catch (error) {
    const message = error?.message || 'Não foi possível concluir a ação.';
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = message;
    } else {
      notify(message, 'error');
    }
  }
}

function setConnection(label, status) {
  const indicator = $('#connection');
  if (!indicator) return;
  indicator.textContent = label;
  indicator.dataset.state = status;
}

function setHeader() {
  const controls = $('#header-controls');
  if (!state) {
    controls.innerHTML = '';
    return;
  }
  controls.innerHTML = '<span class="connection" id="connection" data-state="connecting" role="status">Ligação</span><button class="ghost small" id="logout" type="button">Sair</button>';
  $('#logout').onclick = () => {
    stream?.abort();
    token = null;
    state = null;
    sessionStorage.removeItem('access');
    sessionStorage.removeItem('demoHost');
    demoHost = null;
    home();
  };
}

function home() {
  clearInterval(clock);
  clock = null;
  mode = 'home';
  sceneMode = 'map';
  activeIsland = null;
  root.setAttribute('aria-busy', 'false');
  setHeader();
  root.innerHTML = `
  <div class="home-grid">
    <section class="hero-copy" aria-labelledby="hero-title">
      <p class="eyebrow">Jogo educativo de cibersegurança</p>
      <h1 id="hero-title">O mundo digital<br>é teu para <em>proteger.</em></h1>
      <p class="lead">Explora um arquipélago de onze ilhas, responde a desafios em equipa e conquista insígnias em realidade aumentada.</p>
      <div class="actions">
        <button id="demo" class="primary" type="button">Experimentar agora <span aria-hidden="true">↗</span></button>
        <button id="organize" class="secondary" type="button">Sou professor</button>
      </div>
      <div class="facts" aria-label="Conteúdo do jogo">
        <div class="fact"><strong>11</strong><span>ilhas</span></div>
        <div class="fact"><strong>33</strong><span>desafios</span></div>
        <div class="fact"><strong>11</strong><span>badges</span></div>
      </div>
    </section>
    <div class="hero-art">
      <figure class="chart-frame">
        <div class="chart-caption"><span>Arquipélago</span><span>11 ilhas · 33 desafios</span></div>
        <img src="/archipelago.png" alt="Arquipélago de onze ilhas de cibersegurança em estilo low-poly">
      </figure>
    </div>
    <section class="join" aria-labelledby="join-title">
      <div class="join-intro">
        <p class="eyebrow">Multijogador</p>
        <h2 id="join-title">Entra na tua sessão</h2>
        <p class="muted">O professor fornece o código de seis caracteres. Entra com o nome da tua equipa e o teu nome.</p>
      </div>
      <form id="join-form">
        <div class="field">
          <label for="code">Código da sessão</label>
          <input id="code" name="code" placeholder="ABC123" maxlength="6" required autocapitalize="characters" autocomplete="off" spellcheck="false" aria-describedby="code-hint lobby-status">
          <p class="field-hint" id="code-hint">Seis caracteres, sem espaços.</p>
        </div>
        <p id="lobby-status" class="lobby-status" role="status" aria-live="polite"></p>
        <div class="field">
          <label for="team-input">Nome da equipa</label>
          <input name="team" id="team-input" list="teams-list" maxlength="30" required placeholder="Digital Guardians">
          <datalist id="teams-list"></datalist>
        </div>
        <div class="field">
          <label for="nickname-input">O teu nome</label>
          <input name="nickname" id="nickname-input" maxlength="25" required placeholder="Explorador">
        </div>
        <p id="join-error" class="form-error" role="alert" hidden></p>
        <button class="primary" type="submit">Entrar na equipa</button>
      </form>
      <p class="join-note">Cada ilha vale 100 pontos. As conquistas da equipa são partilhadas em tempo real.</p>
    </section>
  </div>
  <footer>Cyber Archipelago · Aprender, colaborar, conquistar.</footer>`;

  $('#demo').onclick = () => task(async () => {
    const button = $('#demo');
    setButtonBusy(button, true, 'A preparar…');
    try {
      const result = await api('demo', {}, null);
      demoHost = result.hostToken;
      sessionStorage.setItem('demoHost', demoHost);
      await login(result.token);
    } finally {
      setButtonBusy(button, false);
    }
  });
  $('#organize').onclick = hostForm;

  $('#code').oninput = () => {
    const code = $('#code');
    const status = $('#lobby-status');
    code.value = code.value.toUpperCase();
    status.textContent = '';
    delete status.dataset.state;
    $('#teams-list').innerHTML = '';
    if (code.value.length < 6) return;
    const requested = code.value;
    api('lobby?code=' + encodeURIComponent(requested), undefined, null).then((result) => {
      if (code.value !== requested) return;
      $('#teams-list').innerHTML = result.teams.map((team) => '<option value="' + esc(team.name) + '"></option>').join('');
      status.textContent = result.name + ' · ' + result.teams.length + (result.teams.length === 1 ? ' equipa' : ' equipas');
    }).catch((error) => {
      if (code.value !== requested) return;
      status.dataset.state = 'error';
      status.textContent = error?.message || 'Não foi possível verificar o código.';
    });
  };

  const queryCode = new URLSearchParams(location.search).get('code');
  if (queryCode) {
    $('#code').value = queryCode.slice(0, 6);
    $('#code').dispatchEvent(new Event('input'));
  }

  $('#join-form').onsubmit = (event) => {
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector('button[type="submit"]');
    const fields = Object.fromEntries(new FormData(form));
    task(async () => {
      setButtonBusy(submit, true, 'A entrar…');
      try {
        await login((await api('join', fields, null)).token);
      } finally {
        setButtonBusy(submit, false);
      }
    }, $('#join-error'));
  };
}

function hostForm() {
  root.setAttribute('aria-busy', 'false');
  root.innerHTML = `
  <section class="single" aria-labelledby="create-title">
    <button class="ghost back-link" id="back" type="button">← Voltar</button>
    <p class="eyebrow">Organizador</p>
    <h1 id="create-title">Cria uma sessão</h1>
    <p class="muted">Partilha o código da sessão com os alunos e acompanha o progresso em tempo real.</p>
    <form id="create-form">
      <div class="field">
        <label for="session-name-input">Nome da sessão</label>
        <input id="session-name-input" name="name" required maxlength="45" placeholder="Aula de Segurança Digital" aria-describedby="name-hint">
        <p class="field-hint" id="name-hint">Visível para os alunos no ecrã de entrada.</p>
      </div>
      <p id="create-error" class="form-error" role="alert" hidden></p>
      <button type="submit" class="primary">Criar sessão</button>
    </form>
  </section>`;
  $('#back').onclick = home;
  $('#create-form').onsubmit = (event) => {
    event.preventDefault();
    const submit = event.target.querySelector('button[type="submit"]');
    const fields = Object.fromEntries(new FormData(event.target));
    task(async () => {
      setButtonBusy(submit, true, 'A criar…');
      try {
        await login((await api('create', fields, null)).token);
      } finally {
        setButtonBusy(submit, false);
      }
    }, $('#create-error'));
  };
}

async function login(nextToken) {
  stream?.abort();
  token = nextToken;
  sessionStorage.setItem('access', token);
  state = await api('state');
  mode = state.role === 'host' ? 'host' : 'player';
  setHeader();
  render();
  connect();
}

async function connect() {
  stream?.abort();
  const controller = new AbortController();
  stream = controller;
  while (!controller.signal.aborted) {
    try {
      const res = await fetch('/api/events', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal });
      if (res.status === 401 || res.status === 403) {
        if (controller.signal.aborted) return;
        token = null;
        state = null;
        sessionStorage.removeItem('access');
        sessionStorage.removeItem('demoHost');
        demoHost = null;
        stream = null;
        home();
        notify('Sessão inválida. Entra novamente.', 'error');
        return;
      }
      if (!res.ok) throw Error('Ligação indisponível');
      setConnection('Em direto', 'live');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (!controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let index;
        while ((index = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, index);
          buf = buf.slice(index + 2);
          if (block.startsWith('data: ')) {
            state = JSON.parse(block.slice(6));
            update();
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return;
    }
    setConnection('A reconectar', 'reconnecting');
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

function render() {
  clearInterval(clock);
  root.setAttribute('aria-busy', 'false');
  if (state.role === 'host') {
    hostShell();
    hostUpdate();
  } else {
    playerShell();
    playerUpdate();
  }
  clock = setInterval(() => {
    const el = $('#clock');
    if (el && state) el.textContent = time(state.role === 'player' ? (state.team?.completionSeconds ?? elapsed(state.session)) : elapsed(state.session));
  }, 1000);
}

function update() {
  if (!state) return;
  if (state.role === 'host') hostUpdate();
  else playerUpdate();
}

function hostShell() {
  root.innerHTML = `
  <section class="heading">
    <div class="heading-copy">
      <p class="eyebrow">Painel do professor</p>
      <h1 id="session-name"></h1>
      <p id="session-status" class="status-line" data-status="waiting" role="status"></p>
    </div>
    <div class="actions">
      <button id="control" class="primary" type="button"></button>
      <button id="export" class="secondary" type="button">Exportar CSV</button>
    </div>
  </section>
  <section class="share" aria-label="Partilha da sessão">
    <div class="share-code">
      <p class="label">Código da sala</p>
      <strong id="room-code"></strong>
    </div>
    <div class="share-copy">
      <p>Partilha o código ou a ligação com os alunos.</p>
      <button class="secondary" id="copy" type="button">Copiar ligação</button>
    </div>
  </section>
  <div id="metrics" class="metrics" aria-label="Resumo da sessão"></div>
  <section class="panel" aria-labelledby="ranking-title">
    <div class="panel-head"><h2 id="ranking-title">Ranking das equipas</h2></div>
    <div id="ranking" class="table-wrap"></div>
  </section>
  <div class="dashboard-grid">
    <section class="panel" aria-labelledby="progress-title">
      <div class="panel-head"><h2 id="progress-title">Progresso por ilha</h2></div>
      <div id="team-progress"></div>
    </section>
    <section class="panel" aria-labelledby="topics-title">
      <div class="panel-head"><h2 id="topics-title">Taxa de acerto por tema</h2></div>
      <div id="topics"></div>
    </section>
  </div>
  <dialog id="finish-confirm" class="confirm-dialog" aria-labelledby="finish-title" aria-describedby="finish-desc">
    <div class="confirm-body">
      <p class="eyebrow">Terminar sessão</p>
      <h2 id="finish-title">Terminar a sessão agora?</h2>
      <p id="finish-desc" class="muted">Os alunos deixam de poder responder. O ranking e os resultados ficam disponíveis para exportação.</p>
      <div class="dialog-actions">
        <button class="secondary" id="cancel-finish" type="button">Continuar sessão</button>
        <button class="danger" id="confirm-finish" type="button">Terminar sessão</button>
      </div>
    </div>
  </dialog>`;

  const dialog = $('#finish-confirm');
  dialog.addEventListener('close', () => restoreDialogFocus(dialog));
  const finishSession = () => task(async () => {
    const button = $('#confirm-finish');
    setButtonBusy(button, true, 'A terminar…');
    try {
      await api('control', { action: 'finish' });
      state = await api('state');
      dialog.close();
    } finally {
      setButtonBusy(button, false);
    }
    hostUpdate();
  });

  $('#control').onclick = () => {
    if (state.session.status === 'active') {
      openDialog(dialog);
      focusInDialog(dialog);
      return;
    }
    task(async () => {
      const button = $('#control');
      const isStarting = state.session.status === 'waiting';
      setButtonBusy(button, true, isStarting ? 'A iniciar…' : 'A terminar…');
      try {
        await api('control', { action: isStarting ? 'start' : 'finish' });
        state = await api('state');
      } finally {
        setButtonBusy(button, false);
      }
      hostUpdate();
    });
  };
  $('#cancel-finish').onclick = () => dialog.close();
  $('#confirm-finish').onclick = () => finishSession();
  $('#copy').onclick = () => task(async () => {
    const link = location.origin + '/?code=' + state.session.code;
    if (navigator.clipboard && isSecureContext) {
      await navigator.clipboard.writeText(link);
      notify('Ligação copiada.', 'success');
    } else {
      prompt('Copia esta ligação:', link);
    }
  });
  $('#export').onclick = exportCsv;
}

function hostUpdate() {
  if (!$('#metrics')) return;
  const session = state.session;
  const teams = state.teams;
  $('#session-name').textContent = session.name;
  const status = $('#session-status');
  status.textContent = ({ waiting: 'A aguardar jogadores', active: 'Sessão em curso', finished: 'Sessão concluída' })[session.status];
  status.dataset.status = session.status;
  $('#room-code').textContent = session.code;

  const control = $('#control');
  control.textContent = ({ waiting: 'Iniciar jogo', active: 'Terminar sessão', finished: 'Sessão terminada' })[session.status];
  control.disabled = session.status === 'finished' || (session.status === 'waiting' && !teams.length);
  control.classList.toggle('danger', session.status === 'active');
  control.classList.toggle('primary', session.status !== 'active');
  if (session.status === 'active') control.setAttribute('aria-haspopup', 'dialog');
  else control.removeAttribute('aria-haspopup');

  $('#metrics').innerHTML = [
    ['Equipas', teams.length],
    ['Jogadores', teams.reduce((total, team) => total + team.players.length, 0)],
    ['Badges', teams.reduce((total, team) => total + team.completed, 0)],
    ['Tempo', '<span id="clock">' + time(elapsed(session)) + '</span>'],
  ].map(([label, value]) => '<div class="metric"><span class="metric-label">' + label + '</span><strong class="metric-value">' + value + '</strong></div>').join('');

  $('#ranking').innerHTML = teams.length
    ? '<table class="ranking-table"><thead><tr><th scope="col">Posição</th><th scope="col">Equipa</th><th scope="col">Ilhas / badges</th><th scope="col">Acerto</th><th scope="col">Tempo final</th><th scope="col">Pontos</th></tr></thead><tbody>'
      + teams.map((team, index) => '<tr>'
        + '<td class="rank-pos"><span class="cell-label">Posição</span>' + String(index + 1).padStart(2, '0') + '</td>'
        + '<td class="rank-team"><span class="cell-label">Equipa</span><strong>' + esc(team.name) + '</strong><small>' + esc(team.players.join(', ')) + '</small></td>'
        + '<td><span class="cell-label">Ilhas / badges</span>' + team.completed + '/11</td>'
        + '<td><span class="cell-label">Acerto</span>' + pct(team.accuracy) + '</td>'
        + '<td><span class="cell-label">Tempo final</span>' + time(team.completionSeconds) + '</td>'
        + '<td class="rank-points"><span class="cell-label">Pontos</span>' + team.points + '</td>'
        + '</tr>').join('')
      + '</tbody></table>'
    : '<div class="empty-state"><strong>Nenhuma equipa entrou ainda.</strong><p>Partilha o código da sala; as equipas aparecem aqui assim que entrarem.</p></div>';

  $('#team-progress').innerHTML = teams.length
    ? teams.map((team) => {
        const done = state.catalogue.filter((island) => team.progress[island.id].completedAt);
        return '<div class="team-line">'
          + '<div class="team-line-head"><strong>' + esc(team.name) + '</strong><span>' + team.completed + ' badges</span></div>'
          + '<div class="island-grid" aria-label="Progresso de ' + esc(team.name) + '">'
          + state.catalogue.map((island) => {
              const progress = team.progress[island.id];
              const mark = progress.completedAt ? 'done' : progress.attempts ? 'working' : '';
              const statusText = progress.completedAt ? 'conquistada' : progress.attempts ? 'em progresso' : 'por explorar';
              return '<span class="island-cell ' + mark + '" title="' + esc(island.name) + ' · ' + statusText + (progress.completedAt ? ' · ' + esc(island.badge) : '') + '"><span aria-hidden="true">' + island.id + '</span><span class="sr-only">' + esc(island.name) + ': ' + statusText + '</span></span>';
            }).join('')
          + '</div>'
          + '<small class="team-badges">' + (done.length ? esc(done.map((island) => island.badge).join(', ')) : 'Nenhum badge conquistado') + '</small>'
          + '</div>';
      }).join('')
    : '<div class="empty-state"><p>Os resultados aparecem aqui quando as equipas começarem a responder.</p></div>';

  $('#topics').innerHTML = state.catalogue.map((island) => {
    const topic = state.topics.find((item) => item.id === island.id);
    const hasAccuracy = topic.accuracy !== null && topic.accuracy !== undefined;
    const value = hasAccuracy ? Math.max(0, Math.min(100, Math.round(topic.accuracy))) : 0;
    const label = hasAccuracy ? pct(topic.accuracy) : '—';
    return '<div class="topic' + (hasAccuracy ? '' : ' is-empty') + '">'
      + '<div class="topic-head"><span>' + esc(island.name) + '</span><strong>' + label + '</strong></div>'
      + '<div class="bar" role="progressbar" aria-label="' + esc(island.name) + ': taxa de acerto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '" aria-valuetext="' + (hasAccuracy ? label : 'Sem respostas') + '"><i style="width:' + value + '%"></i></div>'
      + '</div>';
  }).join('');
}

function exportCsv() {
  const quote = (value) => '"' + String(value ?? '').replace(/^([=+@-])/, "'$1").replaceAll('"', '""') + '"';
  const lines = [
    ['Equipa', 'Jogadores', 'Ilhas', 'Pontos', 'Taxa de acerto (%)', 'Tempo final (s)', 'Badges'],
    ...state.teams.map((team) => [team.name, team.players.join(', '), team.completed, team.points, team.accuracy?.toFixed(2), team.completionSeconds, state.catalogue.filter((island) => team.progress[island.id].completedAt).map((island) => island.badge).join(', ')]),
  ];
  const blob = new Blob(['\ufeff' + lines.map((line) => line.map(quote).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'resultados-' + state.session.code + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function playerShell() {
  root.innerHTML = `
  <section class="heading player-heading">
    <div class="heading-copy">
      <p class="eyebrow" id="player-session"></p>
      <h1 id="team-name"></h1>
      <p id="player-status" class="status-line" role="status"></p>
    </div>
    <div class="score-pill" aria-label="Pontuação da equipa">
      <strong id="points">0</strong>
      <span>pontos</span>
    </div>
  </section>
  <div class="metrics compact" aria-label="Progresso da equipa">
    <div class="metric"><span class="metric-label">Ilhas</span><strong class="metric-value" id="completed"></strong></div>
    <div class="metric"><span class="metric-label">Taxa de acerto</span><strong class="metric-value" id="accuracy"></strong></div>
    <div class="metric"><span class="metric-label">Tempo</span><strong class="metric-value" id="clock"></strong></div>
  </div>
  <div class="player-grid">
    <section class="panel map-card" aria-labelledby="map-title">
      <div class="section-top">
        <div>
          <h2 id="map-title">Arquipélago</h2>
          <p class="muted">Escolhe uma ilha para iniciar um desafio.</p>
        </div>
        <div class="mode-switch" role="group" aria-label="Modo de visualização">
          <button type="button" data-mode="map" class="active" aria-pressed="true">Mapa</button>
          <button type="button" data-mode="3d" aria-pressed="false">3D</button>
          <button type="button" data-mode="marker" aria-pressed="false">AR</button>
          <button type="button" data-mode="webxr" aria-pressed="false">WebXR</button>
        </div>
      </div>
      <div id="map-view">
        <img src="/archipelago.png" alt="" aria-hidden="true">
        <div id="map-pins"></div>
      </div>
      <div class="map-legend" id="map-legend" aria-label="Legenda do mapa">
        <span><i class="legend-dot" aria-hidden="true"></i>Por explorar</span>
        <span><i class="legend-dot conquered" aria-hidden="true"></i>Conquistada</span>
      </div>
      <div id="scene-view" hidden></div>
      <p id="scene-help" class="scene-help muted" hidden></p>
    </section>
    <section class="panel" aria-labelledby="islands-title">
      <div class="section-top">
        <div>
          <h2 id="islands-title">Explorar ilhas</h2>
          <p class="muted">Cada ilha tem 3 desafios.</p>
        </div>
      </div>
      <div id="island-list"></div>
    </section>
  </div>
  <section class="panel" aria-labelledby="badges-title">
    <div class="section-top">
      <div>
        <h2 id="badges-title">Coleção de badges</h2>
        <p class="muted">Conquista as 11 ilhas para completar o arquipélago.</p>
      </div>
      <span id="badge-count" class="count-label"></span>
    </div>
    <div class="badges" id="badges"></div>
  </section>
  <section class="panel" aria-labelledby="ranking-player-title">
    <div class="panel-head"><h2 id="ranking-player-title">Ranking</h2></div>
    <ol id="player-ranking" class="rank-list"></ol>
  </section>
  <dialog id="challenge" class="challenge-dialog" aria-labelledby="challenge-title">
    <div id="challenge-body"></div>
  </dialog>`;
  document.querySelectorAll('[data-mode]').forEach((button) => {
    button.onclick = () => setScene(button.dataset.mode);
  });
  $('#challenge').addEventListener('close', () => {
    activeIsland = null;
    lastQuestion = null;
    feedback = '';
    restoreDialogFocus($('#challenge'));
  });
}

function setScene(value) {
  sceneMode = value;
  const view = $('#scene-view');
  const mapView = $('#map-view');
  const legend = $('#map-legend');
  const help = $('#scene-help');
  mapView.hidden = value !== 'map';
  legend.hidden = value !== 'map';
  view.hidden = value === 'map';
  document.querySelectorAll('[data-mode]').forEach((button) => {
    const active = button.dataset.mode === value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (value === 'map') {
    view.replaceChildren();
    help.textContent = '';
    help.hidden = true;
    return;
  }
  const sceneTitle = { '3d': 'Mapa 3D do arquipélago', marker: 'Mapa em realidade aumentada', webxr: 'Mapa em WebXR' }[value] || 'Mapa interativo';
  view.innerHTML = '<iframe title="' + sceneTitle + '" allow="camera; xr-spatial-tracking; fullscreen" src="/scene.html?mode=' + value + '"></iframe>';
  help.innerHTML = ({
    marker: 'Imprime o <a href="https://raw.githubusercontent.com/AR-js-org/AR.js/master/data/images/hiro.png" target="_blank" rel="noopener">marcador Hiro</a> e aponta a câmara para ele. Requer HTTPS.',
    webxr: 'Em dispositivos compatíveis, entra em AR e toca na superfície para posicionar o mapa. A lista de ilhas continua disponível.',
    '3d': 'Toca numa ilha ou seleciona a missão na lista.',
  })[value];
  help.hidden = false;
}

function onSceneMessage(event) {
  if (event.origin !== location.origin || event.source !== $('#scene-view iframe')?.contentWindow) return;
  if (event.data?.type === 'select') openIsland(Number(event.data.id));
  if (event.data?.type === 'ready') sendScene();
  if (event.data?.type === 'error') notify(event.data.message, 'error');
}
window.addEventListener('message', onSceneMessage);

function sendScene() {
  const frame = $('#scene-view iframe');
  if (frame && state?.team) frame.contentWindow.postMessage({ type: 'state', catalogue: state.catalogue, progress: state.team.progress }, location.origin);
}

function playerUpdate() {
  if (!$('#island-list')) return;
  const { session, team, catalogue } = state;
  $('#player-session').textContent = session.name + ' · ' + session.code;
  $('#team-name').textContent = team.name;
  const playerStatus = $('#player-status');
  playerStatus.textContent = team.finishedAt
    ? 'Missão concluída! Todas as ilhas conquistadas.'
    : session.status === 'waiting'
      ? 'A aguardar o início da sessão pelo professor.'
      : session.status === 'finished'
        ? 'Sessão terminada.'
        : 'Exploração em curso · ' + state.nickname;
  playerStatus.dataset.status = team.finishedAt ? 'finished' : session.status;
  $('#points').textContent = team.points;
  $('#completed').textContent = team.completed + '/11';
  $('#accuracy').textContent = pct(team.accuracy);
  $('#clock').textContent = time(team.completionSeconds ?? elapsed(session));
  $('#badge-count').textContent = team.completed + '/11 conquistados';

  $('#island-list').innerHTML = catalogue.map((island) => {
    const progress = team.progress[island.id];
    const done = Boolean(progress.completedAt);
    const locked = session.status !== 'active' && !done;
    const inProgress = !done && progress.attempts > 0;
    const stateLabel = done ? 'Conquistada' : locked ? 'Bloqueada' : inProgress ? 'Em curso' : 'Explorar';
    const stateClass = done ? 'done' : locked ? 'locked' : inProgress ? 'working' : '';
    return '<button type="button" class="island-row" data-island="' + island.id + '" ' + (locked ? 'disabled' : '') + '>'
      + '<span class="island-icon" style="--island:' + island.color + '" aria-hidden="true">' + island.icon + '</span>'
      + '<span class="island-copy"><strong>' + esc(island.name) + '</strong><small>' + progress.solved.length + '/' + island.questionCount + ' desafios</small></span>'
      + '<span class="island-state ' + stateClass + '">' + (done ? '<span aria-hidden="true">✓</span> ' : '') + stateLabel + '</span>'
      + '</button>';
  }).join('');

  $('#map-pins').innerHTML = catalogue.map((island, index) => {
    const angle = index * Math.PI * 2 / 11 - Math.PI / 2;
    const progress = team.progress[island.id];
    const done = Boolean(progress.completedAt);
    const locked = session.status !== 'active' && !done;
    const statusText = done ? 'conquistada' : locked ? 'bloqueada' : 'por explorar';
    return '<button type="button" class="pin ' + (done ? 'conquered' : '') + '" title="' + esc(island.name) + ' · ' + statusText + '" aria-label="Ilha ' + island.id + ': ' + esc(island.name) + ' — ' + statusText + '" data-island="' + island.id + '" style="left:' + (50 + 38 * Math.cos(angle)).toFixed(2) + '%;top:' + (50 + 38 * Math.sin(angle)).toFixed(2) + '%" ' + (locked ? 'disabled' : '') + '>'
      + '<span class="pin-num" aria-hidden="true">' + island.id + '</span>'
      + (done ? '<span class="pin-check" aria-hidden="true">✓</span>' : '')
      + '</button>';
  }).join('');

  $('#badges').innerHTML = catalogue.map((island) => {
    const unlocked = Boolean(team.progress[island.id].completedAt);
    return '<button type="button" class="badge-tile ' + (unlocked ? 'unlocked' : 'locked') + '" data-island="' + island.id + '" ' + (unlocked ? '' : 'disabled') + ' aria-label="' + esc(island.badge) + ' — ' + (unlocked ? 'conquistado' : 'bloqueado') + '">'
      + '<span class="medal" style="--medal:' + island.color + '" aria-hidden="true">' + (unlocked ? island.icon : '◇') + '</span>'
      + '<strong>' + esc(island.badge) + '</strong>'
      + '<small>' + (unlocked ? 'Conquistado' : 'Bloqueado') + '</small>'
      + '</button>';
  }).join('');

  $('#player-ranking').innerHTML = state.teams.map((item, index) => {
    const self = item.name === team.name;
    return '<li class="rank-line' + (self ? ' is-self' : '') + '"><span class="rank-name"><span class="rank-number">' + (index + 1) + '.</span>' + esc(item.name) + (self ? '<span class="sr-only"> (a tua equipa)</span>' : '') + '</span><strong>' + item.completed + '/11 · ' + item.points + ' pts</strong></li>';
  }).join('');

  document.querySelectorAll('[data-island]').forEach((button) => {
    button.onclick = () => openIsland(Number(button.dataset.island));
  });
  sendScene();
  if (activeIsland && team.progress[activeIsland]?.completedAt && lastQuestion && !pending) showCompleted(activeIsland);
}

async function openIsland(id) {
  if (!state || state.role !== 'player') return;
  const island = state.catalogue.find((item) => item.id === id);
  if (!island) return;
  if (state.team.progress[id].completedAt) {
    activeIsland = id;
    showCompleted(id);
    return;
  }
  if (state.session.status !== 'active') {
    notify('A sessão não está ativa.', 'info');
    return;
  }
  activeIsland = id;
  feedback = '';
  lastQuestion = null;
  await nextQuestion(id);
}

async function nextQuestion(id) {
  feedback = '';
  const dialog = $('#challenge');
  const body = $('#challenge-body');
  body.innerHTML = '<div class="challenge-loading" role="status"><span class="spinner" aria-hidden="true"></span><h2 id="challenge-title" class="sr-only">A carregar desafio</h2><p>A carregar desafio…</p></div>';
  openDialog(dialog);
  focusInDialog(dialog);
  try {
    const question = await api('question?island=' + id);
    if (activeIsland !== id) return;
    if (question.completed) {
      showCompleted(id);
      return;
    }
    lastQuestion = question;
    renderQuestion();
  } catch (error) {
    body.innerHTML = '<div class="challenge-error" role="alert"><p class="eyebrow">Não foi possível abrir o desafio</p><h2 id="challenge-title">Tenta novamente</h2><p class="muted">' + esc(error.message) + '</p><button type="button" class="secondary" id="close-q">Fechar</button></div>';
    $('#close-q').onclick = () => dialog.close();
    focusInDialog(dialog);
  }
}

function renderQuestion() {
  const island = state.catalogue.find((item) => item.id === activeIsland);
  const question = lastQuestion;
  const steps = Array.from({ length: question.total }, (_, index) => '<span class="' + (index < question.number - 1 ? 'done' : index === question.number - 1 ? 'current' : '') + '"></span>').join('');
  $('#challenge-body').innerHTML = `
    <div class="challenge-head">
      <div>
        <p class="eyebrow">${esc(island.name)} · ${question.number}/${question.total}</p>
        <div class="question-steps" aria-hidden="true">${steps}</div>
      </div>
      <button type="button" class="ghost icon-button" id="close-q" aria-label="Fechar desafio">✕</button>
    </div>
    <h2 id="challenge-title">${esc(question.text)}</h2>
    <form id="answer-form">
      <fieldset class="options">
        <legend class="sr-only">Escolhe uma resposta</legend>
        ${question.options.map((option, index) => '<label class="option"><input type="radio" name="option" value="' + index + '" required><span>' + esc(option) + '</span></label>').join('')}
      </fieldset>
      <p class="feedback ${feedback ? 'is-visible' : ''}" aria-live="polite">${esc(feedback)}</p>
      <div class="challenge-actions"><button type="submit" class="primary">Validar resposta</button></div>
    </form>`;
  $('#close-q').onclick = () => $('#challenge').close();
  focusInDialog($('#challenge'));
  $('#answer-form').onsubmit = (event) => {
    event.preventDefault();
    if (pending) return;
    const option = Number(new FormData(event.target).get('option'));
    const attempt = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
    pending = true;
    const submit = event.target.querySelector('button[type="submit"]');
    setButtonBusy(submit, true, 'A validar…');
    const id = activeIsland;
    task(async () => {
      try {
        const result = await api('answer', { questionId: question.id, option, attemptId: attempt });
        state = await api('state');
        playerUpdate();
        if (activeIsland !== id) return;
        if (result.completed) {
          showCompleted(id);
          return;
        }
        if (result.stale) {
          await nextQuestion(id);
          return;
        }
        if (result.correct) {
          $('#challenge-body').innerHTML = '<div class="challenge-result"><p class="eyebrow">RESPOSTA CORRETA</p><h2 id="challenge-title">Muito bem!</h2><p>' + esc(result.explanation) + '</p><div class="challenge-actions"><button type="button" id="next-q" class="primary">Próximo desafio</button></div></div>';
          $('#next-q').onclick = () => nextQuestion(id);
          lastQuestion = null;
          focusInDialog($('#challenge'));
        } else {
          feedback = result.explanation;
          renderQuestion();
        }
      } finally {
        pending = false;
        const current = $('#answer-form button[type="submit"]');
        if (current) setButtonBusy(current, false);
      }
    });
  };
}

function showCompleted(id) {
  const island = state.catalogue.find((item) => item.id === id);
  lastQuestion = null;
  const dialog = $('#challenge');
  $('#challenge-body').innerHTML = `
    <div class="reward">
      <div class="medal big" style="--medal:${island.color}" aria-hidden="true">${island.icon}</div>
      <p class="eyebrow">ILHA CONQUISTADA · +100 PONTOS</p>
      <h2 id="challenge-title">${esc(island.badge)}</h2>
      <p class="muted">${esc(island.name)} concluída pela equipa.</p>
      <div class="reward-actions">
        <button type="button" id="badge3d" class="secondary">Ver insígnia em 3D</button>
        <button type="button" id="close-q" class="primary">Continuar exploração</button>
      </div>
      <div id="badge-model" hidden></div>
    </div>`;
  openDialog(dialog);
  focusInDialog(dialog);
  $('#close-q').onclick = () => dialog.close();
  $('#badge3d').onclick = () => {
    const area = $('#badge-model');
    area.hidden = false;
    area.innerHTML = '<iframe title="Insígnia 3D" src="/scene.html?mode=badge&id=' + id + '&color=' + encodeURIComponent(island.color) + '"></iframe>';
    $('#badge3d').disabled = true;
  };
}

if (token) {
  login(token).catch(() => {
    sessionStorage.removeItem('access');
    token = null;
    home();
  });
} else {
  home();
}
