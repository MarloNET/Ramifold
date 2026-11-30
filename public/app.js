// Ramifold prototype UI – throwaway code, plain browser JS without build step.
'use strict';

const $ = (sel) => document.querySelector(sel);
const STATUS_LABEL = { open: 'offen', concept: 'Konzept', final: 'festgelegt' };

const state = { planId: null, plan: null, nodeId: null, suggestions: [] };

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

// Reads an NDJSON stream of Claude events; returns the final 'done' event.
async function stream(url, body, onEvent) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (!res.ok) throw new Error((await res.json()).error || res.statusText);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let final = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const ev = JSON.parse(buffer.slice(0, nl));
      buffer = buffer.slice(nl + 1);
      if (ev.type === 'error') throw new Error(ev.message);
      if (ev.type === 'done') final = ev;
      else onEvent(ev);
    }
  }
  if (!final) throw new Error('Keine Antwort erhalten.');
  return final;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Markdown (GitHub flavour: headings, tables, lists, quotes, code) via the vendored marked,
// sanitized with DOMPurify because the text comes from the AI and may contain raw HTML.
const markdownReady = Boolean(window.marked && window.DOMPurify);
if (markdownReady) {
  marked.setOptions({ gfm: true, breaks: true });
  // Links open in a new tab, so a click never leaves the app.
  DOMPurify.addHook('afterSanitizeAttributes', (el) => {
    if (el.tagName === 'A' && el.getAttribute('href')) {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

function renderMarkdown(text) {
  if (!markdownReady) return `<pre class="plain">${escapeHtml(text)}</pre>`;
  return DOMPurify.sanitize(marked.parse(text || ''));
}

// ---------- plans and tree ----------

async function loadPlans(selectId) {
  const data = await call('GET', '/api/plans');
  const select = $('#plan-select');
  select.innerHTML = data.plans.map((p) => `<option value="${p.id}">${escapeHtml(p.title)}</option>`).join('');
  const id = selectId || localStorage.getItem('ramifold.plan') || (data.plans[0] && data.plans[0].id);
  if (id && data.plans.some((p) => p.id === id)) {
    select.value = id;
    await openPlan(id);
  } else {
    $('#empty').hidden = false;
    $('#node').hidden = true;
  }
}

async function openPlan(planId) {
  state.planId = planId;
  localStorage.setItem('ramifold.plan', planId);
  setPlan(await call('GET', `/api/plans/${planId}`));
  const remembered = localStorage.getItem(`ramifold.node.${planId}`);
  await openNode(state.plan.nodes[remembered] ? remembered : state.plan.rootId);
}

function setPlan(plan) {
  state.plan = plan;
  renderTree();
  const nodes = Object.values(plan.nodes);
  const fixed = nodes.filter((n) => n.status === 'final').length;
  const depth = Math.max(...nodes.map((n) => (n.number ? n.number.split('.').length : 0)));
  $('#progress').textContent = `${nodes.length} Knoten · ${fixed} festgelegt · ${depth} Ebenen unter dem Vorhaben`;
}

function renderTree() {
  const { nodes, rootId } = state.plan;
  const item = (id) => {
    const n = nodes[id];
    const dot = `<span class="dot ${n.status}${n.busy ? ' busy' : ''}" title="${STATUS_LABEL[n.status]}"></span>`;
    const kids = n.children.length ? `<ul>${n.children.map(item).join('')}</ul>` : '';
    return `<li><a data-id="${id}" class="${id === state.nodeId ? 'active' : ''}">${dot}<span class="num">${n.number}</span><span>${escapeHtml(n.title)}</span></a>${kids}</li>`;
  };
  $('#tree').innerHTML = `<ul>${item(rootId)}</ul>`;
}

// ---------- node panel ----------

async function openNode(nodeId) {
  state.nodeId = nodeId;
  localStorage.setItem(`ramifold.node.${state.planId}`, nodeId);
  state.suggestions = [];
  $('#suggestions').hidden = true;
  $('#context-view').hidden = true;
  renderTree();
  renderNode(true);
  const { messages } = await call('GET', `/api/plans/${state.planId}/nodes/${nodeId}/chat`);
  if (state.nodeId === nodeId) renderMessages(messages);
}

function currentNode() {
  return state.plan.nodes[state.nodeId];
}

// Editable fields are only filled when a node is opened, so a refresh never drops an unsaved draft.
function renderNode(fillFields = false) {
  const n = currentNode();
  $('#empty').hidden = true;
  $('#node').hidden = false;
  $('#node-number').textContent = n.number;
  if (fillFields) {
    $('#node-title').value = n.title;
    $('#node-mission').value = n.mission;
    $('#result').value = n.result;
    showResult(n.result.trim() ? 'view' : 'edit');
  }
  const status = $('#node-status');
  status.textContent = STATUS_LABEL[n.status];
  status.className = `status ${n.status}`;
  $('#stale-hint').hidden = !n.newChildPlans;
  $('#delete-btn').hidden = !n.parentId;
  $('#up-btn').hidden = $('#down-btn').hidden = !n.parentId;
  $('#reopen-btn').hidden = n.status !== 'final';
  $('#children').innerHTML = n.children
    .map((id) => {
      const c = state.plan.nodes[id];
      return `<li><a data-id="${id}">${c.number} ${escapeHtml(c.title)}</a> <span class="small">(${STATUS_LABEL[c.status]})</span></li>`;
    })
    .join('') || '<li class="small">Noch keine Unterpunkte.</li>';
}

// The result shows rendered Markdown ('view') or the editable text ('edit'); the textarea stays
// the single source, so saving works the same in both modes.
function showResult(mode) {
  const view = $('#result-view');
  const text = $('#result').value;
  if (mode === 'view') {
    view.innerHTML = text.trim() ? renderMarkdown(text) : '<p class="small">Noch kein Ergebnis.</p>';
  }
  view.hidden = mode !== 'view';
  $('#result').hidden = mode === 'view';
  $('#result-view-tab').classList.toggle('active', mode === 'view');
  $('#result-edit-tab').classList.toggle('active', mode !== 'view');
}

// ---------- question cards ----------

const ANSWERS_HEADING = 'Antworten auf deine Fragen:';
const CUSTOM = '__custom';

// mode: 'pending' (clickable), 'answered' (answers given, read-only), 'stale' (never answered).
function questionsHtml(questions, mode, answers) {
  const cards = questions
    .map((q, qi) => {
      const a = answers && answers[qi];
      const type = q.multiSelect ? 'checkbox' : 'radio';
      const name = `q-${qi}`;
      const lock = mode === 'pending' ? '' : ' disabled';
      const options = q.options
        .map((o) => {
          const chosen = a ? a.selected.includes(o.label) : mode === 'pending' && o.recommended;
          return `<label class="opt${o.recommended ? ' recommended' : ''}${a && chosen ? ' chosen' : ''}">
            <input type="${type}" name="${name}" value="${escapeHtml(o.label)}"${chosen ? ' checked' : ''}${lock}>
            <span><span class="opt-label">${escapeHtml(o.label)}</span>${o.recommended ? ' <span class="badge rec">Empfohlen</span>' : ''}
            ${o.description ? `<span class="small opt-desc">${escapeHtml(o.description)}</span>` : ''}</span></label>`;
        })
        .join('');
      const custom = a
        ? (a.custom ? `<div class="opt chosen custom-done"><span class="small">Eigene Antwort:</span> ${escapeHtml(a.custom)}</div>` : '')
        : `<label class="opt custom"><input type="${type}" name="${name}" value="${CUSTOM}"${lock}>
            <span class="custom-wrap"><span class="opt-label">Eigene Antwort</span>
            <textarea class="custom-text" rows="1" placeholder="Deine Antwort …"${lock}></textarea></span></label>`;
      const multi = q.multiSelect ? ' <span class="small">(mehrere möglich)</span>' : '';
      return `<fieldset class="qcard" data-qi="${qi}"><legend>${q.header ? `<span class="chip">${escapeHtml(q.header)}</span> ` : ''}${escapeHtml(q.question)}${multi}</legend>${options}${custom}</fieldset>`;
    })
    .join('');
  const footer = mode === 'pending'
    ? `<div class="row"><button type="button" class="answer-btn">Antworten senden</button>
       <span class="small">Oder unten normal schreiben, um die Fragen erst zu besprechen.</span></div>`
    : mode === 'stale' ? '<div class="small">Nicht beantwortet.</div>' : '';
  return `<div class="questions ${mode}">${cards}${footer}</div>`;
}

// Collects the answers of the open cards; returns {answers} or {error}.
function collectAnswers(container) {
  const answers = [];
  for (const card of container.querySelectorAll('.qcard')) {
    const checked = [...card.querySelectorAll('input:checked')].map((i) => i.value);
    const selected = checked.filter((v) => v !== CUSTOM);
    const custom = checked.includes(CUSTOM) ? card.querySelector('.custom-text').value.trim() : '';
    if (checked.includes(CUSTOM) && !custom) return { error: `Frage ${Number(card.dataset.qi) + 1}: Bitte eigene Antwort eintragen.` };
    if (!selected.length && !custom) return { error: `Frage ${Number(card.dataset.qi) + 1} ist noch nicht beantwortet.` };
    answers.push({ selected, custom });
  }
  return { answers };
}

function answersText(questions, answers) {
  return [ANSWERS_HEADING, ...questions.map((q, i) => {
    const parts = [...answers[i].selected];
    if (answers[i].custom) parts.push(`Eigene Antwort: ${answers[i].custom}`);
    return `${i + 1}. ${q.question} → ${parts.join('; ')}`;
  })].join('\n');
}

function updateAnswerButton(container) {
  const btn = container.querySelector('.answer-btn');
  if (btn) btn.disabled = state.busy || Boolean(collectAnswers(container).error);
}

// ---------- messages ----------

function messageHtml(m, cards = '') {
  const tools = m.tools && m.tools.length
    ? `<div class="tools">${m.tools.map((t) => `🔧 ${escapeHtml(t.name)}${t.detail ? `: ${escapeHtml(t.detail)}` : ''}`).join('<br>')}</div>`
    : '';
  // Answers to question cards: drop the heading line, the rest renders as a list.
  const text = m.answers ? (m.text || '').replace(`${ANSWERS_HEADING}\n`, '') : m.text || '';
  const head = m.answers ? '<div class="small">Antworten auf die Fragen</div>' : '';
  return `<div class="msg ${m.role}">${tools}${head}<div class="md">${renderMarkdown(text)}</div>${cards}</div>`;
}

function renderMessages(messages) {
  const box = $('#messages');
  state.pendingQuestions = null;
  const real = messages.filter((m) => m.role !== 'error');
  const html = messages.map((m) => {
    if (m.role !== 'assistant' || !m.questions) return messageHtml(m);
    const next = real[real.indexOf(m) + 1];
    if (!next) {
      state.pendingQuestions = m.questions;
      return messageHtml(m, questionsHtml(m.questions, 'pending'));
    }
    const answered = next.role === 'user' && next.answers;
    return messageHtml(m, questionsHtml(m.questions, answered ? 'answered' : 'stale', answered ? next.answers : null));
  });
  box.innerHTML = messages.length
    ? html.join('')
    : '<p class="small">Neuer Chat. Die KI kennt Auftrag und Ergebnisse von oben sowie die Geschwister – du musst nichts neu erklären.</p>';
  const open = box.querySelector('.questions.pending');
  if (open) updateAnswerButton(open);
  box.scrollTop = box.scrollHeight;
}

function setBusy(busy) {
  state.busy = busy;
  for (const id of ['#chat-send', '#summarize-btn', '#suggest-btn']) $(id).disabled = busy;
  const open = document.querySelector('.questions.pending');
  if (open) updateAnswerButton(open);
}

async function refreshPlan() {
  setPlan(await call('GET', `/api/plans/${state.planId}`));
  renderNode();
}

async function guarded(fn) {
  try {
    await fn();
  } catch (err) {
    alert(err.message);
  }
}

// ---------- actions ----------

// While streaming, the raw JSON of question cards is hidden; the cards appear once the answer is done.
function liveText(raw) {
  const cut = raw.indexOf('```ramifold-questions');
  return cut < 0 ? raw : `${raw.slice(0, cut).trimEnd()}\n\nFragen werden vorbereitet …`;
}

async function sendChat(event) {
  event.preventDefault();
  const input = $('#chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  await postChat({ message: text }, { role: 'user', text });
}

async function sendAnswers(container) {
  const questions = state.pendingQuestions;
  const { answers, error } = collectAnswers(container);
  if (!questions) return;
  if (error) throw new Error(error);
  container.classList.replace('pending', 'answered');
  for (const el of container.querySelectorAll('input, textarea, button')) el.disabled = true;
  await postChat({ answers }, { role: 'user', text: answersText(questions, answers), answers });
}

async function postChat(body, preview) {
  const nodeId = state.nodeId;
  const box = $('#messages');
  if (box.querySelector('p.small')) box.innerHTML = '';
  box.insertAdjacentHTML('beforeend', messageHtml(preview));
  box.insertAdjacentHTML('beforeend', '<div class="msg assistant live"><div class="tools"></div><div class="body md">…</div></div>');
  const live = box.lastElementChild;
  let raw = '';
  setBusy(true);
  try {
    await stream(`/api/plans/${state.planId}/nodes/${nodeId}/chat`, body, (ev) => {
      if (ev.type === 'delta') {
        raw += ev.text;
        live.querySelector('.body').innerHTML = renderMarkdown(liveText(raw));
      } else if (ev.type === 'tool') {
        live.querySelector('.tools').insertAdjacentHTML('beforeend', `🔧 ${escapeHtml(ev.name)}${ev.detail ? `: ${escapeHtml(ev.detail)}` : ''}<br>`);
        raw += raw ? '\n\n' : '';
      }
      box.scrollTop = box.scrollHeight;
    });
  } catch (err) {
    box.insertAdjacentHTML('beforeend', messageHtml({ role: 'error', text: err.message }));
  } finally {
    setBusy(false);
  }
  if (state.nodeId === nodeId) {
    const { messages } = await call('GET', `/api/plans/${state.planId}/nodes/${nodeId}/chat`);
    renderMessages(messages);
  }
  await refreshPlan();
}

async function summarize() {
  const btn = $('#summarize-btn');
  const nodeId = state.nodeId;
  setBusy(true);
  btn.textContent = 'KI fasst zusammen …';
  try {
    const out = await stream(`/api/plans/${state.planId}/nodes/${nodeId}/summarize`, {}, () => {});
    if (state.nodeId === nodeId) {
      $('#result').value = out.text;
      showResult('view');
      alert('Zusammenfassung eingefügt. Bitte prüfen und dann als Konzept speichern oder festlegen.');
    }
  } finally {
    setBusy(false);
    btn.textContent = 'KI fasst zusammen';
  }
}

async function saveResult(status) {
  const result = $('#result').value;
  if (status !== 'open' && !result.trim()) throw new Error('Das Ergebnis ist leer.');
  setPlan(await call('PATCH', `/api/plans/${state.planId}/nodes/${state.nodeId}`, { status, result }));
  renderNode();
}

async function suggest() {
  const btn = $('#suggest-btn');
  const nodeId = state.nodeId;
  setBusy(true);
  btn.textContent = 'KI denkt nach …';
  try {
    const out = await stream(`/api/plans/${state.planId}/nodes/${nodeId}/suggest`, {}, () => {});
    if (state.nodeId !== nodeId) return;
    state.suggestions = out.suggestions;
    $('#suggestion-list').innerHTML = out.suggestions
      .map(
        (s, i) => `<div class="suggestion"><input type="checkbox" checked data-i="${i}" aria-label="übernehmen">
          <div class="fields"><input data-field="title" data-i="${i}" value="${escapeHtml(s.title)}">
          <textarea data-field="mission" data-i="${i}" rows="2">${escapeHtml(s.mission)}</textarea></div></div>`,
      )
      .join('');
    $('#suggestions').hidden = false;
  } finally {
    setBusy(false);
    btn.textContent = 'KI schlägt Unterpunkte vor';
  }
}

async function acceptSuggestions() {
  const children = [];
  for (const box of document.querySelectorAll('#suggestion-list input[type=checkbox]')) {
    if (!box.checked) continue;
    const i = box.dataset.i;
    children.push({
      title: document.querySelector(`[data-field=title][data-i="${i}"]`).value,
      mission: document.querySelector(`[data-field=mission][data-i="${i}"]`).value,
    });
  }
  if (!children.length) return;
  setPlan(await call('POST', `/api/plans/${state.planId}/nodes/${state.nodeId}/children`, { children }));
  $('#suggestions').hidden = true;
  renderNode();
}

async function addChild() {
  const title = prompt('Titel des Unterpunkts:');
  if (!title) return;
  const mission = prompt('Auftrag (was dort zu klären ist):') || '';
  setPlan(await call('POST', `/api/plans/${state.planId}/nodes/${state.nodeId}/children`, { title, mission }));
  renderNode();
}

async function saveMeta() {
  setPlan(await call('PATCH', `/api/plans/${state.planId}/nodes/${state.nodeId}`, {
    title: $('#node-title').value,
    mission: $('#node-mission').value,
  }));
  renderNode();
}

async function deleteNode() {
  const n = currentNode();
  if (!confirm(`„${n.number} ${n.title}“ mit allen Unterpunkten und Chats löschen?`)) return;
  const parentId = n.parentId;
  setPlan(await call('DELETE', `/api/plans/${state.planId}/nodes/${n.id}`));
  await openNode(parentId);
}

async function move(delta) {
  setPlan(await call('POST', `/api/plans/${state.planId}/nodes/${state.nodeId}/move`, { delta }));
  renderNode();
}

async function toggleContext() {
  const view = $('#context-view');
  if (!view.hidden) {
    view.hidden = true;
    return;
  }
  const { context } = await call('GET', `/api/plans/${state.planId}/nodes/${state.nodeId}/context`);
  view.innerHTML = renderMarkdown(context);
  view.hidden = false;
}

async function exportPlan() {
  const { markdown, file } = await call('POST', `/api/plans/${state.planId}/export`);
  $('#export-file').textContent = `Gespeichert in ${file}`;
  $('#export-text').value = markdown;
  $('#export-view').innerHTML = renderMarkdown(markdown);
  showExportRaw(false);
  $('#export-dialog').showModal();
}

function showExportRaw(raw) {
  $('#export-text').hidden = !raw;
  $('#export-view').hidden = raw;
  $('#export-raw-btn').textContent = raw ? 'Gerendert zeigen' : 'Markdown-Text zeigen';
}

// ---------- wiring ----------

$('#tree').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-id]');
  if (a) guarded(() => openNode(a.dataset.id));
});
$('#children').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-id]');
  if (a) guarded(() => openNode(a.dataset.id));
});
$('#plan-select').addEventListener('change', (e) => guarded(() => openPlan(e.target.value)));
$('#new-plan-btn').addEventListener('click', () => $('#new-plan-dialog').showModal());
$('#new-plan-dialog').addEventListener('close', () => {
  const dialog = $('#new-plan-dialog');
  const form = $('#new-plan-form');
  if (dialog.returnValue === 'ok') {
    guarded(async () => {
      const plan = await call('POST', '/api/plans', { title: form.title.value, mission: form.mission.value });
      form.reset();
      await loadPlans(plan.id);
    });
  }
});
$('#chat-form').addEventListener('submit', (e) => guarded(() => sendChat(e)));
$('#messages').addEventListener('click', (e) => {
  const btn = e.target.closest('.questions.pending .answer-btn');
  if (btn) guarded(() => sendAnswers(btn.closest('.questions')));
});
$('#messages').addEventListener('input', (e) => {
  const open = e.target.closest('.questions.pending');
  if (!open) return;
  // Typing an own answer selects the "own answer" choice of that question.
  if (e.target.classList.contains('custom-text') && e.target.value.trim()) {
    e.target.closest('.opt').querySelector('input').checked = true;
  }
  updateAnswerButton(open);
});
$('#chat-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#chat-form').requestSubmit();
});
$('#summarize-btn').addEventListener('click', () => guarded(summarize));
$('#save-concept-btn').addEventListener('click', () => guarded(() => saveResult('concept')));
$('#finalize-btn').addEventListener('click', () => guarded(() => saveResult('final')));
// Reopening keeps the plan text as a concept; it just no longer flows up into the parent.
$('#reopen-btn').addEventListener('click', () => guarded(() => saveResult('concept')));
$('#suggest-btn').addEventListener('click', () => guarded(suggest));
$('#accept-suggestions-btn').addEventListener('click', () => guarded(acceptSuggestions));
$('#discard-suggestions-btn').addEventListener('click', () => ($('#suggestions').hidden = true));
$('#add-child-btn').addEventListener('click', () => guarded(addChild));
$('#save-meta-btn').addEventListener('click', () => guarded(saveMeta));
$('#delete-btn').addEventListener('click', () => guarded(deleteNode));
$('#up-btn').addEventListener('click', () => guarded(() => move(-1)));
$('#down-btn').addEventListener('click', () => guarded(() => move(1)));
$('#context-btn').addEventListener('click', () => guarded(toggleContext));
$('#export-btn').addEventListener('click', () => guarded(exportPlan));
$('#copy-export-btn').addEventListener('click', () => navigator.clipboard.writeText($('#export-text').value));
$('#close-export-btn').addEventListener('click', () => $('#export-dialog').close());
$('#export-raw-btn').addEventListener('click', () => showExportRaw($('#export-text').hidden));
$('#result-view-tab').addEventListener('click', () => showResult('view'));
$('#result-edit-tab').addEventListener('click', () => showResult('edit'));

guarded(() => loadPlans());
