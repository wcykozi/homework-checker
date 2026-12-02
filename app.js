const API_URL = 'http://localhost:8000/api/correct';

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
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: text })
        });

        if (!res.ok) throw new Error('请求失败：' + res.status);

        const data = await res.json();
        resultContent.textContent = data.result || '批改完成，但未返回内容';
        resultArea.style.display = 'block';
    } catch (err) {
        resultContent.textContent = '出错了：' + err.message + '\n\n请确认后端服务已启动（localhost:8000）';
        resultArea.style.display = 'block';
    } finally {
        btn.disabled = false;
        loading.style.display = 'none';
    }
});