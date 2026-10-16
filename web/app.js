// Facilitator & Partner Web Portal Controller

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  renderHeatmap();
  renderPartnerListings();
  lookupDoorCard();
});

// Tab Navigation
function initTabs() {
  const buttons = document.querySelectorAll('.nav-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = `tab-${btn.dataset.tab}`;
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add('active');
    });
  });
}

// Diagnostic Heatmap Data
const STUDENTS_HEATMAP = [
  { name: 'Anitha K.', attendance: '96%', form: 95, factor: 90, discr: 92, words: 85, tryit: 'Electrical (100% 😀)' },
  { name: 'Muthu P.', attendance: '88%', form: 70, factor: 42, discr: 55, words: 40, tryit: 'Tailoring (85% 😐)' },
  { name: 'Kavitha S.', attendance: '92%', form: 85, factor: 75, discr: 80, words: 68, tryit: 'Agri-tech (90% 😀)' },
  { name: 'Dinesh R.', attendance: '78%', form: 60, factor: 35, discr: 45, words: 38, tryit: 'Retail (60% 😞)' },
  { name: 'Selvi M.', attendance: '98%', form: 100, factor: 95, discr: 92, words: 90, tryit: 'Healthcare (95% 😀)' },
  { name: 'Vignesh B.', attendance: '85%', form: 78, factor: 62, discr: 70, words: 65, tryit: 'Electrical (88% 😀)' },
];

function getScoreBadge(score) {
  let cls = 'score-low';
  let pattern = '○';
  if (score >= 80) {
    cls = 'score-high';
    pattern = '●';
  } else if (score >= 60) {
    cls = 'score-mod';
    pattern = '◐';
  }
  return `<span class="heatmap-score ${cls}">${pattern} ${score}%</span>`;
}

function renderHeatmap() {
  const tbody = document.getElementById('heatmap-body');
  if (!tbody) return;

  tbody.innerHTML = STUDENTS_HEATMAP.map((s) => `
    <tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.attendance}</td>
      <td>${getScoreBadge(s.form)}</td>
      <td>${getScoreBadge(s.factor)}</td>
      <td>${getScoreBadge(s.discr)}</td>
      <td>${getScoreBadge(s.words)}</td>
      <td><small>${s.tryit}</small></td>
      <td>
        <button class="btn btn-sm btn-secondary" onclick="recommendTalent('${s.name}')">Recommend</button>
      </td>
    </tr>
  `).join('');
}

function recommendTalent(studentName) {
  alert(`Recommended NMMS Scholarship & ITI Polytechnic pathway to ${studentName}.`);
}

function exportCSV() {
  let csvContent = 'data:text/csv;charset=utf-8,Student,Attendance,Form,Factor,Discr,Words,TryIt\n';
  STUDENTS_HEATMAP.forEach((s) => {
    csvContent += `${s.name},${s.attendance},${s.form},${s.factor},${s.discr},${s.words},"${s.tryit}"\n`;
  });
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', 'class_10a_vazhi_diagnostic.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function triggerSync() {
  alert('Synced 32 records with local SQLite outbox & central school cloud node.');
}

// Module Builder
function simulateRecord() {
  const nameLabel = document.getElementById('audio-filename');
  nameLabel.textContent = 'Recording: lesson_audio_48kbps.opus (1.18 MB) [Ready]';
  nameLabel.style.color = '#10B981';
}

function handleCreateModule(e) {
  e.preventDefault();
  const title = document.getElementById('mod-title').value;
  alert(`Module "${title}" published to Community Catalog! 15% platform split activated.`);
}

// Partner Opportunities
const PARTNER_LISTINGS = [
  {
    id: 'prt_01',
    company: 'L&T Skill Academy & Rural Electrification',
    title: 'Certified Assistant Wireman Apprenticeship (Free Toolkit + ₹8,500/mo Stipend)',
    location: 'Trichy / Madurai Training Centres',
    intake: 45,
    deadline: '2026-11-20',
  },
  {
    id: 'prt_02',
    company: 'TVS Srinivasan Services Trust (SST)',
    title: 'Precision Apparel & Garment Technology Exposure Visit & CSR Scholarship',
    location: 'Hosur / Sholinghur',
    intake: 60,
    deadline: '2026-12-05',
  },
];

function renderPartnerListings() {
  const container = document.getElementById('partner-listings-list');
  if (!container) return;

  container.innerHTML = PARTNER_LISTINGS.map((p) => `
    <div style="background: #0F172A; border: 1px solid #2B374E; border-radius: 12px; padding: 1.2rem; margin-bottom: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <h3 style="color: #F8FAFC; font-size: 1.1rem; font-weight: 700;">${p.title}</h3>
          <p style="color: #94A3B8; font-size: 0.85rem; margin-top: 4px;">${p.company} • 📍 ${p.location}</p>
        </div>
        <span class="badge">Verified CSR Partner</span>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; border-top: 1px solid #1E293B; padding-top: 0.8rem;">
        <span style="font-size: 0.82rem; color: #CBD5E1;">Intake: ${p.intake} seats • Deadline: ${p.deadline}</span>
        <button class="btn btn-sm btn-primary" onclick="alert('Nominated top 5 eligible Class 10 students.')">Nominate Top Students</button>
      </div>
    </div>
  `).join('');
}

function openPartnerModal() {
  const title = prompt('Enter Opportunity Title:');
  if (title) {
    PARTNER_LISTINGS.push({
      id: `prt_${Date.now()}`,
      company: 'CSR Community Partner',
      title: title,
      location: 'District Vocational Centre',
      intake: 30,
      deadline: '2026-12-31',
    });
    renderPartnerListings();
  }
}

// Door Card Lookup
function lookupDoorCard() {
  const container = document.getElementById('doorcard-view');
  if (!container) return;

  container.innerHTML = `
    <div class="doorcard-card">
      <div class="dc-header">
        <div>
          <div style="color: #34D399; font-size: 0.75rem; font-weight: 800; letter-spacing: 1px;">VAZHI VERIFIED CREDENTIAL • OPEN BADGES 2.0</div>
          <h2 style="font-size: 1.6rem; font-weight: 900; color: #FFFFFF; margin-top: 4px;">Anitha K.</h2>
          <div style="color: #A7F3D0; font-size: 0.85rem;">Class 10-A • Govt Model Higher Secondary School</div>
        </div>
        <div style="font-size: 2.5rem;">🦁</div>
      </div>

      <div class="dc-skills">
        <h4 style="color: #A7F3D0; font-size: 0.85rem; text-transform: uppercase; margin-bottom: 8px;">Demonstrated Competencies</h4>
        <div class="dc-skill-item">
          <span>✓ Class 10 Quadratic Equations (Factoring & Roots)</span>
          <strong style="color: #34D399;">95% Mastery</strong>
        </div>
        <div class="dc-skill-item">
          <span>✓ Electrical Safety & MCB Triage (Try-It Simulation)</span>
          <strong style="color: #34D399;">100% Mastery</strong>
        </div>
        <div class="dc-skill-item">
          <span>✓ Soil Moisture & NPK Agritech Diagnosis</span>
          <strong style="color: #34D399;">90% Mastery</strong>
        </div>
      </div>

      <div class="dc-stamp">
        <strong>Teacher Endorsement Stamp:</strong> "Demonstrates high aptitude in hands-on electrical troubleshooting and rapid algebra problem solving."<br/>
        <div style="text-align: right; margin-top: 4px; color: #6EE7B7;">— Headmaster R. Ramachandran (UDISE: 33020100101)</div>
      </div>

      <div style="margin-top: 1.5rem; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.15); padding-top: 1rem;">
        <span style="font-size: 0.75rem; color: #A7F3D0;">Tamper Evident Token: vzh_01j987demo</span>
        <button class="btn btn-sm btn-secondary" onclick="alert('Open Badges v2.0 JSON metadata verified successfully with SHA-256 seal.')">Verify Cryptographic Seal</button>
      </div>
    </div>
  `;
}
