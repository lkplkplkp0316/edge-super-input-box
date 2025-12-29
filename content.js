// 内容脚本 - 在网页中运行，负责自动填充和发送消息
// 基于"批量问AI"的实现方式

let isInIframe = window !== window.top;

// 检测是否在 iframe 中
if (isInIframe) {
  console.log('=== Content Script 在 iframe 中运行 ===');
  console.log('=== 当前 URL:', window.location.href);
}

// AI 网站选择器配置
const AI_SELECTORS = {
  chatgpt: {
    hostnames: ['chatgpt.com', 'chat.openai.com'],
    selector: '#prompt-textarea, textarea[placeholder*="Send a message"], div[contenteditable="true"]'
  },
  gemini: {
    hostnames: ['gemini.google.com'],
    selector: 'rich-textarea div[contenteditable="true"]'
  },
  claude: {
    hostnames: ['claude.ai'],
    selector: 'div[contenteditable="true"], textarea'
  },
  phind: {
    hostnames: ['phind.com'],
    selector: 'textarea[name="q"], textarea[placeholder*="ask"]'
  }
};

// 检测当前网站
function detectSite() {
  const hostname = window.location.hostname.toLowerCase();

  for (const [site, config] of Object.entries(AI_SELECTORS)) {
    if (config.hostnames.some(h => hostname.includes(h))) {
      return site;
    }
  }
  return 'unknown';
}

// 通用的输入和发送函数
function inputAndSend(message, selector, retry = false) {
  return new Promise((resolve) => {
    try {
      const element = document.querySelector(selector);

      if (!element) {
        console.log('=== 未找到输入框，选择器:', selector);
        if (!retry) {
          // 重试一次
          setTimeout(() => {
            inputAndSend(message, selector, true).then(resolve);
          }, 1000);
        } else {
          resolve(false);
        }
        return;
      }

      console.log('=== 找到输入框:', element);

      // 聚焦元素
      element.click();
      element.focus();

      // 判断元素类型并输入
      if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
        // 使用原生 value setter
        try {
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            'value'
          ) || Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value'
          );
          nativeInputValueSetter.set.call(element, message);

          const inputEvent = new Event('input', { bubbles: true });
          element.dispatchEvent(inputEvent);
        } catch (e) {
          element.value = message;
          element.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else {
        // contenteditable div，使用 execCommand
        try {
          document.execCommand('insertText', false, message);
        } catch (e) {
          element.textContent = message;
          element.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      console.log('=== 文本已输入:', message);

      // 等待一下后发送（模拟回车）
      setTimeout(() => {
        const events = ['keydown', 'keypress', 'keyup'];
        events.forEach(eventType => {
          const enterEvent = new KeyboardEvent(eventType, {
            bubbles: true,
            cancelable: true,
            composed: true,
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            charCode: eventType === 'keypress' ? 13 : 0
          });
          element.dispatchEvent(enterEvent);
        });

        console.log('=== Enter 事件已触发');
        resolve(true);
      }, 100);

    } catch (error) {
      console.error('=== 输入发送失败:', error);
      resolve(false);
    }
  });
}

// 页面加载完成通知父窗口
window.addEventListener('load', () => {
  console.log('=== 页面已加载');

  // 通知父窗口页面已加载
  if (isInIframe) {
    window.parent.postMessage({
      type: 'WINDOW_LOADED',
      data: {
        instanceId: window.location.href
      }
    }, '*');
  }

  // 检测并添加标签
  const site = detectSite();
  if (site !== 'unknown' && isInIframe) {
    chrome.runtime.sendMessage({ action: 'addTab' }, (response) => {
      console.log('=== addTab 响应:', response);
    });
  }
});

// 监听来自父窗口的消息（关键实现）
window.addEventListener('message', (event) => {
  console.log('=== content.js 收到 postMessage:', event.data);

  if (!event.data || event.data.type !== 'SEARCH_MESSAGE') {
    return;
  }

  const data = event.data.data;
  const site = detectSite();

  console.log('=== 收到 SEARCH_MESSAGE, site:', site);
  console.log('=== 消息内容:', data.searchText);

  // 获取当前网站的选择器
  const siteConfig = AI_SELECTORS[site];
  if (!siteConfig) {
    console.log('=== 不支持的网站:', site);
    return;
  }

  // 输入并发送
  inputAndSend(data.searchText, siteConfig.selector, data.retry)
    .then((success) => {
      console.log('=== 发送结果:', success);

      // 追踪事件（可选）
      chrome.runtime.sendMessage({
        action: 'trackUTEvent',
        data: {
          eventId: '19999',
          pageName: 'super_input_box',
          eventType: 'dialog_start_result',
          args: {
            result: success ? 'success' : 'fail',
            query: data.searchText,
            name: site,
            entrance: data.entrance || 'split_screen'
          }
        }
      });
    });
});

// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('=== 收到来自 background 的消息:', request);

  if (request.action === 'injectMessage') {
    const site = detectSite();
    const siteConfig = AI_SELECTORS[site];

    if (siteConfig) {
      inputAndSend(request.message, siteConfig.selector)
        .then((success) => {
          sendResponse({ success });
        });
      return true; // 异步响应
    } else {
      sendResponse({ success: false, error: 'Unsupported site' });
    }
  }

  if (request.action === 'toggleFloatInput') {
    if (request.enabled) {
      showFloatWidget();
      createFloatButton();
    } else {
      hideFloatWidget();
      const btn = document.getElementById('super-input-float-btn');
      if (btn) btn.remove();
    }
    sendResponse({ success: true });
  }

  return true;
});

// ========== 悬浮输入框相关代码 ==========

let floatWidget = null;
let isFloatWidgetVisible = false;

function createFloatWidget() {
  if (floatWidget) return;

  const widget = document.createElement('div');
  widget.id = 'super-input-float-widget';
  widget.innerHTML = `
    <div class="sifw-header">
      <span class="sifw-title">超级输入框</span>
      <button class="sifw-minimize" title="最小化">−</button>
      <button class="sifw-close" title="关闭">✕</button>
    </div>
    <div class="sifw-body">
      <textarea class="sifw-input" placeholder="输入问题，发送到所有 AI..." rows="3"></textarea>
      <div class="sifw-footer">
        <span class="sifw-status">就绪</span>
        <button class="sifw-send">发送全部</button>
      </div>
    </div>
  `;

  const style = document.createElement('style');
  style.textContent = `
    #super-input-float-widget {
      position: fixed;
      top: 20px;
      right: 20px;
      width: 320px;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow: hidden;
      transition: transform 0.3s ease, opacity 0.3s ease;
    }
    #super-input-float-widget.sifw-hidden {
      transform: translateX(calc(100% + 40px));
      opacity: 0;
      pointer-events: none;
    }
    .sifw-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: move;
      user-select: none;
    }
    .sifw-title {
      font-size: 14px;
      font-weight: 600;
    }
    .sifw-minimize, .sifw-close {
      background: rgba(255, 255, 255, 0.2);
      border: none;
      color: white;
      width: 24px;
      height: 24px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 16px;
      margin-left: 8px;
      transition: background 0.2s;
    }
    .sifw-minimize:hover, .sifw-close:hover {
      background: rgba(255, 255, 255, 0.3);
    }
    .sifw-body {
      padding: 16px;
    }
    .sifw-input {
      width: 100%;
      padding: 12px;
      border: 2px solid #e9ecef;
      border-radius: 8px;
      font-size: 14px;
      font-family: inherit;
      resize: none;
      transition: border-color 0.2s;
    }
    .sifw-input:focus {
      outline: none;
      border-color: #667eea;
    }
    .sifw-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 12px;
    }
    .sifw-status {
      font-size: 12px;
      color: #999;
    }
    .sifw-send {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .sifw-send:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    }
    .sifw-send:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }
    #super-input-float-btn {
      position: fixed;
      bottom: 30px;
      right: 30px;
      width: 56px;
      height: 56px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 50%;
      box-shadow: 0 4px 20px rgba(102, 126, 234, 0.5);
      cursor: pointer;
      z-index: 999998;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      transition: transform 0.3s ease, box-shadow 0.3s ease;
    }
    #super-input-float-btn:hover {
      transform: scale(1.1);
      box-shadow: 0 6px 30px rgba(102, 126, 234, 0.6);
    }
    #super-input-float-btn.sifw-hidden {
      transform: scale(0);
      opacity: 0;
      pointer-events: none;
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(widget);

  widget.querySelector('.sifw-close').addEventListener('click', hideFloatWidget);
  widget.querySelector('.sifw-minimize').addEventListener('click', hideFloatWidget);
  widget.querySelector('.sifw-send').addEventListener('click', sendFromFloatWidget);
  widget.querySelector('.sifw-input').addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      sendFromFloatWidget();
    }
  });

  makeDraggable(widget);
  floatWidget = widget;
}

function createFloatButton() {
  let btn = document.getElementById('super-input-float-btn');
  if (btn) return;

  btn = document.createElement('div');
  btn.id = 'super-input-float-btn';
  btn.innerHTML = '✍️';
  btn.title = '超级输入框';
  btn.addEventListener('click', showFloatWidget);
  document.body.appendChild(btn);
}

function makeDraggable(element) {
  const header = element.querySelector('.sifw-header');
  let isDragging = false;
  let startX, startY, initialX, initialY;

  header.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = element.getBoundingClientRect();
    initialX = rect.left;
    initialY = rect.top;
    element.style.transition = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    element.style.left = `${initialX + dx}px`;
    element.style.top = `${initialY + dy}px`;
    element.style.right = 'auto';
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
    element.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
  });
}

function showFloatWidget() {
  if (!floatWidget) createFloatWidget();
  floatWidget.classList.remove('sifw-hidden');
  const btn = document.getElementById('super-input-float-btn');
  if (btn) btn.classList.add('sifw-hidden');
  isFloatWidgetVisible = true;
}

function hideFloatWidget() {
  if (floatWidget) floatWidget.classList.add('sifw-hidden');
  const btn = document.getElementById('super-input-float-btn');
  if (btn) btn.classList.remove('sifw-hidden');
  isFloatWidgetVisible = false;
}

function sendFromFloatWidget() {
  const input = floatWidget.querySelector('.sifw-input');
  const sendBtn = floatWidget.querySelector('.sifw-send');
  const status = floatWidget.querySelector('.sifw-status');
  const message = input.value.trim();

  if (!message) {
    status.textContent = '请输入消息';
    status.style.color = '#ef4444';
    setTimeout(() => {
      status.textContent = '就绪';
      status.style.color = '#999';
    }, 2000);
    return;
  }

  sendBtn.disabled = true;
  sendBtn.textContent = '发送中...';
  status.textContent = '发送中...';
  status.style.color = '#667eea';

  const site = detectSite();
  const siteConfig = AI_SELECTORS[site];

  if (siteConfig) {
    inputAndSend(message, siteConfig.selector).then((localSuccess) => {
      chrome.runtime.sendMessage({
        action: 'sendMessageToOthers',
        message: message,
        excludeTab: true
      }, (response) => {
        sendBtn.disabled = false;
        sendBtn.textContent = '发送全部';

        if (localSuccess) {
          status.textContent = '发送成功！';
          status.style.color = '#10b981';
          input.value = '';
          setTimeout(() => {
            status.textContent = '就绪';
            status.style.color = '#999';
          }, 2000);
        } else {
          status.textContent = '发送失败';
          status.style.color = '#ef4444';
        }
      });
    });
  }
}
