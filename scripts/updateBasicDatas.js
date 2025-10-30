import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const csvPath = path.join(__dirname, '..', 'src', 'assets', 'sheets', '0_Tracking and Company Profile as of 29Oct25.xlsx - Profile.csv');
const basicPath = path.join(__dirname, '..', 'src', 'components', 'basicDatas.js');

function parseCsv(content) {
  // naive CSV parser splitting on lines and commas, handling quotes and multi-line fields
  const rows = [];
  let cur = '';
  let inQuotes = false;
  let row = [];
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i+1];
    if (ch === '"') {
      inQuotes = !inQuotes;
      cur += ch; // keep quotes for now
    } else if (ch === ',' && !inQuotes) {
      row.push(cur);
      cur = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      // handle CRLF or LF
      if (cur !== '' || row.length > 0) {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      }
      // skip possible \r\n
      if (ch === '\r' && next === '\n') i++;
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

function unquote(s) {
  if (!s) return '';
  s = s.trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1);
  }
  // Replace doubled quotes
  return s.replace(/""/g, '"');
}

function main() {
  const csv = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsv(csv);
  // remove header if present
  const header = rows[0];
  let dataRows = rows.slice(1).filter(r => r.length >= 3);

  // map to objects: [empty, booth, company, profile]
  const mapped = dataRows.map(r => {
    return {
      booth: unquote(r[1] || '').trim(),
      company: unquote(r[2] || '').trim(),
      profile: unquote(r[3] || '').trim()
    };
  });

  // read basicDatas.js
  let basic = fs.readFileSync(basicPath, 'utf8');

  // parse existing array start and end
  const startIndex = basic.indexOf('export const basicDatas = [');
  if (startIndex === -1) {
    console.error('basicDatas.js format not recognized');
    process.exit(1);
  }
  const arrayStart = basic.indexOf('[', startIndex);
  const arrayEnd = basic.lastIndexOf('];');
  if (arrayEnd === -1) {
    console.error('basicDatas.js array end not found');
    process.exit(1);
  }

  // build new entries from mapped
  const newEntries = mapped.map((m, idx) => {
    // keep id same as idx+1
    const id = idx + 1;
    // create title and content
    const title = m.company.replace(/\n/g, ' <br> ');
    const content = m.profile.replace(/\n/g, '\n');
    // preserve videoSrc/imgSrc/etc? We'll try to keep existing entry's other fields if present by matching id in old file
    // Try to extract existing entry content between braces for id if present
    const entryRegex = new RegExp("\n\s*\{[\s\S]*?id:\s*"+id+"[\s\S]*?\},","m");
    let otherFields = '';
    const match = basic.match(entryRegex);
    if (match) {
      const objText = match[0];
      // remove id, title, content from objText
      const withoutId = objText.replace(/id:\s*\d+,?/, '');
      const withoutTitle = withoutId.replace(/title:\s*(["'`])[\s\S]*?\1,?/, '');
      const withoutContent = withoutTitle.replace(/content:\s*`[\s\S]*?`,?/, '');
      // keep remaining fields (videoSrc,left,top,imgSrc,logoBg,video,inactive)
      otherFields = withoutContent.replace(/^\s*,?\s*/,'').replace(/\},\s*$/,'').trim();
    }

    const other = otherFields ? ',\n    '+otherFields : '';

    return `  {\n    id: ${id},\n    title: "${title}",\n    content: ` + '`' + `${content}` + '`' + `,\n    booth: "${m.booth}"${other}\n  },`;
  });

  // build new file content
  const headerText = basic.substring(0, arrayStart+1);
  const footerText = basic.substring(arrayEnd);
  const newArrayText = '\n' + newEntries.join('\n') + '\n';
  const newBasic = headerText + newArrayText + footerText;

  fs.writeFileSync(basicPath, newBasic, 'utf8');
  console.log('basicDatas.js updated with', mapped.length, 'entries');
}

main();
