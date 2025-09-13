const fs = require('fs');
const path = require('path');
const schedulePath = path.join(__dirname, '..', 'data', 'scheduleData.json');
const detailPath = path.join(__dirname, '..', 'data', 'matchDetailData.json');

const schedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));
const details = JSON.parse(fs.readFileSync(detailPath, 'utf8'));

const threshold = new Date('2025-09-11T00:00:00');
let changes = 0;

function parseDateLabel(label) {
  if (!label || typeof label !== 'string') return null;
  const iso = label.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const dmy = label.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  const dm = label.match(/(\d{1,2})\/(\d{1,2})/);
  if (dm) {
    const dd = dm[1].padStart(2, '0');
    const mm = dm[2].padStart(2, '0');
    return `2025-${mm}-${dd}`;
  }
  return null;
}

function ensureScoreFinished(score) {
  if (!score) return `${Math.floor(Math.random()*4)} - ${Math.floor(Math.random()*4)}`;
  if (typeof score === 'string' && score.toUpperCase().includes('VS')) {
    return `${Math.floor(Math.random()*4)} - ${Math.floor(Math.random()*4)}`;
  }
  return score;
}

// First pass: normalize scheduleData.json groups
if (Array.isArray(schedule.MATCHES)) {
  for (const group of schedule.MATCHES) {
    const gdate = group && group.date ? group.date : null;
    if (!Array.isArray(group.matches)) continue;
    for (const m of group.matches) {
      if (!m) continue;
      // determine date: group.date or parse from m.dateLabel
      let iso = gdate || null;
      if (!iso) {
        iso = parseDateLabel(m.dateLabel) || null;
      }
      if (!iso) continue;
      const md = new Date(iso + 'T00:00:00');
      if (md < threshold) {
        if (m.status !== 'Đã kết thúc') { m.status = 'Đã kết thúc'; changes++; }
        m.score = ensureScoreFinished(m.score);
      } else {
        if (m.status !== 'Sắp diễn ra') { m.status = 'Sắp diễn ra'; changes++; }
        m.score = 'VS';
      }
      // Mirror into details
      if (m.id) {
        if (!details[m.id]) {
          // create minimal detail from template
          details[m.id] = Object.assign({}, details['_default'] || {}, {
            league: m.league || (details['_default'] && details['_default'].league),
            round: m.round || (details['_default'] && details['_default'].round),
            dateLabel: m.dateLabel || (iso ? iso : (details['_default'] && details['_default'].dateLabel)),
            stadium: m.stadium || (details['_default'] && details['_default'].stadium),
            home: m.home || (details['_default'] && details['_default'].home),
            away: m.away || (details['_default'] && details['_default'].away),
            channel: m.channel || (details['_default'] && details['_default'].channel),
          });
        }
        // apply same status/score to details
        const det = details[m.id];
        if (md < threshold) {
          if (det.status !== 'Đã kết thúc') { det.status = 'Đã kết thúc'; changes++; }
          det.score = ensureScoreFinished(det.score);
        } else {
          if (det.status !== 'Sắp diễn ra') { det.status = 'Sắp diễn ra'; changes++; }
          det.score = 'VS';
        }
        // keep dateLabel consistent
        det.dateLabel = det.dateLabel || m.dateLabel || iso;
      }
    }
  }
}

// Second pass: scan details for any ids not present in schedule, try parse their dateLabel
for (const id of Object.keys(details)) {
  if (id === '_default') continue;
  // find corresponding schedule mapping
  let found = false;
  for (const group of schedule.MATCHES) {
    if (!Array.isArray(group.matches)) continue;
    for (const mm of group.matches) {
      if (mm && mm.id === id) { found = true; break; }
    }
    if (found) break;
  }
  if (found) continue;
  const det = details[id];
  const iso = parseDateLabel(det.dateLabel) || null;
  if (!iso) continue;
  const md = new Date(iso + 'T00:00:00');
  if (md < threshold) {
    if (det.status !== 'Đã kết thúc') { det.status = 'Đã kết thúc'; changes++; }
    det.score = ensureScoreFinished(det.score);
  } else {
    if (det.status !== 'Sắp diễn ra') { det.status = 'Sắp diễn ra'; changes++; }
    det.score = 'VS';
  }
}

fs.writeFileSync(schedulePath, JSON.stringify(schedule, null, 2), 'utf8');
fs.writeFileSync(detailPath, JSON.stringify(details, null, 2), 'utf8');
console.log('Normalization done. Total changes:', changes);
