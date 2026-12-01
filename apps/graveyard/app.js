const extensionList = document.getElementById('extension-list');
const detailPanel = document.getElementById('detail-panel');
const detailName = document.getElementById('detail-name');
const detailVersion = document.getElementById('detail-version');
const closeDetailBtn = document.getElementById('close-detail');

let data = [];

fetch('./data.json')
  .then(res => res.json())
  .then(json => {
    data = json;
    init();
  });

const tabs = [
  { id: 'tab-autopsy', panel: 'panel-autopsy' },
  { id: 'tab-resurrection', panel: 'panel-resurrection' },
  { id: 'tab-seance', panel: 'panel-seance' }
];

let currentExtension = null;

function getSeverityClass(severity) {
  if (severity === 'fatal') return 'findings-section__fatal';
  if (severity === 'wound') return 'findings-section__wound';
  return 'findings-section__other';
}

function getGroupClass(severity) {
  if (severity === 'fatal') return 'findings-section__group--fatal';
  if (severity === 'wound') return 'findings-section__group--wound';
  return 'findings-section__group--other';
}

function getFindingsBySeverity(findings) {
  return {
    fatal: findings.filter(f => f.severity === 'fatal'),
    wound: findings.filter(f => f.severity === 'wound'),
    other: findings.filter(f => f.severity !== 'fatal' && f.severity !== 'wound')
  };
}

function renderTombstone(ext) {
  const findings = getFindingsBySeverity(ext.findings);
  const hasFatal = findings.fatal.length > 0;
  const firstFatal = findings.fatal[0];
  const statusClass = getStatusClass(ext);
  
  const html = `
    <button class="tombstone" data-ext="${escapeHtml(ext.name)}" role="listitem" aria-label="${ext.name} - ${ext.version}">
      <h3 class="tombstone__name">${ext.name}</h3>
      <p class="tombstone__version">v${ext.version}</p>
      <p class="tombstone__epitaph">MV2 • cause of death: ${firstFatal?.ruleId || 'Unknown'}</p>
      <span class="tombstone__status ${statusClass}">${getStatusText(ext)}</span>
    </button>
  `;
  
  return html;
}

function getStatus(ext) {
  const hasRules = Array.isArray(ext.rules) && ext.rules.length > 0;
  const hasMatch = (ext.seanceReports || []).some(r => r.verdict === 'MATCH');
  const pending = ext.needsAgent?.reasons?.length > 0;
  if (ext.manifest && hasRules && hasMatch && !pending) return 'RESURRECTED';
  if (ext.manifest) return 'PARTIAL';
  return 'DEAD';
}

function getStatusClass(ext) {
  return 'status-' + getStatus(ext).toLowerCase();
}

function getStatusText(ext) {
  return getStatus(ext);
}

function renderFindings(findings) {
  const bySeverity = getFindingsBySeverity(findings);
  let html = '';
  
  if (bySeverity.fatal.length > 0) {
    html += `<div class="findings-section__group findings-section__group--fatal">
      <h4 class="findings-section__header findings-section__fatal">Fatal (${bySeverity.fatal.length})</h4>`;
    html += bySeverity.fatal.map(f => renderFindingItem(f)).join('');
    html += `</div>`;
  }
  
  if (bySeverity.wound.length > 0) {
    html += `<div class="findings-section__group findings-section__group--wound">
      <h4 class="findings-section__header findings-section__wound">Wounds (${bySeverity.wound.length})</h4>`;
    html += bySeverity.wound.map(f => renderFindingItem(f)).join('');
    html += `</div>`;
  }
  
  if (bySeverity.other.length > 0) {
    html += `<div class="findings-section__group findings-section__group--other">
      <h4 class="findings-section__header findings-section__other">Other (${bySeverity.other.length})</h4>`;
    html += bySeverity.other.map(f => renderFindingItem(f)).join('');
    html += `</div>`;
  }
  
  return html;
}

function renderFindingItem(finding) {
  return `
    <div class="finding-item">
      <div class="finding-item__header">
        <span class="finding-item__rule">${finding.ruleId}</span>
        <span class="finding-item__file">${finding.file}:${finding.line}</span>
      </div>
      <p class="finding-item__explanation">${finding.explanation}</p>
    </div>
  `;
}

function renderResurrection(ext) {
  let html = '';
  
  if (ext.manifest) {
    html += `<div class="rules-grid">
      <div class="rules-column">
        <div class="rules-column__header">Original MV2 Listener</div>
        <div class="rules-column__content">
          <pre>${escapeHtml(ext.backgroundCode)}</pre>
        </div>
      </div>
      <div class="rules-column">
        <div class="rules-column__header">Generated DNR Rules</div>
        <div class="rules-column__content">
          <pre>${escapeHtml(JSON.stringify(ext.rules, null, 2))}</pre>
        </div>
      </div>
    </div>`;
  } else {
    html += `<p style="color: var(--text-muted)">No resurrection data available.</p>`;
  }
  
  if (ext.needsAgent?.required && ext.needsAgent.reasons?.length > 0) {
    html += `<div class="needs-agent">
      <div class="needs-agent__title">Agent Required</div>
      <ul class="needs-agent__reasons">
        ${ext.needsAgent.reasons.map(r => `<li>${r}</li>`).join('')}
      </ul>
    </div>`;
  }
  
  return html;
}

function renderSeance(ext) {
  if (!ext.seanceReports || ext.seanceReports.length === 0) {
    return `<p style="color: var(--text-muted)">No séance reports available.</p>`;
  }
  
  return ext.seanceReports.map(report => {
    const verdictClass = report.verdict.toLowerCase();
    const hasMismatch = report.probes.some(p => !p.match);
    
    const probesHtml = report.probes.map(p => `
      <tr>
        <td>${p.name}</td>
        <td>${p.url}</td>
        <td><span class="${p.match ? 'probe-table__match' : 'probe-table__mismatch'}">${p.expected}</span></td>
        <td>${p.mv2}</td>
        <td>${p.mv3}</td>
        <td class="probe-table__verdict ${p.match ? 'match' : 'mismatch'}">${p.match ? '✓' : '✗'}</td>
      </tr>
    `).join('');
    
    let html = `
      <div class="seance-report">
        <div class="seance-report__header">
          <span class="seance-report__name">${report.fileName}</span>
          <span class="seance-report__verdict ${verdictClass}">${report.verdict}</span>
        </div>
        <table class="probe-table">
          <thead>
            <tr>
              <th>Probe</th>
              <th>URL</th>
              <th>Expected</th>
              <th>Firefox MV2</th>
              <th>Chrome MV3</th>
              <th>Match</th>
            </tr>
          </thead>
          <tbody>
            ${probesHtml}
          </tbody>
        </table>
    `;
    
    if (hasMismatch) {
      html += `<div class="verdict-banner ${verdictClass}">Soul match ${report.probes.filter(p => p.match).length}/${report.probes.length} behaviours</div>`;
    }
    
    if (report.shims?.length > 0 || report.oracle) {
      html += `<div class="shims-oracle">
        <div class="shims-oracle__label">Shims</div>
        <div class="shims-oracle__value">${escapeHtml(report.shims?.join(', ') || 'none')}</div>
        <div class="shims-oracle__label" style="margin-top: 0.5rem">Oracle</div>
        <div class="shims-oracle__value">${escapeHtml(report.oracle || 'unknown')}</div>
      </div>`;
    }
    
    html += `</div>`;
    return html;
  }).join('');
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function openDetail(ext) {
  currentExtension = ext;
  
  detailName.textContent = ext.name;
  detailVersion.textContent = `v${ext.version}`;
  
  // Autopsy tab
  document.getElementById('panel-autopsy').innerHTML = renderFindings(ext.findings);
  
  // Resurrection tab
  document.getElementById('panel-resurrection').innerHTML = renderResurrection(ext);
  
  // Séance tab
  document.getElementById('panel-seance').innerHTML = renderSeance(ext);
  
  // Reset tabs
  tabs.forEach(({ id, panel }) => {
    const btn = document.getElementById(id);
    const panelEl = document.getElementById(panel);
    btn.setAttribute('aria-selected', id === 'tab-autopsy' ? 'true' : 'false');
    panelEl.hidden = id !== 'tab-autopsy';
  });
  
  detailPanel.showModal();
  document.getElementById('tab-autopsy').focus();
}

function closeDetail() {
  detailPanel.close();
  currentExtension = null;
}

function init() {
  extensionList.innerHTML = data.map(renderTombstone).join('');
  
  document.querySelectorAll('.tombstone').forEach(btn => {
    btn.addEventListener('click', () => {
      const extName = btn.getAttribute('data-ext');
      const ext = data.find(e => e.name === extName);
      if (ext) openDetail(ext);
    });
    
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const extName = btn.getAttribute('data-ext');
        const ext = data.find(e => e.name === extName);
        if (ext) openDetail(ext);
      }
    });
  });
  
  closeDetailBtn.addEventListener('click', closeDetail);
  
  detailPanel.addEventListener('close', closeDetail);
  
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && detailPanel.open) {
      closeDetail();
    }
  });
  
  // Close the detail panel initially
  closeDetail();
  
  tabs.forEach(({ id, panel }) => {
    document.getElementById(id).addEventListener('click', () => {
      tabs.forEach(({ id: tid, panel: tpanel }) => {
        const btn = document.getElementById(tid);
        const panelEl = document.getElementById(tpanel);
        btn.setAttribute('aria-selected', tid === id ? 'true' : 'false');
        panelEl.hidden = tpanel !== panel;
      });
    });
  });
}

init();