// Plain cells only. Limit inflated data before constructing XML documents.
function check(ok,msg){if(!ok)throw Error(msg)}
function csvRows(s){
 const out=[]
 let row=[],v='',quoted=false
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n'
  if(c==='"'){
   if(quoted&&s[i+1]==='"'){v+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&',\r\n'.includes(c)){
   row.push(v.trim());v=''
   check(row.length<=200,'请保留不超过 200 列')
   if(c!==','){
    out.push(row);row=[]
    if(c==='\r'&&s[i+1]==='\n')i++
   }
  }else v+=c
 }
 check(!quoted,'CSV 双引号未闭合')
 return out
}
async function workbookRows(buffer){
 const d=new DataView(buffer),u=i=>d.getUint16(i,true),n=i=>d.getUint32(i,true)
 let end=d.byteLength-22
 while(end>=0&&n(end)!==0x06054b50)end--
 check(end>=0,'无法读取工作簿，请另存为未加密 .xlsx')
 const entries=new Map(),decoder=new TextDecoder()
 for(let i=n(end+16),j=0;j<u(end+10);j++){
  check(n(i)===0x02014b50,'工作簿目录损坏')
  entries.set(decoder.decode(buffer.slice(i+46,i+46+u(i+28))),i)
  i+=46+u(i+28)+u(i+30)+u(i+32)
 }
 let budget=32*1024*1024
 async function xml(path){
  const i=entries.get(path)
  check(i!=null,'缺少工作表文件 '+path)
  const h=n(i+42),start=h+30+u(h+26)+u(h+28)
  check(n(i+24)<=budget&&[0,8].includes(u(i+10)),'工作簿过大或压缩格式不支持')
  let stream=new Blob([buffer.slice(start,start+n(i+20))]).stream()
  if(u(i+10))stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
  const reader=stream.getReader(),parts=[]
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   budget-=value.length;check(budget>=0,'解压后超过 32 MB，请分批导入')
   parts.push(value)
  }
  const text=await new Blob(parts).text()
  check(!/<!DOCTYPE/i.test(text),'不支持包含 DTD 的 XML')
  const doc=new DOMParser().parseFromString(text,'application/xml')
  check(!doc.querySelector('parsererror'),'工作簿 XML 无效')
  return doc
 }
 const book=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels')
 check(!['1','true'].includes(book.querySelector('workbookPr')?.getAttribute('date1904')),'请将日期转换为文本或使用 1900 日期系统')
 const paths=new Map([...rels.querySelectorAll('Relationship')].map(t=>[t.getAttribute('Id'),t.getAttribute('Target')]))
 const strings=entries.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(t=>t.textContent):[]
 const sheets=new Map()
 for(const s of book.querySelectorAll('sheet')){
  const name=s.getAttribute('name'),path=paths.get(s.getAttribute('r:id'))
  if(!path||!path.includes('worksheets/'))continue
  const doc=await xml(path.startsWith('/')?path.slice(1):'xl/'+path),rows=[]
  for(const c of doc.querySelectorAll('sheetData c')){
   const [,letters,num]=/^([A-Z]+)(\d+)$/.exec(c.getAttribute('r'))
   const col=[...letters].reduce((a,b)=>a*26+b.charCodeAt(0)-64,0)-1
   const t=c.getAttribute('t'),v=c.querySelector('v')?.textContent??''
   const value=c.querySelector('f')||t==='e'?'#公式或错误':t==='s'?strings[+v]:t==='inlineStr'?c.textContent:v
   if(!value)continue
   check(col<200&&+num<=20000,'请保留前 200 列，最多 20000 行')
   ;(rows[num-1]??=[])[col]=value.trim()
  }
  if(rows.length)sheets.set(name,rows)
 }
 check(sheets.size,'没有可读的工作表')
 return sheets
}
function dateText(v){
 if(!v)return ''
 if(/^\d{5}(\.0+)?$/.test(v))return new Date((+v-25569)*86400000).toISOString().slice(0,10)
 const m=/^(\d{4})[-/](\d\d?)[-/](\d\d?)$/.exec(v)
 if(!m)return ''
 const s=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')
 return Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)?s:''
}
const fields={
 ref:'订单号|订单编号|order id|order no|order number|订单ID',
 market:'市场|国家|销售市场|国家地区|customer country|market|country',
 ordered:'下单日|下单日期|订单日期|order date|ordered',
 due:'承诺送达|承诺送达日期|承诺送达日|预计送达日期|expected delivery|promised date|due date',
 amount:'订单金额|本币订单额|order amount|amount|total',
 currency:'币种|货币|currency|currency code',
 rate:'每美元本币数|汇率|exchange rate|rate|fx rate',
 tracking:'运单号|物流单号|tracking number|tracking no|tracking',
 signed:'签收日|签收日期|实际签收日期|delivery date|delivered',
 item:'商品|品类|商品名称|product|item',
 qty:'件数|数量|qty|quantity',
 unit:'本币单价|单价|unit price'
}
function matchCol(header,key){
 const norm=v=>String(v).toLowerCase().replace(/[\s._#-]/g,'')
 return header.findIndex(v=>fields[key].split('|').map(norm).includes(norm(v)))
}
function decimal(v){
 check(/^\d{1,13}(\.\d{1,10})?$/.test(v),'金额、单价或汇率须为非负数字，最多 10 位小数')
 return BigInt(v.replace('.','').padEnd(v.split('.')[0].length+10,'0'))
}
function normalize(raw,map,end,name){
 check(end,'请选择截止日')
 const used=Object.values(map).filter(i=>i>=0)
 check(new Set(used).size===used.length,'同一列不能匹配多个字段')
 for(const k of ['ref','market','ordered','due','currency'])check(map[k]>=0,'请匹配'+fields[k].split('|')[0])
 check(map.amount>=0||(map.qty>=0&&map.unit>=0),'请匹配订单金额，或同时匹配件数和单价')
 const seen=new Map(),tracks=new Set(),duplicates=[],errors=[]
 let total=0
 raw.forEach((a,i)=>{
  if(!i||!a.some(Boolean))return
  try{
   const get=k=>a[map[k]]||''
   check(!used.some(j=>a[j]==='#公式或错误'),'请将公式粘贴为值并修正错误单元格')
   const ref=get('ref'),market=get('market'),ordered=dateText(get('ordered')),due=dateText(get('due')),signed=dateText(get('signed')),tracking=get('tracking'),currency=get('currency').toUpperCase()
   check(ref&&market&&ref.length<=80&&market.length<=80&&!/[\r\n]/.test(ref+market+tracking),'订单号或市场为空、过长或含换行')
   check(ordered&&due&&ordered<=end&&ordered<=due,'日期无效、下单晚于截止日或承诺日早于下单日')
   check(!get('signed')||signed&&ordered<=signed&&signed<=end&&tracking,'签收须有运单且日期在下单日与截止日之间')
   check(/^[A-Z]{3}$/.test(currency),'币种请用三位代码，如 USD')
   const rate=get('rate')||(currency==='USD'?'1':''),fx=decimal(rate)
   check(fx>0n&&(currency!=='USD'||+rate===1),'汇率须大于零，USD 应为 1')
   const qty=get('qty')||(map.amount>=0?'1':'')
   check(/^[1-9]\d{0,7}$/.test(qty),'件数须为正整数')
   const base=map.amount>=0?decimal(get('amount')):decimal(get('unit'))*BigInt(qty)
   const cents=Number((base*200n+fx)/(2n*fx))
   const local=String(base/10000000000n)+'.'+String(base%10000000000n).padStart(10,'0').replace(/0+$/,'').padEnd(2,'0')
   const days=tracking?Math.max(0,(Date.parse(signed||end)-Date.parse(due))/86400000):null
   const status=!tracking?missing:signed?days?'逾期签收':'准时签收':days?late:'运输中'
   const r={ref,market,ordered,due,signed,tracking,currency,qty,local,rate,cents,days,status,item:get('item')||'未提供商品'}
   const signature=JSON.stringify([r,get('unit')])
   if(seen.has(ref)){
    check(seen.get(ref).signature===signature,ref+' 同号内容冲突，请人工核对')
    duplicates.push(ref);return
   }
   check(!tracking||!tracks.has(tracking),'运单重复，请核对')
   check(Number.isSafeInteger(total+cents),'金额超出精度范围')
   total+=cents;tracks.add(tracking)
   r.source=name+' 第 '+(i+1)+' 行'
   r.fx=get('rate')?'汇率来自同一行':'美元原币'
   r.shipment=tracking?'运单':'未匹配'
   r.mail=status===late?'Subject: Delivery update | '+ref+'\n\nHi Logistics team,\n\nOrder '+ref+' was due on '+due+'. Could you check tracking '+tracking+' and share the latest scan and revised ETA? If delivered, please provide proof of delivery.\n\nThank you.':status===missing?'Subject: Shipment check | '+ref+'\n\nHi Operations team,\n\nCould you confirm whether order '+ref+' has shipped and share the carrier and tracking number if available?\n\nThank you.':''
   seen.set(ref,{signature,r})
  }catch(e){errors.push('第 '+(i+1)+' 行 · '+e.message)}
 })
 check(!errors.length,errors.length+' 行需核对。'+errors.slice(0,6).join('\n'))
 const orders=Array.from(seen.values(),v=>v.r)
 check(orders.length,'未找到订单')
 return {orders,duplicates,orphans:[],end,start:orders.reduce((s,r)=>s<r.ordered?s:r.ordered,end)}
}
