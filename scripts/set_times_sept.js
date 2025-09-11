const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

function inRange(dateIso, start, end) {
  return dateIso >= start && dateIso <= end;
}

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);
  const start = '2025-09-10';
  const end = '2025-09-30';
  let scheduleChanges = 0;
  let detailChanges = 0;

  (schedule.MATCHES || []).forEach(group => {
    if (!group || !group.date || !Array.isArray(group.matches)) return;
    if (!inRange(group.date, start, end)) return;
    const isDomestic = group.type === 'Trong nước';
    const newTime = isDomestic ? '19:00' : '21:00';
    group.matches.forEach(m => {
      if (!m) return;
      if (m.time !== newTime) {
        m.time = newTime;
        scheduleChanges++;
      }
      if (m.id && details[m.id]) {
        if (details[m.id].time !== newTime) {
          details[m.id].time = newTime;
          detailChanges++;
        }
      }
    });
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Set times for date range', start, 'to', end);
  console.log('Schedule time updates:', scheduleChanges);
  console.log('Detail time updates:', detailChanges);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
