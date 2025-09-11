const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

function randScore() { return Math.floor(Math.random() * 100); } // 0..99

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
      const a = randScore();
      const b = randScore();
      const scoreStr = `${a} - ${b}`;
      // always set status to 'Đã kết thúc'
      if (m.status !== 'Đã kết thúc' || m.score !== scoreStr) scheduleUpdates++;
      m.status = 'Đã kết thúc';
      m.score = scoreStr;
      if (m.id) idToScore[m.id] = scoreStr;
    });
  });

  // Update details: prefer schedule scores if id present, otherwise random
  Object.keys(details).forEach(k => {
    const d = details[k];
    if (!d || typeof d !== 'object') return;
    const desiredScore = idToScore[k] || `${randScore()} - ${randScore()}`;
    if (d.status !== 'Đã kết thúc' || d.score !== desiredScore) detailUpdates++;
    d.status = 'Đã kết thúc';
    d.score = desiredScore;
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Schedule matches updated:', scheduleUpdates);
  console.log('Detail entries updated:', detailUpdates);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
