// ===== 配置 =====
const API_URL = 'https://cloud.fastgpt.cn/api/v1/chat/completions';
const API_KEY = 'fastgpt-hwKROsFJLIh6WaHLAZGnaUAOuBT2xuB36pyTxHnHPNvhMaZ7mxz8';
const APP_ID = '6af1981b62222ce8668d90af';

// ===== DOM 元素 =====
const chatArea = document.getElementById('chatArea');
const input = document.getElementById('questionInput');
const btn = document.getElementById('submitBtn');
const uploadBtn = document.getElementById('uploadBtn');
const imageInput = document.getElementById('imageInput');
const previewArea = document.getElementById('previewArea');
const previewImg = document.getElementById('previewImg');
const removeImg = document.getElementById('removeImg');
const voiceBtn = document.getElementById('voiceBtn');
const ttsBar = document.getElementById('ttsBar');
const ttsPlayBtn = document.getElementById('ttsPlayBtn');
const ttsStopBtn = document.getElementById('ttsStopBtn');
const ttsStatus = document.getElementById('ttsStatus');

// ===== 状态 =====
let uploadedImageBase64 = null;
let isRecording = false;
let recognition = null;
let currentTTS = null;
let lastBotMessage = '';

// ===== 自动调整输入框高度 =====
input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
});

// ===== 图片上传 =====
uploadBtn.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', (e) => {
    const file = e.target.files;
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
        uploadedImageBase64 = ev.target.result;
        previewImg.src = uploadedImageBase64;
        previewArea.style.display = 'block';
    };
    reader.readAsDataURL(file);
    imageInput.value = '';
});

removeImg.addEventListener('click', () => {
    uploadedImageBase64 = null;
    previewArea.style.display = 'none';
    previewImg.src = '';
});

// ===== 语音输入 =====
voiceBtn.addEventListener('click', () => {
    if (isRecording) {
        stopRecording();
        return;
    }

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.lang = 'zh-CN';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            isRecording = true;
            voiceBtn.classList.add('recording');
        };

        recognition.onresult = (event) => {
            const transcript = event.results.transcript;
            input.value = transcript;
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 100) + 'px';
        };

        recognition.onerror = (event) => {
            console.error('语音识别错误:', event.error);
            addMessage('抱歉，语音识别失败了，请重试或手动输入。', 'bot');
        };

        recognition.onend = () => {
            isRecording = false;
            voiceBtn.classList.remove('recording');
        };

        recognition.start();
    } else {
        addMessage('当前浏览器不支持语音输入，请使用 Chrome 或 Edge 浏览器，或手动输入文字。', 'bot');
    }
});

function stopRecording() {
    if (recognition) {
        recognition.stop();
    }
    isRecording = false;
    voiceBtn.classList.remove('recording');
}

// ===== 发送消息 =====
btn.addEventListener('click', sendMessage);

input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

async function sendMessage() {
    const text = input.value.trim();

    if (!text && !uploadedImageBase64) {
        alert('请输入内容或上传图片');
        return;
    }

    let content;
    if (text && uploadedImageBase64) {
        content = [
            { type: 'text', text: text },
            { type: 'image_url', image_url: { url: uploadedImageBase64 } }
        ];
    } else if (uploadedImageBase64) {
        content = [
            { type: 'image_url', image_url: { url: uploadedImageBase64 } }
        ];
    } else {
        content = text;
    }

    const userText = text || '📷 [图片]';
    addMessage(userText, 'user');
    if (uploadedImageBase64) {
        const imgMsg = document.createElement('div');
        imgMsg.className = 'message user';
        const img = document.createElement('img');
        img.src = uploadedImageBase64;
        img.style.maxWidth = '200px';
        img.style.borderRadius = '8px';
        imgMsg.appendChild(img);
        chatArea.appendChild(imgMsg);
        scrollToBottom();
    }

    const loadingMsg = addLoadingMessage();
    btn.disabled = true;

    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + API_KEY
            },
            body: JSON.stringify({
                appId: APP_ID,
                chatId: 'hw-' + Date.now(),
                stream: false,
                detail: false,
                messages: [{ role: 'user', content: content }]
            })
        });

        if (!res.ok) {
            throw new Error('请求失败：' + res.status + ' ' + res.statusText);
        }

        const data = await res.json();
        const answer = data.choices?.?.message?.content || '抱歉，没有获取到回复内容。';

        loadingMsg.remove();
        addMessage(answer, 'bot');

    } catch (err) {
        loadingMsg.remove();
        addMessage('出错了：' + err.message + '。请检查网络后重试。', 'bot');
    } finally {
        btn.disabled = false;
        input.value = '';
        input.style.height = 'auto';
        uploadedImageBase64 = null;
        previewArea.style.display = 'none';
        previewImg.src = '';
    }
}

// ===== 消息渲染 =====
function addMessage(text, type) {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message ' + type;

    if (type === 'bot') {
        lastBotMessage = text;
        ttsBar.style.display = 'flex';
        ttsStatus.textContent = '点击朗读按钮听取回复';
        ttsPlayBtn.classList.remove('playing');

        const html = marked.parse(text);
        msgDiv.innerHTML = html;
        if (window.renderMathInElement) {
            renderMathInElement(msgDiv, {
                throwOnError: false,
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false }
                ]
            });
        }
    } else {
        msgDiv.textContent = text;
    }

    chatArea.appendChild(msgDiv);
    scrollToBottom();
    return msgDiv;
}

function addLoadingMessage() {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message bot';
    msgDiv.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    chatArea.appendChild(msgDiv);
    scrollToBottom();
    return msgDiv;
}

function scrollToBottom() {
    chatArea.scrollTop = chatArea.scrollHeight;
}

// ===== 文本朗读 =====
ttsPlayBtn.addEventListener('click', () => {
    if (!lastBotMessage) return;

    if (currentTTS && speechSynthesis.speaking) {
        speechSynthesis.cancel();
        ttsPlayBtn.classList.remove('playing');
        ttsStatus.textContent = '已停止朗读';
        currentTTS = null;
        return;
    }

    const cleanText = lastBotMessage
        .replace(/\$\$[\s\S]*?\$\$/g, '')
        .replace(/\$[\s\S]*?\$/g, '')
        .replace(/[#*`>_~\[\]()]/g, '')
        .replace(/\n+/g, '。')
        .trim();

    if (!cleanText) {
        ttsStatus.textContent = '没有可朗读的文字内容';
        return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = speechSynthesis.getVoices();
    const zhVoice = voices.find(v => v.lang.includes('zh'));
    if (zhVoice) {
        utterance.voice = zhVoice;
    }

    utterance.onstart = () => {
        ttsPlayBtn.classList.add('playing');
        ttsStatus.textContent = '正在朗读...';
    };

    utterance.onend = () => {
        ttsPlayBtn.classList.remove('playing');
        ttsStatus.textContent = '朗读完成';
        currentTTS = null;
    };

    utterance.onerror = () => {
        ttsPlayBtn.classList.remove('playing');
        ttsStatus.textContent = '朗读出错，请重试';
        currentTTS = null;
    };

    currentTTS = utterance;
    speechSynthesis.speak(utterance);
});

ttsStopBtn.addEventListener('click', () => {
    if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
    }
    ttsPlayBtn.classList.remove('playing');
    ttsStatus.textContent = '已停止朗读';
    currentTTS = null;
});

window.addEventListener('beforeunload', () => {
    if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
    }
});
