# site-package

眈眈探求 · 开发者工具箱

[打开工具箱](https://exp-tools.github.io/site-package/)

![首页预览](base/img/home-preview.webp)

提供开发格式化、文本处理、转换计算、部署方案、数据情报、创意娱乐六类工具与项目入口。

## 首页体验

- 名称、英文别名与用途关键词搜索，支持多个关键词。
- 分类导航、资源类型筛选，默认按添加时间从新到旧排列，也可按名称排序。
- 收藏常用工具，收藏记录仅保存在当前浏览器。
- 金属风格的深色与浅色主题，默认深色，自动记住用户选择。
- 桌面侧栏、手机菜单与卡片布局。
- `/` 或 `Ctrl/Cmd + K` 快速聚焦搜索。

首页无需第三方前端依赖，关闭 JavaScript 后仍可使用全部工具链接。现有工具页面及其路径保持不变。

## 本地预览

在仓库根目录执行：

```sh
python -m http.server 8000
```

打开 `http://localhost:8000`。GitHub Pages 直接发布仓库根目录中已生成的 `index.html`。

## 更新工具目录

1. 编辑 `data/tools.json`，把新条目追加到目录末尾，填写名称、别名、分类、链接和说明。满版卡片配图使用 384 × 216 的本地 WebP，路径填入 `artwork`，已有素材的出处填入 `artwork_source`。
2. 运行生成脚本（Python 3.10+，仅使用标准库）：

```sh
python scripts/build_index.py
```

3. 将数据、模板改动和生成的 `index.html` 一起提交。

生成脚本会验证 ID 唯一性和本地入口文件是否存在。新增工具使用新的 ID；已有 ID 保持不变，以保留收藏对应关系。外部站点的可用性由各自项目维护。

| 文件 | 用途 |
| --- | --- |
| `data/tools.json` | 工具目录数据 |
| `base/templates/home.html` | 首页模板 |
| `base/css/home.css` | 首页主题与响应式布局 |
| `base/js/home.js` | 搜索、筛选、收藏与主题切换 |
| `base/img/toolbox.svg` | 工具箱图标与 favicon |
| `scripts/build_index.py` | 生成静态首页 |
| `tool/`、`game/` | 原有工具及娱乐页面 |
