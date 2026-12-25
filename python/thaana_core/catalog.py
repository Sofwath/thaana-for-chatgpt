"""Offline extraction, format conversion and validation for flat UI catalogs."""
import csv,io
import argparse, json, re, sys, ast
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET
from collections import Counter

def put(d,k,v):
    if not isinstance(k,str) or not k or not isinstance(v,str):
        raise ValueError('Expected nonempty string key and string translation')
    if k in d and d[k]!=v:raise ValueError('Conflicting message '+k)
    d[k]=v

class Extract(HTMLParser):
    def __init__(self):
        super().__init__()
        self.messages={}
        self.skip=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','template','code','pre'):self.skip+=1
        if not self.skip:
            for k,v in attrs:
                if k in ('title','aria-label','placeholder','alt') and v and v.strip():put(self.messages,v.strip(),v.strip())
    def handle_endtag(self,tag):
        if self.skip and tag in ('script','style','template','code','pre'):self.skip-=1
    def handle_data(self,text):
        if not self.skip and text.strip():put(self.messages,text.strip(),text.strip())

def extract(path):
    path=Path(path)
    src=path.read_text(encoding='utf8')
    if path.suffix=='.py':
        result={}
        for node in ast.walk(ast.parse(src)):
            if isinstance(node,ast.Call) and isinstance(node.func,ast.Name) and node.func.id in ('t','gettext','_') and node.args:
                arg=node.args[0]
                if isinstance(arg,ast.Constant) and isinstance(arg.value,str):put(result,arg.value,arg.value)
        return result
    if path.suffix not in ('.html','.htm'):raise ValueError('Expected HTML or Python')
    parser=Extract()
    parser.feed(src);parser.close()
    return parser.messages

def read(path):
    p=Path(path)
    raw=p.read_bytes()
    # Xcode writes .strings as UTF-16 with a byte order mark.
    text=raw.decode('utf-16' if raw[:2] in (b'\xff\xfe',b'\xfe\xff') else 'utf-8-sig')
    src=text.replace('\r\n','\n').replace('\r','\n')
    d={}
    if p.suffix=='.po':
        from babel.messages.pofile import read_po
        for item in read_po(io.StringIO(src),abort_invalid=True):
            if not item.id:continue
            if item.context or item.pluralizable or item.fuzzy:raise ValueError('Resolve context, plural or fuzzy PO first')
            put(d,item.id,item.string)
        return d
    if p.suffix in ('.csv','.tsv'):
        rows=csv.reader(io.StringIO(text,newline=''),delimiter=',' if p.suffix=='.csv' else '\t',strict=True)
        if next(rows,None)!=['key','value']:raise ValueError('Expected key,value header')
        for row in rows:
            if len(row)!=2:raise ValueError('Expected two columns')
            put(d,*row)
        return d
    if p.suffix in ('.json','.arb'):
        def pairs(items):
            result={}
            for k,v in items:
                if p.suffix=='.arb' and k.startswith('@'):continue
                if k in result:raise ValueError('Duplicate key '+k)
                if p.suffix=='.arb':result[k]=v
                else:put(result,k,v)
            return result
        obj=json.loads(src,object_pairs_hook=pairs)
        if not isinstance(obj,dict):raise ValueError('Expected flat JSON')
        for k,v in obj.items():put(d,k,v)
        return d
    if p.suffix=='.strings':
        q=r'"(?:[^"\\]|\\.)*"'
        at=0
        while at<len(src):
            m=re.compile(r'\s+|/\*.*?\*/|//[^\n]*|('+q+r')\s*=\s*('+q+r')\s*;',re.S).match(src,at)
            if not m:raise ValueError('Unsupported strings syntax')
            if m[1]:put(d,json.loads(m[1]),json.loads(m[2]))
            at=m.end()
    elif p.suffix in ('.xlf','.xliff'):
        root=ET.fromstring(src)
        if root.get('version')!='1.2':raise ValueError('Expected XLIFF 1.2')
        for unit in root.findall('.//{*}trans-unit'):
            field=unit.find('{*}target')
            # A unit with no target, or one still marked for translation, has no translation.
            if field is None or field.get('state') in ('new','needs-translation'):
                if unit.find('{*}source') is None:raise ValueError('Expected plain translation')
                put(d,unit.get('id'),'')
                continue
            if len(field):raise ValueError('Expected plain translation')
            put(d,unit.get('id'),field.text or '')
    elif p.suffix=='.xml':
        root=ET.fromstring(src)
        if root.tag!='resources':raise ValueError('Expected Android resources')
        for item in root:
            if item.tag!='string' or len(item):raise ValueError('Expected plain Android strings')
            if item.get('translatable')=='false':continue
            value=re.sub(r"""\\([ntr"'@?\\])""",lambda m:dict(n='\n',t='\t',r='\r').get(m[1],m[1]),item.text or '')
            put(d,item.get('name'),value)
    else:raise ValueError('Expected JSON, .strings, Android XML or XLIFF 1.2')
    return d

def dump(messages,ext):
    quote=lambda s:json.dumps(s,ensure_ascii=False)
    if ext=='.po':
        from babel.messages.catalog import Catalog
        from babel.messages.pofile import write_po
        catalog=Catalog(locale='dv')
        for k,v in messages.items():catalog.add(k,v)
        buf=io.BytesIO()
        write_po(buf,catalog,width=0)
        return buf.getvalue().decode()
    if ext in ('.csv','.tsv'):
        output=io.StringIO()
        writer=csv.writer(output,delimiter=',' if ext=='.csv' else '\t',lineterminator='\n')
        writer.writerow(['key','value'])
        for k,v in messages.items():
            if any(x.lstrip().startswith(('=','+','-','@')) for x in (k,v)):raise ValueError('Formula-like cell. Use JSON instead.')
            writer.writerow([k,v])
        return output.getvalue().rstrip('\n')
    if ext=='.arb':
        if any(k.startswith('@') for k in messages):raise ValueError('Reserved metadata key')
        return json.dumps({'@@locale':'dv',**messages},ensure_ascii=False,indent=2)
    if ext=='.json':return json.dumps(messages,ensure_ascii=False,indent=2)
    if ext=='.strings':return '\n'.join(f'{quote(k)} = {quote(v)};' for k,v in messages.items())
    if ext=='.xml':
        root=ET.Element('resources')
        for k,v in messages.items():
            if not re.fullmatch('[a-z][a-z0-9_]*',k):raise ValueError('Use Android-safe IDs for XML')
            escaped=re.sub(r"""[\\'"]""",lambda m:'\\'+m[0],v).replace('\n','\\n').replace('\t','\\t').replace('\r','\\r')
            if escaped.startswith(('@','?')):escaped='\\'+escaped
            ET.SubElement(root,'string',name=k).text=escaped
    elif ext in ('.xlf','.xliff'):
        root=ET.Element('xliff',version='1.2',xmlns='urn:oasis:names:tc:xliff:document:1.2')
        body=ET.SubElement(ET.SubElement(root,'file',{'source-language':'en','target-language':'dv','original':'messages','datatype':'plaintext'}),'body')
        for k,v in messages.items():
            unit=ET.SubElement(body,'trans-unit',id=k)
            ET.SubElement(unit,'source').text=k
            ET.SubElement(unit,'target').text=v
    else:raise ValueError('Unknown output format')
    for k,v in messages.items():
        if re.search('[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]',k+v):
            raise ValueError('Character not allowed in XML in '+ascii(k)+'. Use JSON instead.')
    ET.indent(root)
    # A parser turns a bare carriage return into a line feed, so write it as a reference.
    return ET.tostring(root,encoding='unicode').replace('\r','&#13;')

def audit(source,target):
    # Template, format, printf and ICU argument forms. An ICU message may use fewer
    # plural branches in the translation, so its arguments are compared as a set.
    form=re.compile(r'\{\{\s*\w+\s*\}\}|\$\{\w+\}|\{\w*(?:![rsa])?(?::[^{}]*)?\}|\{\s*\w+\s*,\s*(?:plural|select|selectordinal|number|date|time)\b'
                    r'|%(?:\(\w+\))?(?:\d+\$)?[-+0#]*(?:\d+|\*)?(?:\.\d+)?(?:hh|h|ll|l|L|z|j|t|q)?[sdiuoxXfFeEgGcp@]|\$[A-Za-z_]\w*')
    def slots(s):
        found=[re.sub(r'\s','',m) for m in form.findall(s.replace('%%',''))]
        return set(found) if re.search(r'\{\s*\w+\s*,\s*(?:plural|select)',s) else Counter(found)
    issues=[]
    for k in sorted(source.keys()|target.keys()):
        if k not in source:issues.append([k,'extra'])
        elif not target.get(k,'').strip():issues.append([k,'missing'])
        else:
            s=target[k]
            if slots(source[k])!=slots(s):issues.append([k,'placeholders'])
            if re.search('[\u202a-\u202e\u2066-\u2069]',s):issues.append([k,'bidi'])
            if re.search(r'(?<![ހ-ޥޱ])[ަ-ް]',s):issues.append([k,'mark'])
    return issues

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['extract','convert','audit','sync'])
    parser.add_argument('source',type=Path)
    parser.add_argument('target',type=Path)
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    if args.action=='sync':
        if not args.out:parser.error('Supply a new output path with --out')
        original=read(args.source)
        current=read(args.target)
        values={k:current.get(k,'') for k in original}
        result=dump(values,args.out.suffix)
        with args.out.open('x',encoding='utf8') as f:f.write(result+'\n')
        print(json.dumps({'missing':sorted(original.keys()-current.keys()),'obsolete':sorted(current.keys()-original.keys())}))
        return 0
    if args.action=='audit':
        issues=audit(read(args.source),read(args.target))
        print(json.dumps(issues,ensure_ascii=False))
        return int(bool(issues))
    values=extract(args.source) if args.action=='extract' else read(args.source)
    result=dump(values,args.target.suffix)
    with args.target.open('x',encoding='utf8') as f:f.write(result+'\n')
    return 0

if __name__=='__main__':sys.exit(main())
