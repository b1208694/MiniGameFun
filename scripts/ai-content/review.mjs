import fs from 'node:fs';
import path from 'node:path';
const dir='content-drafts'; fs.mkdirSync(dir,{recursive:true}); const files=fs.readdirSync(dir).filter(x=>x.endsWith('.json')).sort();
if (!process.argv[2]) { for (const f of files) { const d=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')); console.log(`${f} (${d.game})`); d.items.forEach((x,i)=>console.log(`  ${i}: ${x.approved?'APPROVED':'pending'} ${JSON.stringify(x)}`)); } }
else { const [file,index,state]=process.argv.slice(2); if(!files.includes(file)||!/^\d+$/.test(index)||!['true','false'].includes(state)) throw Error('Usage: node scripts/ai-content/review.mjs <draft.json> <item-index> <true|false>'); const p=path.join(dir,file),d=JSON.parse(fs.readFileSync(p,'utf8')); if(!d.items[Number(index)]) throw Error('No item at index'); d.items[Number(index)].approved=state==='true'; fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n'); console.log(`Set ${file} item ${index} approved=${state}`); }
