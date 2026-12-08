import path from 'node:path';

export const SPECS = {
  tienganh1v1: { fields: ['id','word','vi','phonetic','emoji','color'], limits: { id: 48, word: 48, vi: 100, phonetic: 48, emoji: 8, color: 16 } },
  hoctoan: { fields: ['kind','display','answer','choices','keypad','say','sayAnswer','explain'], limits: { kind: 32, display: 180, answer: 40 } },
  noitu: { fields: ['word','meaning'], limits: { word: 64, meaning: 180 } },
};
export const banned = /(?<![\p{L}])(?:be|ba\s+me|phu\s+huynh|b\u00e9|ba\s+m\u1eb9|ph\u1ee5\s+huynh)(?![\p{L}])/iu;
export function validateItem(game, item) {
  const spec = SPECS[game];
  if (!spec || !item || typeof item !== 'object' || Array.isArray(item)) throw Error('invalid item');
  if (Object.keys(item).some(key => !spec.fields.includes(key))) throw Error('invalid extra field');
  for (const key of spec.fields) if (!(key in item)) throw Error(`missing ${key}`);
  for (const [key, max] of Object.entries(spec.limits)) if (typeof item[key] !== 'string' || !item[key].trim() || item[key].length > max) throw Error(`invalid ${key}`);
  if (game === 'hoctoan' && (!Array.isArray(item.choices) || !item.choices.every(x => typeof x === 'string') || !['vi','en'].every(k => typeof item.say?.[k] === 'string' && typeof item.sayAnswer?.[k] === 'string' && typeof item.explain?.[k] === 'string') || typeof item.keypad !== 'boolean')) throw Error('invalid math question shape');
  if (Object.values(item).flatMap(v => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).filter(x => typeof x === 'string') : []).some(v => banned.test(v))) throw Error('banned wording');
  return item;
}
export function targetPath(root, game) {
  return path.join(root, 'src', 'games', game, 'data', 'ai-content.json');
}
