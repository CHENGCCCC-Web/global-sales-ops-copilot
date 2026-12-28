const $=s=>document.querySelector(s), late='逾期未签收', missing='缺物流记录', historyStack=[]
const money=n=>'$'+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0)
let unique=[...new Set(data.orders.map(r=>r.market))]
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
unique.forEach(m=>$('#market').add(new Option(m,m)))
let pageSize=100
let mode='优先跟进', sort=0, rows, shown, sets, timer
const names=['等得最久','金额最大']
function rank(a,k){
 return a.filter(r=>r.status===late).sort((x,y)=>{
 const days=y.days-x.days, amount=y.cents-x.cents
 return (k?amount||days:days||amount)||x.ref.localeCompare(y.ref)
 }).slice(0,5)
}
const icons=['M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 8h-5a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H9M12 6v2M12 16v2','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l4 2','M2 6h12v11H8M4 17H2V6M14 9h4l4 5v3h-2M14 17h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 6-7']
function render(){
 $('footer').textContent=(data.filename?'本地导入 · '+data.filename+' · 刷新清除':'模拟数据 · Python 预计算')+' · 英文模板仅供复制 · AI 辅助开发'
 rows=data.orders.filter(r=>(!$('#market').value||r.market===$('#market').value)&&r.ref.toUpperCase().includes($('#query').value.trim().toUpperCase()))
 sets=[rank(rows,0),rank(rows,1)]
 const counts=[rows.length,money(sum(rows,'cents')),rows.filter(r=>r.status===late).length,rows.filter(r=>r.status===missing).length,rows.filter(r=>r.signed).length]
 const tabs=['全部订单',late,missing,'已签收']
 shown=mode==='优先跟进'?sets[sort]:rows.filter(r=>mode===tabs[0]||(mode==='已签收'?r.signed:r.status===mode))
 $('#headline').innerHTML=`<small>●　${data.filename?"本地导入":"模拟数据"}　 /　 报表周期　${data.start} — ${data.end}</small><h1>跨境订单跟进助手</h1><div>${counts[2]?'建议优先跟进 <b>'+sets[sort].length+'</b> 笔逾期订单，涉及金额 <b>'+money(sum(sets[sort],'cents'))+'</b>':'当前范围没有逾期未签收订单'}　·　${counts[3]} 笔待核实物流</div>`
 $('#metrics').innerHTML=['订单总数','订单金额 (USD)',late,missing,'已签收'].map((t,i)=>`<button data-tab="${tabs[Math.max(0,i-1)]}"><svg viewBox="0 0 24 24"><path d="${icons[i]}"/></svg><div>${t}<b>${counts[i]}</b></div></button>`).join('')
 $('#undo').hidden=!historyStack.length
 $('#export').disabled=!shown.length
 $('#home').className='active'

 const both=sets[0].filter(r=>sets[1].includes(r))
 $('#content').innerHTML=`<section class="panel"><div class="tabs">${['优先跟进',late,missing,'已签收','全部订单'].map(t=>`<button data-tab="${t}" class="${mode===t?'active':''}">${t}</button>`).join('')}</div>
 <div class="caption">${mode==='优先跟进'?names[sort]+'优先 · 点击订单查看入选理由与数据来源':'共 '+shown.length+' 笔 · 点击查看订单详情'}</div>
 <div class="grid head"><span>订单号</span><span>市场 / 商品</span><span>订单金额</span><span>承诺送达</span><span>状态</span><span>操作</span></div>
 ${shown.slice(0,pageSize).map((r,i)=>`<div class="grid row" data-ref="${esc(r.ref)}"><button class="ref">${mode==='优先跟进'?'<i>'+(i+1)+'</i>':''}${esc(r.ref)}</button><span>${esc(r.market)}<small>${esc(r.item)}</small></span><b>${money(r.cents)}</b><span>${r.due}</span><span><mark class="${r.signed?'green':r.status===late?'red':''}">${r.status===late?'逾期 '+r.days+' 天':r.status}</mark></span><button class="mail">${r.mail&&!r.signed?'英文草稿':'查看详情'} ›</button></div>`).join('')||'<p>当前列表无匹配。<button data-tab="全部订单">查看全部订单中的结果</button>　<button data-reset="yes">清除筛选，返回优先名单</button></p>'}${shown.length>pageSize?'<button id="more">再显示 100 笔</button>':''}</section>
 <aside class="panel"><h2>优先策略对比</h2><div class="muted">从逾期未签收中选取，最多 5 笔</div>
 ${sets.map((a,k)=>`<button data-sort="${k}" class="strategy ${k===sort?'chosen':''}"><strong>${names[k]}</strong><span>${k===sort?'◉':'○'}</span><div>${k?'优先关注高金额订单':'优先改善客户等待体验'}</div><b>${money(sum(a,'cents'))}</b> <span>累计 ${sum(a,'days')} 天</span></button>`).join('')}
 <h3>两组重合 · ${both.length} 笔</h3>${both.map(r=>`<button class="link" data-ref="${esc(r.ref)}">${esc(r.ref)} ↗</button>`).join(' ')||'暂无重合'}<p>${both.length?'两种策略都会选中，可先联系物流方。':'可切换策略比较跟进顺序。'}</p></aside>`
}
function modal(title,body){
 $('article').innerHTML='<h2>'+title+'</h2>'+body
 $('dialog').showModal()
 $('dialog').scrollTop=0
}
function copyBox(text){
 return `<textarea readonly aria-label="英文内容">${esc(text)}</textarea><button id="copy" class="blue">复制英文内容</button>　模板生成 · 不发送`
}
function detail(ref,mail){
 const r=rows.find(x=>x.ref===ref)
 const why=sets.map((a,i)=>a.includes(r)?names[i]+'第 '+(a.indexOf(r)+1)+' 名':'').filter(Boolean).join('，')
 const action=r.signed?'签收日 '+r.signed:r.status===late?`超过承诺日 ${r.days} 天，有运单但未登记签收。${why||'当前两组均未入选'}。请向物流方确认最新扫描和预计送达时间。`:r.status===missing?'未匹配到运单，单列核实发货，不计入逾期。':'尚未超过承诺日期。'
 const box=r.mail&&!r.signed?'<h3>英文跟进草稿</h3>'+copyBox(r.mail):''
 modal(esc(r.ref)+' · '+esc(r.market),`<p>${action}</p>${mail?box:''}<h3>数据来源 · ${esc(data.filename||"orders.xlsx")}</h3><p>${esc(r.item)} × ${r.qty}　下单 ${r.ordered}　承诺 ${r.due}<br>${esc(r.source)}　${r.currency} ${r.local} ÷ ${r.rate} = ${money(r.cents)}<br>${r.fx}（每美元对应本币）<br>${r.shipment}　${esc(r.tracking)}</p>
 ${r.status===late?`<div class="sim">模拟签收　<input id="date" type="date" min="${r.ordered}" max="${data.end}" value="${data.end}" required> <button data-sign="${esc(r.ref)}">确认补录</button><br>仅本页生效，可撤销，刷新后恢复。</div>`:''}${mail?'':box}`)
}
function toast(msg){
 clearTimeout(timer); $('output').textContent=msg;$('output').hidden=false
 timer=setTimeout(()=>$('output').hidden=true,2600)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button'), ref=e.target.closest('[data-ref]')?.dataset.ref
 if(ref)return detail(ref,b?.classList.contains('mail'))
 if(!b)return
 const d=b.dataset
 if(b.id==='more')pageSize+=100
 else if(d.tab)mode=d.tab
 else if(d.sort){sort=Number(d.sort);mode='优先跟进'}
 else if(d.sign){
 if(!$('#date').reportValidity())return
 const r=rows.find(x=>x.ref===d.sign)
 historyStack.push([r,{...r}])
 r.signed=$('#date').value;r.days=Math.max(0,(Date.parse(r.signed)-Date.parse(r.due))/86400000)
 r.status=r.days?'逾期签收':'准时签收'
 $('dialog').close();toast(r.ref+' 已模拟签收，名单已更新')
 }else if(b.id==='undo'){
 const [r,old]=historyStack.pop();Object.assign(r,old);toast(r.ref+' 已恢复')
 }else if(b.id==='home'||d.reset){
 mode='优先跟进';$('#market').value=$('#query').value=''
 }
 else if(b.id==='copy'){
 const t=$('textarea');t.select()
 try{await navigator.clipboard.writeText(t.value);b.textContent='已复制'}
 catch{b.textContent=document.execCommand('copy')?'已复制':'请手动复制选中内容'}
 return
 }else return
 render()
})
$('#market').onchange=render
$('#query').oninput=()=>{if($('#query').value.trim())mode='全部订单';render()}
$('#info').onclick=()=>modal('关于这个项目',`<p>海外销售早会只够处理五笔订单。先选等待体验或订单金额，再查来源、复制草稿、模拟补录签收。</p><h3>核算口径</h3><p>截止 ${data.end}，承诺日已过、有运单且无签收才算逾期。天数相同优先金额大，金额相同优先等得久，再按订单号升序。金额逐单四舍五入到美分。</p><p>原表去重 ${data.duplicates.length} 行（${esc(data.duplicates.slice(0,10).join('、'))}），未关联订单的物流记录：${esc(data.orphans.join('、'))}。同号内容冲突时系统 停止生成并提示人工核对。</p><h3>技术边界</h3><p>AI 辅助开发。演示数据使用 Python 快照，导入文件由浏览器独立计算。草稿与周报来自模板。独立只读 MCP 服务可供本地 Agent 调用，本页不连接模型、不发送邮件。</p>`)
$('#weekly').onclick=()=>{
 const a=data.orders,s=a.filter(r=>r.signed),on=s.filter(r=>r.status==='准时签收'),list=rank(a,sort)
 modal('英文周报 · 全部市场',copyBox(`Weekly Sales Operations | ${data.start} to ${data.end}
${data.filename?"Local import":"Simulation"} · USD

Across ${unique.length} markets, ${a.length} orders totaled ${money(sum(a,'cents'))}. Of ${s.length} recorded deliveries, ${on.length} were on time (${s.length?(100*on.length/s.length).toFixed(1)+'%':'N/A'}).

${a.filter(r=>r.status===late).length} tracked orders are overdue without a recorded delivery. Operations should verify dispatch for ${a.filter(r=>r.status===missing).length} orders with missing shipment records.

${list.length?'Ask logistics for updated delivery estimates, prioritizing '+(sort?'order value':'days overdue')+': '+list.map(r=>r.ref).join(', ')+' ('+money(sum(list,'cents'))+').':'No overdue shipments require follow-up.'}`))
}
$('#export').onclick=()=>{
 const csv=[['订单号','市场','状态','美元','承诺日','逾期天数','运单','签收','来源','跟进动作'],...shown.map(r=>[r.ref,r.market,r.status,(r.cents/100).toFixed(2),r.due,r.days??'',r.tracking,r.signed,r.source,r.status===late?'询问物流进度':r.status===missing?'核实发货':''])].map(a=>a.map(x=>'"'+String(x).replace(/^[=+@＠＝＋－-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));link.download=mode+'-'+names[sort]+'-'+data.end+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
render()

