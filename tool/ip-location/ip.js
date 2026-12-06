(() => {
  'use strict';

  const form = document.getElementById('ip-form');
  const address = document.getElementById('ip-address');
  const lookupKey = document.getElementById('ip-lookup-key');
  const myIp = document.getElementById('my-ip');
  const submit = form.querySelector('[type="submit"]');
  const status = document.getElementById('ip-status');
  const result = document.getElementById('ip-result');
  const guidance = document.getElementById('ip-guidance');
  const checkedAddress = document.getElementById('ip-checked-address');
  const threatFields = document.getElementById('ip-threat-fields');
  const threatReports = document.getElementById('ip-threat-reports');
  const threatLinks = document.getElementById('ip-threat-links');
  const otxReport = document.getElementById('ip-otx-report');
  const abuseReport = document.getElementById('ip-abuse-report');
  const mapCaption = document.getElementById('ip-map-caption');
  const mapFrame = document.getElementById('ip-map-frame');
  const mapLinks = document.getElementById('ip-map-links');
  const googleMap = document.getElementById('ip-google-map');
  const amap = document.getElementById('ip-amap');
  const riskFields = document.getElementById('ip-risk-fields');
  const signals = document.getElementById('ip-signals');
  const fields = document.getElementById('ip-fields');

  const signalLabels = {
    is_datacenter: '机房 / 云服务',
    is_mobile: '移动网络',
    is_vpn: 'VPN',
    is_proxy: '代理',
    is_tor: 'Tor 节点',
  };
  const egressLabels = {
    secure_web_gateway: '企业安全网关',
    private_relay: '隐私中继',
    satellite: '卫星网络',
    dns_resolver: '公共 DNS 解析器',
    email_gateway: '邮件网关',
  };
  const registeredTypes = {
    hosting: '机房或云服务商',
    isp: '网络运营商',
    business: '企业或其他组织',
    education: '教育机构',
    government: '政府机构',
    banking: '金融机构',
  };

  function normalizeAddress(value) {
    if (typeof value !== 'string') return null;
    const parts = value.split('.');
    if (parts.length === 4 && parts.every(part => /^(?:0|[1-9][0-9]{0,2})$/.test(part) && Number(part) < 256)) return value;
    if (!value.includes(':') || !/^[0-9a-f:.]+$/i.test(value)) return null;
    try {
      return new URL(`http://[${value}]/`).hostname.slice(1, -1);
    } catch {
      return null;
    }
  }

  async function fetchLookup(url, expectedIp, headers, addressField = 'ip') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const response = await fetch(url, {headers, signal: controller.signal, referrerPolicy: 'no-referrer', redirect: 'error'});
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      const ip = normalizeAddress(data?.[addressField]);
      if (!ip || (expectedIp && ip !== expectedIp)) throw new Error('response');
      return {...data, ip};
    } finally {
      clearTimeout(timer);
    }
  }

  function queryGeo(ip) {
    return fetchLookup(ip ? `https://api.ip.sb/geoip/${ip}` : 'https://api.ip.sb/geoip', ip);
  }

  function queryRisk(ip) {
    return fetchLookup(ip ? `https://api.ipquery.io/${ip}` : 'https://api.ipquery.io/?format=json', ip);
  }

  function queryAdvanced(ip, key) {
    const url = new URL('https://api.ipapi.is/');
    url.searchParams.set('q', ip);
    return fetchLookup(url, ip, {Authorization: `Bearer ${key}`});
  }

  function queryThreat(ip) {
    const version = ip.includes(':') ? 'IPv6' : 'IPv4';
    return fetchLookup(`https://otx.alienvault.com/api/v1/indicators/${version}/${ip}/general`, ip, undefined, 'indicator');
  }

  function fillFields(container, rows) {
    const fragment = document.createDocumentFragment();
    for (const [label, value, note, tone] of rows) {
      if (value == null || value === '') continue;
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      if (tone) detail.dataset.signal = tone;
      if (note) {
        const caption = document.createElement('small');
        caption.textContent = note;
        detail.append(caption);
      }
      row.append(term, detail);
      fragment.append(row);
    }
    container.replaceChildren(fragment);
  }

  function getSignal(field, risk, advanced) {
    const reports = [
      ['IPQuery', risk?.[field]],
      ['ipapi.is', advanced?.[field]],
    ].filter(([, value]) => typeof value === 'boolean');
    const hits = reports.filter(([, value]) => value);
    if (!reports.length) return {label: '未查询到', tone: 'unknown'};
    return {
      hit: hits.length > 0,
      label: hits.length ? '命中' : '未命中',
      note: reports.map(([provider, value]) => `${provider} ${value ? '命中' : '未命中'}`).join(' · '),
      tone: hits.length ? 'hit' : '',
    };
  }

  function classifyNetwork(geo, query, advanced, detection) {
    const org = advanced?.company?.name || query?.isp?.org || geo?.organization || '';
    const type = advanced?.company?.type;
    const host = advanced?.hostname || '';
    const carrierNames = /中国电信|中国移动|中国联通|中国广电|长城宽带|china\s*(?:telecom|mobile|unicom|broadnet)|chinanet|comcast|verizon/i;
    const cafeNames = /网吧|网咖|網吧|網咖|網路咖啡|互联网上网服务|internet\s+caf[eé]|cyber[ -]?caf[eé]/i;
    const companyNames = /有限公司|有限责任公司|股份公司|集团|\b(?:LLC|PLC|Inc\.?|Ltd\.?|GmbH)\s*$/i;
    const broadbandHost = /(?:^|[.-])(?:broadband|residential|dialup|cablemodem|pppoe|adsl|ftth)(?:[.-]|$)/i;
    const isCarrier = type === 'isp' || (!type && carrierNames.test(org));
    const companySource = advanced?.company?.name ? 'ipapi.is 网段登记' : query?.isp?.org ? 'IPQuery ASN 组织' : 'IP.SB 网络组织';
    let registrant = '使用者未知';
    let registrantNote = '暂无可判读的登记或接入线索。';
    if (cafeNames.test(org)) {
      registrant = '网吧 / 网咖线索';
      registrantNote = `${companySource}名称 · ${org}`;
    } else if (type === 'hosting' || isCarrier) {
      registrant = type === 'hosting' ? '机房或云服务商' : '运营商网络';
      registrantNote = `${companySource} · ${org || registeredTypes[type]}。使用者未知。`;
    } else if (registeredTypes[type] || (advanced?.company?.name && companyNames.test(org))) {
      registrant = '企业 / 机构线索';
      registrantNote = `${companySource} · ${org || registeredTypes[type]}`;
    } else if (org) {
      registrantNote = `${companySource} · ${org}。缺少使用者登记线索。`;
    }

    if (advanced?.is_bogon === true) {
      return {network: '私有或保留地址', networkNote: 'ipapi.is 标记为非公网可路由地址。', registrant: '不适用', nat: '不适用', natNote: ''};
    }
    let network = '未知';
    let networkNote = '暂无明确的网络类型标记。';
    if (detection.is_datacenter.hit) {
      network = 'IDC / 云服务';
      networkNote = advanced?.datacenter?.datacenter || detection.is_datacenter.note;
    } else if (detection.is_mobile.hit) {
      network = '移动网络';
      networkNote = detection.is_mobile.note;
    } else if (broadbandHost.test(host)) {
      network = '固定宽带线索';
      networkNote = `ipapi.is 反向 DNS · ${host}。无法确认是否为个人宽带。`;
    } else if (isCarrier || carrierNames.test(query?.isp?.isp || geo?.isp || '') || advanced?.asn?.type === 'isp') {
      network = '运营商接入网络';
      networkNote = '运营商或 ASN 登记。个人、企业和网吧均可能使用。';
    } else if (type === 'hosting' || advanced?.asn?.type === 'hosting') {
      network = 'IDC / 云服务线索';
      networkNote = 'ipapi.is 登记类型。';
    }

    let nat = 'NAT 未确认';
    let natNote = '仅凭公网 IP 无法区分独享地址和共享 NAT 出口。';
    const service = advanced?.egress_service;
    const serviceType = Object.hasOwn(egressLabels, service?.type) ? egressLabels[service.type] : '';
    const sharedService = ['secure_web_gateway', 'private_relay', 'satellite'].includes(service?.type);
    const sharedSignals = ['is_mobile', 'is_vpn', 'is_proxy', 'is_tor']
      .filter(field => detection[field].hit).map(field => signalLabels[field]);
    if (cafeNames.test(org)) sharedSignals.push('网吧登记线索');
    if (serviceType || service?.provider) {
      nat = sharedService ? '已识别共享出口服务' : '已识别网络服务';
      natNote = [serviceType, service.provider, 'NAT 未确认'].filter(Boolean).join(' · ');
    } else if (sharedSignals.length) {
      nat = '可能是共享出口';
      natNote = `${sharedSignals.join('、')}可能涉及多名用户。NAT 未确认。`;
    }
    return {network, networkNote, registrant, registrantNote, nat, natNote, shared: sharedService || sharedSignals.length > 0};
  }

  function getGuidance(network, advanced) {
    if (advanced?.is_bogon === true) {
      return '这是私有或保留地址。请先核对反向代理是否正确记录了访客的公网来源。';
    }
    if (advanced?.is_abuser === true) {
      if (network.shared) return '公开情报命中滥用记录，且可能涉及共享用户。请核对站内日志，优先针对异常请求限流或增加验证。';
      return '公开情报命中滥用记录。若站内日志也显示持续异常，可考虑临时封禁该 IP，并设定复查时间。';
    }
    if (network.shared) {
      return '这个 IP 可能由多名用户共用。遇到持续异常时，可优先对相关请求限流或增加验证。';
    }
    return '先查看站内日志中的失败登录、异常请求频率和规则命中。持续异常且证据一致时，再考虑临时封禁。';
  }

  function showThreat(ip, response, isBogon) {
    const data = response.value;
    const count = data?.pulse_info?.count;
    const reported = Number.isInteger(count) && count >= 0;
    const notices = Array.isArray(data?.validation) ? data.validation : [];
    const flags = [];
    if (notices.some(item => item?.source === 'whitelist')) flags.push('位于 OTX 白名单网段');
    if (notices.some(item => item?.source === 'false_positive')) flags.push('OTX 标记为已知误报');
    let note = '数据源为 LevelBlue Open Threat Exchange。';
    if (!reported) {
      note = response.reason?.message === '429' ? 'OTX 查询达到限额，可打开详情页复核。' : 'OTX 暂未返回情报，可打开详情页复核。';
    }
    if (isBogon) note = '该地址被标记为私有或保留地址。';
    fillFields(threatFields, [
      ['OTX 关联情报', isBogon ? '不适用' : reported ? `${count} 条` : '未查询到', note, reported && count > 0 && !isBogon ? 'hit' : ''],
      ['OTX 复核标记', !isBogon && flags.length ? flags.join('、') : ''],
    ]);

    const reports = Array.isArray(data?.pulse_info?.pulses) ? data.pulse_info.pulses : [];
    const entries = isBogon ? [] : reports.filter(pulse => /^[0-9a-f]{24}$/i.test(pulse?.id) && typeof pulse.name === 'string' && pulse.name.trim())
      .sort((first, second) => String(second.modified || second.created || '').localeCompare(String(first.modified || first.created || '')))
      .slice(0, 5);
    const items = entries.map(pulse => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `https://otx.alienvault.com/pulse/${pulse.id}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = pulse.name;
      item.append(link);
      const date = /^(\d{4}-\d{2}-\d{2})(?:T|$)/.exec(pulse.modified || pulse.created || '')?.[1];
      if (date) {
        const time = document.createElement('time');
        time.dateTime = date;
        time.textContent = date;
        item.append(time);
      }
      return item;
    });
    threatReports.replaceChildren(...items);
    threatReports.hidden = !items.length;
    otxReport.href = `https://otx.alienvault.com/indicator/ip/${ip}`;
    abuseReport.href = `https://www.abuseipdb.com/check/${ip}`;
    threatLinks.hidden = isBogon;
  }

  function hasCoordinates(data) {
    const {latitude, longitude} = data || {};
    return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) && Math.abs(longitude) <= 180 && (latitude !== 0 || longitude !== 0);
  }

  function showMap(sources, isBogon) {
    const match = isBogon ? undefined : sources.find(([, data]) => hasCoordinates(data));
    mapFrame.hidden = mapLinks.hidden = !match;
    if (!match) {
      mapFrame.removeAttribute('src');
      mapCaption.textContent = '暂无可用的归属地坐标。';
      return;
    }
    const [provider, {latitude, longitude, city, region, state}] = match;
    const lat = Number(latitude.toFixed(2));
    const lng = Number(longitude.toFixed(2));
    const point = `${lat},${lng}`;
    const area = city || region || state;
    mapCaption.textContent = `${provider} 估算${area ? ` · ${area}` : ''} · ${point}。标记表示 IP 归属区域的近似位置。`;

    googleMap.href = `https://www.google.com/maps/search/?${new URLSearchParams({api: '1', query: point})}`;
    amap.href = `https://uri.amap.com/marker?${new URLSearchParams({position: `${lng},${lat}`, name: 'IP 归属地估算', coordinate: 'wgs84', callnative: '0', src: 'exp-tools'})}`;
    if (Math.abs(lat) > 85) {
      mapFrame.removeAttribute('src');
      mapFrame.hidden = true;
      return;
    }
    const bbox = [Math.max(-180, lng - 0.45), Math.max(-85, lat - 0.28), Math.min(180, lng + 0.45), Math.min(85, lat + 0.28)];
    mapFrame.src = `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({bbox: bbox.map(edge => edge.toFixed(2)).join(','), layer: 'mapnik', marker: point})}`;
  }

  function showResult(ip, geo, query, advanced, advancedNote, threat) {
    const detection = Object.fromEntries(Object.keys(signalLabels).map(field => [field, getSignal(field, query?.risk, advanced)]));
    const network = classifyNetwork(geo, query, advanced, detection);
    const abuse = advanced?.is_abuser;
    const count = advanced?.abuser?.source_count;
    const total = advanced?.abuser?.total_sources;
    const abuseNote = abuse === true && Number.isInteger(count)
      ? `ipapi.is · ${count}${Number.isInteger(total) ? ` / ${total}` : ''} 个情报来源命中`
      : typeof abuse === 'boolean' ? 'ipapi.is' : advancedNote;
    const score = query?.risk?.risk_score;
    const scoreAvailable = Number.isFinite(score) && score >= 0 && score <= 100;
    const locationSources = [['IP.SB', geo], ['IPQuery', query?.location], ['ipapi.is', advanced?.location], ['OTX', threat.value]];
    const location = locationSources.find(([, item]) => item?.country || item?.city || item?.region || item?.state)?.[1];
    const asn = String(geo?.asn || query?.isp?.asn || advanced?.asn?.asn || '').match(/^(?:AS)?([0-9]+)$/i);

    checkedAddress.textContent = ip;
    guidance.textContent = getGuidance(network, advanced);
    fillFields(riskFields, [
      ['网络类型', network.network, network.networkNote],
      ['登记与接入线索', network.registrant, network.registrantNote],
      ['共享出口与 NAT', network.nat, network.natNote],
      ['公开滥用记录', abuse === true ? '命中' : abuse === false ? '未命中' : '未查询到', abuseNote, abuse === true ? 'hit' : abuse == null ? 'unknown' : ''],
      ['IPQuery 风险评分', scoreAvailable ? `${score} / 100` : '未返回', scoreAvailable ? '综合指标，仅供对照站内行为。' : '', scoreAvailable ? '' : 'unknown'],
    ]);
    fillFields(signals, Object.entries(signalLabels).map(([field, label]) => {
      const signal = detection[field];
      return [label, signal.label, signal.note, signal.tone];
    }));
    fillFields(fields, [
      ['IP 地址', ip],
      ['国家或地区', location?.country],
      ['省 / 州', location?.region || location?.state],
      ['城市', location?.city],
      ['网络运营商', geo?.isp || query?.isp?.isp],
      ['ASN', asn ? `AS${asn[1]}` : ''],
      ['ASN 组织', query?.isp?.org || advanced?.asn?.org || geo?.organization],
      ['网段登记组织', advanced?.company?.name, registeredTypes[advanced?.company?.type]],
      ['登记网段', advanced?.company?.network],
      ['BGP 路由前缀', advanced?.asn?.route],
      ['反向 DNS', advanced?.hostname],
      ['VPN 服务', advanced?.vpn?.service],
      ['时区', location?.timezone],
    ]);
    showThreat(ip, threat, advanced?.is_bogon === true);
    showMap(locationSources, advanced?.is_bogon === true);
    result.hidden = false;
  }

  async function lookup(value) {
    if (submit.disabled) return;
    result.hidden = true;
    delete status.dataset.error;
    let ip = value === null ? undefined : normalizeAddress(value);
    const key = lookupKey.value.trim();
    if (ip === null) {
      status.dataset.error = 'true';
      status.textContent = '请输入有效的 IPv4 或 IPv6 地址。';
      address.focus();
      return;
    }
    if (key && !/^ro_[\w-]+$/.test(key)) {
      status.dataset.error = 'true';
      status.textContent = '请输入以 ro_ 开头的 ipapi.is 只读查询密钥，或留空进行基础查询。';
      lookupKey.closest('details').open = true;
      lookupKey.focus();
      return;
    }
    submit.disabled = myIp.disabled = true;
    status.textContent = '正在查询…';

    try {
      let ownGeo;
      let ownRisk;
      if (!ip) {
        ownGeo = await queryGeo().catch(() => undefined);
        if (!ownGeo) ownRisk = await queryRisk();
        ip = (ownGeo || ownRisk).ip;
      }
      const [geo, risk, advanced, threat] = await Promise.allSettled([
        ownGeo || queryGeo(ip),
        ownRisk || queryRisk(ip),
        key ? queryAdvanced(ip, key) : undefined,
        queryThreat(ip),
      ]);
      if (!geo.value && !risk.value && !advanced.value && !threat.value) {
        throw [geo, risk, advanced, threat].find(response => response.reason?.message === '429')?.reason || new Error('unavailable');
      }
      let advancedNote = '填写只读密钥后可查询 ipapi.is 滥用记录。';
      if (key && !advanced.value) {
        const error = advanced.reason?.message;
        if (error === '401' || error === '403') advancedNote = 'ipapi.is 拒绝访问，请检查只读密钥。';
        else if (error === '429') advancedNote = 'ipapi.is 已达查询限制，请稍后重试。';
        else advancedNote = 'ipapi.is 暂时不可用，请稍后重试。';
      } else if (advanced.value) {
        advancedNote = 'ipapi.is 未返回滥用标记。';
      }
      showResult(ip, geo.value, risk.value, advanced.value, advancedNote, threat);
      const missing = [[geo, 'IP.SB'], [risk, 'IPQuery'], [advanced, 'ipapi.is'], [threat, 'OTX']].filter(([response]) => response.status === 'rejected');
      status.textContent = missing.length ? `${missing.map(([, name]) => name).join('、')}暂未返回，已显示可用数据。` : '';
    } catch (error) {
      status.dataset.error = 'true';
      status.textContent = error.message === '429' ? '查询过于频繁，请稍后再试。' : '查询服务暂未返回该地址的数据，请核对公网 IP 后重试。';
    } finally {
      submit.disabled = myIp.disabled = false;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    lookup(address.value.trim());
  });
  myIp.addEventListener('click', () => lookup(null));
})();
