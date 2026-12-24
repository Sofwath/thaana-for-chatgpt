'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['corpus','language','voice/speech','smart/index','smart/latin','settings'])require('../'+f);
const {preview,convert,amount}=SmartLatin;
test('Informal variants and punctuation',()=>{
  assert.equal(convert('miyadhu varahh reethi dhuvaheh'),'މިއަދު ވަރަށް ރީތި ދުވަހެއް');
  assert.equal(preview('dhoniakee kobaa?',{}).value,'ދޯނިއަކީ ކޮބާ؟');
  assert.equal(convert('maadhama male ah dhaanan'),'މާދަމާ މާލެއަށް ދާނަން');
});
test('Personal mapping wins and can explicitly protect a word',()=>{
  assert.equal(convert('miadhu',{miadhu:''}),'miadhu');
  assert.equal(convert('miadhu',{miadhu:'ހޭ'}),'ހޭ');
  assert.equal(preview('miadhu',{miadhu:'ހޭ'}).auto,false);
});
test('Protect English, addresses, identifiers and numeric IDs',()=>{
  for(const s of ['the male at noon','send Zoom link','hello world','https://test.com/miadhu','user@miadhu','@miadhu','#miadhu','a_b','090','1234567','22/03/2026','0.0.0.0','123,12','1.123','USD 2%','ChatGPT','Google','__proto__','constructor'])assert.equal(preview(s,{}),null,s);
});
test('Number strings use exact cents without float rounding',()=>{
  assert.equal(amount('MVR ٥٠٠.٢٥'),'ފަސްސަތޭކަ ރުފިޔާ އަދި ފަންސަވީސް ލާރި');
  assert.equal(amount('USD 1.05'),'އެއް އެމެރިކާ ޑޮލަރު އަދި ފަސް ސެންޓް');
  assert.equal(amount('1,000'),'އެއްހާސް');
  assert.equal(amount('10%'),'ދިހަ އިންސައްތަ');
});
test('Existing settings and new opt-ins',()=>{
  const saved=ThaanaSettings.normalize({typingMode:'fast',autoSpace:'yes',rememberChoices:1});
  assert.equal(saved.typingMode,'fast');
  assert.equal(saved.autoSpace,false);
  assert.equal(saved.rememberChoices,false);
});
test('Model entries and protected words',()=>{
  assert.equal(Object.keys(LatinData[0]).length,13817);
  for(const [k,v] of Object.entries(LatinData[0])){
    assert.match(k,/^[a-z]{2,32}$/);
    assert.match(v,/^[ހ-ޱ]{2,36}$/);
  }
  for(const word of LatinData[2])assert.equal(convert(word),word);
});
