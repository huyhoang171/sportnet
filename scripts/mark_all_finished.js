const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function writeJSON(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  let scheduleCount = 0;
  if (Array.isArray(schedule.MATCHES)) {
    schedule.MATCHES.forEach((g) => {
      if (!g || !Array.isArray(g.matches)) return;
      g.matches.forEach((m) => {
        if (!m) return;
        if (m.status !== 'Đã kết thúc') scheduleCount++;
        m.status = 'Đã kết thúc';
      });
    });
  }

  let detailCount = 0;
  Object.keys(details).forEach((k) => {
    const v = details[k];
    if (v && v.status !== 'Đã kết thúc') detailCount++;
    if (v) v.status = 'Đã kết thúc';
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Updated schedule statuses:', scheduleCount);
  console.log('Updated detail statuses:', detailCount);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
