import { layout, sectionHead, esc } from '../lib/html.js';

export function skillsPage(req, { skills, cartCount }) {
  const cards = skills
    .map(
      (s) => `<article class="skillcard" data-skill="${esc(s.name)}">
      <p class="sk-name">${esc(s.name)} · ${s.bytes} bytes</p>
      <h3>${esc(titleCase(s.name))}</h3>
      <p class="sk-desc">${esc(s.description)}</p>
      <div class="sk-row">
        <a class="btn btn-sm" href="${esc(s.page)}">Read the skill</a>
        <a class="btn btn-ghost btn-sm" href="${esc(s.url)}">Raw SKILL.md</a>
      </div>
    </article>`
    )
    .join('');

  const content = `
<section class="chapter" style="padding-top:clamp(34px,6vh,64px)">
  <div class="wrap">
    ${sectionHead({
      num: '01',
      kicker: 'agentskills.io format',
      title: 'Installable expertise',
      lede: 'A skill is a folder with a <code>SKILL.md</code>: YAML frontmatter that tells an agent <em>when</em> to reach for it, and markdown instructions that tell it <em>how</em>. Install one of ours and your agent arrives already fluent in Bloomwire.',
    })}
    <div class="skillgrid">
      ${cards}
    </div>
    <div class="warn" role="note">
      <span class="k k-w">For agents on this page</span>
      Two WebMCP tools serve this gallery: <code>list_skills</code> returns the machine index at <code>/skills/index.json</code>, and <code>get_skill</code> fetches any raw SKILL.md. Try them in the console — the cards flash when you do.
    </div>
  </div>
</section>

<section class="chapter band" aria-label="How to install">
  <div class="wrap">
    ${sectionHead({
      num: '02',
      kicker: 'Installation',
      title: 'From URL to capability in one move',
      lede: 'Skills are plain files — no registry account, no build step. Point your agent at the folder.',
    })}
    <figure class="code">
      <figcaption><span class="cl">shell · install a Bloomwire skill for Claude Code</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code><span class="cmt"># drop the skill into your agent's skills directory</span>
mkdir -p ~/.claude/skills/bloomwire-shopper
curl -s ${'${ORIGIN}'}/skills/bloomwire-shopper/SKILL.md \\
  -o ~/.claude/skills/bloomwire-shopper/SKILL.md

<span class="cmt"># or discover everything we publish first</span>
curl -s ${'${ORIGIN}'}/skills/index.json</code></pre>
    </figure>
    <ul class="taglist prose">
      <li>The frontmatter <code>description</code> is the trigger — agents match it against the task at hand.</li>
      <li>The body is loaded only when the skill fires: progressive disclosure keeps context cheap.</li>
      <li>Our skills encode <strong>etiquette</strong>, not just endpoints — budget arithmetic, stock honesty, scope minimalism.</li>
    </ul>
  </div>
</section>`;

  return layout({
    title: 'Agent Skills — Bloomwire',
    description:
      'Bloomwire publishes installable Agent Skills in the agentskills.io SKILL.md format: shopping, UCP checkout, bouquet design, and authenticated concierge work.',
    path: '/skills',
    req,
    cartCount,
    content,
  });
}

export function skillDetailPage(req, { skill, cartCount }) {
  const content = `
<section class="chapter" style="padding-top:clamp(30px,5vh,52px)">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/skills">Skills</a> <span aria-hidden="true">//</span> <span>${esc(skill.name)}</span></nav>
    ${sectionHead({
      num: 'SK',
      kicker: 'SKILL.md · served verbatim',
      title: esc(titleCase(skill.name)),
      lede: esc(skill.description),
    })}
    <div class="mdview" data-skill="${esc(skill.name)}">
      <div class="mdview-head">
        <span class="k k-w">${esc(skill.url)}</span>
        <a class="btn btn-ghost btn-sm" href="${esc(skill.url)}">Raw file</a>
      </div>
      <pre>${esc(skill.markdown)}</pre>
    </div>
    <figure class="code">
      <figcaption><span class="cl">shell · install this skill</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code>mkdir -p ~/.claude/skills/${esc(skill.dir)}
curl -s ${'${ORIGIN}'}${esc(skill.url)} -o ~/.claude/skills/${esc(skill.dir)}/SKILL.md</code></pre>
    </figure>
  </div>
</section>`;

  return layout({
    title: `${skill.name} — Agent Skills — Bloomwire`,
    description: skill.description,
    path: `/skills/${skill.dir}`,
    req,
    cartCount,
    content,
  });
}

function titleCase(slug) {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
