"""Exercise the installed wheel through an actual MCP stdio session."""
import asyncio
import sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def check():
    params = StdioServerParameters(command=sys.executable,args=['-m','thaana_core.agent'])
    async with stdio_client(params) as (reader,writer), ClientSession(reader,writer) as client:
        await client.initialize()
        tools=(await client.list_tools()).tools
        assert len(tools)==25
        for tool in tools:
            assert tool.inputSchema and tool.outputSchema
            assert tool.annotations.readOnlyHint and not tool.annotations.openWorldHint

        async def run(name,**args):
            r=await client.call_tool(name,args)
            assert not r.isError, r.content
            return r.structuredContent

        assert (await run('convert_text',mode='phonetic',text='divehi'))['text']=='ދިވެހި'
        previews=await run('convert_batch',texts=['divehi','ތާނަ','divehi'],mode='phonetic')
        assert [r['text'] for r in previews['items']]==['ދިވެހި','ތާނަ','ދިވެހި']
        for bad in [[],['a']*65,['x'*4001]*2]:
            assert (await client.call_tool('convert_batch',dict(texts=bad,mode='romanize'))).isError
        draft=await run('review_draft',text='📌 word `word` https://example.org/word word@host',terms={'word':'ތާނަ'})
        assert len(draft['findings'])==1 and draft['findings'][0]['start']==3
        assert not (await run('review_draft',text='word'))['findings']
        assert (await client.call_tool('diarize',dict(wav_base64='!!!!'))).isError
        assert (await run('analyze_text',text='ދިވެހި'))['direction']=='rtl'
        assert (await run('review_fili',text='ދިވހި'))['findings'][0]['pick']=='ދިވެހި'
        assert (await run('review_text',text='މާދަމާ ދިޔައިން'))['findings']
        assert (await run('find_islands',query='Vaadhoo'))['total']>1
        assert not (await run('check_translations',source={'k':'{n}'},target={'k':'x'}))['passed']
        assert (await run('compare_text',before='ތނ',after='ތާނަ'))['total']==1
        assert (await run('capabilities'))['node']
        assert (await run('review_grammar',text='މާދަމާ ދިޔައިން'))['findings'][0]['kind']=='tense'
        assert (await run('normalize',mode='digits',text='٢٣'))['value']=='23'
        assert (await run('lookup_dictionary',word='ދިވެހި'))['known']
        assert (await run('analyze_morphology',word='ރަށުގެ'))['candidates'][0]['role']=='possessive'
        assert (await run('evaluate',reference='ތާނަ',prediction='ތނަ'))['cer']==0.25
        assert (await run('evaluate',reference='ތާނަ',prediction=''))['wer']==1
        draft=await run('translate_catalog',source={'a':'New chat','b':'Hello {x}','c':'Unique unknown label'},
                        glossary={'Hello {x}':'ސަލާމް {y}'})
        assert draft['unresolved']==['b','c'] and draft['translations']['a']
        assert (await run('validate_localization',source={'a':'New'},target={'a':'ތާނަ'},
                          previous={'a':'Old'}))['issues']==[['a','changed']]
        for name,key in [('ocr','image_base64'),('handwriting','image_base64'),
                         ('extract_tables','image_base64'),('extract_document','pdf_base64'),
                         ('searchable_pdf','pdf_base64'),('transcribe','wav_base64')]:
            assert (await client.call_tool(name,{key:'!!!!'})).isError
        assert (await client.call_tool('speak',{'text':''})).isError
        for args in [dict(mode='shell',text='x'),dict(mode='phonetic',text='a'*8001)]:
            assert (await client.call_tool('convert_text',args)).isError
        print('MCP stdio discovery, 25 schemas, text tools and invalid requests passed')


asyncio.run(check())
