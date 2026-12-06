"""Build the dependency-free navigation homepage from data/tools.json."""
import html
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {
    'dev': ('开发格式化', 'code'), 'text': ('文本处理', 'text'),
    'convert': ('转换计算', 'swap'), 'deploy': ('部署方案', 'box'),
    'intel': ('数据情报', 'radar'), 'creative': ('创意娱乐', 'sparkles'),
}
KINDS = {'online': '在线工具', 'repo': '项目仓库', 'service': '站点服务'}
QUICK_LINKS = (
    ('66', 'Epassword', 'box'),
    ('4', 'JSON 可视化', 'code'),
    ('65', '童年老游戏', 'sparkles'),
    ('64', '口袋妖怪', 'sparkles'),
    ('63', '大富翁 4 联机版', 'sparkles'),
    ('55', '在线音乐播放器', 'sparkles'),
    ('38', 'Trojan VPS', 'box'),
    ('69', 'IP 归属地查询', 'radar'),
    ('70', 'HTML 编解码', 'code'),
    ('71', 'Base64 编解码', 'swap'),
)


def icon(name, cls=''):
    return '<svg class="icon %s" aria-hidden="true"><use href="#i-%s"></use></svg>' % (cls, name)


def build():
    tools = json.loads((ROOT / 'data/tools.json').read_text(encoding='utf-8'))
    tools_by_id = {tool['id']: tool for tool in tools}
    assert len(tools_by_id) == len(tools)
    cards = []
    e = html.escape
    for position, tool in enumerate(reversed(tools)):
        if not tool['url'].startswith(('https://', 'http://')):
            assert (ROOT / tool['url']).is_file(), tool['url']
        label, _ = CATEGORIES[tool['category']]
        artwork_style = ''
        if artwork_path := tool.get('artwork'):
            assert (ROOT / artwork_path).is_file(), artwork_path
            artwork_style = ' style="background-image: linear-gradient(var(--card-tint), var(--card-tint)), url(\'%s\')"' % quote(artwork_path)
        notice = ('<span class="compatibility" title="%s">兼容性提示</span>' % e(tool['compatibility'])) if tool.get('compatibility') else ''
        references = ''.join('<a class="reference" href="%s" target="_blank" rel="noopener noreferrer">%s ↗</a>' % (e(ref['url']), e(ref['name'])) for ref in tool.get('references', []))
        search = ' '.join([tool['name'], tool['alias'], tool['details'], label])
        cards.append('''<article class="tool-card" data-id="{id}" data-order="{order}" data-category="{category}" data-kind="{kind}" data-name="{name}" data-search="{search}"{artwork_style}>
  <button class="favorite-button" type="button" data-favorite="{id}" aria-label="收藏 {name}" aria-pressed="false">{star}</button>
  <a class="card-link" href="{url}" target="_blank" rel="noopener noreferrer" data-open="{id}">
    <span class="kind-label">{kind_label}</span>
    <div class="card-copy"><h3>{name}</h3><p title="{details}">{description}</p></div>
    <span class="card-bottom"><span class="category-label">{label}</span>{arrow}</span>
  </a><div class="card-notes">{notice}{references}</div>
</article>'''.format(id=e(tool['id']), order=position, category=tool['category'], kind=tool['kind'], name=e(tool['name']), search=e(search, quote=True), artwork_style=artwork_style, star=icon('star'), url=e(tool['url'], quote=True), details=e(tool['details']), description=e(tool['description']), kind_label=KINDS[tool['kind']], label=label, arrow=icon('arrow'), notice=notice, references=references))
    categories = ''.join('<button type="button" class="category-button" data-category="%s">%s<span>%s</span><small>%i</small></button>' % (key, icon(glyph), name, sum(t['category'] == key for t in tools)) for key, (name, glyph) in CATEGORIES.items())
    quick = []
    for tool_id, title, glyph in QUICK_LINKS:
        tool = tools_by_id[tool_id]
        artwork = tool.get('artwork')
        thumb = '<span class="quick-thumb" style="background-image: url(\'%s\')" aria-hidden="true"></span>' % quote(artwork) if artwork else icon(glyph)
        quick.append('<a href="%s" target="_blank" rel="noopener noreferrer" data-open="%s">%s<span>%s</span>%s</a>' % (e(tool['url']), e(tool_id), thumb, e(title), icon('arrow')))
    template = (ROOT / 'base/templates/home.html').read_text(encoding='utf-8')
    for key, value in {'cards': '\n'.join(cards), 'categories': categories, 'quick': ''.join(quick), 'count': str(len(tools))}.items():
        template = template.replace('{{' + key + '}}', value)
    assert '{{' not in template
    (ROOT / 'index.html').write_text(template, encoding='utf-8', newline='\n')
    print('Built index.html with %i validated entries' % len(tools))


if __name__ == '__main__':
    build()
