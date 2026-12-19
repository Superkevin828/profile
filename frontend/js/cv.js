import { api } from './api.js';

const content = document.querySelector('#cv-content');
const printButton = document.querySelector('#print-cv');

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(String(value), location.origin);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function addLink(host, label, value) {
  const href = safeUrl(value);
  if (!href) return;
  const link = node('a', '', label);
  link.href = href;
  if (href.startsWith('http')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  host.append(link);
}

function addSection(host, title) {
  const section = node('section', 'cv-section');
  section.append(node('h2', '', title));
  host.append(section);
  return section;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-UG', { year: 'numeric', month: 'short' });
}

function renderProfile(profile) {
  const header = node('header', 'cv-header');
  header.append(node('h1', '', profile.name || 'Portfolio CV'));
  if (profile.headline) header.append(node('p', 'cv-headline', profile.headline));

  const contact = node('div', 'cv-contact');
  if (profile.email) addLink(contact, profile.email, `mailto:${profile.email}`);
  if (profile.location) contact.append(node('span', '', profile.location));
  addLink(contact, 'Portfolio', location.origin);
  addLink(contact, 'GitHub', profile.github_url);
  addLink(contact, 'LinkedIn', profile.linkedin_url);
  addLink(contact, 'WhatsApp', profile.whatsapp);
  if (contact.childElementCount) header.append(contact);
  content.append(header);

  if (profile.bio) {
    const section = addSection(content, 'Profile');
    section.append(node('p', 'cv-summary', profile.bio));
  }
}

function renderSkills(skills) {
  if (!skills.length) return;
  const section = addSection(content, 'Skills');
  const groups = new Map();
  for (const skill of skills) {
    const category = String(skill.category || 'Other');
    if (!groups.has(category)) groups.set(category, []);
    if (skill.name) groups.get(category).push(String(skill.name));
  }
  const list = node('div', 'cv-skills');
  for (const [category, names] of groups) {
    if (!names.length) continue;
    const group = node('p', 'cv-skill-group');
    group.append(node('strong', '', `${category}: `), node('span', '', names.join(' · ')));
    list.append(group);
  }
  section.append(list);
}

function renderProjects(projects) {
  if (!projects.length) return;
  const section = addSection(content, 'Projects');
  for (const project of projects) {
    if (!project.title) continue;
    const entry = node('article', 'cv-entry');
    entry.append(node('h3', '', project.title));
    const tags = Array.isArray(project.tech_tags) ? project.tech_tags.filter(Boolean).join(' · ') : '';
    if (tags) entry.append(node('p', 'cv-entry-meta', tags));
    if (project.description) entry.append(node('p', '', project.description));
    const links = node('div', 'cv-entry-links');
    addLink(links, 'Live project', project.live_url);
    addLink(links, 'Source code', project.repo_url);
    if (links.childElementCount) entry.append(links);
    section.append(entry);
  }
}

function renderCertificates(certificates) {
  if (!certificates.length) return;
  const section = addSection(content, 'Certifications');
  for (const certificate of certificates) {
    if (!certificate.title) continue;
    const entry = node('article', 'cv-entry');
    entry.append(node('h3', '', certificate.title));
    const meta = [certificate.issuer, formatDate(certificate.issued_on)].filter(Boolean).join(' · ');
    if (meta) entry.append(node('p', 'cv-entry-meta', meta));
    if (certificate.credential_url) {
      const links = node('div', 'cv-entry-links');
      addLink(links, 'View credential', certificate.credential_url);
      if (links.childElementCount) entry.append(links);
    }
    section.append(entry);
  }
}

async function loadCv() {
  try {
    const [profile, skills, projects, certificates] = await Promise.all([
      api('/profile'),
      api('/skills'),
      api('/projects'),
      api('/certificates')
    ]);

    content.replaceChildren();
    renderProfile(profile || {});
    renderSkills(Array.isArray(skills) ? skills : []);
    renderProjects(Array.isArray(projects) ? projects : []);
    renderCertificates(Array.isArray(certificates) ? certificates : []);

    document.title = `${profile?.name || 'Portfolio'} - CV`;
    printButton.disabled = false;
    if (new URLSearchParams(location.search).get('print') === '1') {
      window.setTimeout(() => window.print(), 300);
    }
  } catch (error) {
    content.replaceChildren(node('p', 'cv-state', `Could not build CV: ${error.message}`));
  }
}

printButton.addEventListener('click', () => window.print());
loadCv();
