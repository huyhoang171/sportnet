const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

const SPORTS = new Set(['Cầu lông', 'Tennis', 'Bóng chuyền']);
const ALLOWED = ['3 - 0', '2 - 1', '1 - 2', '0 - 3'];

function pickRandom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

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
      const sport = m.sport;
      if (SPORTS.has(sport)) {
        const newScore = pickRandom(ALLOWED);
        if (m.score !== newScore || m.status !== 'Đã kết thúc') scheduleUpdates++;
        m.score = newScore;
        m.status = 'Đã kết thúc';
        if (m.id) idToScore[m.id] = newScore;
      }
    });
  });

  Object.keys(details).forEach(k => {
    const d = details[k];
    if (!d || typeof d !== 'object') return;
    const sport = d.sport;
    if (SPORTS.has(sport)) {
      const desired = idToScore[k] || pickRandom(ALLOWED);
      if (d.score !== desired || d.status !== 'Đã kết thúc') detailUpdates++;
      d.score = desired;
      d.status = 'Đã kết thúc';
    }
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Schedule entries updated:', scheduleUpdates);
  console.log('Detail entries updated:', detailUpdates);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
