// Loads the Agent Skills this site publishes from skills/*/SKILL.md at boot.
// Frontmatter parsing is a deliberate minimal subset of YAML — name and
// description are all the index needs.

import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills');

function parseFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-zA-Z_-]+):\s*(.+)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

function load() {
  const skills = [];
  for (const entry of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    let markdown;
    try {
      markdown = readFileSync(join(SKILLS_DIR, entry.name, 'SKILL.md'), 'utf8');
    } catch {
      continue;
    }
    const fm = parseFrontmatter(markdown);
    skills.push({
      dir: entry.name,
      name: fm.name || entry.name,
      description: fm.description || '',
      license: fm.license || null,
      markdown,
      bytes: Buffer.byteLength(markdown, 'utf8'),
      url: `/skills/${entry.name}/SKILL.md`,
      page: `/skills/${entry.name}`,
    });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

export const skills = load();

export function getSkill(name) {
  return skills.find((s) => s.name === name || s.dir === name) || null;
}

export function skillsIndexJson(origin) {
  return {
    site: 'Bloomwire',
    format: 'agentskills.io SKILL.md',
    updated: new Date().toISOString(),
    skills: skills.map((s) => ({
      name: s.name,
      description: s.description,
      license: s.license,
      skill_md: origin ? origin + s.url : s.url,
      page: origin ? origin + s.page : s.page,
    })),
  };
}
