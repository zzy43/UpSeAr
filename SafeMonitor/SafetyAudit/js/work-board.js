/**
 * 工作系统（2/5）视图渲染层
 * ==================================================================
 * 只负责决定「把 state 里的数据画成什么」：工作查询（state.query） > 月历。
 * 原来的「日期 × 项目表格」已经删掉，这里只剩视图分发 + 查询视图 + 统计。
 * 依赖 work-core.js（先加载）；月历的 HTML 在 work-calendar.js（W.calendarHtml）。
 */

(function (W) {
    'use strict';

    // 从命名空间取用基础层的东西（保持函数体里的写法不变）
    const {
        $, esc, pad, parseDate, fmtDate,
        state, TODAY, WEEK_LABEL, board, boardWrap
    } = W;

    /* ============================== 渲染 ============================== */

    function render() {
        const data = state.data;
        const dates = state.dates;

        // 顶部那一排（标题 / 主题 / 今天与时间轴范围）**跟视图无关**，
        // 所以必须放在下面那些 return 之前统一刷新。
        // （2026-09-21 之前这几句写在表格分支里，结果日历模式当上默认视图后，
        //   一进来就在日历分支 return 了，左上角永远是「加载中…」—— 数据其实早读到了）
        document.title = `${data.title || '工作计划'} · 工作系统`;
        $('brand-title').textContent = data.title || '工作计划';
        $('brand-genre').textContent = String(data.theme || W.themeParam() || W.slug);
        $('brand-meta').textContent = dates.length
            ? `今天 ${TODAY} ${WEEK_LABEL[new Date().getDay()]} · 时间轴 ${dates[0]} ~ ${dates[dates.length - 1]}`
                + (data.updated ? ` · 数据更新于 ${data.updated}` : '')
            : '加载中…';

        // 「工作查询」：把表格换成这个人的工作清单
        if (state.query) {
            board.classList.remove('is-calendar');
            board.classList.add('is-query');
            board.innerHTML = queryHtml(state.query);
            updateStat();
            return;
        }
        board.classList.remove('is-query');

        // 月历（唯一视图；画法在 work-calendar.js，含法定节假日标记）
        board.classList.add('is-calendar');
        // 重建前先把横向滚动位置记下来 —— 不然改一条安排后重画，日历会跳回最左边
        const keepCalLeft = boardWrap.scrollLeft;
        board.innerHTML = W.calendarHtml();
        boardWrap.scrollLeft = keepCalLeft;
        updateStat();
    }

    /**
     * 「工作查询」视图：把某个责任人的全部工作列成一段文字 + 一张表。
     * 排序分四层：逾期未完成 → 待办 → 今天以后完成的 → 今天之前完成的（沉到最下面）。
     */
    function queryHtml(name) {
        const items = state.data.items || [];
        const nameOf = (id) => {
            const it = items.find((i) => i.id === id);
            return it ? it.name : id;
        };
        const subOf = (id) => {
            const it = items.find((i) => i.id === id);
            return (it && it.subtitle) || '';
        };

        const from = state.queryFrom || '';
        const to = state.queryTo || '';

        const mineAll = (state.data.tasks || []).filter((t) => (t.assignees || []).indexOf(name) >= 0);
        const list = mineAll
            .filter((t) => (!from || t.date >= from) && (!to || t.date <= to))
            .sort((a, b) => {
                const ta = queryTier(a);
                const tb = queryTier(b);
                if (ta !== tb) return ta - tb;
                if (a.date !== b.date) return a.date < b.date ? -1 : 1;
                return nameOf(a.item).localeCompare(nameOf(b.item));
            });

        const done = list.filter((t) => t.done).length;
        const today = list.filter((t) => t.date === TODAY).length;
        const overdue = list.filter((t) => !t.done && t.date < TODAY).length;
        const future = list.filter((t) => !t.done && t.date > TODAY).length;
        const files = list.reduce((n, t) => n + (t.files || []).length, 0);
        const filtered = list.length !== mineAll.length;

        const rows = list.map((t) => {
            const d = parseDate(t.date);
            const st = t.done ? 'done' : (t.date < TODAY ? 'overdue' : (t.date === TODAY ? 'today' : 'future'));
            const stateText = { done: '已完成', overdue: '逾期未完成', today: '今天', future: '待办' }[st];
            // 每个附件单独一行
            const fileLinks = (t.files || []).map((f) => (
                `<a class="query-file" href="${esc(f.url)}" target="_blank" rel="noopener"`
                + ` title="${esc(f.name)}">📎 ${esc(f.name)}</a>`
            )).join('');

            return `<tr data-state="${st}">
                <td class="q-date">${pad(d.getMonth() + 1)}/${pad(d.getDate())}<span class="q-week">${WEEK_LABEL[d.getDay()]}</span></td>
                <td class="q-state">${stateText}</td>
                <td class="q-item">${esc(nameOf(t.item))}${subOf(t.item) ? `<span class="q-sub">${esc(subOf(t.item))}</span>` : ''}</td>
                <td class="q-text">${esc(t.text || '')}</td>
                <td class="q-files">${fileLinks || '<span class="q-none">—</span>'}</td>
                <td class="q-detail">${t.detail ? esc(t.detail) : '<span class="q-none">—</span>'}</td>
            </tr>`;
        }).join('');

        return `
        <div class="query">
            <div class="query-head">
                <div>
                    <h2 class="query-title">${esc(name)} 的工作</h2>
                    <p class="query-sum">共 <b>${list.length}</b> 条安排${filtered ? `（他的全部安排是 ${mineAll.length} 条，下面只列日期范围内的）` : ''}：已完成 <b>${done}</b> 条、
                        今天 <b>${today}</b> 条、逾期未完成 <b>${overdue}</b> 条、待办 <b>${future}</b> 条
                        ${files ? `· 相关附件 <b>${files}</b> 个` : ''}。</p>
                </div>
                <div class="query-tools">
                    <label class="query-range">日期范围
                        <input type="date" id="q-from" value="${esc(from)}">
                        <span class="q-tilde">~</span>
                        <input type="date" id="q-to" value="${esc(to)}">
                    </label>
                    <button class="btn ghost" id="btn-query-all" title="日期范围清空 = 全部">全部</button>
                    <button class="btn" id="btn-query-back">← 返回日历</button>
                </div>
            </div>
            ${list.length ? `<table class="query-table">
                <colgroup>
                    <col class="c-date"><col class="c-state"><col class="c-item">
                    <col class="c-text"><col class="c-files"><col class="c-detail">
                </colgroup>
                <thead>
                    <tr>
                        <th>日期</th><th>状态</th><th>工作项目</th><th>内容</th><th>相关文件</th><th>详细内容</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>`
                : `<p class="query-empty">${mineAll.length
                    ? '这个日期范围里没有安排，把范围放宽试试，或者点「全部」。'
                    : '这个人名下还没有安排。把名字拖到日历的某一天上就能给他排活。'}</p>`}
        </div>`;
    }

    /**
     * 查询视图里一条安排的层号（小的排前面）：
     * 0 逾期未完成 → 1 待办（今天及以后、没完成） → 2 今天以后完成的 → 3 今天之前完成的（沉最下）
     */
    function queryTier(t) {
        if (!t.done) return t.date < TODAY ? 0 : 1;
        return t.date < TODAY ? 3 : 2;
    }

    function updateStat() {
        // 底部那条统计 2026-09-21 已按用户要求去掉（和上面的信息重复）。
        // 这里保留函数是为了不动所有调用处：页面上没有 #stat 就直接跳过。
        // 想加回来：work.html 里贴回 <span class="stat" id="stat"> 即可。
        const el = $('stat');
        if (!el) return;

        const tasks = state.data.tasks || [];

        // 「工作查询」时底部就写一句说明
        if (state.query) {
            el.innerHTML = `工作查询：<b>${esc(state.query)}</b> · `
                + '点右上角「← 返回日历」回到日历';
            return;
        }

        // 底部统计：这个月的（选了责任人也只算他的，跟格子里画的一致）
        const { y, m } = state.calendar || monthFallback();
        const from = fmtDate(new Date(y, m, 1));
        const to = fmtDate(new Date(y, m + 1, 0));
        const mine = tasks.filter((t) => t.date >= from && t.date <= to
            && (!W.filterOn() || W.filterHit(t.assignees)));

        el.innerHTML =
            (W.filterOn() ? `只看 <b>${esc(W.filterText())}</b>（别人的安排已隐藏） · ` : '') +
            `<b>${y} 年 ${m + 1} 月</b> · 共 <b>${mine.length}</b> 条安排 · ` +
            `<b class="s-done">${mine.filter((t) => t.done).length}</b> 条已完成 · ` +
            `<b>${mine.filter((t) => t.date === TODAY).length}</b> 条在今天 · ` +
            `<b class="s-overdue">${mine.filter((t) => !t.done && t.date < TODAY).length}</b> 条逾期未完成`;
    }

    /** state.calendar 正常情况下一定有值；万一为空就落到今天所在的月（只用于统计） */
    function monthFallback() {
        const d = parseDate(TODAY);
        return { y: d.getFullYear(), m: d.getMonth() };
    }

    /** 让「当前月」那一栏滚进视野（只日历视图，表格已删） */
    function scrollToToday(behavior) {
        if (W.calFocusMonth) W.calFocusMonth(behavior);
    }

    /* ============================== 挂到命名空间 ============================== */

    /**
     * 当前视图会用到哪几年的节假日：「↻ 更新节假日」拉这几年的。
     * 日历三栏跨的那几年（可能同时跨两个年份）。
     */
    function holidayYears() {
        const cal = state.calendar || monthFallback();
        return [cal.y - 1, cal.y, cal.y + 1];
    }

    Object.assign(W, { render, updateStat, scrollToToday, holidayYears });
})(window.Work);
