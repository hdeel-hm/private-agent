const modelsMap = {
  openrouter: [
    { id: 'openrouter/free', name: '⚡ التوجيه الذكي التلقائي (أقوى مجاني متاح)' },
    { id: 'meta-llama/llama-3.3-70b-instruct:free', name: '🧠 Llama 3.3 70B (تفكير ومعمارية مجاني)' },
    { id: 'deepseek/deepseek-r1-0528:free', name: '🔍 DeepSeek R1 (تحليل منطقي عميق مجاني)' }
  ],
  github: [
    { id: 'gpt-4o-mini', name: 'GPT-4o-mini (سريع ودقيق)' },
    { id: 'Meta-Llama-3.1-70B-Instruct', name: 'Llama 3.1 70B (تحليل عميق)' }
  ]
};

  openrouter: [
    { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: 'Qwen 2.5 Coder 32B (برمجة مجاني)' },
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

async function callLLM(promptText, key) {
  const provider = document.getElementById('provider').value;
  const model = document.getElementById('modelName').value;
  const base = provider === 'github'
    ? 'https://inference.ai.' + 'azure.com'
    : 'https://openrouter.ai' + '/api/v1';
  

  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
      'HTTP-Referer': window.location.href
    },
    body: JSON.stringify({
      model: model,
      temperature: 0.0,
      messages: [{ role: 'user', content: promptText }]
    })
  });
  const data = await res.json();
  if(data.error) throw new Error(data.error.message || JSON.stringify(data.error));
  return data.choices[0].message.content;
}
async function fetchRepoContext() {
  const repo = document.getElementById('repoPath').value.trim();
  const key = document.getElementById('apiKey').value.trim();
  const status = document.getElementById('repoStatus');
  if(!repo) return;
  status.textContent = 'جاري سحب البنية...';
  try {
    const headers = key.startsWith('gh') ? { 'Authorization': `Bearer ${key}` } : {};
    const apiBase = 'https://' + 'https://github.com';
    const res = await fetch(apiBase + repo + '/contents/', { headers });
    const data = await res.json();
    if(!Array.isArray(data)) throw new Error(data.message || 'تعذر الوصول');
    repoContext = data.map(f => `- ${f.name} (${f.type}, ${f.size} bytes)`).join('\n');
    status.textContent = `✅ تم ربط المستودع (${data.length} ملفات)`;
  } catch (e) {
    status.style.color = '#f87171';
    status.textContent = '❌ خطأ: ' + e.message;
  }
}

function wrapXML(tag, content, nonce) {
  return `<${tag} nonce="${nonce}">\n${content}\n</${tag}>`;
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
  a.download = `HM_Agent_${Date.now()}.md`;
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
  const nonce = Math.random().toString(36).substring(2, 10);
  const rules = document.getElementById('customRules').value;
  const sysBlock = wrapXML('system_constitution', rules, nonce);
  const repoBlock = repoContext ? wrapXML('verified_repo_structure', repoContext, nonce) + '\n' : '';
  const taskBlock = wrapXML('untrusted_user_task', task, nonce);

  const botBox = appendMsg('⏳ المرحلة 1/3: جاري التفكير المعماري وتفكيك المهمة...', 'bot', `AGENT LOOP • ${currentMode}`);

  try {
    // المرحلة 1: التخطيط الحتمي (Planner)
    const planPrompt = `${sysBlock}\n${repoBlock}${taskBlock}\nالمطلوب الآن كـ (Lead Architect): اكتب خطة تنفيذ منطقية من 3 خطوات صارمة فقط لحل الطلب بدون كتابة الكود النهائي بعد.`;
    const plan = await callLLM(planPrompt, key);

    // المرحلة 2: التنفيذ الدقيق (Executor)
    botBox.innerHTML = `<span class="badge">AGENT LOOP • ${currentMode}</span>⚙️ المرحلة 2/3: تم وضع الخطة، جاري التنفيذ الدقيق...`;
    const execPrompt = `${sysBlock}\n${repoBlock}${taskBlock}\n${wrapXML('architect_plan', plan, nonce)}\nالمطلوب الآن كـ (Senior Engineer): نفذ الخطة بدقة احترافية وصفر حشو (Zero-Bloat).`;
    const draft = await callLLM(execPrompt, key);

    // المرحلة 3: التدقيق وكشف الأخطاء (Critic / Auditor)
    botBox.innerHTML = `<span class="badge">AGENT LOOP • ${currentMode}</span>🔍 المرحلة 3/3: جاري التدقيق الذاتي ومنع الهلوسة...`;
    const auditPrompt = `${sysBlock}\n${taskBlock}\n${wrapXML('draft_output', draft, nonce)}\nالمطلوب كـ (Strict Auditor): راجع المسودة أعلاه، أصلح أي خطأ منطقي أو برمجي بصمت، وقدّم النسخة النهائية النظيفة والجاهزة مباشرة مع قسم قصير في النهاية بعنوان [تقرير التحقق الذاتي].`;
    lastBotOutput = await callLLM(auditPrompt, key);

    botBox.innerHTML = `<span class="badge">✅ VERIFIED 3-STAGE OUTPUT • ${currentMode}</span>` + lastBotOutput;
  } catch (err) {
    botBox.innerHTML = `<span class="badge" style="color:#f87171">❌ ERROR • ZERO SILENT FAILURE</span>` + err.message;
  }
}
