"""Minimal MCP client, using a real child process and stdio transport."""
import subprocess, sys, json
from src.operations import SAMPLE, ROOT, analyze, workbook, rank, draft, MISSING
from verify import verify

verify()
cells = workbook(SAMPLE)
rows = analyze(cells)["orders"]
cells["订单核对"]["B8"] = cells["订单核对"]["B7"]
try:
    analyze(cells)
except ValueError as e:
    assert "人工核对" in str(e)
else:
    raise AssertionError("conflicting ID")
snapshot = json.loads((ROOT/"docs/data.js").read_text(encoding="utf8").split("=",1)[1])
assert [r["mail"] for r in snapshot["orders"]] == list(map(draft, rows))

with subprocess.Popen([sys.executable,str(ROOT/"server.py")],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
    def request(method,params,seq=None):
        msg = dict(jsonrpc="2.0",method=method,params=params)
        if seq is not None:
            msg["id"]=seq
        proc.stdin.write((json.dumps(msg)+"\n").encode())
        proc.stdin.flush()
        if seq is not None:
            reply=json.loads(proc.stdout.readline())
            assert reply["id"]==seq
            return reply["result"]

    hello=request("initialize",dict(protocolVersion="2025-06-18",capabilities={},clientInfo=dict(name="demo",version="1")),1)
    assert "tools" in hello["capabilities"]
    request("notifications/initialized",{})
    assert len(request("tools/list",{},2)["tools"])==3
    def tool(i,name,**kwargs):
        result=request("tools/call",dict(name=name,arguments=kwargs),i)
        assert not result["isError"]
        return result["content"][0]["text"]

    assert json.loads(tool(3,"get_order",ref="SO-2601"))==next(r for r in rows if r["ref"]=="SO-2601")
    for i,key in enumerate(["days","amount"],4):
        result=json.loads(tool(i,"priority_list",priority=key))
        assert result==rank(rows,key)
        print("MCP",key,[r["ref"] for r in result])
    for i,row in enumerate([rank(rows)[0],next(r for r in rows if r["status"]==MISSING)],6):
        assert tool(i,"follow_up",ref=row["ref"])==draft(row)
        print("MCP",row["ref"],draft(row).splitlines()[0])
    assert request("tools/call",dict(name="follow_up",arguments={"ref":"unknown"}),8)["isError"]
    proc.stdin.close()
    assert proc.wait(timeout=5)==0
print("PASS MCP stdio")
