const fs = require('fs');
const path = require('path');
const dataPath = path.join(__dirname, '..', 'data', 'matchDetailData.json');
const schedulePath = path.join(__dirname, '..', 'data', 'scheduleData.json');

const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const schedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));

// Helper: try to parse date from a label like "Thứ 5, 10/09/2025 | 19:00" or "2025-09-10"
function parseDateLabel(label) {
  if (!label || typeof label !== 'string') return null;
  // ISO yyyy-mm-dd
  const iso = label.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  // dd/mm/yyyy
  const dmy = label.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  // dd/mm (assume 2025)
  const dm = label.match(/(\d{1,2})\/(\d{1,2})/);
  if (dm) {
    const dd = dm[1].padStart(2, '0');
    const mm = dm[2].padStart(2, '0');
    return `2025-${mm}-${dd}`;
  }
  return null;
}

// Build map from match id to ISO date (group.date or match.date)
const idToDate = {};
if (Array.isArray(schedule.MATCHES)) {
  for (const group of schedule.MATCHES) {
    const groupDate = group.date;
    if (Array.isArray(group.matches)) {
      for (const m of group.matches) {
        if (m && m.id) {
          idToDate[m.id] = groupDate;
        }
      }
    }
  }
}

const threshold = new Date('2025-09-11T00:00:00');
let changed = 0;

for (const key of Object.keys(data)) {
  if (key === '_default') continue;
  const item = data[key];
  // Try schedule mapping first, then fallback to parsing from detail's dateLabel
  let iso = idToDate[key] || null;
  if (!iso) {
    iso = parseDateLabel(item.dateLabel) || null;
  }
  if (!iso) continue; // cannot determine date
  const matchDate = new Date(iso + 'T00:00:00');
  if (matchDate < threshold) {
    // finished
    if (item.status !== 'Đã kết thúc') {
      item.status = 'Đã kết thúc';
      changed++;
    }
    // ensure score is a numeric result
    if (!item.score || item.score === 'VS' || typeof item.score === 'string' && item.score.trim().toUpperCase().includes('VS')) {
      const home = Math.floor(Math.random() * 4);
      const away = Math.floor(Math.random() * 4);
      item.score = `${home} - ${away}`;
    }
  } else {
    // upcoming (from 2025-09-11 inclusive)
    if (item.status !== 'Sắp diễn ra') {
      item.status = 'Sắp diễn ra';
      changed++;
    }
    item.score = 'VS';
  }
}

fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8');
console.log('Updated match statuses. Fields changed:', changed);
