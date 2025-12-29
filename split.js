// 分屏功能脚本 - 使用 iframe 直接加载

const AI_SITES = {
  chatgpt: {
    name: 'ChatGPT',
    icon: '💬',
    url: 'https://chatgpt.com',
    color: '#10a37f'
  },
  gemini: {
    name: 'Gemini',
    icon: '✨',
    url: 'https://gemini.google.com',
    color: '#4285f4'
  },
  claude: {
    name: 'Claude',
    icon: '🤖',
    url: 'https://claude.ai',
    color: '#cc785c'
  },
  phind: {
    name: 'Phind',
    icon: '🔍',
    url: 'https://www.phind.com',
    color: '#6366f1'
  }
};

let splitItems = [];

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  console.log('=== 分屏页面已加载 ===');

  // 绑定按钮事件
  document.getElementById('btnAddChatGPT').addEventListener('click', () => addSplit('chatgpt'));
  document.getElementById('btnAddGemini').addEventListener('click', () => addSplit('gemini'));
  document.getElementById('btnAddClaude').addEventListener('click', () => addSplit('claude'));
  document.getElementById('btnClearAll').addEventListener('click', clearAll);
  document.getElementById('btnSend').addEventListener('click', sendMessageToAll);

  // 支持回车发送
  document.getElementById('unifiedInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      sendMessageToAll();
    }
  });

  // 加载已保存的分屏
  loadSplits();
});

// 添加分屏
function addSplit(siteKey) {
  if (splitItems.length >= 4) {
    alert('最多只能添加 4 个分屏');
    return;
  }

  // 检查是否已经存在
  if (splitItems.find(item => item.siteKey === siteKey)) {
    alert('该网站已在分屏中');
    return;
  }

  const site = AI_SITES[siteKey];
  const id = 'split-' + Date.now();

  const splitItem = {
    id,
    siteKey,
    ...site
  };

  splitItems.push(splitItem);
  renderSplits();
  saveSplits();
}

// 移除分屏
function removeSplit(id) {
  splitItems = splitItems.filter(item => item.id !== id);
  renderSplits();
  saveSplits();
}

// 清空所有
function clearAll() {
  if (splitItems.length === 0) return;

  if (confirm('确定要清空所有分屏吗?')) {
    splitItems = [];
    renderSplits();
    saveSplits();
  }
}

// 渲染分屏
function renderSplits() {
  const container = document.getElementById('splitContainer');
  const inputBar = document.getElementById('inputBar');

  // 显示/隐藏输入框
  if (splitItems.length > 0) {
    inputBar.style.display = 'flex';
  } else {
    inputBar.style.display = 'none';
  }

  // 更新容器类名
  container.className = 'split-container';
  if (splitItems.length === 1) {
    container.classList.add('single');
  } else if (splitItems.length === 2) {
    container.classList.add('two');
  } else if (splitItems.length === 3) {
    container.classList.add('three');
  } else if (splitItems.length === 4) {
    container.classList.add('four');
  }

  // 空状态
  if (splitItems.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🖥️</div>
        <h2>开始使用分屏</h2>
        <p>点击上方按钮添加 AI 网站</p>
        <p class="hint">支持同时添加多个网站进行对比</p>
      </div>
    `;
    return;
  }

  // 渲染分屏项 - 直接使用 iframe
  container.innerHTML = splitItems.map(item => `
    <div class="split-item" data-id="${item.id}" data-site="${item.siteKey}">
      <div class="split-item-header" style="border-top: 3px solid ${item.color}">
        <div class="split-item-title">
          <span class="icon">${item.icon}</span>
          <span>${item.name}</span>
        </div>
        <div class="split-item-actions">
          <button class="split-item-btn detect" data-id="${item.id}" title="检测">🔍</button>
          <button class="split-item-btn reload" data-id="${item.id}" title="刷新">🔄</button>
          <button class="split-item-btn remove" data-id="${item.id}" title="移除">✕</button>
        </div>
      </div>
      <div class="split-item-content">
        <iframe
          name="${item.siteKey}-iframe"
          src="${item.url}"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          data-site="${item.siteKey}"
        ></iframe>
      </div>
    </div>
  `).join('');

  // 绑定按钮事件
  container.querySelectorAll('.split-item-btn.detect').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.target.dataset.id;
      detectSplit(id);
    });
  });

  container.querySelectorAll('.split-item-btn.reload').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.target.dataset.id;
      reloadSplit(id);
    });
  });

  container.querySelectorAll('.split-item-btn.remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.target.dataset.id;
      removeSplit(id);
    });
  });

  // 监听 iframe 加载
  container.querySelectorAll('.split-item').forEach(item => {
    const iframe = item.querySelector('iframe');
    const siteKey = item.dataset.site;

    item.classList.add('loading');

    // 当 iframe 加载完成后,移除 loading 状态
    iframe.addEventListener('load', () => {
      console.log('=== iframe 已加载:', siteKey);
      item.classList.remove('loading');
      // content script 会通过 all_frames: true 自动注入，无需手动注入
    });
  });
}

// 刷新分屏
function reloadSplit(id) {
  const item = document.querySelector(`.split-item[data-id="${id}"]`);
  if (item) {
    const iframe = item.querySelector('iframe');
    iframe.src = iframe.src;
  }
}

// 检测分屏
function detectSplit(id) {
  const item = document.querySelector(`.split-item[data-id="${id}"]`);
  if (!item) {
    alert('找不到分屏项');
    return;
  }

  const iframe = item.querySelector('iframe');
  const siteKey = item.dataset.site;

  console.log('=== 手动检测分屏:', siteKey, id);

  // 显示检测中状态
  const detectBtn = item.querySelector('.split-item-btn.detect');
  const originalText = detectBtn.textContent;
  detectBtn.textContent = '⏳';
  detectBtn.disabled = true;

  // 尝试向 iframe 发送消息触发检测
  try {
    iframe.contentWindow.postMessage({
      action: 'MANUAL_DETECT',
      siteKey: siteKey,
      timestamp: Date.now()
    }, '*');
    console.log('=== 已向 iframe 发送检测消息');
  } catch (e) {
    console.log('=== 无法向 iframe 发送消息:', e);
  }

  // 通知 background script 手动添加此网站
  chrome.runtime.sendMessage({
    action: 'manualAddTab',
    siteKey: siteKey,
    url: AI_SITES[siteKey].url
  }, (response) => {
    console.log('=== 手动添加标签响应:', response);

    // 恢复按钮状态
    setTimeout(() => {
      detectBtn.textContent = '✓';
      setTimeout(() => {
        detectBtn.textContent = originalText;
        detectBtn.disabled = false;
      }, 1000);
    }, 500);
  });
}

// 保存分屏配置
function saveSplits() {
  const config = splitItems.map(item => ({
    siteKey: item.siteKey,
    id: item.id
  }));
  localStorage.setItem('splitConfig', JSON.stringify(config));
}

// 加载分屏配置
function loadSplits() {
  try {
    const saved = localStorage.getItem('splitConfig');
    if (saved) {
      const config = JSON.parse(saved);
      splitItems = config.map(item => ({
        ...item,
        ...AI_SITES[item.siteKey]
      }));
      renderSplits();
    }
  } catch (e) {
    console.error('加载分屏配置失败:', e);
  }
}

// 全屏切换
function toggleFullscreen(id) {
  const item = document.querySelector(`.split-item[data-id="${id}"]`);
  if (item) {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      item.requestFullscreen();
    }
  }
}

// 监听来自 iframe 的消息
window.addEventListener('message', (event) => {
  console.log('=== 收到来自 iframe 的消息:', event.data);

  // 监听 iframe 页面加载完成的通知
  if (event.data && event.data.type === 'WINDOW_LOADED') {
    console.log('=== iframe 页面已加载:', event.data.data.instanceId);
    // 可以在这里做额外的处理
  }
});

// 监听来自 background 的消息（用于发送到 iframe）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'sendMessageToSplit') {
    console.log('=== 收送到分屏的消息:', request);

    const message = request.message;
    let results = {};

    // 向所有 iframe 发送消息（使用 SEARCH_MESSAGE 类型）
    splitItems.forEach(item => {
      const iframe = document.querySelector(`iframe[data-site="${item.siteKey}"]`);

      if (iframe) {
        try {
          iframe.contentWindow.postMessage({
            type: 'SEARCH_MESSAGE',
            data: {
              searchText: message,
              instanceId: item.siteKey,
              entrance: 'split_screen',
              jsSelect: getSelectorForSite(item.siteKey),
              retry: false
            }
          }, '*');

          results[item.siteKey] = true;
          console.log(`=== 已发送到 ${item.siteKey}`);
        } catch (e) {
          console.log(`=== 发送到 ${item.siteKey} 失败:`, e);
          results[item.siteKey] = false;
        }
      } else {
        results[item.siteKey] = false;
      }
    });

    sendResponse({ success: true, results });
  }
  return true;
});

// 获取 AI 网站的选择器
function getSelectorForSite(siteKey) {
  const selectors = {
    chatgpt: '#prompt-textarea, textarea[placeholder*="Send a message"], div[contenteditable="true"]',
    gemini: 'rich-textarea div[contenteditable="true"]',
    claude: 'div[contenteditable="true"], textarea',
    phind: 'textarea[name="q"], textarea[placeholder*="ask"]'
  };
  return selectors[siteKey] || '';
}

// 从分屏页面发送消息到所有 AI
function sendMessageToAll() {
  const input = document.getElementById('unifiedInput');
  const message = input.value.trim();

  if (!message) {
    alert('请输入消息');
    return;
  }

  console.log('=== 从分屏页面发送消息:', message);

  // 发送到所有 iframe（使用 SEARCH_MESSAGE 类型）
  splitItems.forEach(item => {
    const iframe = document.querySelector(`iframe[data-site="${item.siteKey}"]`);
    if (iframe) {
      try {
        // 使用与参考实现相同的消息格式
        iframe.contentWindow.postMessage({
          type: 'SEARCH_MESSAGE',
          data: {
            searchText: message,
            instanceId: item.siteKey,
            entrance: 'split_screen',
            jsSelect: getSelectorForSite(item.siteKey),
            retry: false
          }
        }, '*');
        console.log(`=== 已发送到 ${item.siteKey}`);
      } catch (e) {
        console.log(`=== 发送到 ${item.siteKey} 失败:`, e);
      }
    }
  });

  // 显示提示
  showNotification('消息已发送到所有 AI 网站');

  // 清空输入框
  input.value = '';
}

// 显示通知
function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'split-notification';
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('show');
  }, 10);

  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

