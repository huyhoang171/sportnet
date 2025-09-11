const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJSON(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

try {
  const today = todayISO();
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  const matches = schedule.MATCHES || [];
  let updatedScheduleCount = 0;
  const upcomingIds = new Set();

  matches.forEach((group) => {
    if (!group || !group.date || !Array.isArray(group.matches)) return;
    const isUpcoming = group.date >= today; // inclusive
    group.matches.forEach((m) => {
      if (!m) return;
      const prev = m.status;
      if (isUpcoming) {
        // preserve live status
        if (m.status !== 'Đang diễn ra') {
          m.status = 'Sắp diễn ra';
        }
        updatedScheduleCount += (prev !== m.status) ? 1 : 0;
        if (m.id) upcomingIds.add(m.id);
      } else {
        // older matches: keep existing status
        if (m.id) {
          // still collect id if exists for potential detail sync
        }
      }
    });
  });

  // Update details for upcoming matches referenced in schedule
  let updatedDetailCount = 0;
  upcomingIds.forEach((id) => {
    const d = details[id];
    if (!d) return;
    const prev = d.status;
    if (d.status !== 'Đang diễn ra') {
      d.status = 'Sắp diễn ra';
    }
    updatedDetailCount += (prev !== d.status) ? 1 : 0;
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('today:', today);
  console.log('Updated schedule match statuses:', updatedScheduleCount);
  console.log('Updated match detail statuses:', updatedDetailCount);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
