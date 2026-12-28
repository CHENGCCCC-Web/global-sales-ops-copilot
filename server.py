"""Local MCP over stdio. One read-only workbook snapshot per process."""
import json
import sys
from src.operations import SAMPLE, analyze, workbook, draft, rank, COUNTRIES

report = analyze(workbook(SAMPLE))
rows = report["orders"]
index = {r["ref"]:r for r in rows}
ref = {"ref":{"type":"string","description":"订单号，如 SO-2601"}}

def schema(name, description, fields, required):
    return dict(name=name, description=description, annotations={"readOnlyHint":True},
                inputSchema=dict(type="object",properties=fields,required=required,additionalProperties=False))

catalog = [
    schema("get_order","查询模拟订单及 Excel 来源", ref, ["ref"]),
    schema("priority_list","按逾期天数或美元金额列出最多五笔逾期未签收订单",
           {"priority":{"type":"string","enum":["days","amount"]},
            "market":{"type":"string","enum":list(COUNTRIES)}}, []),
    schema("follow_up","生成异常单英文模板，不发送", ref, ["ref"])]

def call(name, args):
    spec = next(t["inputSchema"] for t in catalog if t["name"]==name)
    if not isinstance(args,dict) or args.keys()-spec["properties"].keys():
        raise ValueError("参数错误")
    if name=="priority_list":
        market = args.get("market")
        if "market" in args and market not in COUNTRIES:
            raise ValueError("市场无效")
        return rank([r for r in rows if not market or r["market"]==market],args.get("priority","days"))
    row = index[args["ref"]]
    if name=="get_order":
        return row
    text = draft(row)
    if not text:
        raise ValueError("该订单无需跟进")
    return text

def dispatch(method,p):
    if method=="initialize":
        v = p["protocolVersion"]
        return dict(protocolVersion=v if v in ("2024-11-05","2025-03-26","2025-06-18","2025-11-25") else "2025-06-18",
                    capabilities={"tools":{"listChanged":False}},serverInfo=dict(name="sales-ops",version="1.0"))
    if method=="ping":
        return {}
    if method=="tools/list":
        return {"tools":catalog}
    if method=="tools/call":
        try:
            value = call(p["name"],p.get("arguments",{}))
            text = value if isinstance(value,str) else json.dumps(value,ensure_ascii=False)
            error = False
        except (KeyError,TypeError,ValueError,StopIteration) as e:
            text,error = "请检查工具名、订单号或参数 "+str(e),True
        return dict(content=[dict(type="text",text=text)],isError=error)
    raise LookupError

if __name__=="__main__":
    for line in sys.stdin.buffer:
        response = {"jsonrpc":"2.0","id":None}
        try:
            req = json.loads(line)
            if not isinstance(req,dict) or not isinstance(req.get("method"),str):
                raise ValueError
            if "id" not in req:
                continue
            response["id"] = req["id"]
            response["result"] = dispatch(req["method"],req.get("params",{}))
        except json.JSONDecodeError:
            response["error"] = dict(code=-32700,message="Parse error")
        except (TypeError,ValueError,KeyError):
            response["error"] = dict(code=-32602,message="Invalid params")
        except LookupError:
            response["error"] = dict(code=-32601,message="Method not found")
        print(json.dumps(response),flush=True)

