// ===== 配置 =====
const BACKEND_API = 'https://283f8e38.r48.cpolar.top/api/correct';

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
let lastBotMessage = '';

// 输入框自适应高度
input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
});

// ===== 图片上传 =====
uploadBtn.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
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
            const transcript = event.results[0][0].transcript;
            input.value = transcript;
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 100) + 'px';
        };

        recognition.onerror = (event) => {
            console.error('语音识别错误:', event.error);
            alert('语音识别失败，请确保在微信中允许了麦克风权限，或使用 Chrome 浏览器。');
        };

        recognition.onend = () => {
            isRecording = false;
            voiceBtn.classList.remove('recording');
        };

        recognition.start();
    } else {
        alert('当前浏览器不支持语音输入，请使用 Chrome 或 Edge 浏览器。');
    }
});

function stopRecording() {
    if (recognition) recognition.stop();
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

    // 1. 显示用户消息
    let userDisplayText = text || "[图片]";
    addMessage(userDisplayText, 'user');
    
    // 🚨 修复：如果有图片，将其正确显示在气泡中（防止因显示异常导致红叉）
    if (uploadedImageBase64) {
        const imgMsg = document.createElement('div');
        imgMsg.className = 'message user';
        const img = document.createElement('img');
        img.src = uploadedImageBase64;
        img.style.maxWidth = '200px';
        img.style.borderRadius = '8px';
        img.alt = "上传的图片"; // 防止破图红叉
        imgMsg.appendChild(img);
        chatArea.appendChild(imgMsg);
        scrollToBottom();
    }

    // 2. 清空输入框
    input.value = '';
    input.style.height = 'auto';
    const currentImage = uploadedImageBase64; 
    uploadedImageBase64 = null;
    previewArea.style.display = 'none';
    previewImg.src = '';
    
    // 3. 显示加载动画
    btn.disabled = true;
    const loadingMsg = addLoadingMessage();

    // 4. 请求后端
    try {
        let contentToSend = text;
        // 🚨 注意：这里只是把“图片”转换成了文字提示发给后端。
        // 若要真正上传图片，后端需要接收 base64 数据，而不是文字提示。
        // 如果后端目前只接收文字，这种做法是安全的。
        if (currentImage) {
            contentToSend += "\n[用户上传了一张图片，请根据图片内容解答]";
        }

        const res = await fetch(BACKEND_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            // 🚨 把图片 Base64 一起发给后端
            body: JSON.stringify({ 
                content: text, 
                image: currentImage // currentImage 就是你之前暂存的 Base64 图片
            }) 
        });

        if (!res.ok) throw new Error('网络请求失败');
        
        const data = await res.json();
        let answer = data.feedback || "抱歉，王老师没有听清你的问题。";
        
        // 5. 显示回复
        loadingMsg.remove();
        addMessage(answer, 'bot');
        
        // 6. 显示朗读按钮
        ttsBar.style.display = 'flex';
        ttsStatus.textContent = '点击朗读按钮听取回复';
        lastBotMessage = answer;

    } catch (err) {
        loadingMsg.remove();
        addMessage('哎呀，系统开小差了，请稍后重试~', 'bot');
        console.error(err);
    } finally {
        btn.disabled = false;
    }
}

// ===== 消息渲染 =====
function addMessage(text, type) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type}`;
    
    if (type === 'bot') {
        // 支持 Markdown 渲染
        if (window.marked) {
            msgDiv.innerHTML = marked.parse(text);
            
            // 🚨 修复：渲染完 Markdown 后，必须手动调用 KaTeX 来渲染公式
            if (window.renderMathInElement) {
                renderMathInElement(msgDiv, {
                    delimiters: [
                        {left: '$$', right: '$$', display: true},
                        {left: '$', right: '$', display: false},
                        {left: '\\(', right: '\\)', display: false},
                        {left: '\\[', right: '\\]', display: true}
                    ],
                    throwOnError: false
                });
            }
        } else {
            msgDiv.textContent = text;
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

    // 🚨 修复：先停止当前正在朗读的内容，防止冲突
    speechSynthesis.cancel();

    // 洗掉 Markdown 符号和公式
    const cleanText = lastBotMessage
        .replace(/\$\$[\s\S]*?\$\$/g, '') 
        .replace(/\$[\s\S]*?\$/g, '')    
        .replace(/[#*>`~]/g, '')
        .replace(/\n/g, '，')
        .trim();

    if (!cleanText) {
        ttsStatus.textContent = '没有可朗读的文字内容';
        return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.0;

    // 🚨 修复：尝试在用户点击时立即触发播放，部分浏览器要求用户手势
    utterance.onstart = () => {
        ttsPlayBtn.classList.add('playing');
        ttsStatus.textContent = '正在朗读...';
    };

    utterance.onend = () => {
        ttsPlayBtn.classList.remove('playing');
        ttsStatus.textContent = '朗读完成';
    };

    // 错误监听
    utterance.onerror = (e) => {
        console.error('TTS 错误:', e);
        ttsStatus.textContent = '朗读出错，请尝试点击页面其他区域后重试';
        ttsPlayBtn.classList.remove('playing');
    };

    speechSynthesis.speak(utterance);
});

ttsStopBtn.addEventListener('click', () => {
    if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
    }
    ttsPlayBtn.classList.remove('playing');
    ttsStatus.textContent = '已停止朗读';
});