"""Build the dependency-free navigation homepage from data/tools.json."""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {
    'dev': ('开发格式化', 'code'), 'text': ('文本处理', 'text'),
    'convert': ('转换计算', 'swap'), 'deploy': ('部署方案', 'box'),
    'intel': ('数据情报', 'radar'), 'creative': ('创意娱乐', 'sparkles'),
}
KINDS = {'online': '在线工具', 'repo': '项目仓库', 'service': '站点服务'}


def icon(name, cls=''):
    return '<svg class="icon %s" aria-hidden="true"><use href="#i-%s"></use></svg>' % (cls, name)


def build():
    tools = json.loads((ROOT / 'data/tools.json').read_text(encoding='utf-8'))
    assert len({tool['id'] for tool in tools}) == len(tools)
    order = {category: index for index, category in enumerate(CATEGORIES)}
    tools.sort(key=lambda tool: (order[tool['category']], int(tool['id'])))
    cards = []
    e = html.escape
    for position, tool in enumerate(tools):
        if not tool['url'].startswith(('https://', 'http://')):
            assert (ROOT / tool['url']).is_file(), tool['url']
        label, glyph = CATEGORIES[tool['category']]
        notice = ('<span class="compatibility" title="%s">兼容性提示</span>' % e(tool['compatibility'])) if tool.get('compatibility') else ''
        references = ''.join('<a class="reference" href="%s" target="_blank" rel="noopener noreferrer">%s ↗</a>' % (e(ref['url']), e(ref['name'])) for ref in tool.get('references', []))
        search = ' '.join([tool['name'], tool['alias'], tool['details'], label])
        cards.append('''<article class="tool-card" data-id="{id}" data-order="{order}" data-category="{category}" data-kind="{kind}" data-name="{name}" data-search="{search}">
  <button class="favorite-button" type="button" data-favorite="{id}" aria-label="收藏 {name}" aria-pressed="false">{star}</button>
  <a class="card-link" href="{url}" target="_blank" rel="noopener noreferrer" data-open="{id}">
    <span class="tool-icon category-{category}">{icon}</span><h3>{name}</h3>
    <p title="{details}">{description}</p>
    <span class="card-bottom"><span class="kind-label">{kind_label}</span><span class="category-label">{label}</span>{arrow}</span>
  </a><div class="card-notes">{notice}{references}</div>
</article>'''.format(id=e(tool['id']), order=position, category=tool['category'], kind=tool['kind'], name=e(tool['name']), search=e(search, quote=True), star=icon('star'), url=e(tool['url'], quote=True), icon=icon(glyph), details=e(tool['details']), description=e(tool['description']), kind_label=KINDS[tool['kind']], label=label, arrow=icon('arrow'), notice=notice, references=references))
    categories = ''.join('<button type="button" class="category-button" data-category="%s">%s<span>%s</span><small>%i</small></button>' % (key, icon(glyph), name, sum(t['category'] == key for t in tools)) for key, (name, glyph) in CATEGORIES.items())
    quick = []
    for slug, title, glyph in [('json-format', 'JSON 格式化', 'code'), ('regex', '正则测试', 'code'), ('timestamp', '时间戳转换', 'clock'), ('text-cmp', '文本比较', 'text'), ('cron-expression', 'Cron 表达式', 'clock'), ('bodh', '进制转换', 'swap')]:
        tool = next(t for t in tools if '/%s/' % slug in t['url'])
        quick.append('<a href="%s" target="_blank" rel="noopener noreferrer" data-open="%s">%s<span>%s</span>%s</a>' % (e(tool['url']), tool['id'], icon(glyph), title, icon('arrow')))
    template = (ROOT / 'base/templates/home.html').read_text(encoding='utf-8')
    for key, value in {'cards': '\n'.join(cards), 'categories': categories, 'quick': ''.join(quick), 'count': str(len(tools))}.items():
        template = template.replace('{{' + key + '}}', value)
    assert '{{' not in template
    (ROOT / 'index.html').write_text(template, encoding='utf-8', newline='\n')
    print('Built index.html with %i validated entries' % len(tools))


if __name__ == '__main__':
    build()
