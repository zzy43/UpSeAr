/**
 * 工作系统（5/5）启动与事件
 * ==================================================================
 * 查询视图上的点击分发、工具栏按钮、两个小面板的开合、启动顺序。
 * 必须最后加载：其他文件先把函数挂到 window.Work，这里才开始绑定和启动。
 */

(function (W) {
    'use strict';

    const {
        $, state, board, modal,
        toast, closeModal, isModalOpen,
        hasPendingSave, uploadNow, loadAll,
        applyFont,
        render, holidayYears,
        openItemEditor, cleanEmptyItems,
        renderAssigneeChips, bindAssigneeDrag, openAssigneeDeleter,
        openAssigneeStyleEditor, onStylePreview,
        clearQuery, setQueryRange,
        exportJson, openImport, exportCsv,
        bindCalendar, calToToday
    } = W;

    /* ============================== 查询视图的点击分发 ============================== */

    function onBoardClick(e) {
        // 工作查询视图里的「← 返回」（日历）和「全部」
        if (e.target.closest('#btn-query-back')) {
            clearQuery();
            return;
        }
        if (e.target.closest('#btn-query-all')) {
            setQueryRange('', '');
            return;
        }
    }

    /* ============================== 图片附件悬浮预览 ============================== */

    /**
     * 鼠标停在「图片附件」的链接上（工作查询表、弹层里的附件列表都算），
     * 浮出图片本身看一眼；非图片附件不理会。
     */
    function bindImageTip() {
        const tip = $('image-tip');
        const img = $('image-tip-img');
        if (!tip || !img) return;

        const isImage = (url) => /\.(png|jpe?g|gif|webp|bmp|svg|avif)(\?|#|$)/i.test(url || '');
        let timer = null;

        const hide = () => {
            clearTimeout(timer);
            tip.hidden = true;
        };

        const place = (link) => {
            const rect = link.getBoundingClientRect();
            const w = tip.offsetWidth;
            const h = tip.offsetHeight;

            // 优先放链接右边，右边不够就翻到左边，上下夹在窗口里
            let left = rect.right + 12;
            if (left + w > window.innerWidth - 8) left = Math.max(8, rect.left - w - 12);
            const top = Math.min(Math.max(8, rect.top - 8), Math.max(8, window.innerHeight - h - 8));

            tip.style.left = `${left}px`;
            tip.style.top = `${top}px`;
        };

        const show = (link) => {
            img.src = link.getAttribute('href');
            tip.hidden = false;
            // 图片可能还没解码完，等好了再摆位置
            if (img.complete) place(link);
            else img.onload = () => place(link);
        };

        document.addEventListener('mouseover', (e) => {
            const link = e.target.closest('a.query-file, a.file-name');
            if (!link || !isImage(link.getAttribute('href'))) return;

            clearTimeout(timer);
            timer = setTimeout(() => show(link), 200);
        });

        document.addEventListener('mouseout', (e) => {
            const link = e.target.closest('a.query-file, a.file-name');
            if (!link) return;
            if (e.relatedTarget && link.contains(e.relatedTarget)) return;
            hide();
        });

        img.addEventListener('error', hide);
        document.addEventListener('mousedown', hide);
        // 抓所有滚动容器（表格横滚时预览不能飘）
        window.addEventListener('scroll', hide, true);
    }

    /* ============================== 小面板 ============================== */

    /**
     * 两个「按钮 + 面板」：
     * · 「责任人」→ 开合工具栏上方那一排名字（stayOpen：它不是悬浮小面板，点别处不自动收，
     *   不然拖完一个名字它就没了）；
     * · 「⋯」→ 右上角那个悬浮菜单（点别处或 Esc 关掉）。
     */
    function bindPopovers() {
        const groups = [
            { btn: $('btn-assignee'), panel: $('assignee-bar'), stayOpen: true },
            { btn: $('btn-more'), panel: $('more-menu') }
        ].filter((g) => g.btn && g.panel);

        const closeAll = () => groups.forEach((g) => {
            if (!g.stayOpen) g.panel.hidden = true;
        });

        groups.forEach((g) => {
            g.btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const willOpen = g.panel.hidden;
                closeAll();
                g.panel.hidden = !willOpen;
            });

            g.panel.addEventListener('click', (e) => {
                // 面板内部的点击不要冒泡到 document，否则拖牌子时面板会自己关
                e.stopPropagation();
                // 「更多」里点了菜单项就把菜单收起来
                if (e.target.closest('.menu-item')) g.panel.hidden = true;
            });
        });

        document.addEventListener('click', closeAll);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeAll();
        });
    }

    /* ============================== 更新节假日 ============================== */

    /**
     * 工具栏「‥」→「↻ 更新节假日」：去网上把当前视图用到的那几年的放假安排拉下来。
     *
     * 为什么是手动的：节假日数据一年只变一次，启动时联网只会拖慢打开速度，
     * 所以不自动拉，用户自己点（2026-09-21 用户要求）。
     * 拉取 / 合并 / 缓存都在 work-holidays.js 末尾，这里只负责「点一下 → 报结果」。
     */
    async function updateHolidays() {
        const api = window.WORK_HOLIDAYS_FETCH;
        if (!api) { toast('节假日模块没加载到，看看 js/work-holidays.js 有没有报错'); return; }

        // 当前视图用到的年份：日历三栏跨的那几个年
        const years = holidayYears();
        toast(`正在更新节假日（${years.join('、')} 年）…`);

        let res;
        try {
            res = await api.updateYears(years);
        } catch (e) {
            toast('更新节假日失败：' + ((e && e.message) || e));
            return;
        }

        // 一年都没拉到：没网 / CDN 被拦。本地那份照常用，不影响任何功能
        if (!res.ok) {
            toast(`❌ 更新失败：连不上节假日数据源（${res.failed.join('、')} 年）—— 检查网络后重试`);
            return;
        }

        if (res.added > 0) {
            render();     // 重画一次，标记立刻就出来
            toast(`✅ 更新成功：新补了 ${res.added} 天`
                + (res.missing.length ? `；${res.missing.join('、')} 年还没公布` : '')
                + (res.failed.length ? `；${res.failed.join('、')} 年拉取失败` : ''));
            return;
        }

        if (res.missing.length) {
            // 官方文件里就是空的：放假通知还没发，等公布后再点一次
            toast(`ℹ 没有可更新的：${res.missing.join('、')} 年的放假通知官方还没公布`);
            return;
        }

        toast(`ℹ 已是最新：表里已有 ${years.join('、')} 年的安排（从网上核对过 ${res.got} 条）`);
    }

    /* ============================== 事件绑定 ============================== */

    function bindEvents() {
        board.addEventListener('click', onBoardClick);

        // 查询里的日期范围：改了就重新列一遍
        board.addEventListener('change', (e) => {
            const id = e.target.id;
            if (id !== 'q-from' && id !== 'q-to') return;
            setQueryRange($('q-from').value, $('q-to').value);
        });

        $('btn-today').addEventListener('click', calToToday);
        $('btn-add-item').addEventListener('click', () => openItemEditor(null));
        $('btn-clean-items').addEventListener('click', cleanEmptyItems);
        $('btn-export').addEventListener('click', exportJson);
        $('btn-export-csv').addEventListener('click', exportCsv);
        $('btn-import').addEventListener('click', openImport);
        $('btn-del-assignee').addEventListener('click', openAssigneeDeleter);
        $('btn-style-assignee').addEventListener('click', openAssigneeStyleEditor);

        // 「编辑责任人样式」里改一下输入就更新左边那个预览牌子。
        // ⚠ 绑在 #modal-body 上、**只绑一次** —— 写在 openAssigneeStyleEditor() 里
        //   会每开一次弹层叠一个监听器。
        $('modal-body').addEventListener('input', onStylePreview);

        // 点「工作查询」小框：正在查询的话回到日历
        $('work-query').addEventListener('click', () => {
            if (state.query) clearQuery();
        });

        $('btn-reload').addEventListener('click', async () => {
            // 先把还没传完的改动传上去，再重新拉取，避免刚改的内容被覆盖
            if (hasPendingSave()) await uploadNow();
            await loadAll();
            toast('已从 OSS 重新载入');
        });

        $('btn-holidays').addEventListener('click', updateHolidays);

        // 有改动还没传完就想关页面时拦一下
        window.addEventListener('beforeunload', (e) => {
            if (hasPendingSave()) {
                e.preventDefault();
                e.returnValue = '';
            }
        });

        $('modal-x').addEventListener('click', closeModal);

        // 点弹层外面的背景把弹层关掉。
        // ⚠ 不能写成 `click + e.target === modal`：在输入框里用鼠标**框选文字**时，
        //   如果拖出了卡片再松手，click 会打在「按下点和松开点的共同祖先」上
        //   （也就是这个背景），弹层就会莫名其妙自己关掉 —— 看着像「闪退」。
        //   所以必须确认**按下和松开都在背景上**才算点背景（2026-09-21 修）。
        let downOnBackdrop = false;
        modal.addEventListener('mousedown', (e) => {
            downOnBackdrop = (e.target === modal);
        });
        modal.addEventListener('mouseup', (e) => {
            const onBackdrop = (e.target === modal);
            if (downOnBackdrop && onBackdrop) closeModal();
            downOnBackdrop = false;
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isModalOpen()) closeModal();
            // 弹层里 Ctrl/Cmd + Enter 直接保存
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && isModalOpen()) {
                const primary = $('modal-foot').querySelector('.btn.primary');
                if (primary) primary.click();
            }
        });
    }

    /* ============================== 启动 ============================== */

    bindEvents();
    bindPopovers();
    bindAssigneeDrag();
    bindCalendar();
    bindImageTip();
    renderAssigneeChips();
    applyFont();
    loadAll().catch((e) => {
        console.error('工作系统初始化失败：', e);
        toast('初始化失败：' + e.message);
    });
})(window.Work);
