// Minimal OOXML writer. Archive contains only three fixed, uncompressed entries.
(() => {
  'use strict';
  const bytes = s => new TextEncoder().encode(s);
  function crc32(data) {
    let crc = -1;
    for (const b of data) {
      crc ^= b;
      for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
    }
    return ~crc;
  }
  function zip(entries) {
    const files=[], directory=[];
    let offset=0, size=0;
    const u16 = n => [n&255,(n>>>8)&255];
    const u32 = n => [...u16(n),...u16(n>>>16)];
    for (const [path,xml] of Object.entries(entries)) {
      const name=bytes(path), data=bytes(xml);
      const meta=[20,0,0,0,0,0,0,0,33,0,...u32(crc32(data)),...u32(data.length),...u32(data.length),...u16(name.length),0,0];
      const header=Uint8Array.from([80,75,3,4,...meta,...name]);
      const entry=Uint8Array.from([80,75,1,2,20,0,...meta,...Array(10).fill(0),...u32(offset),...name]);
      files.push(header,data);
      directory.push(entry);
      size+=entry.length;
      offset+=header.length+data.length;
    }
    const count=u16(directory.length);
    const end=Uint8Array.from([80,75,5,6,0,0,0,0,...count,...count,...u32(size),...u32(offset),0,0]);
    return new Blob([...files,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  function paragraph(line) {
    const rtl=/^[^\p{L}]*[\u0780-\u07bf\u0600-\u06ff]/u.test(line);
    const safe=line.replace(/[^\u0009\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
      .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const runs=safe.split(/([\u0780-\u07bf\u0600-\u06ff]+)/u).map((part,i)=>part ?
      '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:cs="Noto Sans Thaana"/><w:sz w:val="26"/><w:szCs w:val="26"/>'+
      (i%2?'<w:rtl/>':'')+'</w:rPr><w:t xml:space="preserve">'+part+'</w:t></w:r>':'').join('');
    return '<w:p><w:pPr>'+(rtl?'<w:bidi/>':'')+'<w:spacing w:line="400" w:lineRule="auto"/><w:jc w:val="'+(rtl?'right':'left')+'"/></w:pPr>'+runs+'</w:p>';
  }
  function docx(text) {
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+text.split(/\r\n?|\n/).map(paragraph).join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>'
    });
  }
  globalThis.StudioExport={docx};
})();
