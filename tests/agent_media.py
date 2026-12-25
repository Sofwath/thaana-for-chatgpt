"""Full binary round trips via MCP stdio. No network calls or model downloads."""
import asyncio
import base64
import hashlib
import io
import os
import sys
import wave
from pathlib import Path

import pymupdf
from PIL import Image,ImageDraw,ImageFont
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

def encode(data):
    return base64.b64encode(data).decode()

def decode(result,mime):
    result_bytes=base64.b64decode(result['data'],validate=True)
    assert result['mime']==mime and hashlib.sha256(result_bytes).hexdigest()==result['sha256']
    return result_bytes

async def check():
    env={key:os.environ[key] for key in ['THAANA_MEDIA','THAANA_TTS_MODEL','THAANA_SEGMENTATION','THAANA_EMBEDDING'] if key in os.environ}
    params=StdioServerParameters(command=sys.executable,args=['-m','thaana_core.agent'],env=env)
    async with stdio_client(params) as (reader,writer), ClientSession(reader,writer) as client:
        await client.initialize()
        async def run(name,**kwargs):
            result=await client.call_tool(name,kwargs)
            assert not result.isError,str(result.content)[:240]
            return result.structuredContent

        caps=await run('capabilities')
        assert all(caps[k] for k in ('image_ocr','handwriting','pdf_ocr','transcription')),caps
        with pymupdf.open() as d:
            page=d.new_page(width=480,height=110)
            page.insert_text((30,65),'MALDIVES',fontsize=42)
            png=encode(page.get_pixmap().tobytes('png'))
            pdf=encode(d.tobytes())
        assert 'MALDIVES' in (await run('ocr',image_base64=png,language='eng'))['text']
        table=await run('extract_tables',image_base64=png,language='eng')
        assert 'MALDIVES' in table['cells'][0][0]
        grid=Image.new('RGB',(400,200),'white')
        draw=ImageDraw.Draw(grid)
        for x in (10,200,390):
            draw.line((x,100 if x==200 else 10,x,190),fill='black',width=2)
        for y in (10,100,190):
            draw.line((10,y,390,y),fill='black',width=2)
        gridbuf=io.BytesIO()
        grid.save(gridbuf,format='PNG')
        merged=await run('extract_tables',image_base64=encode(gridbuf.getvalue()),language='eng')
        assert merged['ruled'] and merged['spans']==[dict(row=0,column=0,rowSpan=1,colSpan=2)]
        assert 'MALDIVES' in (await run('extract_document',pdf_base64=pdf,language='eng'))['pages'][0]['text']
        copy=decode(await run('searchable_pdf',pdf_base64=pdf,language='eng'),'application/pdf')
        with pymupdf.open(stream=copy,filetype='pdf') as d:
            assert d[0].search_for('MALDIVES')
        image=Image.new('RGB',(560,110),'white')
        font=ImageFont.truetype(str(Path(__file__).resolve().parents[1]/'fonts/NotoSansThaana-Regular.ttf'),45)
        ImageDraw.Draw(image).text((30,10),'ދިވެހި ރާއްޖެ',font=font,fill='black')
        buf=io.BytesIO()
        image.save(buf,format='PNG')
        image64=encode(buf.getvalue())
        printed=await run('ocr',image_base64=image64,language='div',single_line=True)
        assert printed['lines'] and printed['review_required']
        hand=await run('handwriting',image_base64=image64)
        assert hand['review_required'] and hand['width']==560
        wav=Path(sys.argv[1]).read_bytes()
        if 'THAANA_SEGMENTATION' in env:
            assert caps['diarization']
            result=await run('diarize',wav_base64=encode(wav),count=1)
            assert result['turns'] and all(t['speaker']=='S1' and 0<=t['start']<t['end'] for t in result['turns'])
            print('Real anonymous speaker turns passed')
        transcript=await run('transcribe',wav_base64=encode(wav))
        words=transcript['words']
        assert words and all(w['start']<=w['end'] for w in words)
        print('MCP image, handwriting engine, table, PDF search and real ASR passed')
        if 'THAANA_TTS_MODEL' in env:
            wav=decode(await run('speak',text='ދިވެހި ރާއްޖެ'),'audio/wav')
            with wave.open(io.BytesIO(wav)) as src:
                assert src.getframerate()==16000 and src.getnframes()>2880
                assert any(src.readframes(src.getnframes()))
                print('Real local speech WAV passed',src.getnframes())
        else:
            assert not caps['synthesis']
            assert (await client.call_tool('speak',{'text':'ތާނަ'})).isError
            print('No model configured. Missing voice behavior passed.')

asyncio.run(check())
