// All accounts, restrictions and notifications are local demonstration data.
const TrialService = (() => {
  'use strict';
  const DAY = 86400000, ZONE = 8 * 3600000;
  const KEY = 'tokenhub.customer-lifecycle.demo.v1';
  const VERSION = 4, GLM_TPM = 20000000000;
  const catalogue = [
    ['DeepSeek-V4.1-Flash', 'deepseek-v4.1-flash', 'ds', 'D'],
    ['GLM-5.3', 'glm-5.3', 'glm', 'G'],
    ['MiniMax-H3', 'minimax-h3', 'mm', 'M'],
    ['Qwen3-235B', 'qwen3-235b-a22b', 'qw', 'Q'],
    ['Kimi-K2.5', 'kimi-k2.5', 'km', 'K'],
    ['DeepSeek-V3.2', 'deepseek-v3.2', 'ds', 'D'],
    ['GLM-5.4', 'glm-5.4', 'glm', 'G'],
    ['MiniMax-H3-Image', 'minimax-h3-image', 'mm', 'M'],
  ].map(([name, id, cls, initial]) => ({name, id, cls, initial}));
  const model = id => catalogue.find(m => m.id === id);
  function date(time) {
    if (!Number.isFinite(time)) return '';
    const local = new Date(time + ZONE);
    return Number.isFinite(local.getTime()) ? local.toISOString().split('T')[0] : '';
  }
  // A selected date is inclusive. The stored cutoff is the following Beijing midnight.
  const expiryDate = until => Number.isFinite(until) ? date(until - DAY) : '';
  function parseDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return NaN;
    const start = Date.parse(value + 'T00:00:00+08:00');
    return date(start) === value ? start + DAY : NaN;
  }
  const reminderAt = until => Number.isFinite(until) ? until - 2 * DAY : NaN;
  function seed(start) {
    const todayEnd = parseDate(date(start));
    function grant(idx, mode, days=0, enabled=true) {
      const modelId = catalogue[idx].id;
      const until = mode === 'trial' ? todayEnd + days * DAY : null;
      return {
        modelId, mode, until, since: start - (idx + 12) * DAY, enabled,
        priority: idx===2?'FLEX':'STANDARD', rpm: idx%2 ? 600 : 1000, rps: idx%2 ? 23 : 100,
        tpm: modelId==='glm-5.3' ? GLM_TPM : idx%2 ? 2000000 : 100000,
      };
    }
    const customers = [
      {id:'C-10086', name:'星澜科技', tenant:'xinglan-ai', note:'智能客服与知识库', keys:3, models:[
        grant(0,'trial',3), grant(1,'formal'), grant(2,'trial',1),
        grant(3,'formal'), grant(4,'trial',-1), grant(5,'formal'),
      ]},
      {id:'C-10087', name:'云帆数据', tenant:'yunfan-data', note:'数据分析', keys:2, models:[
        grant(0,'formal'), grant(2,'formal',0,false), grant(3,'trial',6), grant(1,'formal')
      ]},
      {id:'C-10088', name:'远山智能', tenant:'yuanshan-lab', note:'多模态评测', keys:4, models:[
        grant(0,'formal'), grant(1,'trial',4), grant(7,'formal')
      ]},
      {id:'C-10089', name:'拾光影像', tenant:'shiguang', note:'图像生成', keys:1, models:[
        grant(3,'formal'), grant(7,'trial',10), grant(5,'formal')
      ]},
    ];
    const actions = [{cid:'C-10087', mid:catalogue[2].id, at:start-DAY, label:'人工禁用', actor:'运营管理员'}];
    return {version:VERSION, offset:0, customers, alerts:[], actions, revision:0};
  }

  // Keep the original storage key, clock and history. Never reopen a trial stopped earlier today.
  function migrateDates(data) {
    const at = Date.now() + data.offset;
    function cutoff(time) {
      const end = parseDate(date(time));
      return time === end - DAY || (time <= at && at < end) ? end - DAY : end;
    }
    for (const c of data.customers) {
      for (const m of c.models) {
        if (Number.isFinite(m.until)) m.until = cutoff(m.until);
      }
    }
    const seen = new Set();
    data.alerts = data.alerts.filter(a => {
      a.until = cutoff(a.until);
      const id = JSON.stringify([a.cid, a.mid, a.until]);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  function migrate(data) {
    if (data.version >= VERSION) return false;
    const previous = data.version || 1;
    if (previous < 2) migrateDates(data);
    for (const c of data.customers) {
      for (const m of c.models) {
        if (previous < 3) {
          if (m.priority === 'HIGH') m.priority = 'FLEX';
          if (m.modelId === 'glm-5.3' && m.tpm === 2000000) m.tpm = GLM_TPM;
        }
        // Only an explicit trial or formal selection carries over from the old demo.
        if (m.mode !== 'trial' && m.mode !== 'formal') {
          m.mode = 'formal';
          m.until = null;
          delete m.stoppedAt;
        }
        m.enabled = m.enabled !== false;
        delete m.legacy;
        delete m.checkedAt;
      }
    }
    for (const action of data.actions) {
      action.label = action.label.replace(/(?:存量|人工|待|已)?核对/g,'修改配置');
    }
    data.version = VERSION;
    return true;
  }

  let db;
  let persistent = true;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { persistent = false; }
  if (!db?.customers) db = seed(Date.now());
  const now = () => Date.now() + db.offset;
  const customer = id => db.customers.find(c => c.id===id);
  const pair = (cid, mid) => customer(cid)?.models.find(m => m.modelId===mid);
  const pairs = () => db.customers.flatMap(c => c.models.map(m => ({c,m})));
  function state(m, at=now()) {
    if (m.enabled === false) return 'disabled';
    if (m.mode === 'formal') return 'formal';
    return Number.isFinite(m.until) && at < m.until ? 'trial' : 'expired';
  }
  function canCall(m, at=now()) {
    return !!m && ['formal','trial'].includes(state(m, at));
  }
  function persist() {
    db.revision++;
    try { localStorage.setItem(KEY, JSON.stringify(db)); persistent = true; }
    catch { persistent = false; }
  }
  function addCustomer({id,name,tenant}={}) {
    const validId = value => typeof value === 'string' && /^[A-Za-z0-9-]+$/.test(value);
    if (!validId(id) || !validId(tenant)) throw Error('用户 ID 和 SenseCore 客户标识仅支持英文字母、数字和连字符。');
    if (typeof name !== 'string' || !/^[\p{Script=Han}A-Za-z0-9_-]+$/u.test(name)) {
      throw Error('客户名称仅支持中英文、数字、中划线和下划线。');
    }
    if (db.customers.some(c => c.id.toLowerCase() === id.toLowerCase())) throw Error('该用户 ID 已存在。');
    if (db.customers.some(c => c.tenant.toLowerCase() === tenant.toLowerCase())) throw Error('该 SenseCore 客户已存在。');
    const added = {id, name, tenant, note:'—', keys:0, models:[]};
    db.customers.unshift(added);
    persist();
    return added;
  }
  const isAlertFor = (a,cid,m) => a.cid===cid && a.mid===m.modelId && a.until===m.until;
  // A reminder is unique per customer, model and deadline. No external message is sent.
  function reconcile(at=now(), force=false) {
    let changed = false;
    for (const {c,m} of pairs()) {
      if (m.enabled === false || m.mode !== 'trial' || !Number.isFinite(m.until)) continue;
      const due = Math.max(m.since, m.enabledAt ?? m.since, reminderAt(m.until));
      if (at >= due && due < m.until && !db.alerts.some(a=>isAlertFor(a,c.id,m))) {
        db.alerts.unshift({ cid:c.id, mid:m.modelId, until:m.until, sent:due, read:at>=m.until });
        changed=true;
      }
      if (at >= m.until && !m.stoppedAt) {
        m.stoppedAt = Math.max(m.until, m.since);
        db.actions.unshift({cid:c.id, mid:m.modelId, at:m.stoppedAt, label:'测试到期，系统自动停服', actor:'系统'});
        changed=true;
      }
    }
    if (changed || force) persist();
    return changed;
  }
  function setEnabled(cid,mid,enabled) {
    const m=pair(cid,mid), at=now();
    if (!m) throw Error('模型配置已变更，请重新选择。');
    if (typeof enabled !== 'boolean') throw Error('请选择启用或禁用。');
    if (enabled && m.mode==='trial' && (!Number.isFinite(m.until) || m.until<=at)) {
      throw Error('测试已到期，请先设置新的有效期或转为正式启用。');
    }
    if (m.enabled===enabled) return m;
    m.enabled=enabled;
    if (enabled) m.enabledAt=at;
    db.actions.unshift({cid,mid,at,label:enabled?'恢复启用':'人工禁用',actor:'运营管理员'});
    reconcile(at,true);
    return m;
  }
  function save(cid,mid,values,create=false) {
    const c=customer(cid), old=pair(cid,mid), at=now();
    if (!c || !model(mid) || (create ? !!old : !old)) throw Error('模型配置已变更，请重新选择。');
    if (!['formal','trial'].includes(values.mode)) throw Error('请选择测试或正式启用。');
    const until = values.mode==='trial' ? values.until : null;
    if (values.mode==='trial') {
      if (parseDate(expiryDate(until)) !== until) throw Error('请选择有效的测试到期日期。');
      if (until <= at) throw Error('测试到期日期不能早于今天（北京时间）。');
    }
    const item = {
      ...old, modelId:mid, mode:values.mode, until, enabled:old?.enabled!==false, stoppedAt:null,
      since:old?.mode===values.mode && old.until===until ? old.since : at,
      schedule:values.schedule, priority:values.priority, rpm:values.rpm, rps:values.rps, tpm:values.tpm,
    };
    if (![item.rpm,item.rps,item.tpm].every(v=>Number.isSafeInteger(v)&&v>0)) throw Error('调用限制应为正整数。');
    reconcile(at);
    if (old) c.models.splice(c.models.indexOf(old),1,item);
    else c.models.unshift(item);
    const statusText = item.mode==='formal'?'正式启用':'测试至 '+expiryDate(until);
    const action = create?'开通':old.mode==='trial' && item.mode==='formal'?'转为正式':
      old.mode==='trial' && until>old.until?'延期':'修改配置';
    const label = action+' · '+statusText+(item.enabled?'':' · 保持人工禁用');
    db.actions.unshift({cid,mid,at,label, actor:'运营管理员'});
    reconcile(at,true);
    return item;
  }
  function advance(to) {
    const at = now();
    if (!Number.isFinite(to) || to < at) throw Error('该时间点已过去，请选择后续时间。');
    db.offset += to - at;
    reconcile(now(),true);
  }
  function readAlerts() {
    if (db.alerts.some(a=>!a.read)) { db.alerts.forEach(a=>{a.read=true;});persist(); }
  }
  function reset() { db = seed(Date.now()); reconcile(now(),true); }
  function reload(e) {
    if (e.key!==KEY || !e.newValue) return false;
    db=JSON.parse(e.newValue);
    if (migrate(db)) reconcile(now(),true);
    return true;
  }
  reconcile(now(),migrate(db) || db.revision===0);
  return { DAY, catalogue, model, date, expiryDate, parseDate, reminderAt, now, customer, addCustomer, pair, pairs, state,
    canCall, isAlertFor, reconcile, setEnabled, save, advance, readAlerts, reset, reload, get db(){return db;}, get persistent(){return persistent;} };
})();
