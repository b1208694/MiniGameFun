import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { SPECS } from './lib.mjs';

const args = process.argv.slice(2), val = (k, d) => { const i=args.indexOf(k); return i<0?d:args[i+1]; };
const game = val('--game','tienganh1v1'), count = Math.max(1,Math.min(10,Number(val('--count','3'))));
if (!SPECS[game]) throw Error('Use --game tienganh1v1|hoctoan|noitu');
const schema = game === 'tienganh1v1' ? {type:'object',properties:{items:{type:'array',items:{type:'object',properties:{id:{type:'string'},word:{type:'string'},vi:{type:'string'},phonetic:{type:'string'},emoji:{type:'string'},color:{type:'string'}},required:SPECS[game].fields,additionalProperties:false}}},required:['items'],additionalProperties:false}
: game === 'hoctoan' ? {type:'object',properties:{items:{type:'array',items:{type:'object',properties:{kind:{type:'string'},display:{type:'string'},answer:{type:'string'},choices:{type:'array',items:{type:'string'}},keypad:{type:'boolean'},say:{type:'object',properties:{vi:{type:'string'},en:{type:'string'}},required:['vi','en'],additionalProperties:false},sayAnswer:{type:'object',properties:{vi:{type:'string'},en:{type:'string'}},required:['vi','en'],additionalProperties:false},explain:{type:'object',properties:{vi:{type:'string'},en:{type:'string'}},required:['vi','en'],additionalProperties:false}},required:SPECS[game].fields,additionalProperties:false}}},required:['items'],additionalProperties:false}
: {type:'object',properties:{items:{type:'array',items:{type:'object',properties:{word:{type:'string'},meaning:{type:'string'}},required:SPECS[game].fields,additionalProperties:false}}},required:['items'],additionalProperties:false};
const prompt = `Create exactly ${count} Vietnamese game content records for ${game}. Output data matching this schema exactly. English vocabulary must use {id,word,vi,phonetic,emoji,color}; math questions must use {kind,display,answer,choices,keypad,say:{vi,en},sayAnswer:{vi,en},explain:{vi,en}} and be correct bilingual word problems; Vietnamese word meanings use {word,meaning}. No child-targeting wording. Return only schema data.`;
if (!args.includes('--dry-run')) {
  if (!process.env.ANTHROPIC_API_KEY) throw Error('Set ANTHROPIC_API_KEY in environment');
  const client=new Anthropic({apiKey:process.env.ANTHROPIC_API_KEY});
  const out=await client.messages.create({model:val('--model','claude-haiku-5-5'),max_tokens:1800,system:prompt,tools:[{name:'submit_content',description:'Submit the requested game content',input_schema:schema}],tool_choice:{type:'tool',name:'submit_content'},messages:[{role:'user',content:'Generate the requested draft items.'}]});
  const payload=out.content.find(x=>x.type==='tool_use')?.input;
  if (!payload || payload.items.length!==count) throw Error('Model returned unexpected item count');
  const date=new Date().toISOString().slice(0,10), dir='content-drafts'; fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,`${game}-${date}.json`), prior=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')): {game,items:[]};
  prior.items.push(...payload.items.map(item=>({...item,approved:false}))); fs.writeFileSync(file,JSON.stringify(prior,null,2)+'\n'); console.log(`Drafted ${count} item(s) to ${file}`);
} else console.log(`Dry run: ${game}, ${count} item(s), model ${val('--model','claude-haiku-5-5')}; no API call and no file write.`);
