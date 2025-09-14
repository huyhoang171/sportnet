const fs = require('fs');
const path = require('path');
const schedulePath = path.join(__dirname, '..', 'data', 'scheduleData.json');
const detailPath = path.join(__dirname, '..', 'data', 'matchDetailData.json');

const schedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));
const details = JSON.parse(fs.readFileSync(detailPath, 'utf8'));

const threshold = new Date('2025-09-11T00:00:00');
let changes = 0;

function ensureScoreFinished(score) {
  if (!score) return `${Math.floor(Math.random()*4)} - ${Math.floor(Math.random()*4)}`;
  if (typeof score === 'string' && score.toUpperCase().includes('VS')) {
    return `${Math.floor(Math.random()*4)} - ${Math.floor(Math.random()*4)}`;
  }
  return score;
}

if (Array.isArray(schedule.MATCHES)) {
  for (const group of schedule.MATCHES) {
    const gdate = group && group.date ? group.date : null;
    if (!Array.isArray(group.matches)) continue;
    for (const m of group.matches) {
      if (!m || !m.id) continue;
      if (gdate) {
        const md = new Date(gdate + 'T00:00:00');
        if (md < threshold) {
          // set finished
          if (m.status !== 'Đã kết thúc') { m.status = 'Đã kết thúc'; changes++; }
          m.score = ensureScoreFinished(m.score);
        } else {
          if (m.status !== 'Sắp diễn ra') { m.status = 'Sắp diễn ra'; changes++; }
          m.score = 'VS';
        }
      } else {
        // no group date: try leaving as-is
      }
      // mirror into details file if entry exists
      if (details[m.id]) {
        if (gdate) {
          const md = new Date(gdate + 'T00:00:00');
          if (md < threshold) {
            if (details[m.id].status !== 'Đã kết thúc') { details[m.id].status = 'Đã kết thúc'; changes++; }
            details[m.id].score = ensureScoreFinished(details[m.id].score);
          } else {
            if (details[m.id].status !== 'Sắp diễn ra') { details[m.id].status = 'Sắp diễn ra'; changes++; }
            details[m.id].score = 'VS';
          }
        }
      }
    }
  }
}

fs.writeFileSync(schedulePath, JSON.stringify(schedule, null, 2), 'utf8');
fs.writeFileSync(detailPath, JSON.stringify(details, null, 2), 'utf8');
console.log('Force normalize complete. Changes:', changes);
