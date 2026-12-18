(() => {
  'use strict';
  const S = TrialService;
  const $ = id => document.getElementById(id);
  const panel = $('panel');
  const narrow = matchMedia('(max-width:1120px)');
  let collapsed = narrow.matches;
  let route, filter = 'all', query = '', currentDialog = null, timeout;
  const labels = {formal:'正式启用',trial:'测试中',expired:'已到期停用',disabled:'人工禁用'};
  const paths = {
    list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
    box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    users:'M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M9 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8m8 1a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 4 5v1',
    bars:'M4 3v17h17M9 16V9m5 7V4m5 12v-5',
    sheet:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6m-6 4h6',
    user:'M4 21a8 8 0 0 1 16 0M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8',
    right:'M9 5l7 7-7 7', down:'M6 9l6 6 6-6', close:'M6 6l12 12M6 18 18 6',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
    notice:'M18 9a6 6 0 0 0-12 0c0 5-3 6-3 8h18c0-2-3-3-3-8M10 20q2 3 4 0',
    clock:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20m0 5v5l3 2',
    plus:'M12 5v14M5 12h14', search:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15M16 16l5 5',
    check:'M5 12l4 4L19 6',
    play:'M6 4v16l14-8z', warn:'M12 3l10 17H2zM12 9v4m0 3v.3',
    stop:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M7 7l10 10',
    arrow:'M5 12h14m-6-6 6 6-6 6', info:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 11v6m0-10v.5',
    tag:'M3 4h9l9 9-8 8-10-10zM7 8h.5', back:'M19 12H5m6-6-6 6 6 6',
    menu:'M4 6h16M4 12h16M4 18h16',
  };
  const icon = (name,size=16) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const esc = text => String(text??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const amount = n => n.toLocaleString('en-US');
  const one = value => value ? ' selected':'';
  const checked = value => value ? ' checked':'';
  const has = str => str.toLowerCase().includes(query.toLowerCase().trim());
  const talk = msg => {
    $('toast').textContent=msg;
    $('toast').hidden=false;
    clearTimeout(timeout);
    timeout=setTimeout(()=>{ $('toast').hidden=true; },3400);
  };
  const routeFor = id => '#/customers/'+id;
  const pairAttrs = (c,m) => `data-cid="${c.id}" data-mid="${m.modelId}"`;
  function readRoute(){
    const [,page,cid,subpage] = location.hash.split('/');
    const first = S.customer('C-10086')?.id || S.db.customers[0].id;
    if (page && page!=='customers') return {page:'models',cid:first};
    if (page==='customers' && !cid) return {page:'customers',cid:first};
    return {page:subpage==='info'?'info':'models',cid:S.customer(cid)?.id || first};
  }
  function go(){
    if (panel.open) panel.close();
    currentDialog=null;
    route = readRoute();
    filter='all';
    query='';
    if(narrow.matches)collapsed=true;
    render();
  }
  function menu(){
    const entry = (name,type,active=false) => `<button data-act="${active?'home':'placeholder'}" class="${active?'active':''}" title="${name}" aria-label="${name}">${icon(type)}<span>${name}</span></button>`;
    return `<aside class="ops-rail">
      <div class="ops-brand"><span>TokenHub 运营后台</span><span class="ops-version">V1.1</span></div>
      <nav class="ops-menu" aria-label="后台导航">
        <h2>模型管理</h2>${entry('模型列表','list')}${entry('模型管理','box')}${entry('实例管理','grid')}
        <h2>客户管理</h2>${entry('客户管理','users',true)}
        <h2>用量对账</h2>${entry('用量统计','bars')}${entry('消费明细','sheet')}
      </nav>
      <button id="ops-collapse" data-act="collapse" title="${collapsed?'展开导航':'收起导航'}" aria-expanded="${!collapsed}">${icon('right',14)}</button>
    </aside><div class="ops-backdrop" data-act="collapse"></div>`;
  }
  function topbar(){
    const here = {customers:'',models:'客户配置',info:'客户配置'}[route.page];
    const unread = S.db.alerts.filter(a=>!a.read && liveAlert(a)).length;
    return `<header class="ops-topbar">
      <div class="ops-breadcrumb">${here ? `<a href="#/customers">客户管理</a><span>/</span><strong>${here}</strong>` : '<strong>客户管理</strong>'}</div>
      <div class="top-actions">
        <button data-act="time" class="time-button ${S.db.offset?'shifted':''}" title="演示时钟 · 北京时间" aria-label="演示时钟">${icon('clock')}<span>演示时钟</span><time data-clock>${S.date(S.now()).slice(5)}</time>${icon('down',13)}</button>
        <button data-act="inbox" class="bell" title="飞书提醒（模拟）" aria-label="飞书提醒">${icon('notice',18)}<span>飞书提醒</span>${unread?`<b>${unread}</b>`:''}</button>
        <div class="ops-account"><span class="ops-avatar">${icon('user')}</span><span>运营管理员</span></div>
      </div>
    </header>`;
  }
  function badge(m){
    const value=S.state(m);
    return `<span class="badge ${value}">${labels[value]}</span>`;
  }
  function modelCell(m,sub=true){
    const desc=S.model(m.modelId);
    return `<div class="model"><span class="logo ${desc.cls}">${desc.initial}</span><div><strong>${desc.name}</strong>${sub?`<small>${desc.id}</small>`:''}</div></div>`;
  }
  function due(m){
    const st=S.state(m);
    if (!m.until) return '<span class="muted">—</span>';
    const days=(m.until-S.parseDate(S.date(S.now())))/S.DAY;
    return `<div class="due ${st==='expired'?'over':''}">${S.expiryDate(m.until)}${st==='trial' && days<=1 ? `<small>${days===0?'今天':'明天'}到期</small>`:''}</div>`;
  }
  function search(hint){
    return `<label class="search">${icon('search')}<input id="query" type="search" aria-label="${hint}" value="${esc(query)}" placeholder="${hint}" autocomplete="off"></label>`;
  }
  function tabs(items){
    return `<div class="filters">${items.map(([key,name,count])=>`<button data-act="filter" data-value="${key}" aria-pressed="${key===filter}">${name}<span>${count}</span></button>`).join('')}</div>`;
  }
  function table(headers){
    return `<div class="table-scroll"><table class="${route.page}-table"><thead><tr>${headers.map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody id="rows"></tbody></table></div>`;
  }

  function modelRow(c,m) {
    const items=policyRows(m);
    const col=(k,numeric=false)=>'<td>'+items.map(item=>`<div class="limit-line">${numeric ? amount(item[k]) : esc(item[k])}</div>`).join('')+'</td>';
    const state=S.state(m);
    const resume=state==='disabled', ended=m.mode==='trial' && m.until<=S.now();
    const toggle=ended?'':`<button class="link ${resume?'':'disable-link'}" data-act="toggle">${resume?'恢复':'禁用'}</button>`;
    return `<tr ${pairAttrs(c,m)}>
      <td>${modelCell(m)}</td><td>${badge(m)}</td><td>${due(m)}</td>
      ${col('time')}${col('priority')}${col('rpm',true)}${col('rps',true)}${col('tpm',true)}
      <td><div class="row-actions"><button class="link" data-act="edit">配置</button>${toggle}
        <button class="link subtle" data-act="call">模拟调用</button></div></td></tr>`;
  }
  function detailView(c){
    const active = route.page==='models';
    return `<div class="page-heading">
      <div><div class="title-line"><h1>${c.name}</h1><button class="switcher" data-act="switch" aria-label="切换客户" title="切换客户">${icon('down')}</button></div><small>用户 ID　${c.id}</small></div>
    </div>
    <nav class="page-tabs">
      <a href="${routeFor(c.id)}/info" class="${active?'':'active'}">基础信息</a>
      <a href="${routeFor(c.id)}" class="${active?'active':''}">模型配置</a>
    </nav>
    ${active ? `<section class="card model-policies">
      <div class="card-title">
        <div><h2>模型调用策略</h2><small>中国大陆日历 · 北京时间（UTC+8） · 同一模型的所有通用 Key 共享当时限制</small></div>
        <div class="row-actions"><span id="count"></span><button class="btn primary" id="add-model" data-act="add" data-cid="${c.id}">添加白名单模型</button></div>
      </div>
      ${c.models.length?`<div class="tools">${tabs(['all','trial','formal','expired','disabled'].map(k=>[k,k==='all'?'全部':labels[k],c.models.filter(m=>k==='all'||S.state(m)===k).length]))}${search('搜索模型名称或 ID')}</div>`:''}
      ${table(['模型','开通状态','测试到期日期','可调用时段','优先级','RPM','RPS','TPM','操作'])}
    </section>` : `<section class="card basic"><h2>客户信息</h2>${info([['客户名称',c.name],['用户 ID',c.id],['SenseCore 客户','是'],['租户标识',c.tenant],['客户备注',c.note],['启用中 Key 数量',c.keys],['白名单模型',c.models.length]])}</section>`}`;
  }
  function customersView(){
    return `<div class="page-heading"><h1>客户管理</h1><div class="row-actions"><button data-act="add-customer" class="btn primary">${icon('plus')}添加客户</button></div></div>
      <section class="card"><div class="tools">${search('搜索客户名称、用户 ID 或租户')}</div>
        ${table(['客户','SenseCore 客户','客户备注','启用中 Key','测试中','正式启用','已到期停用','人工禁用','操作'])}
        <footer class="table-foot" id="count"></footer>
      </section>`;
  }

  // Only fictional IAM tenants are selectable in this prototype.
  function chooseCustomer(){
    const candidates=[
      ['星桥智能','xingqiao-ai'],['云鲸互娱','yunjing-game'],['晨光智造','chenguang-tech'],
      ['远帆科技','yuanfan-tech'],['北辰数据','beichen-data'],['简思科技','jiansi-tech']
    ].map(([name,tenant],i)=>({id:'C-'+(10101+i),name,tenant})).filter(t=>!S.customer(t.id));
    if(!candidates.length)return talk('示例租户均已加入 TokenHub，可在演示时钟中重置。');
    show('customer','添加 TokenHub 客户',`<label class="field"><span>选择 IAM 租户</span>
      <select id="tenant-id">${candidates.map(item=>`<option value="${item.id}">${item.name}（${item.id}）</option>`).join('')}</select></label>`,
      dismiss+'<button id="next-customer" class="btn primary">下一步</button>');
    $('next-customer').onclick=()=>{
      const item=candidates.find(t=>t.id===$('tenant-id').value);
      show('customer','确认添加 TokenHub 客户',`<p>确认将 <strong>${item.name}（${item.id}）</strong> 添加为 TokenHub 客户？</p>
        <ul class="confirm-points">
          <li>加入 TokenHub 客户列表并标记为 SenseCore 客户</li>
          <li>加入后可创建通用 API Key，模型权限可在客户配置中维护</li>
          <li>移除客户只取消 TokenHub 登记，不会删除 IAM 租户或 API Key</li>
        </ul><div class="error" id="customer-error" role="alert"></div>`,
        dismiss+'<button class="btn primary" id="confirm-customer">确认添加</button>');
      $('confirm-customer').onclick=()=>{
        let c;
        try { c=S.addCustomer(item); } catch(err) { $('customer-error').textContent=err.message;return; }
        query='';render();
        show('customer','客户已加入 TokenHub',`<p>公开模型无需单独授权，白名单模型可在客户配置中添加。</p>
          <div class="customer-added"><strong>${c.name}</strong><span>SenseCore 客户</span><b>是</b></div>`,
          `<button class="btn" data-act="close">返回客户列表</button><a class="btn primary" href="${routeFor(c.id)}">前往客户配置</a>`);
      };
    };
  }

  function fillRows(){
    const body=$('rows'); if(!body)return;
    let rows=[];
    if(route.page==='models'){
      const c=S.customer(route.cid);
      rows=c.models.filter(m=>(filter==='all'||S.state(m)===filter)&&has(S.model(m.modelId).name+' '+m.modelId))
        .map(m=>modelRow(c,m));
    } else if(route.page==='customers'){
      rows=S.db.customers.filter(c=>has(c.name+' '+c.id+' '+c.tenant)).map(c=>`<tr>
        <td><strong>${c.name}</strong><small>${c.id}</small></td><td>${c.tenant}</td><td>${c.note}</td><td>${c.keys}</td>
        ${['trial','formal','expired','disabled'].map(s=>`<td>${c.models.filter(m=>S.state(m)===s).length}</td>`).join('')}
        <td><a href="${routeFor(c.id)}" class="link">客户配置</a></td></tr>`);
    }
    body.innerHTML=rows.join('') || `<tr><td class="empty" colspan="${body.closest('table').tHead.rows[0].cells.length}">${query?'没有匹配的记录':route.page==='models' && filter==='all'?'暂无模型策略':'当前分类暂无记录'}</td></tr>`;
    $('count').textContent=`共 ${rows.length} ${route.page==='models'?'个模型':'条'}`;
  }
  function info(items){return `<dl>${items.map(([label,value])=>`<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl>`;}
  function render(){
    const prior=$('workspace')?.scrollTop || 0;
    const content=route.page==='customers'?customersView():detailView(S.customer(route.cid));
    $('app').innerHTML=`<div class="ops-shell ${collapsed?'ops-collapsed':''}">${menu()}<div class="ops-main">${topbar()}
      <main class="ops-workspace" id="workspace">${!S.persistent?'<p class="tip">浏览器存储不可用，修改只在本次页面停留期间有效。</p>':''}${content}</main></div></div>`;
    fillRows();
    if ($('query')) $('query').oninput=e=>{query=e.target.value;fillRows();};
    $('workspace').scrollTop=prior;
    document.title=({customers:'客户管理'}[route.page]||S.customer(route.cid).name+' · 客户配置')+' · TokenHub 运营后台';
  }

  function show(kind,title,content,actions='',wide=false){
    currentDialog=kind;
    panel.className = wide?'drawer':'window '+(kind==='customer'?'customer-dialog':kind==='edit'?'config-dialog':'');
    panel.innerHTML=`<header class="panel-head"><h2 id="panel-title">${title}</h2><button class="icon-btn" data-act="close" aria-label="关闭">${icon('close',19)}</button></header>
      <div class="panel-body">${content}</div>${actions?`<footer class="panel-foot">${actions}</footer>`:''}`;
    if(kind==='edit') panel.querySelector('.panel-head').after(panel.querySelector('.config-intro'));
    if(!panel.open)panel.showModal();
    else panel.querySelector('.icon-btn').focus({preventScroll:true});
    panel.querySelector('.panel-body').scrollTop=0;
  }
  function close(){
    currentDialog=null;
    panel.close();
  }
  const dismiss = '<button class="btn" data-act="close">取消</button>';
  const liveAlert = a => {
    const m=S.pair(a.cid,a.mid);
    return m && S.isAlertFor(a,a.cid,m) && S.state(m)==='trial';
  };
  function showSwitch(){
    show('switch','切换客户',`<div class="switch-list">${S.db.customers.map(c=>`
      <a href="${routeFor(c.id)}" data-act="close" class="pick ${route.cid===c.id?'selected':''}">
        <div><strong>${c.name}</strong><small>${c.id} · ${c.models.length} 个模型</small></div>${icon(route.cid===c.id?'check':'right')}
      </a>`).join('')}</div>`);
  }
  function policySchedule(m) {
    if (m?.schedule?.weekday?.length) return m.schedule;
    return {
      weekday:[{start:'00:00', end:'24:00', priority:m?.priority ?? 'STANDARD',
        rpm:m?.rpm ?? 600, rps:m?.rps ?? 23, tpm:m?.tpm ?? 20000000000}],
      weekend:null
    };
  }

  function policyRows(m) {
    const {weekday,weekend} = policySchedule(m);
    const fields=['start','end','priority','rpm','rps','tpm'];
    const same = !weekend?.length || (weekday.length===weekend.length &&
      weekday.every((slot,i)=>fields.every(key=>slot[key]===weekend[i][key])));
    const rows = (slots,prefix='') => slots.map(({start,end,priority,rpm,rps,tpm}) =>
      ({time:prefix+start+'–'+end,priority,rpm,rps,tpm}));
    return same ? rows(weekday) : [...rows(weekday,'工作日  '),...rows(weekend,'休息日  ')];
  }

  function policyEditor(m) {
    const schedule = policySchedule(m);
    const limits = ['rpm','rps','tpm'];
    const fields = ['时段','优先级','RPM','RPS','TPM'];
    // The editor keeps inactive drafts locally. Only the selected rules are persisted.
    const draft = rows => ({
      split:rows.length > 1, all:[{...rows[0],end:'24:00'}],
      slots:rows.length > 1 ? rows.map(row=>({...row})) : null
    });
    let separate = !!schedule.weekend?.length;
    const groups = {weekday:draft(schedule.weekday), weekend:separate ? draft(schedule.weekend) : null};
    const title = key => key==='weekend' ? '休息日' : separate ? '工作日' : '每日';
    const keys = () => separate ? ['weekday','weekend'] : ['weekday'];
    const current = group => group.split ? group.slots : group.all;
    const pad = value => String(value).padStart(2,'0');
    const clock = n => pad(Math.floor(n/60))+':'+pad(n%60);
    const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3));

    function controls(key,rows,i) {
      const row = rows[i], split = rows.length>1;
      const name = k => key==='weekday' && !i ? k : 'pe-'+key+'-'+i+'-'+k;
      const label = title(key)+(split?'第 '+(i+1)+' 时段':'全天');
      const boundary = i===rows.length-1 ? '24:00' :
        '<input type="time" class="pe-time" data-pe-field="end" name="'+name('boundary')+'" value="'+esc(row.end)+'" aria-label="'+label+'结束时间">';
      const period = split ? `<span data-pe-start>${esc(i ? rows[i-1].end : '00:00')}</span>–${boundary}` : '全天';
      return `<div class="pe-line pe-row" data-pe-row>
        <div class="pe-period">${period}</div>
        <label class="pe-choice"><span>优先级</span>
          <select name="${name('priority')}" data-pe-field="priority" aria-label="${label}优先级">
            <option value="STANDARD">STANDARD</option><option value="FLEX"${row.priority==='FLEX'?' selected':''}>FLEX</option>
          </select>${icon('down',15)}
        </label>
        ${limits.map(k=>`<label><span>${k.toUpperCase()}</span><input type="number" min="1" step="1" inputmode="numeric" data-pe-field="${k}" name="${name(k)}" aria-label="${label} ${k.toUpperCase()}" value="${esc(row[k])}"></label>`).join('')}
        ${rows.length>2?`<button type="button" class="pe-delete" data-pe-remove="${i}" aria-label="删除${label}" title="删除时段">${icon('close',16)}</button>`:''}
      </div>`;
    }

    function renderGroup(key) {
      const group=groups[key], rows=current(group);
      const hint = !separate ? '所有日期使用以下规则，包括周末和节假日。' :
        key==='weekday' ? '周一至周五使用以下规则。' : '周六、周日使用以下规则。';
      return `<section class="pe-group" data-pe-group="${key}">
        <h3>${title(key)}配置</h3><p>${hint}</p>
        <div class="pe-modes" role="radiogroup" aria-label="${title(key)}时段">
          <label><input type="radio" name="pe-${key}" value="all"${checked(!group.split)}>全天一致</label>
          <label><input type="radio" name="pe-${key}" value="split"${checked(group.split)}>按时段配置</label>
          ${group.split?`<button type="button" class="pe-add" data-pe-add>${icon('plus',15)}添加时段</button>`:''}
        </div>
        <div class="pe-box${group.split?' pe-split':''}" id="pe-${key}">
          <div class="pe-line pe-head">${fields.map(f=>'<span>'+f+'</span>').join('')}</div>
          ${rows.map((_,i)=>controls(key,rows,i)).join('')}
        </div>
        ${group.split?'<p class="pe-help">修改结束时间后，下一时段的开始时间自动同步。所有时段需连续覆盖全天。</p>':''}
        <p class="pe-error" role="alert"></p>
      </section>`;
    }
    const sections = () => keys().map(renderGroup).join('');
    const html = `<div class="pe-editor" id="pe-editor">
      <div class="pe-calendar">
        <span>适用日历 <b>中国大陆</b></span><span>时区 <b>北京时间（UTC+8）</b></span><span>沿用客户设置</span>
      </div>
      <div class="pe-toggle">
        <div><h3><label for="pe-weekend-switch">启用休息日配置</label></h3><p>关闭时，每天使用同一套规则。开启后可单独配置休息日。</p></div>
        <input type="checkbox" role="switch" id="pe-weekend-switch"${checked(separate)}>
      </div>
      <div id="pe-groups">${sections()}</div>
      <p class="pe-note">STANDARD 使用标准容量。FLEX 使用弹性剩余容量，无容量时拒绝，不回退 STANDARD。</p>
      <section class="pe-preview">
        <div class="pe-heading"><h3>生效预览</h3>
          <label>日期<input type="date" id="preview-date" aria-label="预览日期" value="${S.date(S.now())}"></label>
        </div>
        <div id="pe-output" aria-live="polite"></div>
      </section>
    </div>`;

    function capture(key) {
      const group=groups[key], rows=[];
      for (const node of $('pe-'+key).querySelectorAll('[data-pe-row]')) {
        const item={start:rows.length ? rows[rows.length-1].end : '00:00', end:'24:00'};
        node.querySelectorAll('[data-pe-field]').forEach(field=>{item[field.dataset.peField]=field.value;});
        const start=node.querySelector('[data-pe-start]');
        if (start) start.textContent=item.start || '--:--';
        rows.push(item);
      }
      group[group.split?'slots':'all']=rows;
      return rows;
    }
    function read(key, focus=false) {
      return capture(key).map((slot,i)=>{
        function invalid(field,message) {
          if (focus) $('pe-'+key).querySelectorAll('[data-pe-row]')[i].querySelector('[data-pe-field="'+field+'"]')?.focus();
          throw Error(title(key)+(groups[key].split?'第 '+(i+1)+' 时段':'')+message);
        }
        if (!slot.end || slot.end<=slot.start) invalid('end','的结束时间必须晚于开始时间。');
        for (const field of limits) {
          const n=Number(slot[field]);
          if (!Number.isSafeInteger(n) || n<=0) invalid(field,'的 '+field.toUpperCase()+' 应为正整数。');
          slot[field]=n;
        }
        return slot;
      });
    }
    function values() {
      const weekday=read('weekday',true), weekend=separate ? read('weekend',true) : null;
      const {priority,rpm,rps,tpm}=weekday[0];
      return {priority,rpm,rps,tpm,schedule:{weekday,weekend}};
    }

    function preview() {
      const out=$('pe-output'), day=$('preview-date').value;
      const end=S.parseDate(day), mode=$('config').elements.mode.value, until=S.parseDate($('until').value);
      if (!Number.isFinite(end)) { out.innerHTML='<p>请选择预览日期。</p>'; return; }
      const isWeekend = [0,6].includes(new Date(day+'T00:00:00Z').getUTCDay());
      const key = separate && isWeekend ? 'weekend' : 'weekday';
      const hint = separate ? '演示按周六、周日区分休息日，未计入法定节假日和调休。' : '休息日配置未启用，所有日期使用同一套规则';
      const trial=mode==='trial';
      if (m?.enabled===false) {
        out.innerHTML=`<div class="pe-caption"><strong>${day} · ${title(key)}</strong><b class="pe-stopped">人工禁用</b>当前不可调用，修改配置不会自动恢复服务。</div>`;
        return;
      }
      if (trial && end>until) {
        out.innerHTML=`<div class="pe-caption"><strong>${day} · ${title(key)}</strong><b class="pe-stopped">已到期停用</b>已超过测试到期日 ${S.expiryDate(until)}，当日不可调用。</div>`;
        return;
      }
      const status = trial ? Number.isFinite(until) ? '<b class="pe-active">可调用</b>' : '请选择测试到期日。' : '';
      out.innerHTML=`<div class="pe-caption"><strong>${day} · ${title(key)}</strong>${status}<span>${hint}</span></div>`;
      let rows;
      try { rows=read(key); }
      catch(error) { out.insertAdjacentHTML('beforeend',`<p class="pe-error">${esc(error.message)}</p>`); return; }
      out.insertAdjacentHTML('beforeend',`<div class="pe-box pe-result">
        <div class="pe-display pe-head">${fields.map(f=>'<span>'+f+'</span>').join('')}</div>
        ${rows.map(row=>`<div class="pe-display pe-result-row">
          <span>${esc(row.start)}–${esc(row.end)}</span><span><b class="pe-pill${row.priority==='FLEX'?' pe-flex':''}">${esc(row.priority)}</b></span>
          ${limits.map(k=>`<span data-pe-unit="${k.toUpperCase()}">${amount(row[k])}</span>`).join('')}</div>`).join('')}
      </div>`);
    }

    function bind() {
      const root=$('pe-editor');
      const refresh=()=>{ $('pe-groups').innerHTML=sections(); preview(); };
      root.addEventListener('input',e=>{
        const section=e.target.closest('[data-pe-group]');
        if (section) section.querySelector('.pe-error').textContent='';
        if (e.target.type==='time') capture(section.dataset.peGroup);
        if (e.target.type!=='radio' && e.target.type!=='checkbox') preview();
      });
      root.addEventListener('change',e=>{
        const input=e.target;
        if (input.id==='pe-weekend-switch') {
          keys().forEach(capture);
          separate=input.checked;
          if (separate && !groups.weekend) groups.weekend=draft(current(groups.weekday));
          refresh();
        } else if (input.type==='radio') {
          const key=input.closest('[data-pe-group]').dataset.peGroup;
          keys().forEach(capture);
          const group=groups[key];
          group.split=input.value==='split';
          if (group.split && !group.slots) group.slots=[{...group.all[0],end:'12:00'},{...group.all[0],start:'12:00'}];
          refresh();
          $('pe-groups').querySelector('input[name="'+input.name+'"]:checked').focus({preventScroll:true});
        } else preview();
      });
      root.addEventListener('click',e=>{
        const action=e.target.closest('[data-pe-add],[data-pe-remove]');
        if (!action) return;
        const section=action.closest('[data-pe-group]'), key=section.dataset.peGroup;
        keys().forEach(capture);
        const slots=groups[key].slots;
        if (action.hasAttribute('data-pe-add')) {
          const error=section.querySelector('.pe-error');
          const lengths=slots.map(r=>minutes(r.end)-minutes(r.start));
          if (slots.some(r=>!r.end) || lengths.some(n=>n<=0)) {
            error.textContent='请先按时间顺序填写各时段的结束时间。'; return;
          }
          const longest=Math.max(...lengths), i=lengths.indexOf(longest);
          if (longest<2) {error.textContent='每个时段至少保留 1 分钟。'; return;}
          const row=slots[i], middle=clock(minutes(row.start)+Math.floor(longest/2));
          slots.splice(i,1,{...row,end:middle},{...row,start:middle});
        } else {
          const index=Number(action.dataset.peRemove);
          slots.splice(index,1);
          slots[slots.length-1].end='24:00';
        }
        refresh();
      });
      preview();
    }
    return {html,bind,preview,values};
  }

  function showEdit(c,m){
    const create = !m;
    const choices=S.catalogue.filter(x=>!c.models.some(y=>y.modelId===x.id));
    if(create && !choices.length) return talk('当前客户已开通全部可用模型');
    const initial=m?.modelId || choices.find(model=>model.id==='glm-5.3')?.id || choices[0].id;
    const mode=m?.mode, until=m?.until;
    const old=m ? S.state(m) : null;
    const policy=policyEditor(m);
    const title=create?'添加白名单模型':'配置模型调用策略';
    const events = !create?S.db.actions.filter(a=>a.cid===c.id && a.mid===m.modelId).sort((a,b)=>b.at-a.at):[];
    show('edit',title,`
      <form id="config" novalidate>
        <p class="config-intro">${create?'选择模型并配置该客户的调用策略。':`${c.name} · ${c.id}`}</p>
        <div class="chosen-title">${create?'选择模型':'当前模型'}</div>
        <div class="chosen-model">
          <span class="chosen-mark">SN</span>
          <div id="selected-model"></div>
          ${create?`<label class="change-model"><span>更换模型</span>
            <select id="model-id" name="modelId" aria-label="选择模型">${choices.map(x=>`<option value="${x.id}"${one(x.id===initial)}>${x.name}</option>`).join('')}</select>
          </label>`:badge(m)}
        </div>
        <div class="service-setup">
          <fieldset>
            <legend>开通状态<i>*</i></legend>
            <div class="mode-options">
              <label><input type="radio" name="mode" value="trial" required${checked(mode==='trial')}><span>测试</span></label>
              <label><input type="radio" name="mode" value="formal" required${checked(mode==='formal')}><span>正式启用</span></label>
            </div>
          </fieldset>
          <div id="trial-fields" hidden>
            <label for="until">测试到期日期<i>*</i></label>
            <input id="until" name="until" type="date" value="${S.expiryDate(until)}" min="${S.date(S.now())}">
            <div class="presets">${[1,7,30].map(days=>`<button type="button" class="chip" data-days="${days}">+${days} 天</button>`).join('')}</div>
          </div>
        </div>
        <div id="service-impact" role="status"></div>
        ${policy.html}
        ${events.length?`<details class="policy"><summary>变更记录 ${icon('down')}</summary>
          ${events.map(a=>`<p class="event">${esc(a.label)}<small>${a.actor} · ${S.date(a.at)}</small></p>`).join('')}</details>`:''}
      </form>`,`<span class="error" role="alert" id="form-error"></span>${dismiss}<button id="save" class="btn primary" type="submit" form="config">保存</button>`);
    const form=$('config'), error=$('form-error');
    const note=$('service-impact'), input=$('until');
    const selectedModel=()=>{
      const desc=S.model($('model-id')?.value || initial);
      $('selected-model').innerHTML=`<strong>${desc.name}</strong><small>${desc.id}</small>`;
    };
    if(create)$('model-id').onchange=selectedModel;
    selectedModel();
    policy.bind();
    const updateImpact=()=>{
      error.textContent='';
      const selected=form.elements.mode.value;
      const end=S.parseDate(input.value);
      const now=S.now();
      $('trial-fields').hidden=selected!=='trial';
      input.disabled=selected!=='trial';
      input.required=selected==='trial';
      note.className='service-hint';
      note.hidden=!selected;
      $('save').textContent=create?'添加并保存策略':'保存配置';
      policy.preview();
      if(old==='disabled' && (selected==='formal' || end>now)){
        note.className='service-hint warning';
        note.innerHTML=`${icon('info',15)}<span>当前为人工禁用，保存配置后仍不可调用。需在模型列表中手动恢复。</span>`;
        return;
      }
      if(selected==='formal'){
        note.innerHTML=`${icon('check',15)}<span>正式启用后长期有效，${old==='expired'?'立即恢复此模型的调用权限。':old==='trial'?'原测试到期日期和后续提醒失效。':'无需设置到期日期。'}</span>`;
        if(old==='trial'||old==='expired') $('save').textContent='转为正式启用';
        return;
      }
      if(!selected)return;
      if(!Number.isFinite(end)){
        note.innerHTML=`${icon('info',15)}到期前一天通过飞书提醒运营。到期日当天有效，次日自动停服。`;
        return;
      }
      if(end<=now){
        note.className='service-hint warning';
        note.innerHTML=`${icon('warn',15)}<span>测试到期日期不能早于今天，请续期或转为正式启用。</span>`;
        return;
      }
      const notified=m && S.db.alerts.some(a=>a.cid===c.id&&a.mid===m.modelId&&a.until===end);
      const reminder=notified?'已通过飞书提醒运营':S.reminderAt(end)<=now?'保存后立即通过飞书提醒运营':S.date(S.reminderAt(end))+' 通过飞书提醒运营';
      note.innerHTML=`${icon('clock',15)}<span>${reminder}。到期日当天有效，${S.date(end)} 起自动停服。</span>`;
      if(old==='expired') $('save').textContent='续期并恢复';
      else if(old==='trial'&&end>m.until) $('save').textContent='确认延期';
    };
    form.addEventListener('input',e=>{
      error.textContent='';
      if(['mode','until'].includes(e.target.name))updateImpact();
    });
    form.querySelectorAll('[data-days]').forEach(btn=>btn.onclick=()=>{
      const time=S.parseDate(input.value);
      input.value=S.expiryDate(Math.max(time||0,S.parseDate(S.date(S.now())))+Number(btn.dataset.days)*S.DAY);
      updateImpact();
    });
    form.onsubmit=e=>{
      e.preventDefault();
      try {
        const mid=create?$('model-id').value:m.modelId;
        const selected=form.elements.mode.value;
        const end=S.parseDate(input.value);
        if(!selected){form.elements.mode[0].focus();throw Error('请选择测试或正式启用。');}
        if(selected==='trial' && !Number.isFinite(end)){input.focus();throw Error('请填写测试到期日期。');}
        if(selected==='trial' && end<=S.now()){input.focus();throw Error('测试到期日期不能早于今天。');}
        if(!create && S.pair(c.id,mid)!==m) throw Error('该模型已在其他页面变更，请重新打开。');
        const values={mode:selected,until:end,...policy.values()};
        const next=S.save(c.id,mid,values,create);
        close();query='';filter='all';
        render();talk(`${c.name} · ${S.model(mid).name} 已保存，当前为${labels[S.state(next)]}`);
      }catch(err){error.textContent=err.message;}
    };
    form.refreshDay=()=>{input.min=S.date(S.now());updateImpact();};
    updateImpact();
  }

  function showToggle(c,m){
    const resume=m.enabled===false;
    const name=resume?'恢复启用':'人工禁用';
    const target=resume?m.mode==='trial'?'测试中':'正式启用':'人工禁用';
    const reason=resume?'恢复后，所有通用 Key 将按现有调用策略生效。':'禁用后，该客户的所有通用 Key 均无法调用此模型，其他模型不受影响。';
    show('toggle',name+'模型',`<div class="identity">${modelCell(m,false)}${badge(m)}</div>
      ${info([['客户',c.name+' · '+c.id],['变更后状态',target],['测试到期日期',S.expiryDate(m.until)||'—']])}
      <div class="tip ${resume?'':'warning'}">${icon(resume?'info':'warn')}<span>${reason}</span></div>`,
      `${dismiss}<button class="btn ${resume?'primary':'danger-btn'}" data-act="toggle-confirm">${resume?'确认恢复':'确认禁用'}</button>`);
    panel.querySelector('[data-act="toggle-confirm"]').onclick=()=>{
      try {
        if(S.pair(c.id,m.modelId)!==m || (m.enabled===false)!==resume)throw Error('配置已变更，请重新打开。');
        if(m.mode==='trial' && m.until<=S.now())throw Error('测试已到期，请先续期或转为正式启用。');
        const updated=S.setEnabled(c.id,m.modelId,resume);
        close();filter='all';render();
        talk(`${c.name} · ${S.model(m.modelId).name} 已${resume?'恢复启用':'禁用'}，当前为${labels[S.state(updated)]}`);
      } catch(err){close();render();talk(err.message);}
    };
  }
  function showCall(c,m){
    const allowed=S.canCall(m);
    const reason=m.enabled===false?'该模型已被人工禁用。修改开通配置不会解除禁用。':!allowed?'测试到期日已过，本模型的所有通用 Key 均被拦截。':m.mode==='formal'?'正式启用，长期有效。':'当前仍在测试有效期内。';
    show('call','模拟调用',`<div class="identity">${modelCell(m,false)}${badge(m)}</div>
      <div class="call-result ${allowed?'success':'blocked'}">${icon(allowed?'check':'stop',23)}<div><h3>${allowed?'允许调用':'已拦截调用'}</h3><p>${reason}</p></div></div>
      ${info([['客户',c.name+' · '+c.id],['校验日期',S.date(S.now())],['测试到期日期',S.expiryDate(m.until)||'—'],['适用范围',`该客户在此模型下的所有通用 Key`]])}`,
      `<button class="btn" data-act="close">关闭</button><button class="btn primary" data-act="edit" ${pairAttrs(c,m)}>${allowed||m.enabled===false?'配置模型':'延期或转正式'}</button>`);
    panel.dataset.callCid=c.id;panel.dataset.callMid=m.modelId;
  }
  function showInbox(){
    const alerts=[...S.db.alerts].sort((a,b)=>b.sent-a.sent);
    S.readAlerts();render();
    show('inbox','飞书提醒 · 模拟',`<div class="inbox">${alerts.map(a=>{
      const c=S.customer(a.cid),m=S.pair(a.cid,a.mid);
      const relevant=liveAlert(a);
      const label=S.isAlertFor(a,c.id,m)?labels[S.state(m)]:'配置已变更';
      return `<article class="notice-card">
        <div class="letterhead"><span>${icon('notice')} TokenHub 运营群</span><small>${S.date(a.sent)}</small></div>
        <h3>模型测试即将到期</h3>
        <p>${c.name} 的 ${S.model(a.mid).name} 将于 ${S.expiryDate(a.until)}（北京时间）到期，${S.date(a.until)} 起自动停服。请及时确认是否延期或转为正式启用。</p>
        <div class="notice-action"><span class="tag ${relevant?'alive':''}">${label}</span><button class="link" data-act="edit" ${pairAttrs(c,m)}>查看配置 ${icon('arrow',14)}</button></div>
      </article>`;
    }).join('')||'<p class="empty">暂无飞书提醒</p>'}</div>`, '', true);
  }

  let lastTarget='';
  function showTime(){
    const all=S.pairs().filter(({m})=>S.state(m)==='trial');
    const key=({c,m})=>c.id+'/'+m.modelId;
    const local=all.find(v=>v.c.id===route.cid && key(v)===lastTarget)||all.find(v=>v.c.id===route.cid)||all[0];
    show('time','演示时钟',`
      <div class="now-line">${icon('clock',18)} 北京时间 <strong data-clock-full>${S.date(S.now())}</strong></div>
      ${all.length?`<label class="field"><span>选择测试中的模型</span>
        <select id="time-target">${all.map(item=>`<option value="${key(item)}"${one(item===local)}>${item.c.name} · ${S.model(item.m.modelId).name}</option>`).join('')}</select>
      </label><div id="moments"></div>`:'<p class="empty">暂无测试中的模型</p>'}
      <div class="tip">${icon('info')}<span>演示时钟会同步推进所有客户的时间。提醒与调用仅在本机模拟，不发送真实飞书消息。</span></div>`,
      '<button class="link subtle left" data-act="reset">'+icon('history')+'重置演示</button><button class="btn" data-act="close">关闭</button>');
    if(!all.length)return;
    const update=()=>{
      const {c,m}=all.find(item=>key(item)===$('time-target').value);
      lastTarget=c.id+'/'+m.modelId;
      const notified=S.reminderAt(m.until)<=S.now();
      $('moments').innerHTML=`<div class="moment">${icon('notice',18)}<div><strong>到期前一天 · 飞书提醒</strong><small>${S.date(S.reminderAt(m.until))}</small></div>
        <button class="btn" id="to-reminder" ${notified?'disabled':''}>${notified?'已提醒':'跳至提醒'}</button></div>
        <div class="moment">${icon('check',18)}<div><strong>到期当天 · 仍可调用</strong><small>${S.expiryDate(m.until)}</small></div>
        <button class="btn" id="to-last" ${m.until-S.DAY<=S.now()?'disabled':''}>${m.until-S.DAY<=S.now()?'已到当天':'跳至当天'}</button></div>
        <div class="moment">${icon('stop',18)}<div><strong>到期次日 · 自动停服</strong><small>${S.date(m.until)}</small></div>
        <button class="btn" id="to-expiry">跳至停服</button></div>`;
      const advance=(to,simulateCall)=>{
        if(to>S.now()) S.advance(to); else S.reconcile();
        filter='all';query='';close();
        if(route.page!=='models'||route.cid!==c.id) {
          history.pushState(null,'',routeFor(c.id));
          go();
        } else render();
        if(simulateCall)showCall(c,m);else showInbox();
      };
      $('to-reminder').onclick=()=>advance(S.reminderAt(m.until),false);
      $('to-last').onclick=()=>advance(m.until-S.DAY,true);
      $('to-expiry').onclick=()=>advance(m.until,true);
    };
    $('time-target').onchange=update;update();
  }
  function resetPrompt(){
    show('reset','重置演示', '<p>将恢复系统时间和初始示例客户，清除本机保存的模型修改及模拟提醒记录。</p>',dismiss+'<button class="btn primary" data-act="reset-confirm">确认重置</button>');
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-act]');
    if(!button)return;
    const data=button.closest('[data-cid]')?.dataset;
    const c=S.customer(data?.cid), m=c?.models.find(item=>item.modelId===data.mid);
    switch(button.dataset.act){
      case 'placeholder':talk(`${button.title}仅作导航展示`);break;
      case 'collapse':collapsed=!collapsed;render();break;
      case 'close':close();break;
      case 'home':if(route.page==='customers')go();else location.hash='#/customers';break;
      case 'filter':filter=button.dataset.value;render();break;
      case 'switch':showSwitch();break;
      case 'add-customer':chooseCustomer();break;
      case 'add':showEdit(c,null);break;
      case 'edit':showEdit(c,m);break;
      case 'toggle':showToggle(c,m);break;
      case 'call':showCall(c,m);break;
      case 'inbox':showInbox();break;
      case 'time':showTime();break;
      case 'reset':resetPrompt();break;
      case 'reset-confirm':S.reset();lastTarget='';close();if(location.hash)location.hash='';go();talk('已恢复演示数据');break;
    }
  });
  panel.addEventListener('cancel',()=>{currentDialog=null;});
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  narrow.onchange=()=>{collapsed=narrow.matches;render();};
  addEventListener('hashchange',go);
  addEventListener('storage',e=>{
    if(!S.reload(e))return;
    if(!S.customer(route.cid)){go();return;}
    render();
    if(currentDialog==='call'){
      const {callCid,callMid}=panel.dataset;
      const m=S.pair(callCid,callMid);
      if(m)showCall(S.customer(callCid),m);else close();
    }
    if(currentDialog==='time')showTime();
  });
  let lastDate=S.date(S.now());
  function tick(){
    const changed=S.reconcile();
    if(changed || lastDate!==S.date(S.now())){
      lastDate=S.date(S.now());
      render();
      if(currentDialog==='call'){
        const {callCid,callMid}=panel.dataset;
        showCall(S.customer(callCid),S.pair(callCid,callMid));
      }
      if(currentDialog==='inbox')showInbox();
      if(currentDialog==='edit')$('config').refreshDay?.();
      if(currentDialog==='time')showTime();
    }
    document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=S.date(S.now()).slice(5));
    document.querySelectorAll('[data-clock-full]').forEach(el=>el.textContent=S.date(S.now()));
  }
  addEventListener('focus',tick);
  setInterval(tick,1000);
  go();
})();
