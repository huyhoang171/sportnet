const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

function randMax(max) { return Math.floor(Math.random() * (max + 1)); }

const SPORTS_MAX3 = new Set(['Bóng đá', 'Bóng chuyền', 'Tennis', 'Cầu lông']);

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  let scheduleUpdates = 0;
  let detailUpdates = 0;

  const idToScore = {};

  (schedule.MATCHES || []).forEach(group => {
    if (!group || !Array.isArray(group.matches)) return;
    group.matches.forEach(m => {
      if (!m) return;
      const sport = m.sport || (group.type === 'Trong nước' ? 'Bóng đá' : undefined);
      if (SPORTS_MAX3.has(sport)) {
        const a = randMax(3);
        const b = randMax(3);
        const scoreStr = `${a} - ${b}`;
        if (m.status !== 'Đã kết thúc' || m.score !== scoreStr) scheduleUpdates++;
        m.status = 'Đã kết thúc';
        m.score = scoreStr;
        if (m.id) idToScore[m.id] = scoreStr;
      }
    });
  });

  // Update details: use schedule-derived scores when available; otherwise if detail.sport in set, generate new
  Object.keys(details).forEach(k => {
    const d = details[k];
    if (!d || typeof d !== 'object') return;
    const sport = d.sport;
    if (idToScore[k]) {
      const desired = idToScore[k];
      if (d.status !== 'Đã kết thúc' || d.score !== desired) detailUpdates++;
      d.status = 'Đã kết thúc';
      d.score = desired;
    } else if (SPORTS_MAX3.has(sport)) {
      const a = randMax(3);
      const b = randMax(3);
      const desired = `${a} - ${b}`;
      if (d.status !== 'Đã kết thúc' || d.score !== desired) detailUpdates++;
      d.status = 'Đã kết thúc';
      d.score = desired;
    }
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Schedule updates (scores/status) applied:', scheduleUpdates);
  console.log('Detail updates applied:', detailUpdates);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
