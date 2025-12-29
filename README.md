# 超级输入框 - 分屏底部输入框版本 v1.0

## 版本说明

本版本基于"批量问AI"参考实现，成功实现了分屏界面自动发送消息功能。

## 核心功能

### 1. 分屏功能
- **多 AI 网站同时显示**：支持 ChatGPT、Gemini、Claude、Phind
- **50-50 分屏布局**：类似 Edge 浏览器的原生分屏
- **灵活布局**：支持 1-4 个分屏的不同布局方式

### 2. 底部统一输入框 ⭐
- 输入框位于分屏页面**底部**
- 输入问题后点击"发送"或按 Enter 键
- **自动填充并发送到所有 AI 网站**，无需手动复制粘贴

### 3. 自动消息注入
- 使用 `all_frames: true` 让 content script 在 iframe 中自动运行
- 使用 `SEARCH_MESSAGE` 类型的 postMessage 进行跨域通信
- 自动填充输入框并触发发送

## 页面布局

```
┌─────────────────────────────────────────────────┐
│  🚀 AI 分屏    [💬ChatGPT] [✨Gemini] [🤖Claude]  │  ← 顶部控制栏
├──────────────────────────┬──────────────────────┤
│                          │                      │
│      ChatGPT iframe       │    Claude iframe     │  ← 分屏容器
│                          │                      │
├──────────────────────────┴──────────────────────┤
│  [输入问题，发送到所有 AI...]          [发送]    │  ← 底部输入框
└─────────────────────────────────────────────────┘
```

## 关键技术实现

### manifest.json - 关键配置
```json
"content_scripts": [
  {
    "matches": ["<all_urls>"],
    "js": ["content.js"],
    "run_at": "document_idle",
    "all_frames": true,        // ⭐ 关键：让 content script 在 iframe 中运行
    "match_about_blank": true  // 支持 about:blank
  }
]
```

### content.js - 消息接收和处理
```javascript
// 监听来自父窗口的消息（关键实现）
window.addEventListener('message', (event) => {
  if (event.data.type === 'SEARCH_MESSAGE') {
    const message = event.data.data.searchText;
    const selector = event.data.data.jsSelect;

    // 自动填充并发送
    inputAndSend(message, selector);
  }
});
```

### split.js - 发送消息到所有 iframe
```javascript
function sendMessageToAll() {
  splitItems.forEach(item => {
    const iframe = document.querySelector(`iframe[data-site="${item.siteKey}"]`);

    iframe.contentWindow.postMessage({
      type: 'SEARCH_MESSAGE',
      data: {
        searchText: message,
        jsSelect: getSelectorForSite(item.siteKey)
      }
    }, '*');
  });
}
```

### background.js - 移除安全限制
```javascript
chrome.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    action: {
      type: 'modifyHeaders',
      responseHeaders: [
        { header: 'X-Frame-Options', operation: 'remove' },
        { header: 'Content-Security-Policy', operation: 'remove' }
      ]
    },
    condition: {
      urlFilter: '|https://chatgpt.com/*',
      resourceTypes: ['main_frame', 'sub_frame']
    }
  }]
});
```

## 使用方法

1. **打开分屏页面**
   - 点击插件图标 → 选择"打开分屏"

2. **添加 AI 网站**
   - 点击顶部的 AI 网站按钮（ChatGPT、Gemini、Claude）
   - 可以添加 1-4 个网站

3. **发送消息**
   - 在底部输入框输入问题
   - 点击"发送"或按 Enter 键
   - 消息会自动填充并发送到所有打开的 AI 网站

## 支持的网站

| 网站 | URL | 选择器 |
|------|-----|--------|
| ChatGPT | chatgpt.com | `#prompt-textarea` |
| Gemini | gemini.google.com | `rich-textarea div[contenteditable="true"]` |
| Claude | claude.ai | `div[contenteditable="true"]` |
| Phind | phind.com | `textarea[name="q"]` |

## 文件结构

```
超级输入框_插件/
├── manifest.json       # 扩展配置（all_frames: true）
├── background.js       # 后台服务（declarativeNetRequest）
├── content.js          # 内容脚本（SEARCH_MESSAGE 监听）
├── split.html          # 分屏页面（底部输入框）
├── split.js            # 分屏逻辑（postMessage 发送）
├── split.css           # 分屏样式
├── sidepanel.html/js/css # 弹出面板
├── iframe-inject.js    # 已弃用（使用 all_frames 替代）
└── icons/              # 图标
```

## 技术亮点

1. **all_frames: true** - 让 content script 在所有 iframe 中运行
2. **SEARCH_MESSAGE 通信** - 参考"批量问AI"的消息格式
3. **declarativeNetRequest** - 绕过 X-Frame-Options 和 CSP 限制
4. **document.execCommand** - 兼容 contenteditable 元素的输入
5. **Enter 键模拟** - 触发 keydown/keypress/keyup 三个事件

## 已知问题

- 某些 AI 网站可能有额外的安全限制
- 需要在 AI 网站中登录才能使用
- 网站更新 HTML 结构可能导致选择器失效

## 版本历史

- **v1.0** (2024-12-29)
  - 实现分屏底部输入框功能
  - 基于"批量问AI"参考实现
  - 使用 all_frames: true 自动注入 content script
  - 使用 SEARCH_MESSAGE 类型的 postMessage 通信

---

希望这个插件能提高你的 AI 使用效率！
