/* Ôn tập Tư tưởng Hồ Chí Minh - ứng dụng trắc nghiệm thuần HTML/CSS/JS */
(function () {
  'use strict';

  var STORAGE_KEY = 'tthcm_progress_v1';
  var EXAM_MINUTES = 45;
  var EXAM_SIZE = 40;
  var EXAM_DIST = { 1: 3, 2: 6, 3: 8, 4: 7, 5: 6, 6: 10 };

  var EXAMS = [window.TTHCM_DE1, window.TTHCM_DE2, window.TTHCM_DE3].filter(Boolean);
  var EXAM_BYID = {};
  var EXAM_QBYID = {};
  EXAMS.forEach(function (ex) {
    EXAM_BYID[ex.id] = ex;
    ex.questions.forEach(function (q) {
      q.examPaper = true;
      q.examId = ex.id;
      q.examName = ex.name;
      EXAM_QBYID[q.id] = q;
    });
  });

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var DATA = (window.TTHCM_DATA && window.TTHCM_DATA.chapters) || {};
  var CHAPTERS = Object.keys(DATA).map(function (k) { return DATA[k]; })
    .sort(function (a, b) { return a.id - b.id; });

  var ALL_QUESTIONS = [];
  CHAPTERS.forEach(function (ch) {
    (ch.questions || []).forEach(function (q) {
      q.chapter = ch.id;
      q.chapterTitle = ch.title;
      ALL_QUESTIONS.push(q);
    });
  });
  var QBYID = {};
  ALL_QUESTIONS.forEach(function (q) { QBYID[q.id] = q; });

  var LEVEL_LABEL = { 'nho': 'Nhớ', 'hieu': 'Hiểu & phân tích', 'van-dung': 'Vận dụng' };
  var LEVEL_SHORT = { 'nho': 'Nhớ', 'hieu': 'Hiểu', 'van-dung': 'Vận dụng' };

  var store = loadStore();
  var session = null;
  var timerId = null;
  var currentChapter = 1;
  var levelFilter = { 'nho': true, 'hieu': true, 'van-dung': true };
  var app = document.getElementById('app');

  /* ---------- tiện ích ---------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }

  function fmtDate(ts) {
    var d = new Date(ts);
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function fmtClock(sec) {
    if (sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function loadStore() {
    var base = { q: {}, history: [], exam: null, theme: 'light' };
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      return {
        q: parsed.q || {},
        history: Array.isArray(parsed.history) ? parsed.history : [],
        exam: parsed.exam || null,
        theme: parsed.theme === 'dark' ? 'dark' : 'light'
      };
    } catch (e) {
      return base;
    }
  }

  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) { /* đầy bộ nhớ */ }
  }

  function recOf(qid) {
    return store.q[qid] || { seen: 0, right: 0, wrong: 0, lastCorrect: null, marked: false };
  }

  function recordAnswer(qid, correct) {
    var rec = store.q[qid] || { seen: 0, right: 0, wrong: 0, lastCorrect: null, marked: false };
    rec.seen += 1;
    if (correct) rec.right += 1; else rec.wrong += 1;
    rec.lastCorrect = correct;
    store.q[qid] = rec;
    saveStore();
  }

  function toggleMark(qid) {
    var rec = store.q[qid] || { seen: 0, right: 0, wrong: 0, lastCorrect: null, marked: false };
    rec.marked = !rec.marked;
    store.q[qid] = rec;
    saveStore();
    return rec.marked;
  }

  function wrongQuestions(chapterId) {
    return ALL_QUESTIONS.filter(function (q) {
      var r = store.q[q.id];
      if (!r || r.lastCorrect !== false) return false;
      return chapterId ? q.chapter === chapterId : true;
    });
  }

  function markedQuestions(chapterId) {
    return ALL_QUESTIONS.filter(function (q) {
      var r = store.q[q.id];
      return r && r.marked && (!chapterId || q.chapter === chapterId);
    });
  }

  function examWrongQuestions(exam) {
    return exam.questions.filter(function (q) {
      var r = store.q[q.id];
      return r && r.lastCorrect === false;
    });
  }

  function examMarkedQuestions(exam) {
    return exam.questions.filter(function (q) {
      var r = store.q[q.id];
      return r && r.marked;
    });
  }

  function examStats(exam) {
    var answered = 0, right = 0, unique = 0;
    exam.questions.forEach(function (q) {
      var r = store.q[q.id];
      if (!r || !r.seen) return;
      unique += 1;
      answered += r.seen;
      right += r.right;
    });
    return { unique: unique, answered: answered, right: right, accuracy: pct(right, answered) };
  }

  function overallStats() {
    var answered = 0, right = 0, seenUnique = 0;
    Object.keys(store.q).forEach(function (id) {
      var r = store.q[id];
      if (!r.seen) return;
      seenUnique += 1;
      answered += r.seen;
      right += r.right;
    });
    return { answered: answered, right: right, unique: seenUnique, accuracy: pct(right, answered) };
  }

  function weakSections(limit) {
    var agg = {};
    ALL_QUESTIONS.forEach(function (q) {
      var r = store.q[q.id];
      if (!r || !r.seen) return;
      var key = q.section;
      if (!agg[key]) agg[key] = { section: q.section, title: q.sectionTitle, chapter: q.chapter, seen: 0, right: 0 };
      agg[key].seen += r.seen;
      agg[key].right += r.right;
    });
    return Object.keys(agg).map(function (k) { return agg[k]; })
      .filter(function (x) { return x.seen >= 2; })
      .map(function (x) { x.rate = pct(x.right, x.seen); return x; })
      .sort(function (a, b) { return a.rate - b.rate; })
      .slice(0, limit || 5);
  }

  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1800);
  }

  function setTheme(theme) {
    store.theme = theme;
    saveStore();
    document.documentElement.setAttribute('data-theme', theme);
    var icon = document.getElementById('themeIcon');
    if (icon) icon.textContent = theme === 'dark' ? '☀' : '◐';
  }

  /* ---------- trang chủ ---------- */

  function renderHome() {
    stopTimer();
    session = null;
    var st = overallStats();
    var wrongAll = wrongQuestions();
    var markedAll = markedQuestions();
    var weak = weakSections(5);
    var resume = canResumeExam();

    var html = '' +
      '<section class="hero">' +
        '<div class="eyebrow">Trắc nghiệm ôn tập</div>' +
        '<h1>Tư tưởng Hồ Chí Minh</h1>' +
        '<p class="lead">' + ALL_QUESTIONS.length + ' câu hỏi bám theo giáo trình, chia theo chương, mục và mức độ. Luyện theo chương hoặc thi thử 40 câu trong 45 phút.</p>' +
      '</section>' +
      '<div class="stat-row">' +
        '<div class="stat"><div class="value">' + st.unique + '</div><div class="label">Câu đã làm</div></div>' +
        '<div class="stat"><div class="value">' + st.right + '</div><div class="label">Lượt trả lời đúng</div></div>' +
        '<div class="stat"><div class="value">' + st.accuracy + '%</div><div class="label">Độ chính xác</div></div>' +
        '<div class="stat"><div class="value">' + markedAll.length + '</div><div class="label">Câu đánh dấu</div></div>' +
      '</div>' +
      (resume ?
      '<div class="panel"><div class="panel-head"><h3>Bài thi đang dở</h3><span class="badge badge-warn">còn ' + fmtClock(resume.remaining) + '</span></div>' +
      '<p class="small muted">Bạn có một bài ' + (EXAM_BYID[resume.kind] ? 'thi thử ' + esc(EXAM_BYID[resume.kind].name) : 'thi thử') + ' chưa nộp. Hết giờ làm sẽ tự động nộp bài.</p>' +
      '<div class="btn-row"><button class="btn btn-primary" id="resumeExam">Tiếp tục bài thi</button><button class="btn btn-ghost" id="discardExam">Bỏ bài thi</button></div></div>' : '') +
      '<div class="card-grid">' +
        EXAMS.map(function (ex) {
          var st = examStats(ex);
          return '<button class="action-card exam-card" id="go' + cap(ex.id) + '">' +
            '<span class="title">' + esc(ex.name) + (ex.meta.code ? ' · mã đề ' + esc(ex.meta.code) : '') + '</span>' +
            '<span class="desc">' + ex.questions.length + '/' + ex.meta.totalQuestions + ' câu · ' + ex.meta.minutes + ' phút · làm cả đề hoặc thi thử.</span>' +
            '<span class="meta">' + (st.unique ? st.unique + '/' + ex.questions.length + ' câu đã làm · ' + st.accuracy + '% đúng →' : 'Vào ' + esc(ex.name) + ' →') + '</span>' +
          '</button>';
        }).join('') +
        '<button class="action-card" id="goExam">' +
          '<span class="title">Thi thử</span>' +
          '<span class="desc">' + EXAM_SIZE + ' câu ngẫu nhiên từ cả 6 chương, tính giờ ' + EXAM_MINUTES + ' phút.</span>' +
          '<span class="meta">Bắt đầu thi →</span>' +
        '</button>' +
        '<button class="action-card" id="goPractice">' +
          '<span class="title">Luyện theo chương</span>' +
          '<span class="desc">Chọn chương, chọn mục, lọc mức độ Nhớ – Hiểu – Vận dụng.</span>' +
          '<span class="meta">Chọn chương →</span>' +
        '</button>' +
        '<button class="action-card" id="goWrong">' +
          '<span class="title">Làm lại câu sai</span>' +
          '<span class="desc">Ôn lại những câu sai gần đây trên toàn bộ ngân hàng câu hỏi.</span>' +
          '<span class="meta">' + (wrongAll.length ? wrongAll.length + ' câu đang sai →' : 'Chưa có câu sai →') + '</span>' +
        '</button>' +
        '<button class="action-card" id="goMarked">' +
          '<span class="title">Câu đã đánh dấu</span>' +
          '<span class="desc">Những câu bạn đánh dấu là khó để xem lại bất cứ lúc nào.</span>' +
          '<span class="meta">' + (markedAll.length ? markedAll.length + ' câu →' : 'Chưa đánh dấu câu nào →') + '</span>' +
        '</button>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h2>Mục đang yếu</h2><span class="small muted">xếp theo độ chính xác</span></div>' +
        (weak.length ? '<div class="weak-list">' + weak.map(function (w) {
          return '<div class="weak-row"><span>Ch. ' + w.chapter + ' · ' + esc(w.title) + '</span>' +
            '<span class="bar"><i style="width:' + w.rate + '%"></i></span>' +
            '<span class="rate">' + w.rate + '%</span></div>';
        }).join('') + '</div>' :
        '<div class="empty">Làm vài câu ở các mục khác nhau rồi quay lại đây để xem mục nào đang yếu.</div>') +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h2>Lịch sử điểm</h2><button class="btn btn-sm btn-ghost" id="goHistory">Xem tất cả</button></div>' +
        (store.history.length ? historyRows(store.history.slice(0, 4)) :
        '<div class="empty">Chưa có lượt luyện tập nào được lưu.</div>') +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Dữ liệu trên máy này</h3></div>' +
        '<p class="small muted">Tiến độ, câu đánh dấu và lịch sử điểm được lưu trong localStorage của trình duyệt. Muốn làm bài trên thiết bị khác mà vẫn giữ tiến độ: bấm <b>Xuất tiến độ</b> ở máy này, rồi <b>Nhập tiến độ</b> ở máy kia. Xóa tiến độ sẽ không thể hoàn tác.</p>' +
        '<div class="btn-row"><button class="btn" id="exportProgress">Xuất tiến độ</button><button class="btn" id="importProgress">Nhập tiến độ</button></div>' +
        '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
        '<button class="btn btn-danger" id="clearProgress">Xóa tiến độ</button>' +
      '</div>';

    app.innerHTML = html;

    on('goExam', function () { startExam(); });
    EXAMS.forEach(function (ex) { on('go' + cap(ex.id), function () { renderExam(ex); }); });
    on('goPractice', function () { renderChapter(currentChapter); });
    on('goWrong', function () {
      if (!wrongAll.length) { toast('Chưa có câu sai nào'); return; }
      startSession('wrong', shuffle(wrongAll), 'Làm lại câu sai (toàn bộ)');
    });
    on('goMarked', function () {
      if (!markedAll.length) { toast('Chưa đánh dấu câu nào'); return; }
      startSession('marked', shuffle(markedAll), 'Câu đã đánh dấu');
    });
    on('goHistory', function () { renderHistory(); });
    on('clearProgress', confirmClear);
    on('exportProgress', exportProgress);
    on('importProgress', function () {
      var input = document.getElementById('importFile');
      if (input) input.click();
    });
    var importInput = document.getElementById('importFile');
    if (importInput) importInput.addEventListener('change', onImportFile);
    if (resume) {
      on('resumeExam', resumeExam);
      on('discardExam', function () { store.exam = null; saveStore(); renderHome(); });
    }
  }

  /* ---------- Đề thi tham khảo ---------- */

  function renderExam(exam) {
    stopTimer();
    session = null;
    var st = examStats(exam);
    var wrong = examWrongQuestions(exam);
    var marked = examMarkedQuestions(exam);

    var html = '' +
      '<button class="back-link" id="back">← Trang chủ</button>' +
      '<section class="hero">' +
        '<div class="eyebrow">Đề thi tham khảo</div>' +
        '<h1>' + esc(exam.name) + '</h1>' +
        '<p class="lead">' + esc(exam.meta.exam) + ' · ' + esc(exam.meta.subject) + (exam.meta.code ? ' · mã đề ' + esc(exam.meta.code) : '') + '</p>' +
      '</section>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Thông tin đề thi</h3><span class="badge badge-accent">' + exam.questions.length + '/' + exam.meta.totalQuestions + ' câu</span></div>' +
        '<div class="exam-meta-grid">' +
          (exam.meta.school ? '<div><b>Trường:</b> ' + esc(exam.meta.school) + '</div>' : '') +
          (exam.meta.faculty ? '<div><b>Khoa:</b> ' + esc(exam.meta.faculty) + '</div>' : '') +
          '<div><b>Học phần:</b> ' + esc(exam.meta.subject) + '</div>' +
          '<div><b>Hình thức:</b> ' + exam.meta.totalQuestions + ' câu trắc nghiệm · ' + exam.meta.minutes + ' phút</div>' +
        '</div>' +
        '<p class="small muted" style="margin:10px 0 0">' + esc(exam.meta.note) + '.</p>' +
      '</div>' +
      (exam.meta.missing ? '<div class="exam-warn"><b>Ảnh chụp thiếu:</b> ' + esc(exam.meta.missing) + '</div>' : '') +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Tiến độ ' + esc(exam.name) + '</h3><span class="badge ' + (st.answered ? (st.accuracy >= 70 ? 'badge-ok' : 'badge-bad') : '') + '">' + (st.answered ? st.accuracy + '% đúng' : 'chưa làm') + '</span></div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct(st.unique, exam.questions.length) + '%"></div></div>' +
        '<div class="exam-stats"><span><b>' + st.unique + '</b>/' + exam.questions.length + ' câu đã làm</span><span><b>' + st.right + '</b> lượt đúng</span><span><b>' + (st.answered - st.right) + '</b> lượt sai</span></div>' +
        '<div class="btn-row" style="margin-top:14px">' +
          '<button class="btn btn-primary" id="' + exam.id + 'Practice">Làm cả đề (' + exam.questions.length + ' câu)</button>' +
          '<button class="btn" id="' + exam.id + 'Exam">Thi thử ' + esc(exam.name) + ' (' + exam.meta.minutes + ' phút)</button>' +
          '<button class="btn" id="' + exam.id + 'Wrong"' + (wrong.length ? '' : ' disabled') + '>Câu sai (' + wrong.length + ')</button>' +
          '<button class="btn" id="' + exam.id + 'Marked"' + (marked.length ? '' : ' disabled') + '>Câu đánh dấu (' + marked.length + ')</button>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Danh sách câu</h3><span class="small muted">bấm số câu để làm từ đó</span></div>' +
        '<div class="exam-grid">' + exam.questions.map(function (q, i) {
          var r = store.q[q.id];
          var cls = r && r.lastCorrect === true ? 'ok' : r && r.lastCorrect === false ? 'bad' : '';
          return '<button class="' + cls + '" data-examq="' + i + '">' + q.number + '</button>';
        }).join('') + '</div>' +
        '<div class="exam-legend"><span><i class="ok"></i>đúng lần cuối</span><span><i class="bad"></i>sai lần cuối</span><span><i></i>chưa làm</span></div>' +
      '</div>';

    app.innerHTML = html;
    on('back', renderHome);
    on(exam.id + 'Practice', function () { startSession(exam.id, exam.questions.slice(), exam.name + ' · ' + exam.questions.length + ' câu', true); });
    on(exam.id + 'Exam', function () { startExamPaper(exam); });
    on(exam.id + 'Wrong', function () { if (wrong.length) startSession(exam.id + '-wrong', shuffle(wrong), exam.name + ' · câu sai'); });
    on(exam.id + 'Marked', function () { if (marked.length) startSession(exam.id + '-marked', shuffle(marked), exam.name + ' · câu đánh dấu'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-examq]'), function (b) {
      b.addEventListener('click', function () {
        var i = parseInt(b.getAttribute('data-examq'), 10);
        startSession(exam.id, exam.questions.slice(i), exam.name + ' · từ câu ' + (i + 1), true);
      });
    });
  }

  function historyRows(list) {
    if (!list.length) return '<div class="empty">Chưa có lịch sử.</div>';
    return '<div class="history-list">' + list.map(function (h) {
      return '<div class="history-row"><span>' + esc(h.label) + '<br><span class="muted small">' + fmtDate(h.ts) + '</span></span>' +
        '<span class="score">' + h.score + '/' + h.total + ' · ' + pct(h.score, h.total) + '%</span></div>';
    }).join('') + '</div>';
  }

  function renderHistory() {
    stopTimer();
    app.innerHTML =
      '<button class="back-link" id="back">← Trang chủ</button>' +
      '<h1>Lịch sử điểm</h1>' +
      '<div class="panel">' + historyRows(store.history) + '</div>';
    on('back', renderHome);
  }

  /* ---------- chọn chương / mục ---------- */

  function renderChapter(chId) {
    stopTimer();
    session = null;
    currentChapter = chId;
    var ch = DATA[chId];
    if (!ch) { renderHome(); return; }
    var levels = Object.keys(levelFilter).filter(function (l) { return levelFilter[l]; });
    var qs = (ch.questions || []).filter(function (q) { return levels.indexOf(q.level) >= 0; });
    var chWrong = wrongQuestions(chId);
    var chMarked = markedQuestions(chId);

    var html = '' +
      '<button class="back-link" id="back">← Trang chủ</button>' +
      '<h1>' + esc(ch.title) + '</h1>' +
      '<p class="muted small">Trang PDF ' + ch.pages[0] + '–' + ch.pages[1] + ' · ' + (ch.questions || []).length + ' câu hỏi · ' + (ch.sections || []).length + ' mục</p>' +
      '<div class="chapter-tabs">' + CHAPTERS.map(function (c) {
        return '<button class="chapter-tab' + (c.id === chId ? ' active' : '') + '" data-ch="' + c.id + '">Chương ' + c.id + '</button>';
      }).join('') + '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Luyện cả chương</h3><span class="badge badge-accent">' + qs.length + ' câu</span></div>' +
        '<p class="small muted">Lọc theo mức độ:</p>' +
        '<div class="chip-row">' + Object.keys(LEVEL_LABEL).map(function (l) {
          return '<button class="chip' + (levelFilter[l] ? ' active' : '') + '" data-level="' + l + '">' + LEVEL_LABEL[l] + '</button>';
        }).join('') + '</div>' +
        '<div class="btn-row">' +
          '<button class="btn btn-primary" id="practiceChapter"' + (qs.length ? '' : ' disabled') + '>Luyện ' + qs.length + ' câu</button>' +
          '<button class="btn" id="practiceWrong"' + (chWrong.length ? '' : ' disabled') + '>Làm lại câu sai (' + chWrong.length + ')</button>' +
          '<button class="btn" id="practiceMarked"' + (chMarked.length ? '' : ' disabled') + '>Câu đánh dấu (' + chMarked.length + ')</button>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Theo từng mục</h3><span class="small muted">bấm để luyện riêng mục đó</span></div>' +
        '<div class="section-list">' + (ch.sections || []).map(function (s) {
          var all = (ch.questions || []).filter(function (q) { return q.section === s.id; });
          var filtered = all.filter(function (q) { return levels.indexOf(q.level) >= 0; });
          var seen = 0, right = 0;
          all.forEach(function (q) { var r = store.q[q.id]; if (r && r.seen) { seen += r.seen; right += r.right; } });
          var badge = seen ? '<span class="badge ' + (pct(right, seen) >= 70 ? 'badge-ok' : 'badge-bad') + '">' + pct(right, seen) + '%</span>' : '<span class="badge">chưa làm</span>';
          return '<div class="section-row"><div class="info"><div class="name">' + esc(s.title) + '</div>' +
            '<div class="sub">' + all.length + ' câu' + (filtered.length !== all.length ? ' · ' + filtered.length + ' câu theo bộ lọc' : '') + '</div></div>' +
            '<div class="right">' + badge + '<button class="btn btn-sm" data-section="' + esc(s.id) + '"' + (filtered.length ? '' : ' disabled') + '>Luyện</button></div></div>';
        }).join('') + '</div>' +
      '</div>';

    app.innerHTML = html;
    on('back', renderHome);
    Array.prototype.forEach.call(document.querySelectorAll('.chapter-tab'), function (b) {
      b.addEventListener('click', function () { renderChapter(parseInt(b.getAttribute('data-ch'), 10)); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-level]'), function (b) {
      b.addEventListener('click', function () {
        var l = b.getAttribute('data-level');
        levelFilter[l] = !levelFilter[l];
        if (!Object.keys(levelFilter).some(function (k) { return levelFilter[k]; })) levelFilter[l] = true;
        renderChapter(chId);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-section]'), function (b) {
      b.addEventListener('click', function () {
        var sid = b.getAttribute('data-section');
        var list = (ch.questions || []).filter(function (q) { return q.section === sid && levels.indexOf(q.level) >= 0; });
        var sec = (ch.sections || []).filter(function (s) { return s.id === sid; })[0];
        if (list.length) startSession('section', shuffle(list), 'Ch.' + chId + ' · ' + (sec ? sec.title : sid));
      });
    });
    on('practiceChapter', function () { if (qs.length) startSession('chapter', shuffle(qs), 'Chương ' + chId + ' · cả chương'); });
    on('practiceWrong', function () { if (chWrong.length) startSession('wrong', shuffle(chWrong), 'Chương ' + chId + ' · câu sai'); });
    on('practiceMarked', function () { if (chMarked.length) startSession('marked', shuffle(chMarked), 'Chương ' + chId + ' · đánh dấu'); });
  }

  /* ---------- phiên luyện / thi ---------- */

  function buildItems(questions, savedOptionOrders, keepOrder) {
    return questions.map(function (q, i) {
      var opts = q.options.map(function (o, oi) { return { text: o.text, correct: !!o.correct, why: o.why || '', oi: oi }; });
      opts = savedOptionOrders ? savedOptionOrders[i].map(function (oi) { return opts[oi]; }) : (keepOrder ? opts : shuffle(opts));
      return { q: q, opts: opts, chosen: null, answered: false };
    });
  }

  function startSession(mode, questions, label, keepOrder) {
    session = {
      mode: mode,
      label: label,
      items: buildItems(questions, null, keepOrder),
      index: 0,
      startedAt: Date.now(),
      finished: false,
      isExam: false
    };
    renderSession();
  }

  function examDistribution() {
    var picked = [];
    var used = {};
    CHAPTERS.forEach(function (ch) {
      var pool = shuffle((ch.questions || []).filter(function (q) { return !used[q.id]; }));
      var n = EXAM_DIST[ch.id] || 0;
      for (var i = 0; i < n && i < pool.length; i++) {
        picked.push(pool[i]);
        used[pool[i].id] = true;
      }
    });
    if (picked.length < EXAM_SIZE) {
      var rest = shuffle(ALL_QUESTIONS.filter(function (q) { return !used[q.id]; }));
      while (picked.length < EXAM_SIZE && rest.length) {
        var q = rest.pop();
        picked.push(q);
        used[q.id] = true;
      }
    }
    return shuffle(picked).slice(0, EXAM_SIZE);
  }

  function startExam(saved) {
    if (saved && EXAM_BYID[saved.kind]) { startExamPaper(EXAM_BYID[saved.kind], saved); return; }
    var questions, optionOrders, chosen, deadline, startedAt;
    if (saved) {
      questions = saved.qids.map(function (id) { return QBYID[id]; }).filter(Boolean);
      optionOrders = saved.optionOrders;
      chosen = saved.chosen;
      deadline = saved.deadline;
      startedAt = saved.startedAt;
    } else {
      questions = examDistribution();
      optionOrders = null;
      chosen = null;
      deadline = Date.now() + EXAM_MINUTES * 60 * 1000;
      startedAt = Date.now();
    }
    session = {
      mode: 'exam',
      examKind: 'chapter',
      historyLabel: 'Thi thử · ' + questions.length + ' câu / ' + EXAM_MINUTES + ' phút',
      label: 'Thi thử ' + questions.length + ' câu',
      items: buildItems(questions, optionOrders),
      index: saved ? saved.index : 0,
      startedAt: startedAt,
      deadline: deadline,
      finished: false,
      isExam: true,
      submitted: false
    };
    if (chosen) {
      chosen.forEach(function (c, i) { if (session.items[i] && c != null) session.items[i].chosen = c; });
    }
    saveExamState();
    renderSession();
  }

  function startExamPaper(exam, saved) {
    var questions, optionOrders, chosen, deadline, startedAt;
    if (saved) {
      questions = saved.qids.map(function (id) { return EXAM_QBYID[id]; }).filter(Boolean);
      optionOrders = saved.optionOrders;
      chosen = saved.chosen;
      deadline = saved.deadline;
      startedAt = saved.startedAt;
    } else {
      questions = exam.questions.slice();
      optionOrders = null;
      chosen = null;
      deadline = Date.now() + exam.meta.minutes * 60 * 1000;
      startedAt = Date.now();
    }
    session = {
      mode: 'exam',
      examKind: exam.id,
      historyLabel: 'Thi thử ' + exam.name + ' · ' + questions.length + ' câu / ' + exam.meta.minutes + ' phút',
      label: exam.name + ' · thi thử ' + questions.length + ' câu',
      items: buildItems(questions, optionOrders, true),
      index: saved ? saved.index : 0,
      startedAt: startedAt,
      deadline: deadline,
      finished: false,
      isExam: true,
      submitted: false
    };
    if (chosen) {
      chosen.forEach(function (c, i) { if (session.items[i] && c != null) session.items[i].chosen = c; });
    }
    saveExamState();
    renderSession();
  }

  function saveExamState() {
    if (!session || !session.isExam || session.submitted) return;
    store.exam = {
      kind: session.examKind || 'chapter',
      qids: session.items.map(function (it) { return it.q.id; }),
      optionOrders: session.items.map(function (it) { return it.opts.map(function (o) { return o.oi; }); }),
      chosen: session.items.map(function (it) { return it.chosen; }),
      index: session.index,
      deadline: session.deadline,
      startedAt: session.startedAt
    };
    saveStore();
  }

  function canResumeExam() {
    if (!store.exam) return false;
    var remaining = Math.round((store.exam.deadline - Date.now()) / 1000);
    if (remaining <= 0) { store.exam = null; saveStore(); return false; }
    return { remaining: remaining, kind: store.exam.kind || 'chapter' };
  }

  function resumeExam() {
    if (store.exam) startExam(store.exam);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(function () {
      if (!session || session.mode !== 'exam' || session.submitted) { stopTimer(); return; }
      var remaining = Math.round((session.deadline - Date.now()) / 1000);
      var el = document.getElementById('examTimer');
      if (el) {
        el.textContent = fmtClock(remaining);
        if (remaining <= 300) el.classList.add('low');
      }
      if (remaining <= 0) {
        stopTimer();
        submitExam(true);
      }
    }, 1000);
  }

  function renderSession() {
    if (!session) { renderHome(); return; }
    var it = session.items[session.index];
    var q = it.q;
    var total = session.items.length;
    var isExam = session.isExam;
    var rec = recOf(q.id);
    var progress = isExam ? pct(session.items.filter(function (x) { return x.chosen != null; }).length, total) : pct(session.index + (it.answered ? 1 : 0), total);

    var html = '' +
      '<div class="quiz-top">' +
        '<button class="back-link" id="quit" style="margin:0">← Thoát</button>' +
        '<span class="label">' + esc(session.label) + '</span>' +
        (isExam ? '<span class="exam-timer" id="examTimer">' + fmtClock(Math.round((session.deadline - Date.now()) / 1000)) + '</span>' :
          '<span class="label">' + (session.index + 1) + '/' + total + '</span>') +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + progress + '%"></div></div>' +
      (isExam ? '<p class="small muted">Chọn đáp án rồi bấm “Nộp bài” khi xong. Bài thi không chấm ngay từng câu.</p>' : '') +
      '<div class="question-card">' +
        '<div class="q-meta">' +
          (q.examPaper ? '<span class="badge badge-accent">' + esc(q.examName) + ' · câu ' + q.number + '</span>' : '<span class="badge badge-accent">Chương ' + q.chapter + '</span>') +
          '<span class="badge">' + esc(q.section) + '</span>' +
          (q.level ? '<span class="badge">' + (LEVEL_SHORT[q.level] || q.level) + '</span>' : '') +
          '<span class="badge">Trang PDF ' + q.page + '</span>' +
        '</div>' +
        (it.answered && !isExam ? '<div class="feedback-banner ' + (optionCorrect(it, it.chosen) ? 'ok' : 'bad') + '">' + (optionCorrect(it, it.chosen) ? 'Chính xác' : 'Chưa đúng') + '</div>' : '') +
        '<div class="q-text">' + esc(q.question) + '</div>' +
        (q.note ? '<div class="q-note"><b>Lưu ý:</b> ' + esc(q.note) + '</div>' : '') +
        '<div class="option-list">' + it.opts.map(function (o, oi) {
          var cls = '';
          if (it.answered && !isExam) {
            if (o.correct) cls = ' correct';
            else if (oi === it.chosen) cls = ' wrong';
          } else if (it.chosen === oi) cls = ' selected';
          return '<button class="option' + cls + '" data-opt="' + oi + '"' + (it.answered && !isExam ? ' disabled' : '') + '>' +
            '<span class="key">' + String.fromCharCode(65 + oi) + '</span><span>' + esc(o.text) + '</span></button>';
        }).join('') + '</div>' +
        (it.answered && !isExam ? '<div class="answer-explain">' + it.opts.map(function (o, oi) {
          var kind = o.correct ? 'ok' : (oi === it.chosen ? 'bad' : '');
          var title = o.correct ? 'Đúng' : (oi === it.chosen ? 'Bạn chọn – sai' : 'Sai');
          return '<div class="explain-item ' + kind + '"><div class="why-title">' + title + ' · ' + esc(o.text) + '</div>' +
            '<div class="why-text">' + esc(o.why) + '</div></div>';
        }).join('') + '</div>' : '') +
        (it.answered && !isExam ? '<div class="source-line"><span><strong>Nguồn:</strong> ' + (q.examPaper ? esc(q.examName) + ' · mục ' + esc(q.section) + ' · ' : '') + esc(q.sectionTitle) + ' · trang PDF ' + q.page + '</span>' +
          '<span><strong>Căn cứ:</strong> “' + esc(q.quote) + '”</span></div>' : '') +
      '</div>' +
      '<div class="quiz-nav">' +
        '<div style="display:flex;gap:4px;align-items:center">' +
          '<button class="mark-btn' + (rec.marked ? ' on' : '') + '" id="mark" title="Đánh dấu câu khó" aria-label="Đánh dấu câu khó">' + (rec.marked ? '★' : '☆') + '</button>' +
          (isExam ? '<button class="btn btn-sm btn-ghost" id="prev"' + (session.index === 0 ? ' disabled' : '') + '>Câu trước</button>' : '') +
        '</div>' +
        '<div class="btn-row" style="justify-content:flex-end">' +
          (!isExam && !it.answered ? '<span class="kbd-hint">Chọn một đáp án để chấm ngay</span>' : '') +
          (!isExam && !it.answered ? '' : (isExam && session.index >= total - 1 ? '' : '<button class="btn btn-primary" id="next">' + (session.index >= total - 1 ? 'Hoàn thành' : 'Câu tiếp →') + '</button>')) +
          (isExam ? '<button class="btn btn-primary" id="submitExam">Nộp bài</button>' : '') +
        '</div>' +
      '</div>' +
      (isExam ? '<div class="panel" style="margin-top:18px"><div class="panel-head"><h3>Bảng câu</h3><span class="small muted">' + session.items.filter(function (x) { return x.chosen != null; }).length + '/' + total + ' đã chọn</span></div><div class="palette">' +
        session.items.map(function (x, i) { return '<button data-jump="' + i + '" class="' + (x.chosen != null ? 'answered ' : '') + (i === session.index ? 'current' : '') + '">' + (i + 1) + '</button>'; }).join('') + '</div></div>' : '');

    app.innerHTML = html;

    on('quit', function () {
      if (isExam) {
        if (!confirm('Thoát bài thi? Bài đang làm sẽ được lưu để tiếp tục sau.')) return;
        saveExamState();
        stopTimer();
        session = null;
        renderHome();
      } else if (session.items.some(function (x) { return x.answered; })) {
        if (!confirm('Thoát phiên luyện này? Tiến độ từng câu đã được lưu.')) return;
        session = null;
        renderHome();
      } else {
        session = null;
        renderHome();
      }
    });
    on('mark', function () {
      var on = toggleMark(q.id);
      document.getElementById('mark').classList.toggle('on', on);
      document.getElementById('mark').textContent = on ? '★' : '☆';
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-opt]'), function (b) {
      b.addEventListener('click', function () { chooseOption(parseInt(b.getAttribute('data-opt'), 10)); });
    });
    on('check', function () { if (!it.answered) chooseOption(it.chosen, true); });
    on('next', function () {
      if (!isExam && !it.answered) { toast('Hãy chọn đáp án trước'); return; }
      if (session.index >= total - 1) {
        if (isExam) submitExam(false);
        else finishPractice();
        return;
      }
      session.index += 1;
      if (isExam) saveExamState();
      renderSession();
    });
    on('prev', function () { if (session.index > 0) { session.index -= 1; saveExamState(); renderSession(); } });
    on('submitExam', function () { submitExam(false); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-jump]'), function (b) {
      b.addEventListener('click', function () { session.index = parseInt(b.getAttribute('data-jump'), 10); saveExamState(); renderSession(); });
    });
    if (isExam) startTimer();
  }

  function optionCorrect(item, oi) {
    return oi != null && item.opts[oi] && item.opts[oi].correct;
  }

  function chooseOption(oi, force) {
    if (!session) return;
    var it = session.items[session.index];
    if (it.answered && !session.isExam) return;
    if (session.isExam) {
      it.chosen = oi;
      saveExamState();
      renderSession();
      return;
    }
    if (oi == null) return;
    it.chosen = oi;
    it.answered = true;
    recordAnswer(it.q.id, !!it.opts[oi].correct);
    renderSession();
  }

  function finishPractice() {
    var items = session.items;
    var answered = items.filter(function (x) { return x.answered; });
    var right = answered.filter(function (x) { return x.opts[x.chosen] && x.opts[x.chosen].correct; }).length;
    store.history.unshift({ ts: Date.now(), mode: session.mode, label: session.label, score: right, total: items.length });
    store.history = store.history.slice(0, 100);
    saveStore();
    var wrong = items.filter(function (x) { return !(x.opts[x.chosen] && x.opts[x.chosen].correct); });
    renderPracticeResult(right, items.length, wrong);
  }

  function renderPracticeResult(right, total, wrongItems) {
    var label = session.label;
    var mode = session.mode;
    var allQs = session.items.map(function (x) { return x.q; });
    session = null;
    app.innerHTML =
      '<div class="result-hero">' +
        '<div class="small muted">' + esc(label) + '</div>' +
        '<div class="result-score">' + right + '/' + total + '</div>' +
        '<p>Độ chính xác ' + pct(right, total) + '% · đã lưu vào lịch sử điểm</p>' +
      '</div>' +
      '<div class="btn-row" style="justify-content:center">' +
        (wrongItems.length ? '<button class="btn btn-primary" id="redoWrong">Làm lại ' + wrongItems.length + ' câu sai</button>' : '') +
        '<button class="btn" id="again">Làm lại từ đầu</button>' +
        '<button class="btn btn-ghost" id="home">Về trang chủ</button>' +
      '</div>';
    on('home', renderHome);
    on('again', function () {
      if (EXAM_BYID[mode]) startSession(mode, allQs, label + ' · làm lại', true);
      else startSession(mode, shuffle(allQs), label + ' · làm lại');
    });
    on('redoWrong', function () {
      var qs = shuffle(wrongItems.map(function (x) { return x.q; }));
      startSession(mode, qs, label + ' · câu sai');
    });
  }

  /* ---------- thi thử: nộp bài ---------- */

  function submitExam(auto) {
    if (!session || session.submitted) return;
    var unanswered = session.items.filter(function (x) { return x.chosen == null; }).length;
    if (!auto && unanswered > 0) {
      if (!confirm('Còn ' + unanswered + ' câu chưa chọn đáp án. Vẫn nộp bài?')) return;
    }
    stopTimer();
    session.submitted = true;
    var total = session.items.length;
    var right = 0;
    session.items.forEach(function (x) {
      var ok = x.chosen != null && x.opts[x.chosen].correct;
      if (ok) right += 1;
      if (x.chosen != null) recordAnswer(x.q.id, ok);
    });
    store.exam = null;
    store.history.unshift({ ts: Date.now(), mode: 'exam', label: session.historyLabel || ('Thi thử · ' + total + ' câu / ' + EXAM_MINUTES + ' phút'), score: right, total: total });
    store.history = store.history.slice(0, 100);
    saveStore();
    renderExamResult(right, total, auto);
  }

  function renderExamResult(right, total, auto) {
    var items = session.items;
    var label = session.label;
    var examKind = session.examKind || 'chapter';
    session = null;
    app.innerHTML =
      '<div class="result-hero">' +
        '<div class="small muted">' + esc(label) + (auto ? ' · hết giờ, đã tự động nộp' : '') + '</div>' +
        '<div class="result-score">' + right + '/' + total + '</div>' +
        '<p>' + pct(right, total) + '% · ' + (pct(right, total) >= 80 ? 'Rất tốt' : pct(right, total) >= 50 ? 'Cần ôn thêm' : 'Cần học lại giáo trình') + ' · đã lưu lịch sử điểm</p>' +
      '</div>' +
      '<div class="btn-row" style="justify-content:center;margin-bottom:20px">' +
        '<button class="btn btn-primary" id="redoWrong">Làm lại câu sai</button>' +
        '<button class="btn" id="again">Thi lại</button>' +
        '<button class="btn btn-ghost" id="home">Về trang chủ</button>' +
      '</div>' +
      '<h2>Xem lại bài thi</h2>' +
      '<div class="review-list">' + items.map(function (x, i) {
        var ok = x.chosen != null && x.opts[x.chosen].correct;
        return '<details class="review-item"><summary><span class="tick ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓' : x.chosen == null ? '–' : '✗') + '</span><span>Câu ' + (i + 1) + ': ' + esc(x.q.question) + '</span></summary>' +
          '<div class="review-body">' +
            x.opts.map(function (o, oi) {
              var cls = o.correct ? 'ok' : (oi === x.chosen ? 'bad' : '');
              var title = o.correct ? 'Đúng' : (oi === x.chosen ? 'Bạn chọn – sai' : 'Sai');
              return '<div class="explain-item ' + cls + '"><div class="why-title">' + title + ' · ' + esc(o.text) + '</div><div class="why-text">' + esc(o.why) + '</div></div>';
            }).join('') +
            '<div class="source-line"><span><strong>Nguồn:</strong> ' + esc(x.q.sectionTitle) + ' · trang PDF ' + x.q.page + '</span><span><strong>Căn cứ:</strong> “' + esc(x.q.quote) + '”</span></div>' +
          '</div></details>';
      }).join('') + '</div>';
    on('home', renderHome);
    on('again', function () { if (EXAM_BYID[examKind]) startExamPaper(EXAM_BYID[examKind]); else startExam(); });
    on('redoWrong', function () {
      var wrong = items.filter(function (x) { return !(x.chosen != null && x.opts[x.chosen].correct); }).map(function (x) { return x.q; });
      if (wrong.length) startSession('wrong', shuffle(wrong), (EXAM_BYID[examKind] ? EXAM_BYID[examKind].name : 'Thi thử') + ' · làm lại câu sai');
      else toast('Không có câu sai');
    });
  }

  /* ---------- xuất / nhập tiến độ ---------- */

  function exportProgress() {
    var payload = JSON.stringify({
      app: 'on-tap-tthcm',
      version: 1,
      exportedAt: new Date().toISOString(),
      q: store.q,
      history: store.history
    }, null, 1);
    var a = document.createElement('a');
    a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(payload);
    a.download = 'tthcm-tien-do-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('Đã tải file tiến độ');
  }

  function parseImport(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) {
      return { ok: false, error: 'File không phải JSON hợp lệ' };
    }
    if (!data || typeof data !== 'object' || !data.q || typeof data.q !== 'object' || Array.isArray(data.q)) {
      return { ok: false, error: 'File không đúng định dạng tiến độ' };
    }
    if (data.history !== undefined && !Array.isArray(data.history)) {
      return { ok: false, error: 'Lịch sử điểm trong file không hợp lệ' };
    }
    return { ok: true, data: { q: data.q, history: data.history || [] } };
  }

  function onImportFile(e) {
    var input = e.target;
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      input.value = '';
      var res = parseImport(String(reader.result || ''));
      if (!res.ok) { toast(res.error); return; }
      confirmImport(res.data);
    };
    reader.onerror = function () { input.value = ''; toast('Không đọc được file'); };
    reader.readAsText(file);
  }

  function confirmImport(data) {
    var root = document.getElementById('modalRoot');
    var n = Object.keys(data.q).length;
    root.innerHTML = '<div class="modal-backdrop"><div class="modal">' +
      '<h3>Nhập tiến độ từ file?</h3>' +
      '<p class="small muted">File có ' + n + ' câu và ' + data.history.length + ' lượt lịch sử. Tiến độ hiện có trên máy này sẽ bị thay thế. Không thể hoàn tác.</p>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="cancelImport">Hủy</button><button class="btn" id="doImport">Nhập tiến độ</button></div>' +
    '</div></div>';
    document.getElementById('cancelImport').addEventListener('click', function () { root.innerHTML = ''; });
    document.getElementById('doImport').addEventListener('click', function () {
      store.q = data.q;
      store.history = data.history;
      store.exam = null;
      saveStore();
      root.innerHTML = '';
      toast('Đã nhập tiến độ');
      renderHome();
    });
  }

  /* ---------- xóa tiến độ ---------- */

  function confirmClear() {
    var root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="modal-backdrop"><div class="modal">' +
      '<h3>Xóa toàn bộ tiến độ?</h3>' +
      '<p class="small muted">Sẽ xóa lịch sử điểm, thống kê từng câu, câu đánh dấu và bài thi đang dở. Không thể hoàn tác.</p>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="cancelClear">Hủy</button><button class="btn btn-danger" id="doClear">Xóa tiến độ</button></div>' +
    '</div></div>';
    document.getElementById('cancelClear').addEventListener('click', function () { root.innerHTML = ''; });
    document.getElementById('doClear').addEventListener('click', function () {
      store.q = {};
      store.history = [];
      store.exam = null;
      saveStore();
      root.innerHTML = '';
      toast('Đã xóa tiến độ');
      renderHome();
    });
  }

  /* ---------- gắn sự kiện ---------- */

  function on(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  }

  /* ---------- khởi động ---------- */

  document.getElementById('brandLink').addEventListener('click', function (e) { e.preventDefault(); renderHome(); });
  document.getElementById('themeToggle').addEventListener('click', function () {
    setTheme(store.theme === 'dark' ? 'light' : 'dark');
  });
  setTheme(store.theme);

  if (!CHAPTERS.length) {
    app.innerHTML = '<div class="empty">Chưa có dữ liệu câu hỏi. Hãy tạo các file js/data/ch*.js.</div>';
  } else {
    renderHome();
  }
})();
