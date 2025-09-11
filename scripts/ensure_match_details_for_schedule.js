const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const schedulePath = path.join(dataDir, 'scheduleData.json');
const detailsPath = path.join(dataDir, 'matchDetailData.json');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

function setIfMissing(target, key, value) {
  if (target[key] === undefined || target[key] === null || target[key] === '') {
    target[key] = value;
    return true;
  }
  return false;
}

function ensureNested(target, key, fallback) {
  if (typeof target[key] !== 'object' || target[key] === null) {
    target[key] = JSON.parse(JSON.stringify(fallback));
    return true;
  }
  return false;
}

try {
  const schedule = readJson(schedulePath);
  const details = readJson(detailsPath);
  const defaultDetail = details._default || {};

  const dateLabelMap = new Map();
  if (Array.isArray(schedule.DATES)) {
    for (const d of schedule.DATES) {
      dateLabelMap.set(d.value, d.label);
    }
  }

  let created = 0;
  let updated = 0;
  let skippedNoId = 0;
  let total = 0;

  for (const group of schedule.MATCHES || []) {
    const dateISO = group.date;
    const type = group.type; // scope: "Trong nước" | "Quốc tế"
    const matches = Array.isArray(group.matches) ? group.matches : [];
    for (const m of matches) {
      total++;
      const id = m.id;
      if (!id) { skippedNoId++; continue; }

      const exists = Object.prototype.hasOwnProperty.call(details, id);
      if (!exists) {
        details[id] = {};
        created++;
      }
      const d = details[id];

      // Populate fields if missing; never clobber existing values.
      setIfMissing(d, 'league', m.league || defaultDetail.league || 'Unknown');
      setIfMissing(d, 'round', defaultDetail.round || '-');
      const dateLabel = (dateLabelMap.get(dateISO) || dateISO) + ' | ' + (m.time || '');
      setIfMissing(d, 'dateLabel', dateLabel.trim());
      setIfMissing(d, 'dateISO', dateISO);
      setIfMissing(d, 'stadium', m.stadium || defaultDetail.stadium || '-');
      ensureNested(d, 'home', { name: m.home?.name || 'Home', logo: m.home?.logo || '' });
      ensureNested(d, 'away', { name: m.away?.name || 'Away', logo: m.away?.logo || '' });
      setIfMissing(d, 'score', m.score || defaultDetail.score || 'VS');
      setIfMissing(d, 'status', m.status || defaultDetail.status || 'Đã kết thúc');
      setIfMissing(d, 'channel', m.channel || defaultDetail.channel || '');
      ensureNested(d, 'liveUpdates', []);
      setIfMissing(d, 'referee', defaultDetail.referee || '-');
      setIfMissing(d, 'weather', defaultDetail.weather || '-');
      setIfMissing(d, 'attendance', defaultDetail.attendance || '0');
      setIfMissing(d, 'stadiumInfo', m.stadium || defaultDetail.stadiumInfo || '-');
      ensureNested(d, 'stats', defaultDetail.stats || { possession: '-', shotsOnTarget: '0 - 0' });
      ensureNested(d, 'events', []);
      ensureNested(d, 'lineups', { home: [], away: [] });
      ensureNested(d, 'comments', []);
      setIfMissing(d, 'sport', m.sport || defaultDetail.sport || 'Khác');
      setIfMissing(d, 'type', type || defaultDetail.type || 'Khác');
      setIfMissing(d, 'time', m.time || '');

      // Count as updated if we touched an existing entry.
      if (exists) updated++;
    }
  }

  // Backup then write
  if (fs.existsSync(detailsPath)) fs.copyFileSync(detailsPath, detailsPath + '.bak');
  writeJson(detailsPath, details);

  console.log('Processed schedule matches:', total);
  console.log('Created detail entries:', created);
  console.log('Updated existing entries (fields filled):', updated);
  console.log('Skipped (no id):', skippedNoId);
  console.log('Written:', detailsPath);
} catch (err) {
  console.error('Failed to ensure details for schedule matches:', err);
  process.exit(1);
}
