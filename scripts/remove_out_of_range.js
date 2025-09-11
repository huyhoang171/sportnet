const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

const START = '2025-09-10';
const END = '2025-09-30';

function inRange(dateIso) { return dateIso >= START && dateIso <= END; }

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  const originalGroupCount = Array.isArray(schedule.MATCHES) ? schedule.MATCHES.length : 0;
  const keptGroups = [];
  const removedIds = new Set();
  let removedMatchCount = 0;

  (schedule.MATCHES || []).forEach(group => {
    if (!group || !group.date || !Array.isArray(group.matches)) return;
    if (inRange(group.date)) {
      keptGroups.push(group);
    } else {
      // collect ids to remove from details
      group.matches.forEach(m => { if (m && m.id) { removedIds.add(m.id); removedMatchCount++; } });
    }
  });

  schedule.MATCHES = keptGroups;

  // remove details whose ids are in removedIds
  const beforeDetails = Object.keys(details).length;
  removedIds.forEach(id => { if (details[id]) delete details[id]; });
  const afterDetails = Object.keys(details).length;
  const removedDetailsCount = beforeDetails - afterDetails;

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Original groups:', originalGroupCount);
  console.log('Kept groups:', keptGroups.length);
  console.log('Removed match entries from schedule:', removedMatchCount);
  console.log('Removed detail entries:', removedDetailsCount);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
