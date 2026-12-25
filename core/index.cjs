'use strict';
const fs=require('node:fs'),zlib=require('node:zlib');
for(const path of ['../keyboard','../corpus','../language','../voice/speech','../smart/index',
                   '../smart/latin','../fili/engine','./thaana','./script','./api'])require(path);
module.exports=globalThis.Thaana.create(JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/../fili/model.json.gz'))));
