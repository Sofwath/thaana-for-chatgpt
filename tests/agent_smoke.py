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
        assert len(tools)==7
        for tool in tools:
            assert tool.inputSchema and tool.outputSchema
            assert tool.annotations.readOnlyHint and not tool.annotations.openWorldHint

        async def run(name,**args):
            r=await client.call_tool(name,args)
            assert not r.isError, r.content
            return r.structuredContent

        assert (await run('convert_text',mode='phonetic',text='divehi'))['text']=='ދިވެހި'
        assert (await run('analyze_text',text='ދިވެހި'))['direction']=='rtl'
        assert (await run('review_fili',text='ދިވހި'))['findings'][0]['pick']=='ދިވެހި'
        assert (await run('review_text',text='މާދަމާ ދިޔައިން'))['findings']
        assert (await run('find_islands',query='Vaadhoo'))['total']>1
        assert not (await run('check_translations',source={'k':'{n}'},target={'k':'x'}))['passed']
        assert (await run('compare_text',before='ތނ',after='ތާނަ'))['total']==1
        for args in [dict(mode='shell',text='x'),dict(mode='phonetic',text='a'*8001)]:
            assert (await client.call_tool('convert_text',args)).isError
        print('MCP stdio discovery, seven structured tools and invalid requests passed')


asyncio.run(check())
