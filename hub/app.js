/* 통합 공부판의 합성 예제와 브라우저 학습 기록 */

(function(){
'use strict';
const $ = id => document.getElementById(id);
const LS = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }
};
const J = (k,d) => { try { const v = JSON.parse(LS.get(k) || 'null'); return v == null ? d : v; } catch(e){ return d; } };
const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pad = n => String(n).padStart(2,'0');
const hms = ms => { ms = Math.max(0, ms); const s = Math.floor(ms/1000); return Math.floor(s/3600) + ':' + pad(Math.floor(s/60)%60) + ':' + pad(s%60); };
const fmtDT = t => { const d = new Date(t); return (d.getMonth()+1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const pct = (a,n) => n ? Math.round(a/n*100) + '%' : '-';
const localDay = t => {
  const d = new Date(t);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
};
const SV = 'studyhub:';
const DONE = SV + 'checklist';
const SUBJECTS = Object.create(null), MARKS = SV + 'marks:';
let CFG, PLAN = [], ORDER = [];
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('on'), 2500);
}

// ---------- 시험 D-day ----------
function exams(m){ return (m.exams || []).map(e => Object.assign({}, e, { s: Date.parse(e.start), e2: Date.parse(e.end) })); }
function nextExam(m){ const now = Date.now(); return exams(m).filter(e => e.e2 > now).sort((a,b) => a.s - b.s)[0] || null; }
function dd(m, long){
  const now = Date.now(), ex = exams(m);
  if (!ex.length) return { txt: long ? (m.note || '시험 일정 없음') : '일정 없음', cls: 'none' };
  const e = nextExam(m);
  if (!e) return { txt: '시험 끝', cls: 'over' };
  const tg = e.tag ? e.tag + ' ' : '';
  if (now >= e.s) return { txt: tg + '시험 중 · 종료까지 ' + hms(e.e2 - now), cls: 'live' };
  const dn = localDay(e.s) - localDay(now);
  if (dn >= 1) return { txt: 'D-' + dn + (long ? ' · ' + tg + e.label + ' · ' + e.place : ''), cls: dn <= 2 ? 'soon' : '' };
  return { txt: '오늘 ' + tg + '시작까지 ' + hms(e.s - now) + (long ? ' · ' + e.place : ''), cls: 'today' };
}

// ---------- 과목별 진도 ----------
function stat(key) {
  const marks = J(MARKS + key, {});
  const cards = SUBJECTS[key].cards;
  let tried = 0, ok = 0, x = 0, u = 0;
  for (const card of cards) {
    const mark = marks[card.id];
    if (!mark) continue;
    tried++;
    if (mark.s === 'o') ok++;
    else if (mark.s === 'x') x++;
    else if (mark.s === 'u') u++;
  }
  return { total: cards.length, tried, ok, x, u };
}

// ---------- 라우팅 ----------
let view = 'dash', cur = null, subTab = 'board';
let activeCard = null;
function setHash(){ const h = cur ? 'v=subj&k=' + cur + (subTab === 'board' ? '&card=' + activeCard : '&t=' + subTab) : 'v=' + view; if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h); }
function markNav(){
  document.querySelectorAll('#sNav a').forEach(a => a.classList.toggle('on', cur ? a.dataset.k === cur : a.dataset.v === view));
}
function show(v){
  cur = null;
  view = v;
  document.body.classList.remove('insub', 'st-board', 'st-docs', 'st-memo');
  document.querySelectorAll('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  markNav(); setHash(); render();
}
function render(){
  if (cur || !CFG) return;
  if (view === 'dash') renderDash();
  else if (view === 'today') renderToday();
  else if (view === 'plan') renderPlan();
  else if (view === 'wrong') renderWrong();
  else if (view === 'extras') renderExtras();
  else if (view === 'memo') renderMemo('common', $('v-memo'));
  else if (view === 'settings') renderSettings();
  renderBadges();
}

// ---------- 사이드바 ----------
function renderSide(){
  $('sTitle').textContent = CFG.title || '통합 공부판'; document.title = CFG.title || '통합 공부판';
  $('sSubj').innerHTML = ORDER.map(k => { const m = SUBJECTS[k]; return '<a href="#v=subj&k=' + k + '" class="sub" data-k="' + k + '" style="--c:' + m.color + '"><i>' + esc(m.icon || m.short.slice(0,2)) + '</i><span>' + esc(m.name) + '</span><em data-sdd="' + k + '"></em></a>'; }).join('');
  document.querySelectorAll('#sNav a[data-v]').forEach(a => a.onclick = e => { e.preventDefault(); show(a.dataset.v); });
  document.querySelectorAll('#sNav a[data-k]').forEach(a => a.onclick = e => { e.preventDefault(); openSubject(a.dataset.k); });
  renderBadges();
}
function renderBadges(){
  ORDER.forEach(k => { const el = document.querySelector('[data-sdd="' + k + '"]'); if (!el) return; const d = dd(SUBJECTS[k], false); el.textContent = d.cls === 'none' ? '' : d.txt.replace(/시작까지.*/, '오늘'); el.className = (d.cls === 'soon' || d.cls === 'today' || d.cls === 'live') ? 'hot' : ''; });
  $('nWrong').textContent = wrongItems().length || '';
  const ne = savedLinks().length; $('nExtra').textContent = ne || '';
  const p = PLAN.find(x => x.date === todayStr());
  $('nToday').textContent = p ? (J(DONE, {})[p.date] || []).length + '/' + p.tasks.length : '';
  const nx = ORDER.map(k => ({ k, e: nextExam(SUBJECTS[k]) })).filter(x => x.e).sort((a,b) => a.e.s - b.e.s)[0];
  if (nx) { const d = dd(SUBJECTS[nx.k], false); $('sNext').innerHTML = '다음 시험 <b>' + esc(SUBJECTS[nx.k].name) + (nx.e.tag ? ' ' + esc(nx.e.tag) : '') + '</b><br><span class="big">' + esc(d.txt) + '</span> · ' + esc(nx.e.label); }
  else $('sNext').textContent = '';
}
$('sToggle').onclick = () => { document.body.classList.toggle('mini'); LS.set(SV + 'mini', document.body.classList.contains('mini') ? '1' : ''); };
if (LS.get(SV + 'mini')) document.body.classList.add('mini');
addEventListener('keydown', e => { if (e.key === '\\' && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '') && !(document.activeElement || {}).isContentEditable) $('sToggle').click(); });

// ---------- 과목 화면 ----------
function openSubject(key, cardId, tab) {
  const subject = SUBJECTS[key];
  if (!subject) return;
  const lastCard = cardId || LS.get(SV + 'card:' + key);
  activeCard = subject.cards.find(card => card.id === lastCard)?.id || subject.cards[0].id;
  cur = key;
  LS.set(SV + 'last', key);
  document.querySelectorAll('section.view').forEach(section => section.classList.remove('on'));
  document.body.classList.add('insub');
  $('subBar').style.setProperty('--c', subject.color);
  $('bName').textContent = subject.name;
  $('bNDocs').textContent = '(' + subjDocCount(key) + ')';
  setSubTab(tab || 'board');
  markNav();
  tickBar();
  renderBadges();
}
function renderBoard() {
  const subject = SUBJECTS[cur];
  const card = subject.cards.find(item => item.id === activeCard);
  const marks = J(MARKS + cur, {});
  const mark = marks[card.id];
  const root = $('board');
  root.innerHTML = '<div class="vh"><h2>' + esc(subject.name) + '</h2></div>' +
    '<label>문제 <select id="cardPick">' + subject.cards.map(item =>
      '<option value="' + item.id + '"' + (item.id === activeCard ? ' selected' : '') + '>' + esc(item.prompt) + '</option>'
    ).join('') + '</select></label>' +
    '<div class="box"><h3>' + esc(card.prompt) + '</h3><details><summary>풀이 확인</summary><p>' + esc(card.answer) + '</p></details>' +
    '<div class="frm"><button class="btn sm" data-mark="o">맞음</button><button class="btn sm alt" data-mark="x">틀림</button>' +
    '<button class="btn sm alt" data-mark="u">모름</button><span class="note" role="status" id="cardMark">' +
    (mark ? '최근 표시 · ' + { o: '맞음', x: '틀림', u: '모름' }[mark.s] : '표시 없음') + '</span></div></div>';
  $('cardPick').onchange = event => {
    activeCard = event.target.value;
    LS.set(SV + 'card:' + cur, activeCard);
    renderBoard();
    setHash();
    $('cardPick').focus();
  };
  root.querySelectorAll('[data-mark]').forEach(button => {
    button.onclick = () => {
      const value = button.dataset.mark;
      const previous = marks[card.id]?.h || [];
      marks[card.id] = { s: value, t: Date.now(), h: previous.concat(value).slice(-8) };
      if (!LS.set(MARKS + cur, JSON.stringify(marks))) {
        toast('브라우저에 기록을 저장할 수 없습니다.');
        return;
      }
      LS.set(SV + 'card:' + cur, activeCard);
      $('cardMark').textContent = '최근 표시 · ' + button.textContent;
      renderBadges();
    };
  });
}
function setSubTab(tab) {
  if (!cur) return;
  subTab = ['board', 'docs', 'memo'].includes(tab) ? tab : 'board';
  document.body.classList.remove('st-board', 'st-docs', 'st-memo');
  document.body.classList.add('st-' + subTab);
  document.querySelectorAll('#bTabs button').forEach(button => {
    const selected = button.dataset.st === subTab;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  if (subTab === 'docs') renderSubjDocs(cur);
  else if (subTab === 'memo') renderMemo(cur, $('sv-memo'));
  else renderBoard();
  setHash();
}
document.querySelectorAll('#bTabs button').forEach(button => button.onclick = () => setSubTab(button.dataset.st));
function tickBar() {
  if (!cur) return;
  const value = dd(SUBJECTS[cur], true);
  $('bDd').textContent = value.txt;
  $('bDd').className = 'dd ' + value.cls;
}

// ---------- 자료 링크 ----------
function savedLinks() { return J(SV + 'links', []); }
function subjDocCount(key) {
  return (SUBJECTS[key].links || []).length + savedLinks().filter(link => link.sub === key).length;
}
function webUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
function linkRow(link) {
  if (link.id) {
    const url = webUrl(link.url);
    if (!url) return '';
    return '<div class="fi"><a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(link.label) +
      '</a><button class="btn sm alt" data-delete="' + esc(link.id) + '">지우기</button></div>';
  }
  return '<div class="fi"><button class="btn sm alt" data-note="' + esc(link.url) + '" data-title="' + esc(link.label) + '">' + esc(link.label) + '</button></div>';
}
function linkForm(withSubjects) {
  const options = withSubjects ? '<label>분류 <select name="subject"><option value="common">공통</option>' +
    ORDER.map(key => '<option value="' + key + '">' + esc(SUBJECTS[key].short) + '</option>').join('') + '</select></label>' : '';
  return '<form class="frm">' + options + '<label>이름 <input name="label" maxlength="100" required></label>' +
    '<label>웹 주소 <input name="url" type="url" placeholder="https://" required></label><button class="btn sm">링크 추가</button></form>';
}
function bindLinks(root, key, refresh) {
  root.querySelectorAll('[data-note]').forEach(button => {
    button.onclick = () => openViewer(button.dataset.note, button.dataset.title);
  });
  root.querySelectorAll('[data-delete]').forEach(button => {
    button.onclick = () => {
      if (LS.set(SV + 'links', JSON.stringify(savedLinks().filter(link => link.id !== button.dataset.delete)))) refresh();
      else toast('링크를 지울 수 없습니다.');
    };
  });
  root.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const fields = new FormData(event.target);
    const url = webUrl(fields.get('url'));
    const label = fields.get('label').trim();
    if (!url || !label) {
      toast('이름과 http 또는 https 주소를 입력하세요.');
      return;
    }
    const links = savedLinks();
    links.push({ id: crypto.randomUUID(), sub: fields.get('subject') || key, label, url });
    if (LS.set(SV + 'links', JSON.stringify(links))) refresh();
    else toast('브라우저에 링크를 저장할 수 없습니다.');
  };
}
function renderSubjDocs(key) {
  const subject = SUBJECTS[key];
  const root = $('sv-docs');
  const links = subject.links.concat(savedLinks().filter(link => link.sub === key));
  root.innerHTML = '<div class="vh"><h2>' + esc(subject.name) + ' 자료</h2></div>' + linkForm(false) +
    '<div class="flist">' + links.map(linkRow).join('') + '</div>';
  bindLinks(root, key, () => { renderSubjDocs(key); renderBadges(); });
  $('bNDocs').textContent = '(' + links.length + ')';
}
function renderExtras() {
  const root = $('v-extras');
  const links = savedLinks();
  let listing = '';
  for (const key of ['common'].concat(ORDER)) {
    const group = links.filter(link => link.sub === key);
    if (key === 'common') group.unshift(...CFG.commonLinks);
    if (group.length) {
      listing += '<h3>' + (key === 'common' ? '공통' : esc(SUBJECTS[key].name)) +
        '</h3><div class="flist">' + group.map(linkRow).join('') + '</div>';
    }
  }
  root.innerHTML = '<div class="vh"><h2>추가자료 · 링크</h2></div>' + linkForm(true) + listing;
  bindLinks(root, 'common', render);
}

// ---------- 학습 자료 뷰어 ----------
let viewerBack = null;
function mdToHtml(src){
  const lines = String(src).replace(/\r/g, '').split('\n'); let out = '', i = 0;
  const inl = s => String(s).split(/(\$[^$\n]+\$)/).map(seg => (/^\$[^$]+\$/.test(seg) && window.__tex2mml) ? window.__tex2mml(seg.slice(1, -1), false) : inl0(seg)).join('');
  const inl0 = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  while (i < lines.length) {
    let l = lines[i];
    if (/^```/.test(l)) { let b = []; i++; while (i < lines.length && !/^```/.test(lines[i])) b.push(lines[i++]); i++; out += '<pre>' + esc(b.join('\n')) + '</pre>'; continue; }
    if (/^\s*\|/.test(l)) { const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]); const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()); let t = '<table>'; rows.forEach((r, j) => { if (/^\s*\|?\s*:?-{2,}/.test(r)) return; const tag = j === 0 ? 'th' : 'td'; t += '<tr>' + cells(r).map(c => '<' + tag + '>' + inl(c) + '</' + tag + '>').join('') + '</tr>'; }); out += t + '</table>'; continue; }
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { out += '<h' + m[1].length + '>' + inl(m[2]) + '</h' + m[1].length + '>'; i++; continue; }
    if (/^>\s?/.test(l)) { let b = []; while (i < lines.length && /^>\s?/.test(lines[i])) b.push(lines[i++].replace(/^>\s?/, '')); out += '<blockquote>' + b.map(inl).join('<br>') + '</blockquote>'; continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ol = /^\s*\d+\./.test(l); let b = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) { const ind = lines[i].match(/^\s*/)[0].length; b.push('<li style="margin-left:' + (ind*8) + 'px">' + inl(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '').replace(/^\[ \]\s*/, '☐ ').replace(/^\[x\]\s*/i, '☑ ')) + '</li>'); i++; } out += (ol ? '<ol>' : '<ul>') + b.join('') + (ol ? '</ol>' : '</ul>'); continue; }
    if (/^---+\s*$/.test(l)) { out += '<hr>'; i++; continue; }
    if (!l.trim()) { i++; continue; }
    let b = []; while (i < lines.length && lines[i].trim() && !/^(#|>|```|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) b.push(lines[i++]); out += '<p>' + b.map(inl).join('<br>') + '</p>';
  }
  return out;
}
async function openViewer(path, title) {
  const links = CFG.commonLinks.concat(ORDER.flatMap(key => SUBJECTS[key].links));
  if (!links.some(link => link.url === path)) return;
  viewerBack = cur ? { k: cur, t: subTab } : view;
  cur = null;
  document.body.classList.remove('insub', 'st-board', 'st-docs', 'st-memo');
  document.querySelectorAll('section.view').forEach(section => section.classList.toggle('on', section.id === 'v-viewer'));
  $('vwTitle').textContent = title;
  $('vwOpen').href = path;
  const body = $('vwBody');
  body.textContent = '불러오는 중…';
  try {
    const response = await fetch(path, { cache: 'no-cache', redirect: 'error' });
    if (!response.ok) throw new Error(response.status);
    body.innerHTML = '<div class="md">' + mdToHtml(await response.text()) + '</div>';
  } catch {
    body.textContent = '학습 자료를 불러올 수 없습니다.';
  }
}
$('vwBack').onclick = () => {
  if (typeof viewerBack === 'object' && viewerBack) openSubject(viewerBack.k, null, viewerBack.t);
  else show(viewerBack || 'dash');
};

// ---------- 메모 ----------
function renderMemo(key, root) {
  const name = key === 'common' ? '공통 메모장' : SUBJECTS[key].name + ' 메모';
  const storeKey = SV + 'memo:' + key;
  root.innerHTML = '<div class="vh"><h2>' + esc(name) + '</h2><span class="note" role="status">이 브라우저에 자동 저장</span></div>' +
    '<div class="frm"><button class="btn sm alt">읽기 모드</button></div>' +
    '<textarea class="memo" aria-label="' + esc(name) + '" placeholder="질문이나 학습 내용을 기록하세요."></textarea>' +
    '<div class="md" hidden></div>';
  const text = root.querySelector('textarea');
  const status = root.querySelector('[role=status]');
  const button = root.querySelector('button');
  const preview = root.querySelector('.md');
  text.value = LS.get(storeKey) || '';
  text.oninput = () => { status.textContent = LS.set(storeKey, text.value) ? '저장됨' : '저장 실패'; };
  button.onclick = () => {
    preview.hidden = !preview.hidden;
    text.hidden = !preview.hidden;
    preview.innerHTML = preview.hidden ? '' : mdToHtml(text.value);
    button.textContent = preview.hidden ? '읽기 모드' : '편집 모드';
  };
}

// ---------- 대시보드 ----------
function sortKey(k){ const m = SUBJECTS[k]; const e = nextExam(m); if (e) return [0, e.s]; if (!(m.exams || []).length) return [1, ORDER.indexOf(k)]; return [2, ORDER.indexOf(k)]; }
function nowBlock(){
  const p = PLAN.find(x => x.date === todayStr()); if (!p) return null;
  const nm = nowM(); const ts = p.tasks.map((x,j) => Object.assign({ j }, x)).sort((a,b) => hm(a.start) - hm(b.start));
  return { now: ts.find(x => nm >= hm(x.start) && nm < hm(x.end)), next: ts.find(x => hm(x.start) > nm) };
}
function renderDash(){
  const ks = ORDER.slice().sort((a,b) => { const x = sortKey(a), y = sortKey(b); return x[0] - y[0] || x[1] - y[1]; });
  const near = ks.find(k => sortKey(k)[0] === 0);
  const nb = nowBlock(); const last = LS.get(SV + 'last');
  let h = '<div class="vh"><h2>대시보드</h2><span class="note">합성 예제로 과목 진도와 계획을 체험하세요.</span></div>';
  h += '<div class="nowcard"><div style="flex:1;min-width:240px">';
  if (nb && nb.now) h += '지금 블록 <b>' + esc(nb.now.start + '~' + nb.now.end + ' ' + nb.now.subject) + '</b><br>' + esc(nb.now.task).slice(0, 160);
  else if (nb && nb.next) h += '지금은 쉬는 시간 · 다음 <b>' + esc(nb.next.start + ' ' + nb.next.subject) + '</b><br>' + esc(nb.next.task).slice(0, 160);
  else h += '오늘 계획 블록 없음';
  h += '</div>' + (last && SUBJECTS[last] ? '<button class="btn" id="dResume">이어하기: ' + esc(SUBJECTS[last].name) + '</button>' : '') + '<button class="btn" id="dGoToday">오늘 할 일</button></div>';
  h += '<div class="grid">' + ks.map(k => {
    const m = SUBJECTS[k], d = dd(m, false), s = stat(k);
    let c = '<div tabindex="0" role="button" class="sc' + (k === near ? ' near' : '') + '" data-k="' + k + '" style="--c:' + m.color + '"><div class="hd"><span class="nm">' + esc(m.name) + '</span><span class="dd ' + d.cls + '" data-dd="' + k + '">' + esc(d.txt) + '</span></div>';
    c += '<div class="ex">' + (exams(m).length ? exams(m).map(e => esc(e.label + ' · ' + e.place)).join('<br>') : esc(m.note || '')) + '</div>';
    c += '<div class="bar"><i style="width:' + (s.tried / s.total * 100) + '%"></i><b style="width:' + (s.ok / s.total * 100) + '%"></b></div>';
    c += '<div class="st2">풀어 봄 <b>' + s.tried + '</b>/' + s.total + ' (' + pct(s.tried, s.total) + ') · 맞음 <b>' + s.ok + '</b>' +
      (s.x ? ' · 틀림 <span class="x">' + s.x + '</span>' : '') + (s.u ? ' · 모름 <span class="u">' + s.u + '</span>' : '') + '</div>';

    c += '<div class="st2 note">자료 ' + subjDocCount(k) + '개</div></div>';
    return c;
  }).join('') + '</div>';
  h += '<h3>바로가기</h3><div class="ql">' + (CFG.commonLinks || []).map(l => '<a href="#" data-url="' + esc(l.url) + '" data-t="' + esc(l.label) + '">' + esc(l.label) + '</a>').join('') + '</div>';
  const root = $('v-dash'); root.innerHTML = h;
  root.querySelectorAll('.sc').forEach(el => {
    el.onclick = () => openSubject(el.dataset.k);
    el.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); el.click(); } };
  });
  root.querySelectorAll('.ql a').forEach(a => a.onclick = e => { e.preventDefault(); openViewer(a.dataset.url, a.dataset.t); });
  const r = root.querySelector('#dResume'); if (r) r.onclick = () => openSubject(last);
  root.querySelector('#dGoToday').onclick = () => show('today');
}

// ---------- 오늘 할 일 ----------


const hm = s => { const p = String(s || '0:0').split(':'); return (+p[0])*60 + (+p[1]); };
const nowM = () => { const d = new Date(); return d.getHours()*60 + d.getMinutes(); };
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); };
const pickDay = () => { if (!PLAN.length) return todayStr(); const t = todayStr(); if (t < PLAN[0].date) return PLAN[0].date; if (t > PLAN[PLAN.length-1].date) return PLAN[PLAN.length-1].date; return t; };
const isStudy = x => x.kind !== '시험';
let day = null, scrolled = false;
function renderToday(){
  if (!PLAN.length) { $('dInfo').textContent = '학습 계획을 불러올 수 없습니다.'; return; }
  if (!day) day = pickDay();
  $('dPick').value = day; $('dPick').min = PLAN[0].date; $('dPick').max = PLAN[PLAN.length-1].date;
  const p = PLAN.find(x => x.date === day);
  if (!p) {
    $('dInfo').textContent = '계획표에 없는 날짜';
    $('dNow').textContent = '';
    $('dList').textContent = '';
    $('dPct').textContent = '-';
    $('dMin').textContent = '';
    return;
  }
  const chk = J(DONE, {}); const done = chk[day] || [];
  const isToday = day === todayStr(), nm = nowM();
  const dw = '일월화수목금토'[new Date(day + 'T00:00:00').getDay()];
  $('dInfo').innerHTML = '<b>' + day.slice(5).replace('-','/') + '(' + dw + ')</b>' + (isToday ? ' <span class="nowtag">오늘</span>' : '') + '<br>' + esc(p.note || '');
  const order = p.tasks.map((x,j) => j).sort((a,b) => hm(p.tasks[a].start) - hm(p.tasks[b].start));
  let nowTxt = '', nextTxt = '', tot = 0, dn = 0;
  $('dList').innerHTML = order.map(j => {
    const x = p.tasks[j], on = done.indexOf(j) >= 0, sk = x.subjectKey, col = sk && SUBJECTS[sk] ? SUBJECTS[sk].color : '#94a3b8';
    if (isStudy(x)) { tot += x.minutes || 0; if (on) dn += x.minutes || 0; }
    let cls = 'task' + (on ? ' done' : '');
    if (isToday) { const s = hm(x.start), e = hm(x.end); if (nm >= s && nm < e) { cls += ' now'; nowTxt += (nowTxt ? ' / ' : '') + x.start + '~' + x.end + ' ' + x.subject; } else if (nm >= e) cls += ' past'; else if (!nextTxt) nextTxt = x.start + ' ' + x.subject; }
    const ft = SUBJECTS[sk];
    return '<label class="' + cls + '" style="--c:' + col + '"><input type="checkbox" data-j="' + j + '"' + (on ? ' checked' : '') + '><span class="tm">' + esc(x.start) + '~' + esc(x.end) + '</span><span class="tx"><span class="pill" style="--c:' + col + '">' + esc(x.subject || '') + '</span><span class="kd">' + esc(x.kind || '') + '</span>' + esc(x.task) + (x.goal ? '<span class="goal">목표: ' + esc(x.goal) + '</span>' : '') + '<span class="fp">' + (ft ? '<button type="button" class="btn sm" data-open="' + sk + '">' + esc(ft.short) + ' 열기</button>' : '') + '</span></span><span class="mn">' + (x.minutes || 0) + '분</span></label>';
  }).join('');
  $('dNow').innerHTML = isToday ? '<b>지금 ' + pad(Math.floor(nm/60)) + ':' + pad(nm%60) + '</b> · ' + (nowTxt ? '진행 중: <b>' + esc(nowTxt) + '</b>' : '진행 중인 학습 일정 없음') + (nextTxt ? ' · 다음: ' + esc(nextTxt) : '') : '';
  $('dPct').textContent = pct(dn, tot); $('dMin').textContent = '(' + dn + ' / ' + tot + '분, 시험 제외)';
  $('dList').querySelectorAll('input').forEach(box => {
    box.onchange = () => {
      const all = J(DONE, {});
      const index = +box.dataset.j;
      const completed = (all[day] || []).filter(value => value !== index);
      if (box.checked) completed.push(index);
      all[day] = completed;
      if (!LS.set(DONE, JSON.stringify(all))) toast('완료 표시를 저장할 수 없습니다.');
      renderToday();
      renderBadges();
      $('dList').querySelector('input[data-j="' + index + '"]').focus();
    };
  });
  $('dList').querySelectorAll('button[data-open]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); openSubject(b.dataset.open, null, 'board'); });
  const nowEl = $('dList').querySelector('.task.now'); if (nowEl && !scrolled) { scrolled = true; try { nowEl.scrollIntoView({ block: 'center' }); } catch(e){} }
}
const shiftDay = n => { if (!PLAN.length) return; const i = PLAN.findIndex(x => x.date === day); const j = Math.min(PLAN.length-1, Math.max(0, i + n)); day = PLAN[j].date; renderToday(); };
$('dPrev').onclick = () => shiftDay(-1); $('dNext').onclick = () => shiftDay(1); $('dToday').onclick = () => { day = pickDay(); renderToday(); };
$('dPick').onchange = () => { day = $('dPick').value; renderToday(); };

// ---------- 계획표 ----------
function renderPlan(){
  const chk = J(DONE, {}); const t = todayStr(), nm = nowM();
  let h = '<div class="vh"><h2>계획표</h2><button class="btn sm alt" id="pOpenAll">모두 펼치기</button></div>' +
    '<div class="note">오늘 할 일에서 완료 표시를 바꾸면 계획표에 바로 반영됩니다.</div>';
  // 과목별 합계
  const sum = {}; PLAN.forEach(p => p.tasks.forEach(x => { if (!isStudy(x)) return; const k = x.subjectKey || '기타'; sum[k] = (sum[k] || { t: 0, d: 0 }); sum[k].t += x.minutes || 0; if ((chk[p.date] || []).indexOf(p.tasks.indexOf(x)) >= 0) sum[k].d += x.minutes || 0; }));
  h += '<div class="ql" style="margin:8px 0">' + Object.keys(sum).map(k => '<span class="pill" style="--c:' + (SUBJECTS[k] ? SUBJECTS[k].color : '#64748b') + '">' + esc(SUBJECTS[k] ? SUBJECTS[k].short : k) + ' ' + Math.round(sum[k].d/60*10)/10 + '/' + Math.round(sum[k].t/60*10)/10 + 'h</span>').join('') + '</div>';
  PLAN.forEach(p => {
    const done = chk[p.date] || []; const isT = p.date === t;
    const dw = '일월화수목금토'[new Date(p.date + 'T00:00:00').getDay()];
    const tot = p.tasks.filter(isStudy).reduce((a,x) => a + (x.minutes || 0), 0);
    const ts = p.tasks.map((x,j) => Object.assign({ j }, x)).sort((a,b) => hm(a.start) - hm(b.start));
    h += '<details class="pday' + (isT ? ' today' : '') + '"' + (isT || p.date > t && p.date <= addDay(t, 1) ? ' open' : '') + '><summary>' + p.date.slice(5).replace('-','/') + '(' + dw + ')' + (isT ? ' <span class="nowtag">오늘</span>' : '') + ' <span class="note" style="font-weight:400">' + esc((p.note || '').slice(0, 90)) + '</span><span class="pp">' + done.length + '/' + p.tasks.length + ' · ' + Math.round(tot/6)/10 + 'h</span></summary>';
    h += '<table class="pt"><tr><th style="width:96px">시간</th><th style="width:90px">과목</th><th>할 일</th><th style="width:200px">목표</th></tr>' + ts.map(x => { const k = x.subjectKey; const on = done.indexOf(x.j) >= 0; const now = isT && nm >= hm(x.start) && nm < hm(x.end); return '<tr class="' + (on ? 'done' : '') + (now ? ' now' : '') + '"><td>' + esc(x.start + '~' + x.end) + '</td><td><span class="pill" style="--c:' + (k && SUBJECTS[k] ? SUBJECTS[k].color : '#94a3b8') + '">' + esc(k && SUBJECTS[k] ? SUBJECTS[k].short : x.subject) + '</span></td><td>' + esc(x.task) + '</td><td class="note">' + esc(x.goal || '') + '</td></tr>'; }).join('') + '</table></details>';
  });
  const root = $('v-plan'); root.innerHTML = h;
  root.querySelector('#pOpenAll').onclick = () => root.querySelectorAll('details').forEach(d => d.open = true);
}
function addDay(s, n){ const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }

// ---------- 전체 오답 ----------
let wSubj = 'all', wType = 'all';
function wrongItems() {
  const items = [];
  for (const key of ORDER) {
    const marks = J(MARKS + key, {});
    for (const card of SUBJECTS[key].cards) {
      const mark = marks[card.id];
      if (mark?.s === 'x' || mark?.s === 'u') {
        items.push({
          k: key, id: card.id, label: card.prompt, s: mark.s, t: mark.t,
          rec: mark.h.map(value => ({ o: '맞', x: '틀', u: '모' })[value]).join(' ') + ' · ' + fmtDT(mark.t)
        });
      }
    }
  }
  return items;
}

function renderWrong(){
  const all = wrongItems(); const cnt = k => all.filter(x => x.k === k).length;
  $('wChips').innerHTML = '<button data-s="all"' + (wSubj === 'all' ? ' class="on"' : '') + '>전체 (' + all.length + ')</button>' + ORDER.map(k => '<button data-s="' + k + '"' + (wSubj === k ? ' class="on"' : '') + ' style="border-color:' + SUBJECTS[k].color + '">' + esc(SUBJECTS[k].short) + ' (' + cnt(k) + ')</button>').join('');
  $('wChips').querySelectorAll('button').forEach(b => b.onclick = () => { wSubj = b.dataset.s; renderWrong(); });
  $('wType').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === wType); b.onclick = () => { wType = b.dataset.v; renderWrong(); }; });
  const list = all.filter(x => (wSubj === 'all' || x.k === wSubj) && (wType === 'all' || x.s === wType)).sort((a,b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || b.t - a.t);
  if (!list.length) { $('wList').innerHTML = '<div class="box">공부판의 문제를 틀림이나 모름으로 표시하면 여기에 모입니다.</div>'; return; }
  $('wList').innerHTML = '<table class="wl"><tr><th>과목</th><th>표시</th><th>문제</th><th>기록</th><th></th></tr>' + list.map((x,i) => '<tr><td><span class="pill" style="--c:' + SUBJECTS[x.k].color + '">' + esc(SUBJECTS[x.k].short) + '</span></td><td><span class="mk ' + x.s + '">' + (x.s === 'x' ? '틀림' : '모름') + '</span></td><td>' + esc(x.label) + '</td><td class="note">' + esc(x.rec) + '</td><td><button class="btn sm" data-i="' + i + '">이 문제로</button></td></tr>').join('') + '</table>';
  $('wList').querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { const x = list[+b.dataset.i]; openSubject(x.k, x.id, 'board'); });
}

// ---------- 도움말 ----------
function renderSettings() {
  $('v-settings').innerHTML = '<div class="vh"><h2>설정 · 도움말</h2></div>' +
    '<div class="box"><p>학습 기록, 메모, 추가 링크는 현재 브라우저에 저장됩니다.</p>' +
    '<p>과목과 기본 자료는 <code>config.json</code>, 학습 문제와 일정은 <code>meta.json</code>에서 편집할 수 있습니다.</p>' +
    '<p><kbd>\\</kbd> 키로 사이드바를 접거나 펼칠 수 있습니다.</p></div>';
}

// ---------- 시계 ----------
function tick(){
  const d = new Date(); $('sClock').textContent = (d.getMonth()+1) + '/' + d.getDate() + '(' + '일월화수목금토'[d.getDay()] + ') ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  if (!CFG) return;
  document.querySelectorAll('[data-dd]').forEach(el => { const r = dd(SUBJECTS[el.dataset.dd], false); el.textContent = r.txt; el.className = 'dd ' + r.cls; });
  tickBar();
}
let lastMin = -1;
setInterval(tick, 1000);
setInterval(() => { const m = nowM(); if (m !== lastMin) { lastMin = m; renderBadges(); if (!cur && (view === 'today' || view === 'dash')) render(); } }, 20000);
addEventListener('storage', () => { if (!cur && view !== 'memo') render(); else renderBadges(); });


// ---------- 시작 ----------
async function readJson(path) {
  const response = await fetch(path, { cache: 'no-cache', redirect: 'error' });
  if (!response.ok) throw new Error(path);
  return response.json();
}
async function boot() {
  try {
    const [config, demo] = await Promise.all([readJson('config.json'), readJson('meta.json')]);
    const firstDay = LS.get(SV + 'firstDay') || todayStr();
    LS.set(SV + 'firstDay', firstDay);
    const toTime = (offset, time) => addDay(firstDay, offset) + 'T' + time + ':00';
    PLAN = demo.plan.map(day => ({ ...day, date: addDay(firstDay, day.offset) }));
    for (const subject of config.subjects) {
      const exams = (subject.exams || []).map(exam => ({
        ...exam, start: toTime(exam.offset, exam.start), end: toTime(exam.offset, exam.end)
      }));
      const cards = demo.cards[subject.key];
      if (!cards?.length) throw new Error('meta.json');
      SUBJECTS[subject.key] = { ...subject, exams, cards };
      ORDER.push(subject.key);
    }
    CFG = config;
    renderSide();
    $('sFoot').textContent = '합성 예제';
    const params = new URLSearchParams(location.hash.slice(1));
    const route = params.get('v');
    tick();
    if (route === 'subj' && SUBJECTS[params.get('k')]) {
      show('dash');
      openSubject(params.get('k'), params.get('card'), params.get('t'));
    } else show(route && route !== 'viewer' && $('v-' + route) ? route : 'dash');
  } catch {
    $('banner').textContent = '예제 데이터를 불러올 수 없습니다. HTML 파일을 직접 열었다면 python3 hub/server.py로 실행하세요.';
    $('banner').classList.add('on');
  }
}
boot();
})();

// 머리줄 접기 상태 기억
(() => { const K = "studyhub:subfold"; const set = on => { document.body.classList.toggle("subfold", on); try { localStorage.setItem(K, on ? "1" : "0"); } catch(e){} }; let on = false; try { on = localStorage.getItem(K) === "1"; } catch(e){} set(on); const f = document.getElementById("bFold"), u = document.getElementById("bUnfold"); if (f) f.onclick = () => set(true); if (u) u.onclick = () => set(false); })();

/* 모바일: ☰ 메뉴 서랍 */
(function(){ if (document.getElementById('mNavBtn')) return; var b=document.createElement('button'); b.id='mNavBtn'; b.textContent='☰'; b.title='메뉴'; var bg=document.createElement('div'); bg.id='mNavBg'; document.body.appendChild(b); document.body.appendChild(bg);
 var close=function(){document.body.classList.remove('mnav')}; b.onclick=function(){document.body.classList.toggle('mnav')}; bg.onclick=close;
 var nav=document.getElementById('sNav'); if (nav) nav.addEventListener('click', function(e){ if (e.target.closest('a') && innerWidth<=760) close(); }); })();
