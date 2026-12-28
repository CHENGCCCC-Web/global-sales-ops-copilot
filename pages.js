const demo=structuredClone(data),extra=$('#extra')
let sheets,fileName,raw,serial=0
function page(id,title='',subtitle=''){
 serial++
 $('main').hidden=id!=='home'
 extra.hidden=id==='home'
 extra.innerHTML=title?`<div class="pageTitle"><div><h1>${title}</h1><p>${subtitle}</p></div><small>${esc(data.filename||'模拟数据 · orders.xlsx')}　/　${data.orders.length} 笔</small></div>`:''
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.id===id))
 window.scrollTo(0,0)
}
$('#home').onclick=()=>page('home')
function activate(report){
 Object.assign(data,structuredClone(report),{filename:report.filename||''})
 unique=[...new Set(data.orders.map(r=>r.market))]
 $('#market').replaceChildren(new Option('全部市场',''),...unique.map(m=>new Option(m,m)))
 historyStack.length=0;sort=0;pageSize=100
 $('#home').click()
 if(!sets[0].length){mode=rows.some(r=>r.status===missing)?missing:'全部订单';render()}
 toast(data.filename?'已导入 '+rows.length+' 笔订单':'已恢复演示数据')
}
const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
function stats(a){
 const signed=a.filter(r=>r.signed).length,on=a.filter(r=>r.status==='准时签收').length
 return {n:a.length,total:sum(a,'cents'),signed,on,late:a.filter(r=>r.status===late).length,missing:a.filter(r=>!r.tracking).length}
}
$('#analysis').onclick=()=>{
 page('analysis','市场表现分析',data.start+' 至 '+data.end+'　·　全部市场　·　金额统一折算为美元')
 const summary=stats(data.orders),groups=new Map()
 for(const r of data.orders){
  if(!groups.has(r.market))groups.set(r.market,[])
  groups.get(r.market).push(r)
 }
 const markets=Array.from(groups,([m,a])=>({m,...stats(a)})).sort((x,y)=>y.total-x.total)
 const risk=markets.slice().sort((x,y)=>y.late-x.late||y.total-x.total)
 extra.innerHTML+=`<div class="numbers">${[['订单金额',money(summary.total)],['逾期未签收率',pct(summary.late,summary.n)],['签收率',pct(summary.signed,summary.n)],['已签收准时率',pct(summary.on,summary.signed)]].map(([t,v])=>`<div class="panel">${t}<b>${v}</b></div>`).join('')}</div>
 <div class="charts">${[markets,risk].map((list,i)=>`<section class="panel"><h2>${i?'逾期未签收笔数':'市场订单金额'}</h2><p>${i?'按待催单数量分配跟进人手':'按销售规模查看市场贡献'} · 前 8 个市场</p>
 ${list.slice(0,8).map(a=>{
 const k=i?'late':'total'
 return `<button class="bar" data-region="${esc(a.m)}" data-risk="${i}"><span>${esc(a.m)}</span><s><i style="width:${100*a[k]/(list[0][k]||1)}%"></i></s><b>${i?a.late+' 笔':money(a.total)}</b></button>`
 }).join('')}</section>`).join('')}</div>
 <section class="panel breakdown"><h2>市场履约明细</h2><p>点击市场查看订单。逾期未签收率与签收率以全部订单为分母，准时率以已签收订单为分母。缺运单单列。</p>
 <div class="scroll"><table><thead><tr>${['市场','订单数','金额占比','缺运单','逾期未签收率','签收率','已签收准时率'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${markets.map(a=>`<tr><td><button class="link" data-region="${esc(a.m)}">${esc(a.m)} ↗</button></td><td>${a.n}</td><td>${pct(a.total,summary.total)}</td><td>${a.missing}</td><td>${pct(a.late,a.n)}</td><td>${pct(a.signed,a.n)}</td><td>${pct(a.on,a.signed)}</td></tr>`).join('')}</tbody></table></div></section>`
 extra.querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>{
  $('#home').click();$('#market').value=b.dataset.region
  mode=b.dataset.risk==='1'?late:'全部订单';render()
 })
}
const template=['订单号,市场,下单日,承诺送达,订单金额,币种,每美元本币数,运单号,签收日,商品',
'A-101,印度,2026-01-01,2026-01-04,8400,INR,84,TR-101,,移动电源',
'A-102,泰国,2026-01-02,2026-01-06,3500,THB,35,,,耳机',
'A-103,新加坡,2026-01-02,2026-01-05,320,USD,1,TR-103,2026-01-04,音箱']
$('#connect').onclick=()=>{
 page('connect','数据接入中心','从公司系统导出订单文件，匹配字段后即可分析。文件只在当前浏览器处理。')
 extra.innerHTML+=`<div class="importLayout"><section class="panel"><h2>导入订单</h2>
 <div id="drop"><div class="up">↑</div><h2>拖放 Excel 或 CSV 到这里</h2><p>.xlsx 或 UTF-8 CSV　·　最大 8 MB　·　最多 10,000 行订单</p>
 <input id="file" type="file" accept=".xlsx,.csv" hidden><button class="blue" id="choose">选择文件</button>
 <a download="订单导入模板.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(String.fromCharCode(65279)+template.join('\r\n'))}">下载标准模板 ↓</a></div>
 <div id="setup" hidden><h3 id="label"></h3><div class="inputs"><div>工作表<select id="sheet"></select></div><div>报表截止日<input id="cut" type="date" required></div></div>
 <h3>字段匹配</h3><p>检查自动匹配结果。金额和单价同时存在时取订单金额。未匹配运单列时，所有订单按缺物流处理。</p><div class="inputs" id="mapping"></div>
 <button class="blue" id="validate">校验并预览</button></div>
 <p id="error" role="alert"></p><div id="preview"></div></section>
 <section class="panel"><h2>文件要求</h2><p>每行一笔订单，首行为表头。请先将订单和物流合并成一张表，每单最多一个运单。公式请粘贴为值，编号列保存为文本。</p>
 <h3>必填字段</h3><p>订单号、市场、下单日、承诺送达、币种，以及订单金额或件数和本币单价。日期示例 2026-12-01。</p>
 <h3>汇率与物流</h3><p>非美元订单须提供每美元对应的本币数。例如 8,400 INR ÷ 84 = 100 USD。未签收时留空签收日。</p>
 <h3>数据范围</h3><p>导入替换本页数据，刷新后恢复演示。不会同步到本地 MCP、ERP 或数据库。请使用获准处理的脱敏文件。</p>
 <button id="restore" class="link">恢复演示数据 ↻</button></section></div>`
 $('#restore').onclick=()=>activate(demo)
 $('#choose').onclick=()=>$('#file').click()
 $('#file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''}
 const zone=$('#drop')
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')}
 zone.ondragleave=()=>zone.classList.remove('over')
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');loadFile(e.dataTransfer.files[0])}
 $('#sheet').onchange=mapSheet
 $('#setup').oninput=clearPreview
 $('#validate').onclick=validate
}
function clearPreview(){
 $('#error').textContent='';$('#preview').replaceChildren()
}
async function loadFile(f){
 if(!f)return
 const token=++serial
 clearPreview();$('#setup').hidden=true;$('#error').textContent='正在读取…'
 try{
  check(f.size<=8*1024*1024&&/\.(csv|xlsx)$/i.test(f.name),'请选择 8 MB 以内的 .xlsx 或 .csv')
  const buffer=await f.arrayBuffer()
  const parsed=/\.csv$/i.test(f.name)?new Map([['CSV',csvRows(new TextDecoder('utf8',{fatal:true}).decode(buffer))]]):await workbookRows(buffer)
  if(token!==serial)return
  sheets=parsed;fileName=f.name
  $('#label').textContent=f.name
  $('#sheet').replaceChildren(...Array.from(sheets.keys(),n=>new Option(n,n)))
  const now=new Date()
  $('#cut').value=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  if(['订单核对','物流','周报'].every(k=>sheets.has(k))&&sheets.get('订单核对')[5]?.[1]==='订单号'){
   $('#sheet').value='订单核对'
   $('#cut').value=dateText(sheets.get('周报')[4]?.[4])
  }
  $('#setup').hidden=false;mapSheet()
 }catch(e){if(token===serial)$('#error').textContent=e.message+'。可另存为 UTF-8 CSV 后重试。'}
}
function starter(end){
 const freight=new Map(),fx=new Map()
 const summary=sheets.get('周报')
 for(const a of summary.slice(7,13)){
  check(a?.[1]&&!fx.has(a[1]),'周报市场缺失或重复')
  fx.set(a[1],[a[2],a[3]])
 }
 sheets.get('物流').forEach((a,i)=>{
  if(i<6||!a.slice(1,4).some(Boolean))return
  check(a[1]&&a[2]&&!freight.has(a[1]),'请核对物流第 '+(i+1)+' 行')
  freight.set(a[1],[a[2],a[3],i+1])
 })
 const flat=raw.map((a,i)=>{
  if(i<6||!a.slice(1,8).some(Boolean))return []
  const [ref,ordered,market,item,qty,unit,due]=a.slice(1,8)
  const [currency,rate]=fx.get(market)||[],[tracking,signed]=freight.get(ref)||[]
  return [ref,market,ordered,due,currency,rate,tracking,signed,item,qty,unit]
 })
 const report=normalize(flat,{ref:0,market:1,ordered:2,due:3,amount:-1,currency:4,rate:5,tracking:6,signed:7,item:8,qty:9,unit:10},end,'订单核对')
 report.orders.forEach(r=>{
  r.fx='周报模拟汇率'
  if(r.tracking)r.shipment='物流第 '+freight.get(r.ref)[2]+' 行'
  freight.delete(r.ref)
 })
 report.orphans=[...freight.keys()]
 report.start=dateText(summary[4][2])||report.start
 return report
}
function mapSheet(){
 clearPreview()
 raw=sheets.get($('#sheet').value)
 const header=raw[0]||[]
 if($('#sheet').value==='订单核对'&&sheets.has('周报')&&sheets.has('物流')&&raw[5]?.[1]==='订单号'){
  $('#mapping').innerHTML='<p>已识别起步包，自动关联订单核对、物流及周报汇率。</p>'
  return
 }
 $('#mapping').innerHTML=Object.entries(fields).map(([key,names])=>`<div>${names.split('|')[0]}${['ref','market','ordered','due','currency'].includes(key)?' *':''}<select aria-label="${names.split('|')[0]}" id="col-${key}"><option value="-1">未匹配</option>${header.map((v,i)=>v?`<option value="${i}">${i+1} · ${esc(v)}</option>`:'').join('')}</select></div>`).join('')
 for(const k in fields)$('#col-'+k).value=matchCol(header,k)
 if(!header.length||!header.some(Boolean))$('#error').textContent='首行须是表头，请检查工作表。'
}
function validate(){
 clearPreview()
 try{
  check(raw.filter(a=>a.some(Boolean)).length<=10001,'订单超过 10,000 行，请分批处理')
  const map=$('#col-ref')&&Object.fromEntries(Object.keys(fields).map(k=>[k,+$('#col-'+k).value]))
  const report=map?normalize(raw,map,dateText($('#cut').value),$('#sheet').value):starter(dateText($('#cut').value))
  report.filename=fileName
  const s=stats(report.orders)
  $('#preview').innerHTML=`<h3>核对导入结果</h3><p>${s.n} 笔 · 去重 ${report.duplicates.length} 行 · ${money(s.total)}<br>逾期未签收 ${s.late} 笔 · 缺运单 ${s.missing} 笔 · 已签收 ${s.signed} 笔</p>${report.orders.slice(0,3).map(r=>`<p>${esc(r.ref)}　${esc(r.market)}　${money(r.cents)}　${r.status}</p>`).join('')}<p>将替换当前数据并清除模拟签收记录。</p><button class="blue" id="apply">开始分析</button>`
  $('#apply').onclick=()=>activate(report)
 }catch(e){$('#error').textContent=e.message}
 ;($('#error').textContent?$('#error'):$('#preview')).scrollIntoView({block:'nearest'})
}
