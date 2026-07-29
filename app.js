/* ============================================================
 * Carolin 个人效率工作台 - 核心应用逻辑
 * ============================================================ */

/* ===== 数据存储层 ===== */
const Store = {
    _prefix: 'carolin_',
    get(key, def) {
        try {
            const v = localStorage.getItem(this._prefix + key);
            return v ? JSON.parse(v) : def;
        } catch { return def; }
    },
    set(key, val) {
        localStorage.setItem(this._prefix + key, JSON.stringify(val));
    }
};

/* ===== 工具函数 ===== */
const Util = {
    today() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    },
    formatDate(d) {
        if (!d) return '';
        const dt = new Date(d);
        return `${dt.getMonth()+1}月${dt.getDate()}日`;
    },
    formatTime() {
        const d = new Date();
        return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    },
    now() {
        return new Date().toISOString();
    },
    uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    },
    money(n) {
        return '¥' + Number(n || 0).toFixed(2);
    },
    escape(s) {
        if (!s) return '';
        return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    },
    daysBetween(d1, d2) {
        return Math.round((new Date(d2) - new Date(d1)) / 86400000);
    }
};

/* ===== UI 工具 ===== */
const UI = {
    toast(msg) {
        const t = document.getElementById('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
    },
    openModal(html) {
        document.getElementById('modalContent').innerHTML = html;
        document.getElementById('modalOverlay').classList.add('show');
    },
    closeModal() {
        document.getElementById('modalOverlay').classList.remove('show');
    },
    switchSection(name) {
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.querySelectorAll('.sidebar-nav .nav-item').forEach(n => n.classList.remove('active'));
        document.querySelectorAll('.mobile-nav-item').forEach(n => n.classList.remove('active'));
        document.getElementById('section-' + name).classList.add('active');
        const sideBtn = document.querySelector(`.sidebar-nav .nav-item[data-section="${name}"]`);
        const mobileBtn = document.querySelector(`.mobile-nav-item[data-section="${name}"]`);
        if (sideBtn) sideBtn.classList.add('active');
        if (mobileBtn) mobileBtn.classList.add('active');
        // 渲染对应板块
        if (name === 'dashboard') Dashboard.render();
        if (name === 'todo') Todo.render();
        if (name === 'study') Study.render();
        if (name === 'math') MathLib.render();
        if (name === 'finance') Finance.render();
        if (name === 'weight') Weight.render();
    }
};

/* ============================================================
 * 板块一：日常待办
 * ============================================================ */
const Todo = {
    filter: 'all',
    init() {
        // 初始化日期
        document.getElementById('todoDate').value = Util.today();
        // 过滤按钮
        document.querySelectorAll('.todo-filter').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.todo-filter').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filter = btn.dataset.filter;
                this.render();
            });
        });
    },
    add() {
        const text = document.getElementById('todoInput').value.trim();
        if (!text) return UI.toast('请输入待办内容');
        const priority = document.getElementById('todoPriority').value;
        const date = document.getElementById('todoDate').value || Util.today();
        const todos = Store.get('todos', []);
        todos.unshift({
            id: Util.uid(), text, priority, date,
            done: false, createdAt: Util.now()
        });
        Store.set('todos', todos);
        document.getElementById('todoInput').value = '';
        this.render();
        Dashboard.render();
        UI.toast('任务已添加');
    },
    toggle(id) {
        const todos = Store.get('todos', []);
        const t = todos.find(x => x.id === id);
        if (t) {
            t.done = !t.done;
            Store.set('todos', todos);
            this.render();
            Dashboard.render();
        }
    },
    del(id) {
        let todos = Store.get('todos', []);
        todos = todos.filter(x => x.id !== id);
        Store.set('todos', todos);
        this.render();
        Dashboard.render();
    },
    render() {
        const todos = Store.get('todos', []);
        const today = Util.today();
        let filtered = todos;
        if (this.filter === 'today') filtered = todos.filter(t => t.date === today);
        if (this.filter === 'pending') filtered = todos.filter(t => !t.done);
        if (this.filter === 'done') filtered = todos.filter(t => t.done);

        // 统计
        const todayTodos = todos.filter(t => t.date === today);
        const doneCount = todayTodos.filter(t => t.done).length;
        const total = todayTodos.length;
        const pct = total > 0 ? (doneCount / total * 100) : 0;
        document.getElementById('todoStats').innerHTML = `
            <div class="stat-item"><div class="stat-value" style="color:var(--accent-cyan)">${total}</div><div class="stat-label">今日任务</div></div>
            <div class="stat-item"><div class="stat-value" style="color:var(--accent-green)">${doneCount}</div><div class="stat-label">已完成</div></div>
            <div class="stat-item"><div class="stat-value" style="color:var(--accent-orange)">${total - doneCount}</div><div class="stat-label">待完成</div></div>
        `;
        document.getElementById('todoProgress').style.width = pct + '%';

        // 列表
        const list = document.getElementById('todoList');
        if (filtered.length === 0) {
            list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📝</div><div class="empty-state-text">暂无待办事项</div></div>`;
            return;
        }
        const priMap = { high: ['tag-red','高'], medium: ['tag-orange','中'], low: ['tag-blue','低'] };
        list.innerHTML = filtered.map(t => `
            <div class="todo-item ${t.done?'done':''}">
                <div class="todo-checkbox ${t.done?'checked':''}" onclick="Todo.toggle('${t.id}')">${t.done?'✓':''}</div>
                <div class="todo-text">${Util.escape(t.text)}</div>
                <div class="todo-meta">
                    <span class="tag ${priMap[t.priority][0]}">${priMap[t.priority][1]}</span>
                    <span style="font-size:11px;color:var(--text-muted)">${Util.formatDate(t.date)}</span>
                    <button class="todo-delete" onclick="Todo.del('${t.id}')">✕</button>
                </div>
            </div>
        `).join('');
    }
};

/* ============================================================
 * 板块二：学习提醒
 * ============================================================ */
const Study = {
    subjects: {
        english: { name: '英语学习', color: 'blue' },
        math: { name: '高等数学', color: 'cyan' },
        linear: { name: '线性代数', color: 'purple' }
    },
    init() {},
    toggleRemind(subject, on) {
        const cfg = Store.get('study_cfg', {});
        if (!cfg[subject]) cfg[subject] = {};
        cfg[subject].remind = on;
        Store.set('study_cfg', cfg);
        if (on) UI.toast(`${this.subjects[subject].name} 提醒已开启`);
    },
    setTime(subject, time) {
        const cfg = Store.get('study_cfg', {});
        if (!cfg[subject]) cfg[subject] = {};
        cfg[subject].time = time;
        cfg[subject].remind = true;
        Store.set('study_cfg', cfg);
        UI.toast(`提醒时间已设为 ${time}`);
    },
    addTask(subject) {
        UI.openModal(`
            <div class="modal-title">添加学习项 - ${this.subjects[subject].name}</div>
            <div class="form-group">
                <label class="form-label">学习内容</label>
                <input class="input" id="newStudyTask" placeholder="如：背50个单词 / 完成习题3.2" autofocus>
            </div>
            <div class="form-group">
                <label class="form-label">计划时长（分钟）</label>
                <input class="input" id="newStudyDuration" type="number" min="0" step="5" value="30" placeholder="30">
            </div>
            <div class="modal-footer">
                <button class="btn btn-ghost" onclick="UI.closeModal()">取消</button>
                <button class="btn btn-primary" onclick="Study.confirmAdd('${subject}')">添加</button>
            </div>
        `);
        document.getElementById('newStudyTask').addEventListener('keydown', e => {
            if (e.key === 'Enter') this.confirmAdd(subject);
        });
    },
    confirmAdd(subject) {
        const text = document.getElementById('newStudyTask').value.trim();
        if (!text) return;
        const duration = parseInt(document.getElementById('newStudyDuration').value) || 0;
        const date = Util.today();
        const key = 'study_' + subject;
        const tasks = Store.get(key, {});
        if (!tasks[date]) tasks[date] = [];
        tasks[date].push({ id: Util.uid(), text, done: false, duration });
        Store.set(key, tasks);
        UI.closeModal();
        this.render();
        Dashboard.render();
    },
    toggleTask(subject, id) {
        const date = Util.today();
        const key = 'study_' + subject;
        const tasks = Store.get(key, {});
        if (tasks[date]) {
            const t = tasks[date].find(x => x.id === id);
            if (t) { t.done = !t.done; Store.set(key, tasks); this.render(); Dashboard.render(); }
        }
    },
    delTask(subject, id) {
        const date = Util.today();
        const key = 'study_' + subject;
        const tasks = Store.get(key, {});
        if (tasks[date]) {
            tasks[date] = tasks[date].filter(x => x.id !== id);
            Store.set(key, tasks);
            this.render();
            Dashboard.render();
        }
    },
    setDailyGoal(minutes) {
        Store.set('study_daily_goal', parseInt(minutes) || 0);
        this.render();
        Dashboard.render();
    },
    getTodayMinutes(subject) {
        const date = Util.today();
        const tasks = Store.get('study_' + subject, {})[date] || [];
        return tasks.filter(t => t.done).reduce((sum, t) => sum + (t.duration || 0), 0);
    },
    fmtMin(min) {
        if (min < 60) return min + ' 分钟';
        const h = Math.floor(min / 60);
        const m = min % 60;
        return m > 0 ? `${h}小时${m}分` : `${h}小时`;
    },
    render() {
        const cfg = Store.get('study_cfg', {});
        const dailyGoal = Store.get('study_daily_goal', 120);
        document.getElementById('studyDailyGoal').value = dailyGoal;

        // 同步配置到 UI
        ['Eng','Math','Linear'].forEach((s, i) => {
            const subjects = ['english','math','linear'];
            const c = cfg[subjects[i]] || {};
            document.getElementById('study'+s+'Remind').checked = !!c.remind;
            if (c.time) document.getElementById('study'+s+'Time').value = c.time;
        });

        // 渲染各科目任务
        ['english','math','linear'].forEach(subject => {
            const cap = { english:'Eng', math:'Math', linear:'Linear' }[subject];
            const date = Util.today();
            const tasks = Store.get('study_' + subject, {})[date] || [];
            const el = document.getElementById('study'+cap+'Tasks');
            if (tasks.length === 0) {
                el.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:8px 0">今日暂无学习项</div>`;
            } else {
                el.innerHTML = tasks.map(t => `
                    <div class="study-task ${t.done?'done':''}">
                        <div class="study-task-check ${t.done?'checked':''}" onclick="Study.toggleTask('${subject}','${t.id}')">${t.done?'✓':''}</div>
                        <div class="study-task-text">${Util.escape(t.text)}</div>
                        ${t.duration ? `<span class="tag tag-blue" style="font-size:10px;padding:1px 6px">${this.fmtMin(t.duration)}</span>` : ''}
                        <button class="study-task-delete" onclick="Study.delTask('${subject}','${t.id}')">✕</button>
                    </div>
                `).join('');
            }
        });

        // 渲染今日时长统计
        let totalMin = 0;
        const subjectMins = {};
        ['english','math','linear'].forEach(s => {
            const m = this.getTodayMinutes(s);
            subjectMins[s] = m;
            totalMin += m;
        });

        const pct = dailyGoal > 0 ? Math.min(totalMin / dailyGoal * 100, 100) : 0;
        const goalMet = totalMin >= dailyGoal && dailyGoal > 0;

        document.getElementById('studyTimeStats').innerHTML = `
            <div class="stat-item">
                <div class="stat-value" style="color:${goalMet?'var(--accent-green)':'var(--accent-cyan)'}">${this.fmtMin(totalMin)}</div>
                <div class="stat-label">今日已学时长</div>
            </div>
            <div class="stat-item">
                <div class="stat-value" style="color:var(--accent-orange)">${this.fmtMin(dailyGoal)}</div>
                <div class="stat-label">每日目标</div>
            </div>
            <div class="stat-item">
                <div class="stat-value" style="color:${goalMet?'var(--accent-green)':'var(--text-secondary)'}">${goalMet?'已达标':'差 ' + this.fmtMin(Math.max(dailyGoal - totalMin, 0))}</div>
                <div class="stat-label">目标进度</div>
            </div>
        `;

        document.getElementById('studyTimeProgressText').textContent = `${totalMin} / ${dailyGoal} 分钟`;
        document.getElementById('studyTimeProgress').style.width = pct + '%';

        // 各科目时长明细
        const colors = { english: 'blue', math: 'cyan', linear: 'purple' };
        document.getElementById('studySubjectTime').innerHTML = `
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">各科目时长</div>
            ${['english','math','linear'].map(s => `
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
                    <span class="tag tag-${colors[s]}" style="min-width:70px;justify-content:center">${this.subjects[s].name}</span>
                    <div class="progress-bar" style="flex:1">
                        <div class="progress-fill" style="width:${dailyGoal > 0 ? Math.min(subjectMins[s] / dailyGoal * 100, 100) : 0}%;background:${s==='english'?'linear-gradient(90deg,#4A90E2,#6BA8F0)':s==='math'?'linear-gradient(90deg,#00D4FF,#4A90E2)':'linear-gradient(90deg,#B388FF,#4A90E2)'}"></div>
                    </div>
                    <span style="font-size:12px;color:var(--text-secondary);min-width:60px;text-align:right">${this.fmtMin(subjectMins[s])}</span>
                </div>
            `).join('')}
        `;

        this.renderWeekChart();
    },
    renderWeekChart() {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            let count = 0;
            let minutes = 0;
            ['english','math','linear'].forEach(subject => {
                const tasks = Store.get('study_' + subject, {})[ds] || [];
                const done = tasks.filter(t => t.done);
                count += done.length;
                minutes += done.reduce((s, t) => s + (t.duration || 0), 0);
            });
            days.push({ date: ds, count, minutes, label: ['日','一','二','三','四','五','六'][d.getDay()] });
        }
        const maxCount = Math.max(...days.map(d => d.count), 1);
        document.getElementById('studyWeekChart').innerHTML = `
            <div class="week-chart">
                ${days.map(d => `
                    <div class="week-day">
                        <div class="week-bar ${d.count>=3?'full':''}" style="height:${(d.count/maxCount)*80 + 4}px">
                            ${d.count > 0 ? `<span class="week-count">${d.count}</span>` : ''}
                        </div>
                        <div class="week-label">${d.label}</div>
                        <div style="font-size:9px;color:var(--text-muted);margin-top:2px">${d.minutes > 0 ? this.fmtMin(d.minutes) : '-'}</div>
                    </div>
                `).join('')}
            </div>
            <div style="text-align:center;font-size:12px;color:var(--text-muted);margin-top:12px">近 7 天学习完成数 + 时长（完成 3 项以上标绿）</div>
        `;
    }
};

/* ============================================================
 * 板块三：数学题库
 * ============================================================ */
const MathLib = {
    filter: 'all',
    pendingFiles: [],
    init() {
        document.getElementById('mathCategory').value = 'calculus';
        // 过滤
        document.querySelectorAll('.math-filter').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.math-filter').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filter = btn.dataset.cat;
                this.render();
            });
        });
        // 拖拽上传
        const zone = document.getElementById('mathUploadZone');
        zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragover'); });
        zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
        zone.addEventListener('drop', e => {
            e.preventDefault();
            zone.classList.remove('dragover');
            this.handleFiles(e.dataTransfer.files);
        });
    },
    handleFiles(files) {
        if (!files || files.length === 0) return;
        const cat = document.getElementById('mathCategory').value;
        const title = document.getElementById('mathTitle').value.trim();
        let processed = 0;
        const problems = Store.get('math_problems', []);
        Array.from(files).forEach(file => {
            if (!file.type.startsWith('image/')) return;
            const reader = new FileReader();
            reader.onload = e => {
                problems.unshift({
                    id: Util.uid(),
                    image: e.target.result,
                    category: cat,
                    title: title || `题目 ${problems.length + 1}`,
                    analysis: '',
                    createdAt: Util.now()
                });
                processed++;
                if (processed === Array.from(files).filter(f => f.type.startsWith('image/')).length) {
                    Store.set('math_problems', problems);
                    document.getElementById('mathTitle').value = '';
                    this.render();
                    Dashboard.render();
                    UI.toast(`成功上传 ${processed} 道题目`);
                }
            };
            reader.readAsDataURL(file);
        });
    },
    editAnalysis(id) {
        const problems = Store.get('math_problems', []);
        const p = problems.find(x => x.id === id);
        if (!p) return;
        UI.openModal(`
            <div class="modal-title">编辑题目解析</div>
            <div style="margin-bottom:14px">
                <img src="${p.image}" style="max-width:100%;border-radius:8px;margin-bottom:12px">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">题目：${Util.escape(p.title)}</div>
            </div>
            <div class="form-group">
                <label class="form-label">解析过程</label>
                <textarea class="textarea" id="analysisText" style="min-height:150px" placeholder="输入解题思路、知识点、易错点...">${Util.escape(p.analysis)}</textarea>
            </div>
            <div class="modal-footer">
                <button class="btn btn-ghost" onclick="UI.closeModal()">取消</button>
                <button class="btn btn-primary" onclick="MathLib.saveAnalysis('${id}')">保存</button>
            </div>
        `);
    },
    saveAnalysis(id) {
        const problems = Store.get('math_problems', []);
        const p = problems.find(x => x.id === id);
        if (p) {
            p.analysis = document.getElementById('analysisText').value;
            Store.set('math_problems', problems);
            UI.closeModal();
            this.render();
            UI.toast('解析已保存');
        }
    },
    toggleExpand(id) {
        document.getElementById('mathItem-'+id).classList.toggle('expanded');
    },
    del(id) {
        let problems = Store.get('math_problems', []);
        problems = problems.filter(x => x.id !== id);
        Store.set('math_problems', problems);
        this.render();
        Dashboard.render();
        UI.toast('题目已删除');
    },
    recategorize(id, cat) {
        const problems = Store.get('math_problems', []);
        const p = problems.find(x => x.id === id);
        if (p) { p.category = cat; Store.set('math_problems', problems); this.render(); }
    },
    render() {
        const problems = Store.get('math_problems', []);
        // 统计
        const cats = { calculus:'微积分', linear:'线代', algebra:'高代', geometry:'几何', other:'其他' };
        let statsHtml = '';
        Object.keys(cats).forEach(k => {
            const count = problems.filter(p => p.category === k).length;
            statsHtml += `<div class="stat-item"><div class="stat-value" style="font-size:22px">${count}</div><div class="stat-label">${cats[k]}</div></div>`;
        });
        const analyzed = problems.filter(p => p.analysis).length;
        statsHtml += `<div class="stat-item"><div class="stat-value" style="font-size:22px;color:var(--accent-green)">${analyzed}</div><div class="stat-label">已写解析</div></div>`;
        document.getElementById('mathStats').innerHTML = statsHtml;

        // 列表
        let filtered = this.filter === 'all' ? problems : problems.filter(p => p.category === this.filter);
        const list = document.getElementById('mathList');
        if (filtered.length === 0) {
            list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📚</div><div class="empty-state-text">暂无题目，点击上方上传</div></div>`;
            return;
        }
        list.innerHTML = filtered.map(p => `
            <div class="math-item" id="mathItem-${p.id}">
                <div class="math-item-header" onclick="MathLib.toggleExpand('${p.id}')">
                    <span class="tag tag-${{calculus:'blue',linear:'purple',algebra:'cyan',geometry:'orange',other:'red'}[p.category]}">${cats[p.category]}</span>
                    <div class="math-item-title">${Util.escape(p.title)}</div>
                    <span style="font-size:11px;color:var(--text-muted)">${Util.formatDate(p.createdAt)}</span>
                    <span style="font-size:14px;color:var(--text-muted)">${document.getElementById('mathItem-'+p.id)?.classList.contains('expanded')?'▾':'▸'}</span>
                </div>
                <div class="math-item-body">
                    <div class="math-image-wrap"><img src="${p.image}" onclick="MathLib.viewImage('${p.id}')"></div>
                    <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">📝 解析</div>
                    <div class="math-analysis">${p.analysis ? Util.escape(p.analysis) : '<span style="color:var(--text-muted)">暂未填写解析，点击下方按钮添加</span>'}</div>
                    <div class="math-actions">
                        <button class="btn btn-ghost btn-sm" onclick="MathLib.editAnalysis('${p.id}')">✏️ 编辑解析</button>
                        <select class="select btn-sm" style="width:auto;padding:4px 28px 4px 10px;font-size:12px" onchange="MathLib.recategorize('${p.id}',this.value)">
                            <option value="">重新分类</option>
                            <option value="calculus">微积分</option>
                            <option value="linear">线代</option>
                            <option value="algebra">高代</option>
                            <option value="geometry">几何</option>
                            <option value="other">其他</option>
                        </select>
                        <button class="btn btn-danger btn-sm" onclick="MathLib.del('${p.id}')">删除</button>
                    </div>
                </div>
            </div>
        `).join('');
    },
    viewImage(id) {
        const p = Store.get('math_problems', []).find(x => x.id === id);
        if (p) UI.openModal(`<img src="${p.image}" style="max-width:100%;border-radius:8px">`);
    }
};

/* ============================================================
 * 板块四：收支记录
 * ============================================================ */
const Finance = {
    filter: 'all',
    categories: {
        food: { name: '餐饮', icon: '🍽️', color: 'orange' },
        transport: { name: '交通', icon: '🚌', color: 'blue' },
        shop: { name: '购物', icon: '🛍️', color: 'purple' },
        live: { name: '生活', icon: '🏠', color: 'cyan' },
        study: { name: '学习', icon: '📖', color: 'green' },
        entertain: { name: '娱乐', icon: '🎮', color: 'red' },
        medical: { name: '医疗', icon: '💊', color: 'red' },
        other: { name: '其他', icon: '📦', color: 'blue' }
    },
    init() {
        document.getElementById('finDate').value = Util.today();
        document.querySelectorAll('.fin-filter').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.fin-filter').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filter = btn.dataset.cat;
                this.render();
            });
        });
    },
    add() {
        const type = document.getElementById('finType').value;
        const amount = parseFloat(document.getElementById('finAmount').value);
        const cat = document.getElementById('finCat').value;
        const note = document.getElementById('finNote').value.trim();
        const date = document.getElementById('finDate').value || Util.today();
        if (!amount || amount <= 0) return UI.toast('请输入有效金额');
        const records = Store.get('fin_records', []);
        records.unshift({ id: Util.uid(), type, amount, cat, note, date, createdAt: Util.now() });
        Store.set('fin_records', records);
        document.getElementById('finAmount').value = '';
        document.getElementById('finNote').value = '';
        this.render();
        Dashboard.render();
        UI.toast('记录成功');
    },
    del(id) {
        let records = Store.get('fin_records', []);
        records = records.filter(x => x.id !== id);
        Store.set('fin_records', records);
        this.render();
        Dashboard.render();
    },
    handleImage(file) {
        if (!file) return;
        UI.toast('正在识别账单...');
        const reader = new FileReader();
        reader.onload = e => {
            // 由于无法调用真实 OCR API，我们展示图片让用户确认
            // 同时尝试用浏览器内置的文本识别（如支持）
            UI.openModal(`
                <div class="modal-title">微信账单识别</div>
                <img src="${e.target.result}" style="max-width:100%;border-radius:8px;margin-bottom:16px">
                <p style="font-size:13px;color:var(--text-secondary);margin-bottom:14px">已上传账单截图。请在下方粘贴账单文本进行批量识别，或关闭后手动录入。</p>
                <div class="form-group">
                    <label class="form-label">粘贴账单文本（每行一条）</label>
                    <textarea class="textarea" id="billPaste" style="min-height:120px" placeholder="格式：日期 商家 金额&#10;2026-07-29 全家便利店 15.50&#10;2026-07-29 地铁 4.00"></textarea>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-ghost" onclick="UI.closeModal()">关闭</button>
                    <button class="btn btn-primary" onclick="Finance.importFromModal()">批量导入</button>
                </div>
            `);
        };
        reader.readAsDataURL(file);
    },
    importFromModal() {
        const text = document.getElementById('billPaste').value;
        document.getElementById('finPasteText').value = text;
        UI.closeModal();
        this.parsePaste();
    },
    parsePaste() {
        const text = document.getElementById('finPasteText').value.trim();
        if (!text) return UI.toast('请先粘贴账单文本');
        const lines = text.split('\n').filter(l => l.trim());
        const records = Store.get('fin_records', []);
        let count = 0;
        lines.forEach(line => {
            // 尝试多种格式解析
            // 格式1: 日期 商家 金额
            // 格式2: 商家 金额 (用今天日期)
            // 格式3: 包含"微信支付"等关键词的行
            let match = line.match(/(\d{4}-\d{1,2}-\d{1,2})?\s*(.+?)\s+(-?\d+\.?\d*)$/);
            if (match) {
                const date = match[1] || Util.today();
                const note = match[2].trim();
                const amount = parseFloat(match[3]);
                if (amount > 0) {
                    // 智能分类
                    let cat = 'other';
                    const n = note.toLowerCase();
                    if (/餐|饭|面|食|外卖|美团|饿了么|便利店|超市|全家|罗森|7-11/.test(note)) cat = 'food';
                    else if (/地铁|公交|打车|滴滴|出租|单车|高铁|火车/.test(note)) cat = 'transport';
                    else if (/淘宝|京东|拼多多|天猫|商城|服饰|鞋|衣/.test(note)) cat = 'shop';
                    else if (/水电|燃气|物业|房租|话费|宽带/.test(note)) cat = 'live';
                    else if (/书|课|学|培训|教育/.test(note)) cat = 'study';
                    else if (/电影|游戏|ktv|旅游|娱乐/.test(note)) cat = 'entertain';
                    else if (/药|医院|诊所|医疗/.test(note)) cat = 'medical';
                    records.unshift({ id: Util.uid(), type: 'expense', amount, cat, note, date, createdAt: Util.now(), source: 'import' });
                    count++;
                }
            }
        });
        if (count > 0) {
            Store.set('fin_records', records);
            document.getElementById('finPasteText').value = '';
            this.render();
            Dashboard.render();
            UI.toast(`成功导入 ${count} 条记录`);
        } else {
            UI.toast('未识别到有效记录，请检查格式');
        }
    },
    render() {
        const records = Store.get('fin_records', []);
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
        const monthRecords = records.filter(r => r.date.startsWith(ym));
        const income = monthRecords.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
        const expense = monthRecords.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
        document.getElementById('finIncome').textContent = Util.money(income);
        document.getElementById('finExpense').textContent = Util.money(expense);
        document.getElementById('finBalance').textContent = Util.money(income - expense);

        let filtered = this.filter === 'all' ? records : records.filter(r => r.cat === this.filter);
        const list = document.getElementById('finList');
        if (filtered.length === 0) {
            list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📒</div><div class="empty-state-text">暂无账单记录</div></div>`;
            return;
        }
        list.innerHTML = filtered.slice(0, 100).map(r => {
            const c = this.categories[r.cat] || this.categories.other;
            return `
                <div class="fin-item">
                    <div class="fin-icon" style="background:rgba(74,144,226,0.1)">${c.icon}</div>
                    <div class="fin-info">
                        <div class="fin-note">${Util.escape(r.note) || c.name}</div>
                        <div class="fin-meta">${Util.formatDate(r.date)} · ${c.name}${r.source?' · 导入':''}</div>
                    </div>
                    <div class="fin-amount ${r.type}">${r.type==='expense'?'-':'+'}${Util.money(r.amount)}</div>
                    <button class="fin-delete" onclick="Finance.del('${r.id}')">✕</button>
                </div>
            `;
        }).join('');
    }
};

/* ============================================================
 * 板块五：体重追踪
 * ============================================================ */
const Weight = {
    goalLoss: 15, // 目标减重 15 斤
    goalDays: 30,
    init() {
        document.getElementById('weightDate').value = Util.today();
    },
    add() {
        const date = document.getElementById('weightDate').value || Util.today();
        const value = parseFloat(document.getElementById('weightValue').value);
        if (!value || value <= 0) return UI.toast('请输入有效体重');
        const records = Store.get('weight_records', []);
        // 同日覆盖
        const existIdx = records.findIndex(r => r.date === date);
        if (existIdx >= 0) records[existIdx].value = value;
        else records.push({ id: Util.uid(), date, value, createdAt: Util.now() });
        records.sort((a, b) => a.date.localeCompare(b.date));
        Store.set('weight_records', records);
        // 首次记录设为目标起点
        if (!Store.get('weight_start')) Store.set('weight_start', value);
        document.getElementById('weightValue').value = '';
        this.render();
        Dashboard.render();
        UI.toast('体重已记录');
    },
    del(id) {
        let records = Store.get('weight_records', []);
        records = records.filter(x => x.id !== id);
        Store.set('weight_records', records);
        this.render();
        Dashboard.render();
    },
    render() {
        const records = Store.get('weight_records', []);
        const start = Store.get('weight_start', null);

        // 当前体重
        if (records.length > 0) {
            const latest = records[records.length - 1];
            document.getElementById('weightCurrent').textContent = latest.value.toFixed(1) + ' 斤';
            document.getElementById('weightCurrentDate').textContent = Util.formatDate(latest.date);
        }

        // 减重进度
        if (start && records.length > 0) {
            const current = records[records.length - 1].value;
            const loss = start - current;
            const pct = Math.min(Math.max(loss / this.goalLoss * 100, 0), 100);
            document.getElementById('weightLoss').textContent = loss.toFixed(1);
            document.getElementById('weightProgress').style.width = pct + '%';
            document.getElementById('weightProgressText').textContent = `${Math.max(loss,0).toFixed(1)} / ${this.goalLoss} 斤`;
            document.getElementById('weightProgressPercent').textContent = pct.toFixed(0) + '%';
        }

        // 图表
        this.renderChart(records, start);

        // 历史列表
        const list = document.getElementById('weightList');
        if (records.length === 0) {
            list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚖️</div><div class="empty-state-text">暂无记录，开始记录你的体重之旅</div></div>`;
            return;
        }
        const sorted = [...records].reverse();
        list.innerHTML = sorted.map((r, i) => {
            const prev = sorted[i + 1];
            let diff = '';
            if (prev) {
                const d = r.value - prev.value;
                if (d !== 0) {
                    diff = `<span class="weight-record-diff ${d>0?'up':'down'}">${d>0?'+':''}${d.toFixed(1)}</span>`;
                }
            }
            return `
                <div class="weight-record">
                    <div>
                        <span style="font-size:13px;color:var(--text-secondary)">${Util.formatDate(r.date)}</span>
                        ${diff}
                    </div>
                    <div>
                        <span class="weight-record-value">${r.value.toFixed(1)}</span>
                        <span style="font-size:11px;color:var(--text-muted)"> 斤</span>
                        <button class="fin-delete" style="margin-left:12px" onclick="Weight.del('${r.id}')">✕</button>
                    </div>
                </div>
            `;
        }).join('');
    },
    renderChart(records, start) {
        const container = document.getElementById('weightChart');
        if (records.length === 0) {
            container.innerHTML = `<div class="weight-chart-empty">记录体重后将自动生成趋势图</div>`;
            return;
        }

        const W = Math.min(900, container.offsetWidth || 800);
        const H = 280;
        const pad = { top: 30, right: 30, bottom: 40, left: 50 };
        const cw = W - pad.left - pad.right;
        const ch = H - pad.top - pad.bottom;

        const values = records.map(r => r.value);
        let minV = Math.min(...values, start || Math.min(...values));
        let maxV = Math.max(...values, start || Math.max(...values));
        if (start) { minV = Math.min(minV, start); maxV = Math.max(maxV, start); }
        const range = maxV - minV || 1;
        minV -= range * 0.1;
        maxV += range * 0.1;
        const yRange = maxV - minV;

        // X 坐标
        const n = records.length;
        const xStep = n > 1 ? cw / (n - 1) : 0;
        const xPos = i => n > 1 ? pad.left + i * xStep : pad.left + cw / 2;
        const yPos = v => pad.top + ch - ((v - minV) / yRange) * ch;

        // 折线路径
        let path = '';
        let area = '';
        records.forEach((r, i) => {
            const x = xPos(i);
            const y = yPos(r.value);
            path += (i === 0 ? 'M' : 'L') + x + ',' + y + ' ';
            area += (i === 0 ? 'M' : 'L') + x + ',' + y + ' ';
        });
        area += `L${xPos(n-1)},${pad.top+ch} L${xPos(0)},${pad.top+ch} Z`;

        // 目标线
        const goalWeight = start ? start - this.goalLoss : null;

        // Y 轴刻度
        const yTicks = 5;
        let yLines = '';
        let yLabels = '';
        for (let i = 0; i <= yTicks; i++) {
            const v = minV + (yRange * i / yTicks);
            const y = yPos(v);
            yLines += `<line x1="${pad.left}" y1="${y}" x2="${W-pad.right}" y2="${y}" stroke="rgba(74,144,226,0.08)" stroke-width="1"/>`;
            yLabels += `<text x="${pad.left-8}" y="${y+4}" text-anchor="end" fill="#5A7299" font-size="11">${v.toFixed(1)}</text>`;
        }

        // X 轴标签
        let xLabels = '';
        const labelStep = Math.max(1, Math.ceil(n / 7));
        records.forEach((r, i) => {
            if (i % labelStep === 0 || i === n - 1) {
                const x = xPos(i);
                xLabels += `<text x="${x}" y="${H-pad.bottom+18}" text-anchor="middle" fill="#5A7299" font-size="11">${Util.formatDate(r.date)}</text>`;
            }
        });

        // 数据点
        let dots = '';
        records.forEach((r, i) => {
            const x = xPos(i);
            const y = yPos(r.value);
            dots += `<circle cx="${x}" cy="${y}" r="4" fill="#0A1628" stroke="#4A90E2" stroke-width="2"/>`;
        });

        // 目标线
        let goalLine = '';
        if (goalWeight && goalWeight >= minV && goalWeight <= maxV) {
            const gy = yPos(goalWeight);
            goalLine = `
                <line x1="${pad.left}" y1="${gy}" x2="${W-pad.right}" y2="${gy}" stroke="#00E676" stroke-width="1.5" stroke-dasharray="6,4" opacity="0.6"/>
                <text x="${W-pad.right}" y="${gy-6}" text-anchor="end" fill="#00E676" font-size="11">目标 ${goalWeight.toFixed(1)}</text>
            `;
        }
        // 起点线
        let startLine = '';
        if (start && start >= minV && start <= maxV) {
            const sy = yPos(start);
            startLine = `
                <line x1="${pad.left}" y1="${sy}" x2="${W-pad.right}" y2="${sy}" stroke="#FF9E40" stroke-width="1" stroke-dasharray="4,4" opacity="0.4"/>
                <text x="${pad.left}" y="${sy-6}" text-anchor="start" fill="#FF9E40" font-size="11">起点 ${start.toFixed(1)}</text>
            `;
        }

        container.innerHTML = `
            <div class="weight-chart-wrap">
                <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
                    <defs>
                        <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="#4A90E2" stop-opacity="0.3"/>
                            <stop offset="100%" stop-color="#4A90E2" stop-opacity="0"/>
                        </linearGradient>
                        <linearGradient id="weightLine" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stop-color="#4A90E2"/>
                            <stop offset="100%" stop-color="#00D4FF"/>
                        </linearGradient>
                    </defs>
                    ${yLines}
                    ${yLabels}
                    ${xLabels}
                    ${startLine}
                    ${goalLine}
                    <path d="${area}" fill="url(#weightGrad)"/>
                    <path d="${path}" fill="none" stroke="url(#weightLine)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
                    ${dots}
                </svg>
            </div>
            <div style="display:flex;justify-content:center;gap:24px;margin-top:12px;flex-wrap:wrap">
                <span style="font-size:12px;color:var(--text-secondary)"><span style="display:inline-block;width:12px;height:2px;background:#FF9E40;margin-right:6px;vertical-align:middle"></span>起点体重</span>
                <span style="font-size:12px;color:var(--text-secondary)"><span style="display:inline-block;width:12px;height:2px;background:#4A90E2;margin-right:6px;vertical-align:middle"></span>实际体重</span>
                <span style="font-size:12px;color:var(--text-secondary)"><span style="display:inline-block;width:12px;height:2px;background:#00E676;margin-right:6px;vertical-align:middle"></span>目标体重</span>
            </div>
        `;
    }
};

/* ============================================================
 * 总览面板
 * ============================================================ */
const Dashboard = {
    render() {
        const date = new Date();
        const weekDays = ['日','一','二','三','四','五','六'];
        document.getElementById('dashboardDate').textContent = `${date.getFullYear()}年${date.getMonth()+1}月${date.getDate()}日 · 星期${weekDays[date.getDay()]}`;

        // 待办统计
        const todos = Store.get('todos', []);
        const today = Util.today();
        const todayTodos = todos.filter(t => t.date === today);
        const todoDone = todayTodos.filter(t => t.done).length;

        // 学习统计
        let studyCount = 0;
        let studyTotal = 0;
        let studyMinutes = 0;
        const studyGoal = Store.get('study_daily_goal', 120);
        ['english','math','linear'].forEach(s => {
            const tasks = Store.get('study_' + s, {})[today] || [];
            const done = tasks.filter(t => t.done);
            studyCount += done.length;
            studyTotal += tasks.length;
            studyMinutes += done.reduce((sum, t) => sum + (t.duration || 0), 0);
        });

        // 数学题统计
        const mathProblems = Store.get('math_problems', []);

        // 财务统计
        const finRecords = Store.get('fin_records', []);
        const ym = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
        const monthExp = finRecords.filter(r => r.date.startsWith(ym) && r.type === 'expense').reduce((s, r) => s + r.amount, 0);

        // 体重统计
        const weightRecords = Store.get('weight_records', []);
        const weightStart = Store.get('weight_start', null);
        let weightInfo = '暂无记录';
        if (weightRecords.length > 0) {
            const cur = weightRecords[weightRecords.length - 1].value;
            if (weightStart) {
                const loss = (weightStart - cur).toFixed(1);
                weightInfo = `当前 ${cur.toFixed(1)} 斤 · 减重 ${loss} 斤`;
            } else {
                weightInfo = `当前 ${cur.toFixed(1)} 斤`;
            }
        }

        document.getElementById('dashboardGrid').innerHTML = `
            <div class="card dash-card" onclick="UI.switchSection('todo')">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(74,144,226,0.15)">📋</div>
                    <span class="dash-card-name">日常待办</span>
                </div>
                <div class="dash-card-highlight">${todoDone}/${todayTodos.length}</div>
                <div class="dash-card-body">今日任务完成情况</div>
            </div>
            <div class="card dash-card" onclick="UI.switchSection('study')">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(0,212,255,0.15)">📖</div>
                    <span class="dash-card-name">学习提醒</span>
                </div>
                <div class="dash-card-highlight">${studyCount}/${studyTotal}</div>
                <div class="dash-card-body">今日学习 ${Study.fmtMin(studyMinutes)} / 目标 ${Study.fmtMin(studyGoal)}</div>
            </div>
            <div class="card dash-card" onclick="UI.switchSection('math')">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(179,136,255,0.15)">📚</div>
                    <span class="dash-card-name">数学题库</span>
                </div>
                <div class="dash-card-highlight">${mathProblems.length}</div>
                <div class="dash-card-body">已收集题目（${mathProblems.filter(p=>p.analysis).length} 道已解析）</div>
            </div>
            <div class="card dash-card" onclick="UI.switchSection('finance')">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(0,230,118,0.15)">💰</div>
                    <span class="dash-card-name">收支记录</span>
                </div>
                <div class="dash-card-highlight" style="color:var(--accent-red)">${Util.money(monthExp)}</div>
                <div class="dash-card-body">本月支出</div>
            </div>
            <div class="card dash-card" onclick="UI.switchSection('weight')">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(255,158,64,0.15)">⚖️</div>
                    <span class="dash-card-name">体重追踪</span>
                </div>
                <div class="dash-card-highlight">${weightRecords.length > 0 ? weightRecords[weightRecords.length-1].value.toFixed(1) : '--'}</div>
                <div class="dash-card-body">${weightInfo}</div>
            </div>
            <div class="card dash-card" style="background:linear-gradient(135deg,rgba(74,144,226,0.1),rgba(0,212,255,0.05))">
                <div class="dash-card-header">
                    <div class="dash-card-icon" style="background:rgba(74,144,226,0.15)">✨</div>
                    <span class="dash-card-name">每日寄语</span>
                </div>
                <div class="dash-card-body" style="font-size:14px;color:var(--text-primary);line-height:1.8">
                    "${this.getQuote()}"
                </div>
            </div>
        `;
    },
    getQuote() {
        const quotes = [
            '日拱一卒，功不唐捐。',
            '自律给我自由。',
            '今天的努力，是明天的底气。',
            '不积跬步，无以至千里。',
            '坚持是把不可能变成可能的力量。',
            '每一步都算数。',
            '种一棵树最好的时间是十年前，其次是现在。',
            '你的坚持，终将美好。'
        ];
        const d = new Date();
        return quotes[d.getDate() % quotes.length];
    }
};

/* ============================================================
 * 学习提醒检查（定时器）
 * ============================================================ */
function checkStudyReminders() {
    const cfg = Store.get('study_cfg', {});
    const now = Util.formatTime();
    const today = Util.today();
    const notified = Store.get('study_notified', {});
    Object.keys(cfg).forEach(subject => {
        const c = cfg[subject];
        if (c.remind && c.time === now && notified[subject] !== today) {
            notified[subject] = today;
            Store.set('study_notified', notified);
            const names = { english: '英语学习', math: '高等数学', linear: '线性代数' };
            UI.toast(`⏰ ${names[subject]} 学习时间到了！`);
            // 尝试浏览器通知
            if (Notification.permission === 'granted') {
                new Notification('Carolin 学习提醒', { body: `${names[subject]} 学习时间到了！` });
            }
        }
    });
}

/* ============================================================
 * 初始化
 * ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
    // 侧边栏导航
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
        btn.addEventListener('click', () => UI.switchSection(btn.dataset.section));
    });

    // 底部导航
    document.querySelectorAll('.mobile-nav-item').forEach(btn => {
        btn.addEventListener('click', () => UI.switchSection(btn.dataset.section));
    });

    // 总览页快捷路径
    document.querySelectorAll('.quick-nav-item').forEach(btn => {
        btn.addEventListener('click', () => UI.switchSection(btn.dataset.section));
    });

    // 初始化各板块
    Todo.init();
    Study.init();
    MathLib.init();
    Finance.init();
    Weight.init();

    // 时钟
    function updateClock() {
        const d = new Date();
        const h = String(d.getHours()).padStart(2, '0');
        const m = String(d.getMinutes()).padStart(2, '0');
        document.getElementById('topbarTime').textContent = `${h}:${m}`;
    }
    updateClock();
    setInterval(updateClock, 1000);

    // 学习提醒检查
    setInterval(checkStudyReminders, 30000);

    // 请求通知权限
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }

    // 注册 Service Worker（支持离线/PWA）
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').then(reg => {
            console.log('SW registered:', reg.scope);
        }).catch(err => {
            console.log('SW registration failed:', err);
        });
    }

    // 渲染总览
    Dashboard.render();

    // ESC 关闭模态框
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') UI.closeModal();
    });
});
