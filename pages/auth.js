import { layout, sectionHead, esc } from '../lib/html.js';

export function authPage(req, { pending, active, authMd, cartCount }) {
  const content = `
<section class="chapter" style="padding-top:clamp(34px,6vh,64px)">
  <div class="wrap">
    ${sectionHead({
      num: '01',
      kicker: 'auth.md · identity for software that acts',
      title: 'Agent authentication',
      lede: 'Agents don’t fill in password forms — they follow a contract. Ours is published at <code>/.well-known/auth.md</code>: the agent requests a session, <strong>you</strong> approve a short code right here, and the agent polls for its bearer token. Watch it happen live below.',
    })}

    <div class="authgrid">
      <div class="session-card" id="handshake-card">
        <div class="session-state"><i class="dot" id="auth-dot"></i><span class="st" id="auth-state">No handshake in flight</span></div>
        <h3 style="margin:0 0 10px">Approval desk</h3>
        <p style="font-size:.95rem;color:var(--ice-dim)">When an agent requests a session, its code appears here for a human to approve. That’s the whole trick: <em>software asks, people decide.</em></p>
        <div id="pending-list">${pendingList(pending)}</div>
      </div>

      <div class="session-card">
        <div class="session-state"><i class="dot on"></i><span class="st">Try the handshake</span></div>
        <h3 style="margin:0 0 10px">Play the agent</h3>
        <p style="font-size:.95rem;color:var(--ice-dim)">Press the button to do exactly what an agent would do — call the <code>begin_agent_session</code> WebMCP tool. A code will appear on the approval desk to your left. Approve it, and watch the token arrive.</p>
        <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-mint" id="simulate-agent" type="button">Request a session as “demo-agent”</button>
        </div>
        <div id="agent-view" style="margin-top:16px"></div>
      </div>
    </div>

    <div id="active-sessions" style="margin-top:26px">${activeList(active)}</div>
  </div>
</section>

<section class="chapter band" aria-label="The contract">
  <div class="wrap">
    ${sectionHead({
      num: '02',
      kicker: 'The contract, verbatim',
      title: 'What agents read',
      lede: 'This is the actual <code>/.well-known/auth.md</code> this server responds with — the same convention WorkOS proposes for agent-readable authentication. Markdown, because agents read documentation better than they reverse-engineer login forms.',
    })}
    <div class="mdview">
      <div class="mdview-head">
        <span class="k" style="color:rgba(255,255,255,.85)">/.well-known/auth.md</span>
        <a class="btn btn-ghost btn-sm" href="/.well-known/auth.md">Raw file</a>
      </div>
      <pre>${esc(authMd)}</pre>
    </div>
  </div>
</section>`;

  const extraScripts = `
<script>
(function(){
  var fmtScopes = function(sc){ return (sc||[]).join(' '); };
  function escq(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }

  function renderPending(list){
    var el = document.getElementById('pending-list');
    var dot = document.getElementById('auth-dot');
    var state = document.getElementById('auth-state');
    if(!list.length){
      el.innerHTML = '<p class="k" style="margin-top:16px">— desk clear —</p>';
      dot.classList.remove('on');
      state.textContent = 'No handshake in flight';
      return;
    }
    dot.classList.add('on');
    state.textContent = list.length + ' agent(s) awaiting approval';
    el.innerHTML = list.map(function(s){
      return '<div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">'+
        '<p class="k">agent · <b style="color:var(--white)">'+escq(s.agent_name)+'</b> requests <b style="color:var(--white)">'+escq(fmtScopes(s.scopes))+'</b></p>'+
        '<div class="devicecode">'+escq(s.user_code)+'</div>'+
        '<div style="display:flex;gap:10px">'+
        '<button class="btn btn-mint btn-sm" data-approve="'+escq(s.id)+'">Approve</button>'+
        '<button class="btn btn-ghost btn-sm" data-deny="'+escq(s.id)+'">Deny</button>'+
        '</div></div>';
    }).join('');
  }

  function renderActive(list){
    var el = document.getElementById('active-sessions');
    if(!list.length){ el.innerHTML=''; return; }
    el.innerHTML = '<div class="session-card active">'+
      '<div class="session-state"><i class="dot on"></i><span class="st">'+list.length+' authorized agent session(s)</span></div>'+
      list.map(function(s){
        return '<ul class="scopelist" style="margin-bottom:4px"><li><b>'+escq(s.agent_name)+'</b> · '+escq(fmtScopes(s.scopes))+' · expires '+escq((s.token_expires_at||'').slice(11,19))+'Z</li></ul>';
      }).join('')+'</div>';
  }

  async function refresh(){
    try{
      var r = await fetch('/api/agent/sessions');
      var d = await r.json();
      renderPending(d.pending||[]);
      renderActive(d.active||[]);
    }catch(e){}
  }

  document.addEventListener('click', async function(e){
    var ap = e.target.closest && e.target.closest('[data-approve]');
    var dn = e.target.closest && e.target.closest('[data-deny]');
    if(!ap && !dn) return;
    var id = ap ? ap.dataset.approve : dn.dataset.deny;
    await fetch('/api/agent/sessions/'+encodeURIComponent(id)+'/'+(ap?'approve':'deny'), {method:'POST'});
    window.Bloomwire.touch('#handshake-card');
    refresh();
  });

  var pollTimer = null;
  document.getElementById('simulate-agent').addEventListener('click', async function(){
    var out = await window.Bloomwire.invokeTool('begin_agent_session', {agent_name:'demo-agent'});
    var d = JSON.parse(out.content[0].text);
    var view = document.getElementById('agent-view');
    view.innerHTML = '<p class="k">agent’s view · polling <b style="color:var(--white)">'+escq(d.session.id)+'</b></p>'+
      '<div class="tokenbox" id="agent-token">status: pending — waiting for a human to approve '+escq(d.session.user_code)+' …</div>';
    refresh();
    if(pollTimer) clearInterval(pollTimer);
    var pollFails = 0;
    pollTimer = setInterval(async function(){
      var box = document.getElementById('agent-token');
      try{
        var res = await window.Bloomwire.invokeTool('poll_agent_session', {session_id: d.session.id});
        pollFails = 0;
        var pd = JSON.parse(res.content[0].text);
        if(pd.session.status === 'approved'){
          clearInterval(pollTimer);
          box.textContent = 'status: approved ✓\\nAuthorization: Bearer '+pd.session.token+'\\nscopes: '+fmtScopes(pd.session.scopes)+'\\nexpires: '+pd.session.token_expires_at+'\\n\\n(demo note: real deployments never print tokens on screen)';
          window.Bloomwire.touch(box);
          refresh();
        } else if(pd.session.status !== 'pending'){
          clearInterval(pollTimer);
          box.textContent = 'status: '+pd.session.status+' — handshake over.';
          refresh();
        }
      }catch(e){
        if(++pollFails >= 3){
          clearInterval(pollTimer);
          if(box) box.textContent = 'status: unreachable — polling stopped ('+(e && e.message || 'error')+'). A well-behaved agent gives up too.';
        }
      }
    }, 3000);
  });

  setInterval(refresh, 4000);
  refresh();
})();
</script>`;

  return layout({
    title: 'Agent Auth — Bloomwire',
    description:
      'Bloomwire issues agent sessions through a human-approval handshake published at /.well-known/auth.md — request, approve, poll, act. Watch the whole flow live.',
    path: '/auth',
    req,
    cartCount,
    content,
    extraScripts,
  });
}

function pendingList(pending) {
  if (!pending.length) return '<p class="k" style="margin-top:16px">— desk clear —</p>';
  return pending
    .map(
      (s) => `<div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
      <p class="k">agent · <b style="color:var(--white)">${esc(s.agent_name)}</b> requests <b style="color:var(--white)">${esc(s.scopes.join(' '))}</b></p>
      <div class="devicecode">${esc(s.user_code)}</div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-mint btn-sm" data-approve="${esc(s.id)}">Approve</button>
        <button class="btn btn-ghost btn-sm" data-deny="${esc(s.id)}">Deny</button>
      </div>
    </div>`
    )
    .join('');
}

function activeList(active) {
  if (!active.length) return '';
  return `<div class="session-card active">
    <div class="session-state"><i class="dot on"></i><span class="st">${active.length} authorized agent session(s)</span></div>
    ${active
      .map(
        (s) => `<ul class="scopelist" style="margin-bottom:4px"><li><b>${esc(s.agent_name)}</b> · ${esc(s.scopes.join(' '))} · expires ${esc((s.token_expires_at || '').slice(11, 19))}Z</li></ul>`
      )
      .join('')}
  </div>`;
}
