const fs = require('fs');
const path = require('path');
const schedulePath = path.join(__dirname, '..', 'data', 'scheduleData.json');
const detailPath = path.join(__dirname, '..', 'data', 'matchDetailData.json');

const schedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));
const details = JSON.parse(fs.readFileSync(detailPath, 'utf8'));

let changes = 0;

// Clear in scheduleData
if (Array.isArray(schedule.MATCHES)) {
  for (const group of schedule.MATCHES) {
    if (!Array.isArray(group.matches)) continue;
    for (const m of group.matches) {
      if (!m) continue;
      if (m.status === 'Sắp diễn ra') {
        if (!Array.isArray(m.liveUpdates) || m.liveUpdates.length > 0) { m.liveUpdates = []; changes++; }
        if (!Array.isArray(m.events) || m.events.length > 0) { m.events = []; changes++; }
        // stats to empty object
        if (!m.stats || Object.keys(m.stats).length > 0) { m.stats = {}; changes++; }
      }
    }
  }
}

// Clear in matchDetailData
for (const id of Object.keys(details)) {
  if (id === '_default') continue;
  const det = details[id];
  if (!det) continue;
  if (det.status === 'Sắp diễn ra') {
    if (!Array.isArray(det.liveUpdates) || det.liveUpdates.length > 0) { det.liveUpdates = []; changes++; }
    if (!Array.isArray(det.events) || det.events.length > 0) { det.events = []; changes++; }
    if (!det.stats || Object.keys(det.stats).length > 0) { det.stats = {}; changes++; }
  }
}

fs.writeFileSync(schedulePath, JSON.stringify(schedule, null, 2), 'utf8');
fs.writeFileSync(detailPath, JSON.stringify(details, null, 2), 'utf8');
console.log('Cleared upcoming match fields. Changes:', changes);
