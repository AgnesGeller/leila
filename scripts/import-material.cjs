const fs=require('node:fs');
const path=require('node:path');
const source=process.argv[2];
if(!source)throw Error('Add meg a reviewed_book.json elérési útját.');
const book=JSON.parse(fs.readFileSync(source,'utf8').replace(/^\uFEFF/,''));
if(book.length!==60)throw Error('A forrásnak 60 tételt kell tartalmaznia.');
for(const [index,topic] of book.entries()){
  if(topic.number!==index+1||!Array.isArray(topic.parts)||![3,4].includes(topic.parts.length))throw Error('Hibás tételszerkezet.');
  for(const [partIndex,part] of topic.parts.entries()){
    if(part.label!=='abcd'[partIndex])throw Error('Hibás részjelölés.');
    for(const field of ['title','text','definition','keywords','question','answer','example'])if(typeof part[field]!=='string'||!part[field].trim())throw Error(`${topic.number}${part.label}: hiányzó ${field}`);
  }
}
fs.writeFileSync(path.join(__dirname,'..','assets','material.js'),'// A rendelkezésre bocsátott, ellenőrzött tananyag változatlan tartalma.\nwindow.LEILA_BOOK = '+JSON.stringify(book)+';\nwindow.LEILA_MATERIAL = window.LEILA_BOOK[0];\n');
console.log(`${book.length} tétel, ${book.reduce((sum,t)=>sum+t.parts.length,0)} részkérdés beolvasva.`);
