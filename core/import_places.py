"""Run from repository root with the Javaabu locations database/data directory."""
from pathlib import Path
import sys,json
def rows(name):
    return json.loads((Path(sys.argv[1])/(name+'.json')).read_text())
source=rows('islands')
def select(data,keys):
    return [[row[key] for key in keys.split()] for row in data]
a=select(rows('atolls')['atolls'],'code dhivehi_code name dhivehi_name official_name official_dhivehi_name iso_code')
i=select(source['islands'],'code atoll name dhivehi_name category is_capital')
assert len(set(x[0] for x in i))==1560 and len(a)==21
assert set(x[1] for x in i)<=set(x[0] for x in a)
Path('core/places.json').write_text(json.dumps(dict(attribution=source['attribution'],atolls=a,islands=i),ensure_ascii=False,separators=(',',':'))+'\n')
