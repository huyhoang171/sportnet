const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

// Candidate realistic leagues by sport and scope
const LEAGUES = {
  'Bóng đá': {
    'Trong nước': ['V.League 1', 'Cúp Quốc gia', 'V.League 2'],
    'Quốc tế': ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Champions League']
  },
  'Cầu lông': {
    'Trong nước': ['Vietnam National Badminton Championship', 'Vietnam Open (Domestic)'],
    'Quốc tế': ['All England Open', 'BWF World Tour', 'Indonesia Open']
  },
  'Bóng rổ': {
    'Trong nước': ['VBA', 'Vietnam Basketball League'],
    'Quốc tế': ['NBA', 'EuroLeague']
  },
  'Bóng chuyền': {
    'Trong nước': ['Vietnam Volleyball League', 'VĐQG Bóng chuyền'],
    'Quốc tế': ['FIVB Club World Championship', 'CEV Champions League']
  },
  'Tennis': {
    'Trong nước': ['Vietnam Open'],
    'Quốc tế': ['ATP Tour', 'WTA Tour', 'Grand Slam']
  },
  'Khác': {
    'Trong nước': ['Local League'],
    'Quốc tế': ['International']
  }
};

function pick(list, idx) { return list[idx % list.length]; }

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  let replaced = 0;
  let replacedDetails = 0;
  let counter = 0;

  (schedule.MATCHES || []).forEach((group) => {
    if (!group || !Array.isArray(group.matches)) return;
    group.matches.forEach((m) => {
      if (!m) return;
      const sport = m.sport || 'Khác';
      const scope = (group.type && (group.type === 'Trong nước' || group.type === 'Quốc tế')) ? group.type : (m.type || 'Quốc tế');

      const isGeneric = /^\s*(?:Bóng đá|Cầu lông|Bóng rổ|Bóng chuyền|Tennis)\s*-\s*Trận/i.test(m.league || '')
        || /^Trận/i.test(m.league || '')
        || /(trận trong nước|trận quốc tế)/i.test(m.league || '');

      if (isGeneric || !m.league || m.league.toLowerCase().includes('trận')) {
        const list = (LEAGUES[sport] && LEAGUES[sport][scope]) || LEAGUES['Khác']['Quốc tế'];
        const newLeague = pick(list, counter);
        if (m.league !== newLeague) {
          m.league = newLeague;
          replaced++;
        }
        // also update details if present
        if (m.id && details[m.id]) {
          if (details[m.id].league !== newLeague) {
            details[m.id].league = newLeague;
            replacedDetails++;
          }
        }
        counter++;
      }
    });
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('League fields replaced in schedule:', replaced);
  console.log('League fields replaced in details:', replacedDetails);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
