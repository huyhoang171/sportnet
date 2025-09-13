const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const schedulePath = path.join(dataDir, 'scheduleData.json');
const detailsPath = path.join(dataDir, 'matchDetailData.json');

function truncateLeague(s) {
  if (s === undefined || s === null) return s;
  s = String(s);
  return s.length > 10 ? s.slice(0, 10) : s;
}

function walkAndTruncate(obj) {
  let count = 0;
  function recurse(current) {
    if (!current || typeof current !== 'object') return;
    if (Array.isArray(current)) {
      current.forEach(item => recurse(item));
      return;
    }
    for (const key of Object.keys(current)) {
      const val = current[key];
      if (key === 'league' && typeof val === 'string') {
        const truncated = truncateLeague(val);
        if (truncated !== val) {
          current[key] = truncated;
          count++;
        }
      } else if (typeof val === 'object' && val !== null) {
        recurse(val);
      }
    }
  }
  recurse(obj);
  return count;
}

try {
  // Make backups
  if (fs.existsSync(schedulePath)) fs.copyFileSync(schedulePath, schedulePath + '.bak');
  if (fs.existsSync(detailsPath)) fs.copyFileSync(detailsPath, detailsPath + '.bak');

  const scheduleRaw = fs.readFileSync(schedulePath, 'utf8');
  const detailsRaw = fs.readFileSync(detailsPath, 'utf8');

  const scheduleJson = JSON.parse(scheduleRaw);
  const detailsJson = JSON.parse(detailsRaw);

  const scheduleCount = walkAndTruncate(scheduleJson);
  const detailsCount = walkAndTruncate(detailsJson);

  fs.writeFileSync(schedulePath, JSON.stringify(scheduleJson, null, 2), 'utf8');
  fs.writeFileSync(detailsPath, JSON.stringify(detailsJson, null, 2), 'utf8');

  console.log(`League fields truncated in schedule: ${scheduleCount}`);
  console.log(`League fields truncated in details: ${detailsCount}`);
  console.log('Files written:', schedulePath, detailsPath);
} catch (err) {
  console.error('Error while truncating league names:', err);
  process.exit(1);
}
