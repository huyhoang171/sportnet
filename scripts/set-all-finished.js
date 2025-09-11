const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data', 'matchDetailData.json');

const raw = fs.readFileSync(file, 'utf8');
let data = JSON.parse(raw);
let changed = 0;

Object.keys(data).forEach((k) => {
  if (k === '_default') return; // keep default template untouched
  const entry = data[k];
  if (entry && typeof entry === 'object') {
    if (entry.status !== 'Đã kết thúc') {
      entry.status = 'Đã kết thúc';
      changed += 1;
    }
  }
});

fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
console.log(`Marked ${changed} entries as 'Đã kết thúc' in ${file}`);
