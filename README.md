# Global Sales Ops Copilot 跨境订单跟进助手

[在线演示](https://chengcccc-web.github.io/global-sales-ops-copilot/) · [English](README.en.md) · [手机预览](screenshots/mobile.png)

主管今天只能跟进五笔。先看重合订单，再按客户等待时间或订单金额分配剩余名额。个人作品，模拟数据，AI 辅助开发。

![桌面](screenshots/desktop.png)

## 本地演示

双击 start.bat 或 docs/index.html。保留 docs 内文件的相对位置。无需安装依赖、登录或联网。

1. 默认按逾期天数排序。点「金额最大」比较两组累计天数和金额。主指标相同时看另一项，再按订单号升序。
2. 点击单号查看依据、汇率和 Excel 行号。搜索进入全部订单。市场与搜索共同限定指标和策略范围。点顶部跟进工作台清除筛选。导出当前列表为 UTF-8 CSV。
3. 逾期联系物流方，缺运单联系内部同事。英文草稿和全部市场周报是可复制模板，没有发送功能。
4. 点 SO-2601，选 2026-12-26 确认补录。检查名单递补、总金额不变，再撤销。刷新清空所有模拟操作，不改 Excel。

## 数据处理与验证

Python 3.10+，仅标准库。在根目录打开 PowerShell，依次运行

```powershell
python verify.py
python build.py
python test_client.py
```

src/operations.py 读取 data/orders.xlsx 固定模板。订单核对第 7–129 行按订单号去重，冲突停止并提示人工核对。物流第 7–122 行按单号关联，每单最多一票。未匹配单列，重复运单报错。周报 C5、E5 为起止日，D8–D13 为每美元本币数。单价乘数量除汇率，逐单四舍五入到美分。只有承诺日早于截止日、有运单且无签收的记录进入优先池。准时率分母为已签收订单。

build.py 生成 docs/data.js，网页本地筛选和重排。若生成报错，旧快照仍在，请核对原表后重新生成。测试以起步包为基准。

## 本地 Agent 与 MCP

server.py 通过 stdio 提供启动时的 Excel 快照。无写入、发信或外部请求功能。网页未连接模型或 MCP。test_client.py 是轻量协议客户端，会启动子进程、握手、列工具并实调，对照 Python 结果。将 mcp.example.json 的配置合并到支持 stdio 的客户端，先将示例路径替换为本机 server.py 的绝对路径。若客户端找不到 python，改用 python.exe 完整路径。更新原表后重启服务。

- get_order — “查 SO-2601，列出运单和 Excel 来源。”参数 ref。
- priority_list — “分别用 days 和 amount 获取优先名单，找出交集并解释先跟进谁。”参数 priority，可选 market 为中文市场名。
- follow_up — “为 SO-2643 准备英文草稿，说明为什么应发给内部同事。”参数 ref。

## 批量导入与分析

顶部「数据接入」可下载 UTF-8 CSV 模板。选取 .xlsx 工作表或 CSV，核对字段映射和截止日，点「校验并预览」，核对金额后「开始分析」。上限 8 MB、10,000 笔，Excel 解压后 32 MB。推荐新版 Edge 或 Chrome。每行一单，每单最多一个运单，普通表格首行为表头。原始起步包按三张表自动匹配。请用文本编号、YYYY-MM-DD 日期、纯数字金额和三位币种代码，公式先粘贴为值。不支持 .xls 或加密工作簿。

「数据分析」默认汇总全量订单，点击金额条查看该市场订单，点击逾期条定位待催订单。签收率和逾期未签收率均以该市场订单数为分母。工作台每批展示 100 条，导出覆盖筛选后的全部记录。

导入只在浏览器内存生效，刷新或点恢复演示即可清除。浏览器独立计算，独立 MCP 服务仍从 data/orders.xlsx 读取，不会自动接收用户导入。仅使用已授权的脱敏数据。部署时须完整保留 docs 目录，包括 read.js 和 pages.js。

