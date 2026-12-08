import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateItem,targetPath} from './lib.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'), file=process.argv[2];
if(!file) throw Error('Usage: node scripts/ai-content/merge.mjs <draft.json>');
const draft=JSON.parse(fs.readFileSync(file,'utf8')), approved=draft.items.filter(x=>x.approved===true).map(({approved,...x})=>validateItem(draft.game,x));
if(!approved.length) throw Error('No approved items');
const target=targetPath(root,draft.game); fs.mkdirSync(path.dirname(target),{recursive:true});
const old=fs.existsSync(target)?JSON.parse(fs.readFileSync(target,'utf8')):[];
const keyOf=x=>(x.word || x.display).normalize('NFC').toLocaleLowerCase();
const keys=new Set(old.map(keyOf));
for(const x of approved){const k=keyOf(x);if(keys.has(k))throw Error(`Duplicate content: ${x.word || x.display}`);keys.add(k);}
fs.writeFileSync(target,JSON.stringify([...old,...approved],null,2)+'\n');
console.log(`Merged ${approved.length} approved item(s) into ${path.relative(root,target)}`);
