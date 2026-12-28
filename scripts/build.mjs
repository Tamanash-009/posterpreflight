import {mkdir,cp,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true,force:true});
await copyFile('src/core.mjs','dist/core.mjs');
await copyFile('src/app.mjs','dist/app.mjs');
console.log('Generated deployable static files in dist/');
