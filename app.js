let currentMode = 'ARCHITECT';
let repoContext = '';
let lastBotOutput = '';

const modelsMap = {
  github: [
    { id: 'gpt-4o-mini', name: 'GPT-4o-mini (سريع ودقيق)' },
    { id: 'Meta-Llama-3.1-70B-Instruct', name: 'Llama 3.1 70B (تحليل عميق)' }
  ],
  openrouter: [
    { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: 'Qwen 2.5 Coder 32B (مجاني)' },
    { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1 (تفكير منطقي مجاني)' }
  ]
};

function togglePanel(id) {
  const el = document.getElementById(id);
  const isOpen = el.classList.contains('open');
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('open'));
  if(!isOpen) el.classList.add('open');
}

function updateModels() {
  const prov = document.getElementById('provider').value;
  const sel = document.getElementById('modelName');
  sel.innerHTML = modelsMap[prov].map(m => `<option value="${m.id}">${m.name}</option>`).join('');
}

function setMode(btn, mode) {
  document.querySelectorAll('.chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentMode = mode;
}

function saveConfig() {
  localStorage.setItem('hm_prov', document.getElementById('provider').value);
  localStorage.setItem('hm_model', document.getElementById('modelName').value);
  localStorage.setItem('hm_key', document.getElementById('apiKey').value.trim());
  localStorage.setItem('hm_rules', document.getElementById('customRules').value);
}

window.onload = () => {
  if(localStorage.getItem('hm_prov')) document.getElementById('provider').value = localStorage.getItem('hm_prov');
  updateModels();
  if(localStorage.getItem('hm_model')) document.getElementById('modelName').value = localStorage.getItem('hm_model');
  if(localStorage.getItem('hm_key')) document.getElementById('apiKey').value = localStorage.getItem('hm_key');
  if(localStorage.getItem('hm_rules')) document.getElementById('customRules').value = localStorage.getItem('hm_rules');
};
async function fetchRepoContext() {
  const repo = document.getElementById('repoPath').value.trim();
  const key = document.getElementById('apiKey').value.trim();
  const status = document.getElementById('repoStatus');
  if(!repo) return;
  status.textContent = 'جاري سحب البنية...';
  try {
    const headers = key.startsWith('gh') ? { 'Authorization': `Bearer ${key}` } : {};
    const res = await fetch(`https://github.com{repo}/contents/`, { headers });
    const data = await res.json();
    if(!Array.isArray(data)) throw new Error(data.message || 'تعذر الوصول');
    repoContext = data.map(f => `- ${f.name} (${f.type}, ${f.size} bytes)`).join('\n');
    status.textContent = `✅ تم ربط المستودع (${data.length} ملفات)`;
  } catch (e) {
    status.style.color = '#f87171';
    status.textContent = '❌ خطأ: ' + e.message;
  }
}

function buildDeterministicPrompt(task) {
  const nonce = Math.random().toString(36).substring(2, 10);
  const rules = document.getElementById('customRules').value;
  const modeMap = {
    'ARCHITECT': 'صمم معمارية النظام وقسم المهام لوحدات مستقلة بقيود صارمة.',
    'CODER': 'اكتب كوداً نظيفاً بأقل اعتماديات (Zero-Bloat) وجاهزاً للتشغيل.',
    'AUDITOR': 'افحص المنطق أو الكود بصرامة واكشف الثغرات بدون مجاملة.',
    'EMAIL': 'لخّص المراسلة في: [الخلاصة]، [المطلوب تنفيذه]، [مسودة رد].'
  };

  let prompt = `<system_constitution nonce="${nonce}">\n${rules}\nالوضع: ${currentMode} -> ${modeMap[currentMode]}\nالبنية الإلزامية:\n1. [التحليل المنطقي]\n2. [المخرج النهائي]\n3. [التحقق]\n</system_constitution>\n`;
  if(repoContext) prompt += `<verified_repo_structure nonce="${nonce}">\n${repoContext}\n</verified_repo_structure>\n`;
  prompt += `<untrusted_user_input nonce="${nonce}">\n${task}\n</untrusted_user_input>`;
  return prompt;
}

function appendMsg(text, cls, badge) {
  const div = document.createElement('div');
  div.className = 'msg ' + cls;
  if(badge) div.innerHTML = `<span class="badge">${badge}</span>`;
  div.appendChild(document.createTextNode(text));
  const chat = document.getElementById('chat');
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function exportLastOutput() {
  if(!lastBotOutput) { alert('لا يوجد رد لحفظه.'); return; }
  const blob = new Blob([lastBotOutput], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `HM_Output_${Date.now()}.md`;
  a.click();
}

async function sendTask() {
  const input = document.getElementById('userInput');
  const task = input.value.trim();
  const key = document.getElementById('apiKey').value.trim();
  if(!task) return;
  if(!key) { alert('افتح الإعدادات وضع المفتاح أولاً.'); togglePanel('settingsPanel'); return; }

  appendMsg(task, 'user');
  input.value = '';
  const loadingMsg = appendMsg('جاري التفكير الحتمي...', 'bot', `MODE: ${currentMode} • TEMP: 0.0`);

  const provider = document.getElementById('provider').value;
  const model = document.getElementById('modelName').value;
  const base = provider === 'github'
    ? 'https://azure.com'
    : 'https://openrouter.ai';
  const url = base + '/chat/completions';
  

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'HTTP-Referer': window.location.href
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.0,
        messages: [{ role: 'user', content: buildDeterministicPrompt(task) }]
      })
    });
    const data = await res.json();
    if(data.error) throw new Error(data.error.message || JSON.stringify(data.error));
    lastBotOutput = data.choices[0].message.content;
    loadingMsg.innerHTML = `<span class="badge">MODE: ${currentMode} • VERIFIED</span>` + lastBotOutput;
  } catch (err) {
    loadingMsg.innerHTML = `<span class="badge" style="color:#f87171">ERROR • ZERO SILENT FAILURE</span>` + err.message;
  }
}
