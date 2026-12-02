const API_URL = 'https://cloud.fastgpt.cn/api/v1/chat/completions';
const API_KEY = 'fastgpt-hwKROsFJLIh6WaHLAZGnaUAOuBT2xuB36pyTxHnHPNvhMaZ7mxz8';
const input = document.getElementById('questionInput');
const btn = document.getElementById('submitBtn');
const loading = document.getElementById('loading');
const resultArea = document.getElementById('resultArea');
const resultContent = document.getElementById('resultContent');

btn.addEventListener('click', async () => {
    const text = input.value.trim();
    if (!text) {
        alert('请先输入作业内容');
        return;
    }

    btn.disabled = true;
    loading.style.display = 'block';
    resultArea.style.display = 'none';

    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer fastgpt-hwKROsFJLIh6WaHLAZGnaUAOuBT2xuB36pyTxHnHPNvhMaZ7mxz8' },
            body: JSON.stringify({ chatId: 'hw-' + Date.now(), stream: false, detail: false, messages: [{ role: 'user', content: text }] })
        });

        if (!res.ok) throw new Error('请求失败：' + res.status);

        const data = await res.json();
        resultContent.textContent = data.choices?.?.message?.content || '批改完成，但未返回内容';
        resultArea.style.display = 'block';
    } catch (err) {
        resultContent.textContent = '出错了：' + err.message;
        resultArea.style.display = 'block';
    } finally {
        btn.disabled = false;
        loading.style.display = 'none';
    }
});
