import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const root=resolve('public');
for(const f of await readdir('assets')){
 if(!f.endsWith('.json'))continue;
 for(const [name,b64] of Object.entries(JSON.parse(await readFile('assets/'+f,'utf8')))){
 const target=resolve(root,name);if(!target.startsWith(root+'/'))throw Error('Asset inválido');
 await mkdir(dirname(target),{recursive:true});await writeFile(target,Buffer.from(b64,'base64'));
 }
}
console.log('Assets prontos para publicar.');
