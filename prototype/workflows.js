/* Revolte prototype: the Workflows tab. A workflow builder based on the staging app's functions
   (trigger, agent, action, approval and if/else nodes, workflow settings, save, publish), with a
   smoother experience on top. Loaded after app.js and uses its helpers through window.__ui. */
;(function () {
  const { $, $$, esc, ic, h, toast, hydrate, slideThumb, small, shell } = window.__ui

  // ---------------------------------------------------------------- Catalog
  const AGENTS = {
    developer: { name: 'Developer', sub: 'Plans and implements the task in the sandbox' },
    reviewer: { name: 'Code reviewer', sub: 'Reviews the changes and returns a verdict with findings' },
    qa: { name: 'QA Automation', sub: 'Writes and runs automated tests and reports the results' },
  }
  const MODELS = [
    { id: 'sonnet', name: 'Sonnet 5.5', sub: 'Recommended for most steps', rec: true },
    { id: 'luna', name: 'GPT 6 Luna', sub: 'Strong at long, multi-file changes' },
    { id: 'haiku', name: 'Haiku 5.5', sub: 'Fast and light, for quick checks' },
  ]
  const TOOLS = {
    github: { name: 'GitHub', sub: 'Open a pull request', icon: 'f-github', actions: ['Create draft pull request', 'Comment on the pull request'] },
    jira: { name: 'Jira', sub: 'Change a ticket status or add a comment', icon: 'w-ticket', actions: ['Move the issue to a status', 'Add a comment to the issue'] },
    script: { name: 'Script', sub: 'Run a command or script in the sandbox', icon: 'w-terminal', actions: ['Run a command'] },
  }
  const PROJECTS = [
    { id: 'web', name: 'Revolte web', apps: [{ id: 'web-app', name: 'webhook-dashboard', repo: 'revolte/webhook-dashboard' }, { id: 'web-docs', name: 'docs-site', repo: 'revolte/docs' }] },
    { id: 'sample', name: 'Sample project', apps: [{ id: 'sample-app', name: 'deploy-test', repo: 'revolte/deploy-test' }] },
  ]
  let uid = 0
  const trig = (how) => ({ id: ++uid, kind: 'trigger', how, schedule: 'Every weekday at 9:00', source: 'jira', event: 'Issue moves to In progress' })
  const agent = (a) => ({ id: ++uid, kind: 'agent', agent: a, model: 'sonnet', effort: 'medium', structured: a === 'reviewer' || a === 'qa' })
  const action = (tool) => ({ id: ++uid, kind: 'action', tool, act: TOOLS[tool].actions[0], draft: true, command: '' })
  const approval = () => ({ id: ++uid, kind: 'approval', message: '', approve: 'Approve', reject: 'Reject' })
  const ifelse = () => ({ id: ++uid, kind: 'ifelse', on: 'passes' })
  // Template library. by / uses / featured drive the gallery; nodes() builds a fresh copy each time.
  const gh = () => Object.assign(trig('event'), { source: 'github' })
  const sched = (when) => Object.assign(trig('schedule'), when ? { schedule: when } : {})
  const act = (tool, a, extra) => Object.assign(action(tool), { act: a || TOOLS[tool].actions[0] }, extra || {})
  const script = (cmd) => act('script', 'Run a command', { command: cmd })
  const appr = (msg) => Object.assign(approval(), { message: msg })
  const branch = (on) => Object.assign(ifelse(), { on: on || 'passes' })
  const TEMPLATES = [
    { id: 't1', tag: 'Build', featured: true, by: 'Revolte', uses: 2400, name: 'Jira story to PR, with QA', sub: 'Builds the story, tests it, opens a draft PR and updates the Jira ticket.',
      nodes: () => [trig('event'), agent('qa'), act('github'), act('jira')] },
    { id: 't2', tag: 'Build', by: 'Revolte', uses: 1900, name: 'Chat to PR, with QA', sub: 'Builds what you ask for, has QA test it, then opens a draft PR.',
      nodes: () => [trig('manual'), agent('developer'), agent('qa'), act('github')] },
    { id: 't3', tag: 'Build', featured: true, by: 'Revolte', uses: 3100, name: 'Chat to PR', sub: 'Builds what you ask for and opens a draft PR.',
      nodes: () => [trig('manual'), agent('developer'), act('github')] },
    { id: 't4', tag: 'Review', featured: true, by: 'Revolte', uses: 1600, name: 'Review every PR', sub: 'Reviews each new PR. Someone signs off before the review is posted.',
      nodes: () => [gh(), agent('reviewer'), appr('Approve the review before it is posted')] },
    { id: 't5', tag: 'Test', by: 'QA guild', uses: 980, name: 'Nightly test run', sub: 'Runs the full test suite each night and files a Jira issue if anything breaks.',
      nodes: () => [sched('Every day at 9:00'), agent('qa'), branch('fails'), act('jira', 'Add a comment to the issue')] },
    { id: 't6', tag: 'Test', by: 'QA guild', uses: 870, name: 'Test every PR', sub: 'Writes tests for each new PR, runs them and comments with the results.',
      nodes: () => [gh(), agent('qa'), act('github', 'Comment on the pull request')] },
    { id: 't7', tag: 'Security', by: 'Security team', uses: 640, name: 'Weekly dependency audit', sub: 'Checks your dependencies every week. Someone approves the fixes.',
      nodes: () => [sched('Every weekday at 9:00'), script('pnpm audit --prod'), agent('reviewer'), appr('Approve the dependency fixes')] },
    { id: 't8', tag: 'Security', by: 'Security team', uses: 520, name: 'Secret scan on PRs', sub: 'Looks for leaked keys in each PR and blocks it with a comment if it finds one.',
      nodes: () => [gh(), script('gitleaks detect --redact'), agent('reviewer'), branch('fails'), act('github', 'Comment on the pull request')] },
    { id: 't9', tag: 'Review', by: 'Priya S.', uses: 430, name: 'Second opinion', sub: 'Gets a code review on your branch before you ask a teammate.',
      nodes: () => [trig('manual'), agent('reviewer'), appr('Check the verdict before requesting review')] },
    { id: 't10', tag: 'Build', by: 'Platform team', uses: 760, name: 'Fix a broken build', sub: 'When CI fails, finds the cause, fixes it and opens a PR.',
      nodes: () => [gh(), agent('developer'), agent('qa'), act('github')] },
    { id: 't11', tag: 'Ops', by: 'Platform team', uses: 350, name: 'Weekly release notes', sub: 'Writes release notes from this week\'s merged PRs. You approve them before they go out.',
      nodes: () => [sched('Every weekday at 9:00'), agent('developer'), appr('Approve the release notes'), act('github', 'Comment on the pull request')] },
    { id: 't12', tag: 'Ops', by: 'Revolte', uses: 1200, name: 'Weekly dependency updates', sub: 'Updates packages each week, runs the tests and opens one PR.',
      nodes: () => [sched('Every weekday at 9:00'), agent('developer'), agent('qa'), act('github')] },
    { id: 't13', tag: 'Build', by: 'Marco L.', uses: 690, name: 'Jira bug to fix', sub: 'Reproduces a new bug, fixes it, opens a PR and updates the ticket.',
      nodes: () => [Object.assign(trig('event'), { event: 'Issue is created' }), agent('developer'), agent('qa'), act('github'), act('jira')] },
    { id: 't14', tag: 'Review', by: 'Design systems', uses: 280, name: 'Design review', sub: 'Checks UI changes against your design system and asks for sign-off in Jira.',
      nodes: () => [trig('manual'), agent('reviewer'), appr('Sign off the UI changes'), act('jira', 'Add a comment to the issue')] },
    { id: 't15', tag: 'Test', by: 'QA guild', uses: 410, name: 'Flaky test hunter', sub: 'Reruns the suite overnight to find flaky tests, then opens a PR to fix them.',
      nodes: () => [sched('Every day at 9:00'), agent('qa'), agent('developer'), act('github')] },
    { id: 't16', tag: 'Ops', by: 'Platform team', uses: 300, name: 'Incident triage', sub: 'When an incident ticket comes in, pulls the logs and posts a likely cause.',
      nodes: () => [Object.assign(trig('event'), { event: 'Issue gets a label' }), agent('developer'), act('jira', 'Add a comment to the issue')] },
  ]

  // ---------------------------------------------------------------- State
  const W = {
    view: 'builder', // builder | templates
    nodes: [],
    panel: null, // { t:'node', id } | { t:'add', after:id, step:'root'|'agent'|'tool' } | { t:'settings' }
    name: '',
    saved: false,
    savedAt: null,
    dirty: false,
    published: 0,
    tab: 'workspace',
    settings: { project: null, apps: [] },
    jira: false,
    jiraConnecting: false,
    zoom: 1,
    hist: [],
    fut: [],
    filter: 'All',
    q: '',
    list: [], // saved workflows for the sidebar
  }
  const snapshot = () => JSON.stringify({ nodes: W.nodes, settings: W.settings })
  function commit() {
    W.hist.push(W.lastSnap)
    if (W.hist.length > 50) W.hist.shift()
    W.fut = []
    W.lastSnap = snapshot()
    W.dirty = true
  }
  function restore(snap) {
    const o = JSON.parse(snap)
    W.nodes = o.nodes
    W.settings = o.settings
    W.lastSnap = snap
    W.dirty = true
    if (W.panel && W.panel.id && !byId(W.panel.id)) W.panel = null
    render()
  }
  const undo = () => W.hist.length && (W.fut.push(snapshot()), restore(W.hist.pop()))
  const redo = () => W.fut.length && (W.hist.push(snapshot()), restore(W.fut.pop()))

  const byId = (id) => W.nodes.find((n) => n.id === id)
  const idx = (id) => W.nodes.findIndex((n) => n.id === id)
  const project = () => PROJECTS.find((p) => p.id === W.settings.project)

  // ---------------------------------------------------------------- Node meta
  function title(n) {
    if (n.kind === 'trigger') return n.how === 'manual' ? 'Manual trigger' : n.how === 'schedule' ? 'On a schedule' : n.source === 'jira' ? 'Jira issue changes' : 'GitHub pull request opens'
    if (n.kind === 'agent') return AGENTS[n.agent].name
    if (n.kind === 'action') return n.act
    if (n.kind === 'approval') return 'Approval gate'
    return 'If / else'
  }
  function sub(n) {
    if (n.kind === 'trigger') return n.how === 'manual' ? 'Runs when you start it' : n.how === 'schedule' ? n.schedule : n.source === 'jira' ? n.event : 'On any repository in the project'
    if (n.kind === 'agent') return AGENTS[n.agent].sub
    if (n.kind === 'action') return n.tool === 'script' ? n.command || 'No command yet' : TOOLS[n.tool].name
    if (n.kind === 'approval') return n.message || 'Human approval'
    const prev = W.nodes[idx(n.id) - 1]
    return `Continues when ${prev ? title(prev) : 'the step before'} ${n.on === 'passes' ? 'passes' : 'fails'}`
  }
  const KIND = {
    trigger: { label: 'Trigger', icon: 'w-play' },
    agent: { label: 'Agent', icon: 'f-agent' },
    action: { label: 'Action', icon: 'w-zap' },
    approval: { label: 'Approval', icon: 'w-approval' },
    ifelse: { label: 'If / else', icon: 'w-split' },
  }
  function nodeIcon(n) {
    if (n.kind === 'trigger') return n.how === 'manual' ? 'w-play' : n.how === 'schedule' ? 'w-cal' : n.source === 'jira' ? 'w-ticket' : 'f-github'
    if (n.kind === 'action') return TOOLS[n.tool].icon
    return KIND[n.kind].icon
  }
  // What still has to be filled in before a node can run. Empty means ready.
  function issues(n) {
    const out = []
    if (n.kind === 'trigger' && n.how === 'event' && n.source === 'jira' && !W.jira) out.push('Connect Jira')
    if (n.kind === 'action' && n.tool === 'jira' && !W.jira) out.push('Connect Jira')
    if (n.kind === 'action' && n.tool === 'script' && !n.command.trim()) out.push('Add the command to run')
    if (n.kind === 'approval' && !n.message.trim()) out.push('Write the message the approver sees')
    return out
  }
  const settingsIssues = () => (!W.settings.project ? ['Choose a project'] : !W.settings.apps.length ? ['Choose an application'] : [])
  function checklist() {
    const items = W.nodes.filter((n) => issues(n).length).map((n) => ({ id: n.id, label: title(n), why: issues(n)[0] }))
    if (settingsIssues().length) items.push({ settings: true, label: 'Workflow settings', why: settingsIssues()[0] })
    if (W.nodes.length < 2) items.unshift({ add: true, label: 'Add a step', why: 'A workflow needs at least one step after the trigger' })
    return items
  }
  const autoName = () =>
    W.nodes.length
      ? W.nodes
          .map((n) => (n.kind === 'trigger' ? (n.how === 'manual' ? 'Chat' : n.how === 'schedule' ? 'Scheduled' : n.source === 'jira' ? 'Jira story' : 'New PR') : n.kind === 'agent' ? AGENTS[n.agent].name.split(' ')[0] : n.kind === 'action' ? (n.tool === 'github' ? 'PR' : n.tool === 'jira' ? 'Jira update' : 'Script') : n.kind === 'approval' ? 'Approval' : 'Branch'))
          .join(', ')
      : 'Untitled workflow'
  const displayName = () => W.name || 'Untitled workflow'

  // ---------------------------------------------------------------- Mode switch (sidebar tabs)
  function setMode(mode) {
    shell.dataset.app = mode
    $$('[data-mode-tab]').forEach((b) => {
      const on = b.dataset.modeTab === mode
      b.classList.toggle('on', on)
      b.setAttribute('aria-selected', on)
    })
    if (mode === 'workflows') {
      if (small()) shell.dataset.sidebar = 'closed'
      render()
    }
  }
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-mode-tab]')
    if (tab) return setMode(tab.dataset.modeTab)
    if (e.target.closest('[data-go-workflows]')) return setMode('workflows'), openBuilder(true)
    if (e.target.closest('#wfNewNav')) return openBuilder(true)
    if (e.target.closest('#wfTemplatesNav')) return (W.view = 'templates'), render()
    if (e.target.closest('[data-sb-open]')) shell.dataset.sidebar = 'open'
    const saved = e.target.closest('[data-open-wf]')
    if (saved) return openSaved(+saved.dataset.openWf)
  })
  function openBuilder(fresh) {
    if (fresh) {
      if (W.dirty && W.nodes.length && !confirmDiscard()) return
      reset()
    }
    W.view = 'builder'
    render()
  }
  // A small in-page confirm instead of the browser dialog.
  let discardArmed = 0
  function confirmDiscard() {
    if (Date.now() - discardArmed < 4000) return true
    discardArmed = Date.now()
    toast('You have unsaved changes. Click New workflow again to discard them.')
    return false
  }
  function reset() {
    Object.assign(W, { nodes: [], panel: null, name: '', saved: false, savedAt: null, dirty: false, published: 0, pubSnap: null, desc: '', tab: 'workspace', settings: { project: null, apps: [] }, zoom: 1, hist: [], fut: [], savedId: null })
    W.lastSnap = snapshot()
  }
  reset()
  function openSaved(i) {
    const s = W.list[i]
    if (!s) return
    Object.assign(W, JSON.parse(s.state), { view: 'builder', panel: null, dirty: false, hist: [], fut: [], savedId: i })
    W.lastSnap = snapshot()
    render()
  }

  // ---------------------------------------------------------------- Render
  const body = $('#wfxBody')
  function render() {
    renderSidebar()
    // The templates page has no header bar; the builder does.
    $('#wfx').classList.toggle('tpl-view', W.view === 'templates')
    if (W.view === 'templates') return renderTemplates()
    renderHead()
    const wasCanvas = $('.wb-canvas', body)
    if (!wasCanvas) {
      body.innerHTML = `<div class="wb-stage">
          <div class="wb-canvas" id="wfCanvas"><div class="wb-world" id="wfWorld"></div><div class="wb-empty" id="wfEmpty"></div><div class="wb-banner" id="wfBanner"></div>
            <div class="wb-tools" role="toolbar" aria-label="Canvas">
              <button class="icon-btn" data-wf="undo" aria-label="Undo" data-tip="Undo" data-kbd="mod+z">${ic('w-undo', 15)}</button>
              <button class="icon-btn" data-wf="redo" aria-label="Redo" data-tip="Redo" data-kbd="mod+shift+z">${ic('w-redo', 15)}</button>
              <span class="wb-tools-sep"></span>
              <button class="icon-btn" data-wf="zoom-out" aria-label="Zoom out" data-tip="Zoom out">${ic('w-minus', 15)}</button>
              <button class="wb-zoom" data-wf="zoom-reset" data-tip="Reset zoom" id="wfZoom">100%</button>
              <button class="icon-btn" data-wf="zoom-in" aria-label="Zoom in" data-tip="Zoom in">${ic('w-plus', 15)}</button>
              <button class="icon-btn" data-wf="fit" aria-label="Fit to screen" data-tip="Fit to screen">${ic('w-fit', 14)}</button>
            </div>
          </div>
          <aside class="wb-panel" id="wfPanel" aria-label="Step settings"></aside>
        </div>`
    }
    if (!wasCanvas) canvasRO.observe($('#wfCanvas'))
    renderCanvas()
    renderPanel()
    hydrate(body)
  }

  function renderSidebar() {
    $('#wfNewNav').classList.toggle('on', W.view === 'builder' && W.savedId == null)
    $('#wfTemplatesNav').classList.toggle('on', W.view === 'templates')
    const list = $('#wfList')
    list.innerHTML = W.list.length
      ? W.list
          .map((s, i) => `<button class="nav recent${W.view === 'builder' && W.savedId === i ? ' on' : ''}" data-open-wf="${i}"><span>${esc(s.name)}</span><em class="wb-list-tag">${s.published ? 'Live' : 'Draft'}</em></button>`)
          .join('')
      : ''
    // The "Your workflows" section only appears once something is saved.
    list.hidden = !W.list.length
    list.previousElementSibling.hidden = !W.list.length
  }

  // The name field hugs its text exactly (typed name, or the placeholder when empty), so short names leave no gap.
  const measure = document.createElement('canvas').getContext('2d')
  function fitName(inp) {
    const cs = getComputedStyle(inp)
    measure.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    const w = Math.ceil(measure.measureText(inp.value || inp.placeholder).width) + 2
    inp.style.width = w + 'px'
  }
  function renderHead() {
    const ready = !checklist().length
    const status = !W.saved
      ? W.dirty
        ? `<span class="wb-status warn"><i></i>Unsaved changes</span>`
        : `<span class="wb-status"><i></i>Draft</span>`
      : W.dirty
        ? `<span class="wb-status warn"><i></i>Unsaved changes</span>`
        : `<span class="wb-status ok">${ic('check', 12)}Saved ${W.savedAt}</span>`
    $('#wfxTitle').innerHTML = `
      <label class="wb-name" data-tip="Rename">
        <input id="wfName" value="${esc(W.name)}" placeholder="${esc(W.nodes.length ? autoName() : 'Untitled workflow')}" aria-label="Workflow name" spellcheck="false" />
      </label>
      ${status}
      ${W.saved ? `<span class="wb-sub">${W.published ? `Live · version ${W.published}` : 'Draft · not published yet'}</span>` : ''}`
    $('#wfxActions').innerHTML = `
      ${W.saved ? `<div class="wb-seg" id="wfSeg" role="tablist" aria-label="Workflow view"><button role="tab" class="${W.tab === 'workspace' ? 'on' : ''}" data-tab="workspace">Workspace</button><button role="tab" class="${W.tab === 'published' ? 'on' : ''}" data-tab="published">Published</button></div>` : ''}
      <button class="btn secondary wb-settings-btn${settingsIssues().length && W.nodes.length > 1 ? ' attn' : ''}" data-wf="settings">${ic('w-settings', 14)}Settings</button>
      ${
        W.saved && !W.dirty
          ? W.published && W.pubSnap === snapshot()
            ? `<button class="btn secondary" disabled>${ic('check', 13)}Published</button>`
            : `<button class="btn primary" data-wf="publish">${ready ? (W.published ? 'Publish changes' : 'Publish') : `Publish<span class="wb-count">${checklist().length}</span>`}</button>`
          : `<button class="btn primary" data-wf="save" ${W.nodes.length ? '' : 'disabled'} data-tip="${W.nodes.length ? 'Save workflow' : 'Add a trigger first'}" data-kbd="mod+s">Save</button>`
      }`
    hydrate($('#wfxTitle'))
    hydrate($('#wfxActions'))
    const seg = $('#wfSeg')
    if (seg) slideThumb(seg, (c) => c.classList.contains('on'))
    const inp = $('#wfName')
    inp.addEventListener('input', () => {
      W.name = inp.value
      W.dirty = true
      fitName(inp)
    })
    inp.addEventListener('change', () => renderHead())
    inp.addEventListener('keydown', (e) => e.key === 'Enter' && inp.blur())
    fitName(inp)
  }

  // ---- Canvas
  const NODE_W = 236
  const GAP = 64
  function renderCanvas() {
    const world = $('#wfWorld')
    const empty = $('#wfEmpty')
    const banner = $('#wfBanner')
    const canvas = $('#wfCanvas')
    canvas.classList.toggle('is-empty', !W.nodes.length)
    canvas.classList.toggle('published-view', W.saved && W.tab === 'published')
    if (W.saved && W.tab === 'published') {
      world.innerHTML = ''
      empty.innerHTML = W.published
        ? `<div class="wb-pub"><span class="wb-pub-badge">${ic('w-ok', 14)}Version ${W.published} is live</span><p>Runs from chat, the Workflows page or the CLI. Changes you make in Workspace stay as a draft until you publish again.</p><button class="btn secondary" data-soon="Running a workflow">${ic('w-play', 13)}Run now</button></div>`
        : `<div class="wb-pub"><b>Nothing published yet</b><p>Publish the workspace to create version 1. It then runs from chat, on a schedule or on an event.</p><button class="btn secondary" data-tab="workspace">Go to Workspace</button></div>`
      banner.innerHTML = ''
      return
    }
    // Empty: start with a trigger, or from a template, right on the canvas.
    if (!W.nodes.length) {
      world.innerHTML = ''
      banner.innerHTML = ''
      empty.innerHTML = `<div class="wb-start">
          <span class="wb-start-ic">${ic('w-play', 16)}</span>
          <h2>How should this workflow start?</h2>
          <p>Pick a trigger. You can change it later.</p>
          <div class="wb-start-opts">
            ${[
              ['manual', 'w-play', 'Manually', 'From chat, this page or the CLI'],
              ['schedule', 'w-cal', 'On a schedule', 'Every day, weekday or hour'],
              ['event', 'w-bell', 'When something happens', 'A Jira ticket or a GitHub event'],
            ]
              .map(([k, i, t, s]) => `<button class="wb-start-opt" data-start="${k}">${ic(i, 16)}<b>${t}</b><span>${s}</span></button>`)
              .join('')}
          </div>
          <div class="wb-start-or"><span>or start from a template</span></div>
          <div class="wb-start-tpls">
            ${TEMPLATES.slice(0, 3)
              .map((t) => `<button class="wb-tpl-mini" data-tpl="${t.id}"><b>${esc(t.name)}</b><span>${t.nodes().length} steps</span></button>`)
              .join('')}
            <button class="wb-tpl-all" id="wfAllTemplates">All templates ${ic('right', 13)}</button>
          </div>
        </div>`
      return
    }
    empty.innerHTML = ''
    // Readiness banner once saved.
    const list = checklist()
    banner.innerHTML =
      W.saved && list.length
        ? `<button class="wb-banner-pill" data-wf="publish">${ic('w-alert', 14)}${list.length === 1 ? '1 thing needs setup' : `${list.length} things need setup`} before you can publish<span>Review</span></button>`
        : ''
    const sel = W.panel && W.panel.t === 'node' ? W.panel.id : W.panel && W.panel.t === 'add' ? W.panel.after : null
    world.innerHTML =
      W.nodes
        .map((n, i) => {
          const iss = issues(n)
          const k = KIND[n.kind]
          const extra =
            n.kind === 'trigger' && n.how === 'manual'
              ? `<div class="wb-node-foot"><span>Starts from</span><b>Chat</b></div>`
              : n.kind === 'agent'
                ? `<div class="wb-node-foot grid"><span>Model</span><b>${MODELS.find((m) => m.id === n.model).name}</b><span>Effort</span><b>${n.effort[0].toUpperCase() + n.effort.slice(1)}</b>${n.structured ? '<span>Output</span><b>Structured</b>' : ''}</div>`
                : n.kind === 'ifelse'
                  ? `<div class="wb-node-foot branches"><span class="br yes">${n.on === 'passes' ? 'Passes' : 'Fails'} → next</span><span class="br no">Otherwise → stop</span></div>`
                  : ''
          return `${i ? `<span class="wb-link" style="left:${i * (NODE_W + GAP) - GAP}px;width:${GAP}px"><i></i></span>` : ''}
            <div class="wb-node${n.id === sel ? ' sel' : ''}${iss.length ? ' wb-needs-on' : ''}" data-node="${n.id}" style="left:${i * (NODE_W + GAP)}px" tabindex="0" role="button" aria-label="${k.label}: ${esc(title(n))}${iss.length ? ', needs setup' : ''}">
              <div class="wb-node-head">${ic(k.icon, 13)}<span>${k.label}</span>${iss.length ? `<em class="wb-needs">Needs setup</em>` : ''}<button class="icon-btn wb-node-menu" data-del="${n.id}" aria-label="Delete step" data-tip="${i ? 'Delete step' : 'Change trigger'}">${ic(i ? 'trash' : 'refresh', 13)}</button></div>
              <div class="wb-node-main"><span class="wb-node-ic">${ic(nodeIcon(n), 16)}</span><span class="wb-node-t"><b>${esc(title(n))}</b><small>${esc(sub(n))}</small></span></div>
              ${extra}
            </div>`
        })
        .join('') +
      `<button class="wb-add" data-add="${W.nodes[W.nodes.length - 1].id}" style="left:${W.nodes.length * (NODE_W + GAP) - GAP + 18}px" aria-label="Add a step" data-tip="Add a step">${ic('w-plus', 14)}</button>`
    if (W.nodes.length === 1) world.insertAdjacentHTML('beforeend', `<span class="wb-hint" style="left:${NODE_W + 56}px">Add the first step</span>`)
    world.style.width = W.nodes.length * (NODE_W + GAP) + 'px'
    layout()
  }
  function layout() {
    const world = $('#wfWorld')
    const canvas = $('#wfCanvas')
    if (!world || !canvas || !W.nodes.length) return
    $('#wfZoom').textContent = Math.round(W.zoom * 100) + '%'
    const cw = canvas.clientWidth
    const ch = canvas.clientHeight
    const ww = W.nodes.length * (NODE_W + GAP)
    const x = Math.max(32, (cw - ww * W.zoom) / 2)
    world.style.transform = `translate(${x}px, ${ch * 0.42 - 70 * W.zoom}px) scale(${W.zoom})`
  }
  function fit() {
    const canvas = $('#wfCanvas')
    if (!canvas || !W.nodes.length) return
    const ww = W.nodes.length * (NODE_W + GAP)
    W.zoom = Math.max(0.5, Math.min(1, (canvas.clientWidth - 64) / ww))
    layout()
  }
  // Refit whenever the canvas changes size (the step panel sliding in, the window resizing).
  const canvasRO = new ResizeObserver(() => W.nodes.length && fit())

  // ---- Inspector panel
  function renderPanel() {
    const panel = $('#wfPanel')
    const p = W.panel
    $('.wb-stage', body).classList.toggle('panel-open', !!p)
    if (!p) return (panel.innerHTML = '')
    if (p.t === 'settings') return (panel.innerHTML = settingsPanel()), hydrate(panel), wirePanel(panel)
    if (p.t === 'add') return (panel.innerHTML = addPanel(p)), hydrate(panel), wirePanel(panel)
    const n = byId(p.id)
    if (!n) return (W.panel = null), renderPanel()
    panel.innerHTML = nodePanel(n)
    hydrate(panel)
    wirePanel(panel)
  }
  const head = (eyebrow, t, back) => `<div class="wfp-head">
      ${back ? `<button class="icon-btn" data-back="${back}" aria-label="Back" data-tip="All step types">${ic('w-back', 14)}</button>` : ''}
      <span class="wfp-titles"><small>${esc(eyebrow)}</small><b>${esc(t)}</b></span>
      <button class="icon-btn" data-close-panel aria-label="Close" data-tip="Close" data-kbd="esc">${ic('close', 14)}</button>
    </div>`
  const radio = (name, value, cur, t, s, icon, extra = '') =>
    `<button class="wfp-opt${value === cur ? ' on' : ''}" role="radio" aria-checked="${value === cur}" data-set="${name}" data-val="${value}">${icon ? ic(icon, 15) : '<span class="wfp-dot"></span>'}<span class="wfp-opt-t"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${extra}</button>`
  const toggle = (name, on, t, s) =>
    `<div class="wfp-toggle"><span><b>${t}</b><small>${s}</small></span><button class="wb-switch${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-toggle="${name}" aria-label="${t}"><i></i></button></div>`
  function nextStep(n) {
    const i = idx(n.id)
    const nxt = W.nodes[i + 1]
    return `<div class="wfp-sec"><span class="wfp-label">Next step</span>${
      nxt
        ? `<button class="wfp-row" data-select="${nxt.id}">${ic(nodeIcon(nxt), 15)}<span>${esc(title(nxt))}</span>${ic('right', 13)}</button>`
        : `<button class="wfp-row add" data-add="${n.id}">${ic('w-plus', 15)}<span>Add the next step</span>${ic('right', 13)}</button>`
    }</div>`
  }
  function needsNote(n) {
    const iss = issues(n)
    return iss.length ? `<div class="wfp-needs">${ic('w-alert', 13)}<span>${iss.join(' · ')}</span></div>` : ''
  }

  function nodePanel(n) {
    if (n.kind === 'trigger') {
      return `${head('Trigger', title(n))}<div class="wfp-body">${needsNote(n)}
        <div class="wfp-sec"><span class="wfp-label">Start this workflow</span>
          ${radio('how', 'manual', n.how, 'Manually', 'From chat, the Workflows page or the CLI', 'w-play')}
          ${radio('how', 'schedule', n.how, 'On a schedule', 'Runs on its own at set times', 'w-cal')}
          ${radio('how', 'event', n.how, 'When something happens', 'A Jira ticket or a GitHub event', 'w-bell')}
        </div>
        ${
          n.how === 'schedule'
            ? `<div class="wfp-sec"><span class="wfp-label">When</span>${['Every weekday at 9:00', 'Every day at 9:00', 'Every hour'].map((v) => radio('schedule', v, n.schedule, v)).join('')}</div>`
            : n.how === 'event'
              ? `<div class="wfp-sec"><span class="wfp-label">Source</span>
                  ${radio('source', 'jira', n.source, 'Jira', W.jira ? 'Connected' : 'Not connected yet', 'w-ticket')}
                  ${radio('source', 'github', n.source, 'GitHub', 'Connected', 'f-github')}
                </div>
                ${n.source === 'jira' && !W.jira ? connectJira() : ''}
                ${n.source === 'jira' ? `<div class="wfp-sec"><span class="wfp-label">Event</span>${['Issue moves to In progress', 'Issue is created', 'Issue gets a label'].map((v) => radio('event', v, n.event, v)).join('')}</div>` : ''}`
              : ''
        }
        ${nextStep(n)}</div>`
    }
    if (n.kind === 'agent') {
      const a = AGENTS[n.agent]
      return `${head('Agent', a.name)}<div class="wfp-body">
        <div class="wfp-sec"><span class="wfp-label">Agent</span>
          <div class="wfp-card">${ic('f-agent', 16)}<span class="wfp-opt-t"><b>${a.name}</b><small>${a.sub}</small></span><button class="btn secondary sm" data-change-agent="${n.id}">Change</button></div>
        </div>
        <div class="wfp-sec"><span class="wfp-label">Model</span>
          ${MODELS.map((m) => radio('model', m.id, n.model, m.name, m.sub, null, m.rec ? '<em class="wfp-rec">Recommended</em>' : '')).join('')}
        </div>
        <div class="wfp-sec"><span class="wfp-label">Effort</span>
          <div class="wb-seg wide" data-effort role="radiogroup" aria-label="Effort">${['low', 'medium', 'high'].map((v) => `<button role="radio" class="${n.effort === v ? 'on' : ''}" aria-checked="${n.effort === v}" data-set="effort" data-val="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
          <small class="wfp-help">${n.effort === 'low' ? 'Fastest, fewer checks.' : n.effort === 'medium' ? 'Balanced speed and care.' : 'Takes longer and checks its work more.'}</small>
        </div>
        <div class="wfp-sec">${toggle('structured', n.structured, 'Structured output', 'Returns a pass or fail result that an If / else step can branch on')}</div>
        ${nextStep(n)}</div>`
    }
    if (n.kind === 'action') {
      const t = TOOLS[n.tool]
      return `${head('Action', n.act)}<div class="wfp-body">${needsNote(n)}
        <div class="wfp-sec"><span class="wfp-label">Tool</span>
          ${Object.entries(TOOLS).map(([k, v]) => radio('tool', k, n.tool, v.name, k === 'jira' ? (W.jira ? 'Connected' : 'Not connected yet') : k === 'github' ? 'Connected' : v.sub, v.icon)).join('')}
        </div>
        ${n.tool === 'jira' && !W.jira ? connectJira() : ''}
        <div class="wfp-sec"><span class="wfp-label">Action</span>${t.actions.map((v) => radio('act', v, n.act, v)).join('')}</div>
        ${
          n.tool === 'script'
            ? `<div class="wfp-sec"><label class="wfp-label" for="wfCmd">Command</label><input class="input mono" id="wfCmd" data-text="command" value="${esc(n.command)}" placeholder="pnpm test" /><small class="wfp-help">Runs in the sandbox, from the repository root.</small></div>`
            : n.tool === 'github'
              ? `<div class="wfp-sec"><span class="wfp-label">Repository</span>
                  <button class="wfp-row" data-wf="settings">${ic('f-github', 15)}<span>${project() && W.settings.apps.length ? esc(project().apps.filter((a) => W.settings.apps.includes(a.id)).map((a) => a.repo).join(', ')) : 'Uses the application in workflow settings'}</span>${ic('right', 13)}</button></div>
                <div class="wfp-sec">${toggle('draft', n.draft, 'Open as a draft', 'It cannot be merged until someone marks it ready')}</div>`
              : ''
        }
        ${nextStep(n)}</div>`
    }
    if (n.kind === 'approval') {
      return `${head('Approval', 'Approval gate')}<div class="wfp-body">${needsNote(n)}
        <div class="wfp-sec"><label class="wfp-label" for="wfMsg">Message</label>
          <textarea class="input" id="wfMsg" data-text="message" rows="3" placeholder="Review the draft before it opens a pull request">${esc(n.message)}</textarea>
          <small class="wfp-help">Shown to the person who approves this step. ${n.message ? '' : `<button class="linkish" data-suggest>Use the suggestion</button>`}</small></div>
        <div class="wfp-sec"><span class="wfp-label">Buttons when the run pauses</span>
          <div class="wfp-outcomes"><input class="input" data-text="approve" value="${esc(n.approve)}" aria-label="Approve button label" /><input class="input" data-text="reject" value="${esc(n.reject)}" aria-label="Reject button label" /></div>
          <small class="wfp-help">Rejecting stops the run.</small></div>
        ${nextStep(n)}</div>`
    }
    const prev = W.nodes[idx(n.id) - 1]
    return `${head('If / else', 'Branch on a result')}<div class="wfp-body">
      <div class="wfp-sec"><span class="wfp-label">Continue when ${esc(prev ? title(prev) : 'the step before')}</span>
        ${radio('on', 'passes', n.on, 'Passes', 'Otherwise the run stops here')}
        ${radio('on', 'fails', n.on, 'Fails', 'Use it to fix or report failures')}
      </div>${nextStep(n)}</div>`
  }
  function connectJira() {
    return `<div class="wfp-connect">${ic('w-ticket', 15)}<span><b>Connect Jira</b><small>${W.jiraConnecting ? 'Waiting for Atlassian to confirm in the tab that opened…' : 'Allow Revolte to read and update your Jira issues.'}</small></span>
      <button class="btn primary sm" data-connect-jira ${W.jiraConnecting ? 'disabled' : ''}>${W.jiraConnecting ? '<span class="wb-spin"></span>Connecting' : 'Connect'}</button></div>`
  }

  function addPanel(p) {
    const after = byId(p.after)
    const where = after ? title(after) : 'the trigger'
    if (p.step === 'agent')
      return `${head('After ' + where, 'Choose an agent', 'root')}<div class="wfp-body"><div class="wfp-sec">
        ${Object.entries(AGENTS).map(([k, a]) => `<button class="wfp-opt" data-pick-agent="${k}">${ic('f-agent', 15)}<span class="wfp-opt-t"><b>${a.name}</b><small>${a.sub}</small></span>${ic('right', 13)}</button>`).join('')}
      </div></div>`
    if (p.step === 'tool')
      return `${head('After ' + where, 'Choose a tool', 'root')}<div class="wfp-body"><div class="wfp-sec">
        ${Object.entries(TOOLS).map(([k, t]) => `<button class="wfp-opt" data-pick-tool="${k}">${ic(t.icon, 15)}<span class="wfp-opt-t"><b>${t.name}</b><small>${t.sub}</small></span>${k === 'jira' && !W.jira ? '<em class="wfp-rec muted">Needs connecting</em>' : k === 'github' ? '<em class="wfp-rec ok">Connected</em>' : ''}${ic('right', 13)}</button>`).join('')}
      </div></div>`
    const canBranch = after && after.kind === 'agent' && after.structured
    const types = [
      ['agent', 'f-agent', 'Agent', 'An AI agent that plans, builds, tests or reviews', true],
      ['action', 'w-zap', 'Action', 'Do something in a connected tool, or run a script', true],
      ['approval', 'w-approval', 'Approval', 'Pause until a person approves or rejects', false],
      ['ifelse', 'w-split', 'If / else', 'Take a different path when a check passes or fails', false],
    ]
    const q = (W.addQ || '').toLowerCase()
    return `${head('After ' + where, 'Add a step')}<div class="wfp-body">
      <label class="wfp-search">${ic('w-search', 14)}<input id="wfAddQ" placeholder="Search steps" value="${esc(W.addQ || '')}" autocomplete="off" /></label>
      <div class="wfp-sec">
        ${types
          .filter(([, , t, s]) => !q || (t + s).toLowerCase().includes(q))
          .map(([k, i, t, s, more]) => {
            const off = k === 'ifelse' && !canBranch
            const tag = off ? 'div' : 'button'
            return `<${tag} class="wfp-opt${off ? ' off' : ''}" ${off ? '' : `data-add-kind="${k}"`}>${ic(i, 15)}<span class="wfp-opt-t"><b>${t}</b><small>${
              off
                ? after && after.kind === 'agent'
                  ? `Turn on Structured output in ${esc(title(after))} to branch on its result.`
                  : 'Comes after an agent that returns a structured result.'
                : s
            }</small>${off && after && after.kind === 'agent' ? `<button type="button" class="linkish" data-enable-structured="${after.id}">Turn it on</button>` : ''}</span>${more ? ic('right', 13) : ''}</${tag}>`
          })
          .join('')}
      </div>
      <p class="wfp-foot-note">${ic('w-sparkles', 12)}The step is added after ${esc(where)}.</p>
    </div>`
  }

  function settingsPanel() {
    const pr = project()
    return `${head('Workflow', 'Settings')}<div class="wfp-body">
      <p class="wfp-intro">These apply to every run of this workflow.</p>
      <div class="wfp-sec"><span class="wfp-label">Project</span>
        ${PROJECTS.map((p) => radio('project', p.id, W.settings.project, p.name, `${p.apps.length} application${p.apps.length > 1 ? 's' : ''}`, 'l-folder')).join('')}
      </div>
      ${
        pr
          ? `<div class="wfp-sec"><span class="wfp-label">Applications agents can change</span>
              ${pr.apps.map((a) => `<button class="wfp-opt check${W.settings.apps.includes(a.id) ? ' on' : ''}" role="checkbox" aria-checked="${W.settings.apps.includes(a.id)}" data-app-pick="${a.id}"><span class="wfp-box">${ic('check', 12)}</span><span class="wfp-opt-t"><b>${a.name}</b><small>${a.repo}</small></span></button>`).join('')}
              <small class="wfp-help">Only the selected applications are used. Others in the project are not touched.</small></div>`
          : `<div class="wfp-sec"><small class="wfp-help">Pick a project to choose which of its applications agents can change.</small></div>`
      }
    </div>
    <div class="wfp-foot"><button class="btn primary" data-close-panel>Done</button></div>`
  }

  // ---- Panel interactions
  function wirePanel(panel) {
    panel.oninput = (e) => {
      const t = e.target.closest('[data-text]')
      if (t && W.panel && W.panel.t === 'node') {
        const n = byId(W.panel.id)
        n[t.dataset.text] = t.value
        W.dirty = true
        clearTimeout(W.typeT)
        W.typeT = setTimeout(() => (commit(), renderCanvas(), renderHead(), refreshNeeds(n)), 250)
      }
      if (e.target.id === 'wfAddQ') {
        W.addQ = e.target.value
        const pos = e.target.selectionStart
        renderPanel()
        const inp = $('#wfAddQ')
        inp.focus()
        inp.setSelectionRange(pos, pos)
      }
    }
    const seg = $('[data-effort]', panel)
    if (seg) slideThumb(seg, (c) => c.classList.contains('on'))
  }
  // Keep the "needs setup" note in the panel current without re-rendering inputs while typing.
  function refreshNeeds(n) {
    const panel = $('#wfPanel')
    const old = $('.wfp-needs', panel)
    const iss = issues(n)
    if (old && !iss.length) old.remove()
    if (old && iss.length) old.querySelector('span').textContent = iss.join(' · ')
  }

  // ---------------------------------------------------------------- Actions
  function addNode(kind, opt) {
    const after = W.panel && W.panel.t === 'add' ? W.panel.after : W.nodes[W.nodes.length - 1].id
    const n = kind === 'agent' ? agent(opt) : kind === 'action' ? action(opt) : kind === 'approval' ? approval() : ifelse()
    W.nodes.splice(idx(after) + 1, 0, n)
    W.addQ = ''
    W.panel = { t: 'node', id: n.id }
    commit()
    render()
    fit()
  }
  function select(id) {
    W.panel = { t: 'node', id }
    render()
  }
  const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  document.addEventListener('click', (e) => {
    if (shell.dataset.app !== 'workflows') return
    const t = e.target
    const q = (sel) => t.closest(sel)
    let el
    if ((el = q('[data-start]'))) {
      W.nodes = [trig(el.dataset.start)]
      W.panel = { t: 'node', id: W.nodes[0].id }
      commit()
      return render()
    }
    if ((el = q('[data-tpl]'))) return useTemplate(el.dataset.tpl)
    if (q('#wfAllTemplates') || q('#wfToTemplates')) return (W.view = 'templates'), render()
    if ((el = q('[data-del]'))) {
      e.stopPropagation()
      const i = idx(+el.dataset.del)
      if (i === 0) return (W.panel = { t: 'node', id: W.nodes[0].id }), render()
      const removed = W.nodes.splice(i, 1)[0]
      if (W.panel && (W.panel.id === removed.id || W.panel.after === removed.id)) W.panel = null
      commit()
      render()
      return toast(`Removed ${title(removed)}. Press ${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+'}Z to undo.`)
    }
    if ((el = q('[data-add]'))) return (W.panel = { t: 'add', after: +el.dataset.add, step: 'root' }), (W.addQ = ''), render()
    if ((el = q('[data-node]'))) return select(+el.dataset.node)
    if ((el = q('[data-select]'))) return select(+el.dataset.select)
    if ((el = q('[data-enable-structured]'))) {
      e.stopPropagation()
      byId(+el.dataset.enableStructured).structured = true
      commit()
      return render()
    }
    if ((el = q('[data-add-kind]'))) {
      if (el.getAttribute('aria-disabled')) return
      const k = el.dataset.addKind
      if (k === 'agent' || k === 'action') return (W.panel = { ...W.panel, step: k === 'agent' ? 'agent' : 'tool' }), renderPanel()
      return addNode(k)
    }
    if ((el = q('[data-pick-agent]'))) {
      if (W.panel.t === 'node') {
        const n = byId(W.panel.id)
        n.agent = el.dataset.pickAgent
        commit()
        return render()
      }
      return addNode('agent', el.dataset.pickAgent)
    }
    if ((el = q('[data-pick-tool]'))) return addNode('action', el.dataset.pickTool)
    if ((el = q('[data-change-agent]'))) return changeAgentPanel(+el.dataset.changeAgent)
    if ((el = q('[data-back]'))) return (W.panel = { ...W.panel, step: 'root' }), renderPanel()
    if (q('[data-close-panel]')) return (W.panel = null), render()
    if ((el = q('[data-set]'))) {
      const name = el.dataset.set
      const val = el.dataset.val
      if (name === 'project') {
        if (W.settings.project !== val) W.settings = { project: val, apps: PROJECTS.find((p) => p.id === val).apps.slice(0, 1).map((a) => a.id) }
      } else {
        const n = byId(W.panel.id)
        n[name] = val
        if (name === 'tool') n.act = TOOLS[val].actions[0]
      }
      commit()
      return render()
    }
    if ((el = q('[data-app-pick]'))) {
      const id = el.dataset.appPick
      const a = W.settings.apps
      W.settings.apps = a.includes(id) ? a.filter((x) => x !== id) : [...a, id]
      commit()
      return render()
    }
    if ((el = q('[data-toggle]'))) {
      const n = byId(W.panel.id)
      n[el.dataset.toggle] = !n[el.dataset.toggle]
      commit()
      return render()
    }
    if (q('[data-suggest]')) {
      const n = byId(W.panel.id)
      n.message = 'Review the draft before it opens a pull request'
      commit()
      return render()
    }
    if (q('[data-connect-jira]')) {
      W.jiraConnecting = true
      renderPanel()
      return setTimeout(() => {
        W.jiraConnecting = false
        W.jira = true
        toast('Jira is connected')
        render()
      }, 2200)
    }
    if ((el = q('[data-tab]')) && q('#wfx')) {
      W.tab = el.dataset.tab
      W.panel = null
      return render()
    }
    if ((el = q('[data-wf]'))) {
      const a = el.dataset.wf
      if (a === 'undo') return undo()
      if (a === 'redo') return redo()
      if (a === 'zoom-in') return (W.zoom = Math.min(1.6, +(W.zoom + 0.1).toFixed(2))), layout()
      if (a === 'zoom-out') return (W.zoom = Math.max(0.4, +(W.zoom - 0.1).toFixed(2))), layout()
      if (a === 'zoom-reset') return (W.zoom = 1), layout()
      if (a === 'fit') return fit()
      if (a === 'settings') return (W.panel = W.panel && W.panel.t === 'settings' ? null : { t: 'settings' }), render()
      if (a === 'save') return openSave()
      if (a === 'publish') return openPublish()
    }
    if ((el = q('[data-tpl-filter]'))) return (W.filter = el.dataset.tplFilter), renderTemplates()
  })
  function changeAgentPanel(id) {
    const n = byId(id)
    const panel = $('#wfPanel')
    panel.innerHTML = `${head('Agent', 'Change agent')}<div class="wfp-body"><div class="wfp-sec">
      ${Object.entries(AGENTS).map(([k, a]) => `<button class="wfp-opt${k === n.agent ? ' on' : ''}" data-pick-agent="${k}">${ic('f-agent', 15)}<span class="wfp-opt-t"><b>${a.name}</b><small>${a.sub}</small></span>${k === n.agent ? ic('check', 14) : ''}</button>`).join('')}
    </div></div>`
    hydrate(panel)
  }
  function useTemplate(id) {
    const t = TEMPLATES.find((x) => x.id === id)
    reset()
    W.nodes = t.nodes()
    W.name = t.name
    W.view = 'builder'
    const first = W.nodes.find((n) => issues(n).length)
    W.panel = first ? { t: 'node', id: first.id } : null
    commit()
    render()
    fit()
  }

  // Canvas keyboard: Delete removes the selected step, Esc closes the panel, ⌘Z / ⌘S.
  document.addEventListener('keydown', (e) => {
    if (shell.dataset.app !== 'workflows' || W.view !== 'builder') return
    const typing = e.target.matches('input, textarea')
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 's') return e.preventDefault(), W.nodes.length && (W.saved && !W.dirty ? toast('Already saved') : openSave())
    if (typing) return
    if (mod && e.key.toLowerCase() === 'z') return e.preventDefault(), e.shiftKey ? redo() : undo()
    if (e.key === 'Escape' && W.panel && !$('#wfModal').classList.contains('open')) return (W.panel = null), render()
    if ((e.key === 'Delete' || e.key === 'Backspace') && W.panel && W.panel.t === 'node') {
      const del = $(`[data-del="${W.panel.id}"]`)
      if (del && idx(W.panel.id) > 0) del.click()
    }
    if (e.key === 'Enter' && e.target.matches('[data-node]')) select(+e.target.dataset.node)
  })

  // ---------------------------------------------------------------- Save + publish dialogs
  const modal = $('#wfModal')
  function openModal(html, onSubmit) {
    modal.innerHTML = `<div class="backdrop" data-mclose></div>${html}`
    hydrate(modal)
    modal.classList.add('open')
    modal.setAttribute('aria-hidden', 'false')
    const form = $('form', modal)
    form.onsubmit = (e) => (e.preventDefault(), onSubmit(form))
    modal.onclick = (e) => {
      if (e.target.closest('[data-mclose]')) closeModal()
      const s = e.target.closest('[data-mset]')
      if (s) {
        // Project / application picked right inside the save dialog.
        if (s.dataset.mset === 'project') W.settings = { project: s.dataset.val, apps: PROJECTS.find((p) => p.id === s.dataset.val).apps.slice(0, 1).map((a) => a.id) }
        else W.settings.apps = W.settings.apps.includes(s.dataset.val) ? W.settings.apps.filter((x) => x !== s.dataset.val) : [...W.settings.apps, s.dataset.val]
        const keep = { name: $('#wfSaveName', modal).value, desc: $('#wfSaveDesc', modal).value }
        openSave(keep)
      }
      const go = e.target.closest('[data-goto]')
      if (go) {
        closeModal()
        W.tab = 'workspace'
        const v = go.dataset.goto
        W.panel = v === 'settings' ? { t: 'settings' } : v === 'add' ? { t: 'add', after: W.nodes[W.nodes.length - 1].id, step: 'root' } : { t: 'node', id: +v }
        render()
      }
    }
    setTimeout(() => ($('[autofocus]', modal) || $('button.primary', modal)).focus(), 60)
  }
  function closeModal() {
    modal.classList.remove('open')
    modal.setAttribute('aria-hidden', 'true')
  }
  document.addEventListener('keydown', (e) => e.key === 'Escape' && modal.classList.contains('open') && closeModal())

  function openSave(keep) {
    const pr = project()
    const nm = keep ? keep.name : W.name || autoName()
    const steps = W.nodes.length - 1
    const pending = W.nodes.filter((n) => issues(n).length).length
    openModal(
      `<form class="modal wb-save" role="dialog" aria-modal="true" aria-labelledby="wfSaveT">
        <header class="modal-head"><h2 id="wfSaveT">${W.saved ? 'Save changes' : 'Save workflow'}</h2><button type="button" class="icon-btn" data-mclose aria-label="Close">${ic('close', 14)}</button></header>
        <div class="modal-body">
          <div class="field"><label class="flabel" for="wfSaveName">Name</label><input class="input" id="wfSaveName" value="${esc(nm)}" autocomplete="off" autofocus required /></div>
          <div class="field"><label class="flabel" for="wfSaveDesc">Description <em class="wb-optional">Optional</em></label><textarea class="input" id="wfSaveDesc" rows="2" placeholder="What it does and when your team should use it">${esc(keep ? keep.desc : W.desc || '')}</textarea></div>
          <div class="field"><span class="flabel">Project</span>
            <div class="wb-chips">${PROJECTS.map((p) => `<button type="button" class="wb-chip${W.settings.project === p.id ? ' on' : ''}" data-mset="project" data-val="${p.id}">${ic('l-folder', 13)}${esc(p.name)}</button>`).join('')}</div>
            ${pr ? `<span class="flabel sub">Applications agents can change</span><div class="wb-chips">${pr.apps.map((a) => `<button type="button" class="wb-chip${W.settings.apps.includes(a.id) ? ' on' : ''}" data-mset="app" data-val="${a.id}">${ic(W.settings.apps.includes(a.id) ? 'check' : 'f-app', 13)}${esc(a.name)}</button>`).join('')}</div>` : ''}
          </div>
          <div class="wb-sum">
            <span>${ic('f-workflow', 13)}${W.nodes.length} step${W.nodes.length > 1 ? 's' : ''} · ${esc(title(W.nodes[0]))}</span>
            ${pending ? `<span class="warn">${ic('w-alert', 13)}${pending} step${pending > 1 ? 's need' : ' needs'} setup. You can save a draft and finish later.</span>` : steps ? `<span class="ok">${ic('w-ok', 13)}Every step is set up</span>` : ''}
          </div>
        </div>
        <footer class="modal-foot"><span>Saved for everyone in the project.</span><button type="button" class="btn ghost" data-mclose>Cancel</button><button type="submit" class="btn primary" ${pr && W.settings.apps.length ? '' : 'disabled'}>${W.saved ? 'Save changes' : 'Save workflow'}</button></footer>
      </form>`,
      (form) => {
        W.name = $('#wfSaveName', form).value.trim() || autoName()
        W.desc = $('#wfSaveDesc', form).value
        W.saved = true
        W.dirty = false
        W.savedAt = 'at ' + stamp()
        storeEntry()
        closeModal()
        W.panel = null
        render()
        toast('Workflow saved')
      }
    )
  }

  // Keep the sidebar list (and what reopening a saved workflow restores) in step with the builder.
  function storeEntry() {
    const state = JSON.stringify({ nodes: W.nodes, settings: W.settings, name: W.name, desc: W.desc, saved: true, savedAt: W.savedAt, published: W.published, pubSnap: W.pubSnap, tab: 'workspace' })
    const entry = { name: W.name, state, published: W.published }
    if (W.savedId != null) W.list[W.savedId] = entry
    else W.savedId = W.list.push(entry) - 1
  }
  function openPublish() {
    const list = checklist()
    if (!list.length) {
      return openModal(
        `<form class="modal wb-save" role="dialog" aria-modal="true" aria-labelledby="wfPubT">
          <header class="modal-head"><h2 id="wfPubT">Publish version ${W.published + 1}</h2><button type="button" class="icon-btn" data-mclose aria-label="Close">${ic('close', 14)}</button></header>
          <div class="modal-body"><p class="wb-pub-copy">Your team can run <b>${esc(W.name)}</b> from chat, the Workflows page or the CLI. Later edits stay in Workspace until you publish again.</p>
            <div class="wb-sum"><span class="ok">${ic('w-ok', 13)}Every step is set up</span><span>${ic('l-folder', 13)}${esc(project().name)} · ${W.settings.apps.length} application${W.settings.apps.length > 1 ? 's' : ''}</span></div></div>
          <footer class="modal-foot"><span></span><button type="button" class="btn ghost" data-mclose>Cancel</button><button type="submit" class="btn primary">Publish</button></footer>
        </form>`,
        () => {
          W.published += 1
          W.pubSnap = snapshot()
          storeEntry()
          closeModal()
          W.tab = 'published'
          render()
          toast(`Version ${W.published} is live`)
        }
      )
    }
    openModal(
      `<form class="modal wb-save" role="dialog" aria-modal="true" aria-labelledby="wfPubT">
        <header class="modal-head"><h2 id="wfPubT">Finish setup to publish</h2><button type="button" class="icon-btn" data-mclose aria-label="Close">${ic('close', 14)}</button></header>
        <div class="modal-body"><p class="wb-pub-copy">${list.length === 1 ? 'One thing is left.' : `${list.length} things are left.`} Your draft is saved, so you can finish now or later.</p>
          <div class="wb-check">${list
            .map((it) => `<button type="button" class="wb-check-row" data-goto="${it.settings ? 'settings' : it.add ? 'add' : it.id}"><span class="wb-check-dot"></span><span><b>${esc(it.label)}</b><small>${esc(it.why)}</small></span>${ic('right', 13)}</button>`)
            .join('')}</div></div>
        <footer class="modal-foot"><span></span><button type="button" class="btn ghost" data-mclose>Later</button><button type="submit" class="btn primary">Fix the first one</button></footer>
      </form>`,
      () => $('.wb-check-row', modal).click()
    )
  }

  // ---------------------------------------------------------------- Templates page
  const fmtUses = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n))
  const initials = (n) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const CATS = ['Build', 'Review', 'Test', 'Security', 'Ops']
  const SORTS = [['popular', 'Most used'], ['new', 'Newest'], ['az', 'Name'], ['steps', 'Fewest steps']]
  // Template card: icon tile, title, one-line summary, two tags (type + category).
  function tplCard(t) {
    const steps = t.nodes()
    return `<button class="wb-t4" data-tpl="${t.id}" data-cat="${t.tag}">
      <span class="wb-t4-top"><span class="wb-t3-tile">${ic(nodeIcon(steps[0]), 14)}</span><span class="wb-t4-cat">${t.tag}</span></span>
      <b>${esc(t.name)}</b>
      <small>${esc(t.sub)}</small>
    </button>`
  }
  const COLLECTIONS = [
    { cat: 'Build', name: 'Ship features end to end', sub: 'From a chat or a ticket to a reviewed pull request.' },
    { cat: 'Review', name: 'Code review starter pack', sub: 'Drop-in reviews that make every PR faster.' },
    { cat: 'Security', name: 'Security essentials', sub: 'Dependency audits and secret scanning on every change.' },
  ]
  function dd(id, label, value, open, items) {
    return `<div class="wb-dd">
      <button class="wb-dd-btn${open ? ' open' : ''}" data-dd="${id}" aria-haspopup="menu" aria-expanded="${open}">${label}${value ? `<b>${value}</b>` : ''}${ic('down', 12)}</button>
      ${open ? `<div class="menu wb-dd-menu" role="menu">${items}</div>` : ''}
    </div>`
  }
  function renderTemplates() {
    $('#wfxTitle').innerHTML = `<span class="wb-page-t">Templates</span>`
    $('#wfxActions').innerHTML = ''
    W.cats = W.cats || []
    W.sort = W.sort || 'popular'
    const q = W.q.toLowerCase()
    let items = TEMPLATES.filter((t) => (!W.cats.length || W.cats.includes(t.tag)) && (!q || (t.name + t.sub + t.by + t.tag).toLowerCase().includes(q))).slice()
    if (W.sort === 'popular') items.sort((a, b) => b.uses - a.uses)
    if (W.sort === 'new') items.reverse()
    if (W.sort === 'az') items.sort((a, b) => a.name.localeCompare(b.name))
    if (W.sort === 'steps') items.sort((a, b) => a.nodes().length - b.nodes().length)
    const browsing = !q && !W.cats.length
    const cur = W.cats[0] || 'All'
    W.iconStyle = W.iconStyle || 'mono'
    W.glyph = W.glyph || 'line'
    body.innerHTML = `<div class="wb-tpls t3" data-icons="${W.iconStyle}" data-glyph="${W.glyph}">
        <div class="wb-t3-hero">
          <h1>Workflow templates</h1>
          <label class="wb-hero-search wb-t3-big">${ic('w-search', 17)}<input id="wfTplQ" placeholder="Search templates" value="${esc(W.q)}" autocomplete="off" />${W.q ? `<button class="icon-btn" id="wfClearQ2" aria-label="Clear search">${ic('close', 12)}</button>` : '<kbd>/</kbd>'}</label>
        </div>
        <section class="wb-t3-sec">
          <div class="wb-t3-head"><div class="wb-seg wb-cat-tabs" id="wfCatTabs" role="tablist" aria-label="Category">${['All', ...CATS]
            .map((c) => `<button role="tab" aria-selected="${cur === c}" class="${cur === c ? 'on' : ''}" data-pill="${c}">${c}<span>${c === 'All' ? TEMPLATES.length : TEMPLATES.filter((t) => t.tag === c).length}</span></button>`)
            .join('')}</div><span class="grow"></span>
            <div class="wb-iconvar" role="radiogroup" aria-label="Icon style (for review)"><span>Icons</span>${[
              ['mono', 'Gray + white'],
              ['tint', 'Gray + colour'],
              ['fill', 'Filled'],
              ['invert', 'White'],
            ]
              .map(([k, l]) => `<button role="radio" aria-checked="${W.iconStyle === k}" class="${W.iconStyle === k ? 'on' : ''}" data-iconvar="${k}" data-tip="${l}"><i class="wb-iv-sw ${k}"></i></button>`)
              .join('')}<span class="wb-iv-sep"></span>${[
              ['line', 'Outline icons'],
              ['solid', 'Filled icons'],
            ]
              .map(([k, l]) => `<button role="radio" aria-checked="${W.glyph === k}" class="${W.glyph === k ? 'on' : ''}" data-glyphvar="${k}" data-tip="${l}">${ic('w-play', 12)}</button>`)
              .join('')}</div>
            ${dd('sort', 'Sort', SORTS.find(([k]) => k === W.sort)[1], W.dd === 'sort', SORTS.map(([k, l]) => `<button type="button" role="menuitemradio" aria-checked="${W.sort === k}" data-sort-pick="${k}">${l}${W.sort === k ? ic('check', 13) : ''}</button>`).join(''))}
          </div>
          <div class="wb-t3-grid">${
            items.length ? items.slice(0, W.showAll ? items.length : 16).map(tplCard).join('') : `<p class="wb-none">No templates match. <button class="linkish" id="wfClearQ">Clear search and filters</button></p>`
          }</div>
          ${items.length > 16 && !W.showAll ? `<div class="wb-more"><button class="btn secondary" id="wfShowAll">Show ${items.length - 16} more</button></div>` : ''}
        </section>
      </div>`
    hydrate(body)
    const inp = $('#wfTplQ')
    inp.oninput = () => {
      W.q = inp.value
      const pos = inp.selectionStart
      renderTemplates()
      const n = $('#wfTplQ')
      n.focus()
      n.setSelectionRange(pos, pos)
    }
    const clr = $('#wfClearQ')
    if (clr) clr.onclick = () => ((W.q = ''), (W.cats = []), renderTemplates())
    const more = $('#wfShowAll')
    if (more) more.onclick = () => ((W.showAll = true), renderTemplates())
    const clr2 = $('#wfClearQ2')
    if (clr2) clr2.onclick = (e) => (e.preventDefault(), (W.q = ''), renderTemplates(), $('#wfTplQ').focus())
    slideThumb($('#wfCatTabs'), (c) => c.classList.contains('on'))
    $$('[data-iconvar]', body).forEach((b) => (b.onclick = () => ((W.iconStyle = b.dataset.iconvar), renderTemplates())))
    $$('[data-glyphvar]', body).forEach((b) => (b.onclick = () => ((W.glyph = b.dataset.glyphvar), renderTemplates())))
    $$('[data-pill]', body).forEach(
      (b) =>
        (b.onclick = () => {
          W.cats = b.dataset.pill === 'All' ? [] : [b.dataset.pill]
          renderTemplates()
          if (b.classList.contains('wb-col')) $('.wb-tpls', body).scrollTop = 0
        })
    )
    renderSidebar()
  }
  // "/" jumps to the template search.
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || shell.dataset.app !== 'workflows' || W.view !== 'templates' || e.target.matches('input, textarea')) return
    e.preventDefault()
    $('#wfTplQ').focus()
  })
  document.addEventListener('click', (e) => {
    if (shell.dataset.app !== 'workflows' || W.view !== 'templates') return
    const t = e.target
    const ddb = t.closest('[data-dd]')
    if (ddb) return (W.dd = W.dd === ddb.dataset.dd ? null : ddb.dataset.dd), renderTemplates()
    const cp = t.closest('[data-cat-pick]')
    if (cp) {
      const c = cp.dataset.catPick
      W.cats = W.cats.includes(c) ? W.cats.filter((x) => x !== c) : [...W.cats, c]
      return renderTemplates()
    }
    if (t.closest('[data-cat-clear]')) return (W.cats = []), (W.dd = null), renderTemplates()
    const sp = t.closest('[data-sort-pick]')
    if (sp) return (W.sort = sp.dataset.sortPick), (W.dd = null), renderTemplates()
    if (W.dd && !t.closest('.wb-dd')) (W.dd = null), renderTemplates()
  })
  document.addEventListener('keydown', (e) => e.key === 'Escape' && W.dd && ((W.dd = null), renderTemplates()))

  // Leaving with unsaved work: keep it (it is still there when you come back).
  window.__wf = { W, setMode, render }
})()
