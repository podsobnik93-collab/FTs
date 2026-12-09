// NOTE: замеры тела (форма с манекеном, история, график, голосовой ввод, резервная копия) перенесены в diary-plus.js.
// diary-plus.js должен подключаться после pages.js.
// pages.js — Исправленная версия (календарь объединён, дубликат удалён)
// FIX: добавлены уникальные id тренировкам, обновление календаря после удаления,
//      редактирование и удаление по id
// FIX: убраны кнопки добавления тренировки из календаря, скрыта CTA-кнопка на календаре

// ==================== НАВИГАЦИЯ ====================
const PAGE_IDS = ['home','nutrition','foodpick','stats','diary','profile','simulation','workout','calendar','ai','encyclopedia','bodymeasure'];
const NAV_IDS  = ['nav-home','nav-workout','nav-ai-btn','nav-nutrition','nav-calendar'];
const CTA_LABELS = {
  home:'Начать тренировку',
  calendar:'+ Добавить тренировку',
  nutrition:'+ Добавить приём пищи',
  workout:'Сохранить тренировку',
  stats:'Обновить данные',
  diary:'+ Замеры тела',
  profile:'Сохранить профиль',
  simulation:'Рассчитать'
};
let currentPage = 'home';

function updateCtaLabel(){
  const btn = document.getElementById('cta-btn');
  if(!btn) return;
  const cta = document.querySelector('.bottom-cta');
  if(currentPage==='bodymeasure'){if(cta)cta.style.display='none';return;}
  // Скрываем на страницах, где кнопка не нужна
  if(currentPage === 'nutrition' || currentPage === 'foodpick' || currentPage === 'home' || currentPage === 'calendar' || currentPage === 'ai' || currentPage === 'diary' || currentPage === 'encyclopedia' || currentPage === 'profile'){
    if(cta) cta.style.display = 'none';
    return;
  }
  if(cta) cta.style.display = 'block';
  if(currentPage === 'workout'){
    if(currentWtScreen === 'home'){
      if(cta) cta.style.display = 'none';
      return;
    }
    // FIX: на execute своя панель кнопок в #execute-buttons — глобальная CTA не нужна
    // и перекрывала кнопку «+ Добавить"
    if(currentWtScreen === 'execute'){
      if(cta) cta.style.display = 'none';
      return;
    } else if(currentWtScreen === 'builder'){
      if(Array.isArray(customWt) && customWt.length){
        btn.textContent = '▶ Начать тренировку';
      } else {
        if(cta) cta.style.display = 'none';
        return;
      }
    } else {
      if(cta) cta.style.display = 'none';
      return;
    }
    return;
  }
  btn.textContent = CTA_LABELS[currentPage] || 'Начать тренировку';
}

function goTo(id, title) {
  if(id!==currentPage)window.fsVoice?.stop();
  if(currentPage==='bodymeasure'&&id!=='bodymeasure'){
    if (typeof stopBodyVoice === 'function') stopBodyVoice();
    const sheet=document.getElementById('body-sheet');
    if(sheet){if(sheet.contains(document.activeElement))document.activeElement.blur();sheet.classList.remove('show');}
  }
  document.documentElement.classList.toggle('body-measure-menu',id==='bodymeasure');
  document.body.classList.toggle('body-measure-menu',id==='bodymeasure');
  const measurementActions=document.getElementById('body-measure-actions');if(measurementActions)measurementActions.hidden=id!=='bodymeasure';
  if (currentPage === 'workout') saveWorkoutFlowState();
  currentPage = id;

  PAGE_IDS.forEach(p => {
    const el = document.getElementById('page-'+p);
    if (el) el.classList.toggle('active', p === id);
  });

  const NAV_MAP = {
    home: 'nav-home',
    workout: 'nav-workout',
    ai: 'nav-ai-btn',
    nutrition: 'nav-nutrition',
    calendar: 'nav-calendar',
  };
  NAV_IDS.forEach(n => {
    const el = document.getElementById(n);
    if (el) el.classList.remove('active');
  });
  const activeNav = NAV_MAP[id];
  if (activeNav) {
    const el = document.getElementById(activeNav);
    if (el) el.classList.add('active');
  }

  document.getElementById('header-title').textContent = title || 'FitSim';
  updateCtaLabel();

  if (id === 'stats') renderStats();
  if (id === 'home') renderHome();
  if (id === 'diary') {
    requestAnimationFrame(() => setTimeout(() => {
      if (currentPage !== 'diary') return;
      if (typeof renderBodyLog === 'function') renderBodyLog();
      if (typeof renderUsefulStats === 'function') renderUsefulStats();
    }, 50));
  }
  if (id === 'nutrition') { renderNutrEntries(); renderDietPrefs(); renderNutrQuickCard(); }
  if (id === 'profile') { loadProfileToForm(); renderStats(); }
  if (id === 'calendar') renderCalendar();
  if (id === 'encyclopedia') {
    ['enc-search','kb-food-search','supp-search'].forEach(key=>{
      const input=document.getElementById(key);if(input)input.value='';
    });
    if(typeof encCat!=='undefined')encCat='all';
    if(typeof kbFoodFilter!=='undefined')kbFoodFilter='all';
    if(typeof syncSearchClearButtons==='function')syncSearchClearButtons();
    if(typeof renderEncyclopedia==='function')renderEncyclopedia();
    if(typeof openKnowledgeSection==='function')openKnowledgeSection('home');
  }
  if (id === 'workout') {
    const restored = restoreWorkoutFlowState();
    if (restored && currentWtScreen === 'execute' && customWt.length) {
      showWtScreen('execute');
      renderExecute();
    } else if (restored && currentWtScreen === 'builder') {
      showWtScreen('builder');
      renderMuscleGrid();
      if (activeMuscle) renderExPicker(activeMuscle);
      updateBldStartBar();
    } else {
      showWtScreen(customWt.length ? 'execute' : 'home');
      if (customWt.length) renderExecute();
    }
  }

  updateCtaLabel();

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
  });
}
window.goTo = goTo;

function ctaAction() {
  const actions = {
    calendar: () => goTo('workout','Тренировка'),
    home: () => goTo('workout','Тренировка'),
    workout: () => {
      if (currentWtScreen === 'execute' && Array.isArray(customWt) && customWt.length) {
        saveCurrentWorkout();
        return;
      }
      if (currentWtScreen === 'builder' && Array.isArray(customWt) && customWt.length) {
        startCustomWorkout();
        return;
      }
    },
    stats: renderStats,
    diary: openBodySheet,
    profile: saveProfile,
    simulation: runSimulation,
    nutrition: openMealPickerSheet
  };
  (actions[currentPage] || (() => {}))();
}
window.ctaAction = ctaAction;


function saveCurrentWorkout() {
  if (!Array.isArray(customWt) || !customWt.length) {
    toast('Нет упражнений для сохранения');
    return;
  }

  const date = workoutDiaryDate();
  if(!date){toast('Укажи корректную дату тренировки');return;}
  const completedExercises = customWt.map(ex => ({
    name: String(ex.name || ex.n || 'Упражнение').trim(),
    sets: Math.max(0, Number(ex.sets ?? ex.s ?? 0)),
    reps: Math.max(0, Number(ex.reps ?? ex.r ?? 0)),
    kg: Math.max(0, Number(ex.kg ?? ex.weight ?? 0))
  }));

  const exercises = completedExercises.map(ex => {
    const load = ex.kg ? ` (${ex.kg} кг)` : '';
    return `${ex.name}: ${ex.sets}×${ex.reps}${load}`;
  }).join('\n');

  let kcal = 0;
  if (typeof estimateWorkoutCalories === 'function') {
    // Тот же расчёт, что и при выполнении тренировки (workout.js). customWt не
    // мутируем: передаём копию с уже «выполненными» запланированными подходами.
    const plannedSetsProxy = customWt.map(ex => ({
      n: ex.name,
      sets_data: Array.from({ length: ex.sets || 1 }, () => ({ done: true }))
    }));
    const est = estimateWorkoutCalories(plannedSetsProxy);
    kcal = Math.round(Number(est && est.kcal) || 0);
  }

  const entry = {
    id: typeof generateWorkoutId === 'function'
      ? generateWorkoutId()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    date,
    type: 'Тренировка',
    exercises,
    kcal
  };

  if (!Array.isArray(diary)) diary = [];
  diary.unshift(entry);
  sortWorkoutRecords(diary,{});
  try {
    localStorage.setItem('fs-diary', JSON.stringify(diary));
  } catch (storageError) {
    // Переполнение localStorage не должно молча терять тренировку
    toast('Не хватило места в хранилище — проверь дневник');
    if (window.console) console.error('fs-diary save failed', storageError);
  }

  if (!exlog || typeof exlog !== 'object' || Array.isArray(exlog)) exlog = {};
  completedExercises.forEach(ex => {
    if (!ex.name) return;
    if (!Array.isArray(exlog[ex.name])) exlog[ex.name] = [];
    exlog[ex.name].push({ date, kg: ex.kg, s: ex.sets, r: ex.reps });
  });
  sortWorkoutRecords(diary,exlog);
  try {
    localStorage.setItem('fs-exlog', JSON.stringify(exlog));
  } catch (storageError) {
    toast('Не хватило места в хранилище — история упражнений может не сохраниться');
    if (window.console) console.error('fs-exlog save failed', storageError);
  }

  customWt = [];
  currentWtScreen = 'home';
  clearWorkoutFlowState();

  // showWtScreen может не скрыть экран выполнения, если его внутреннее
  // состояние ещё хранит старую тренировку. Явно возвращаем домашний экран.
  if (typeof showWtScreen === 'function') showWtScreen('home');
  currentWtScreen = 'home';
  const executeScreen = document.getElementById('wt-execute');
  const builderScreen = document.getElementById('wt-builder');
  const homeScreen = document.getElementById('wt-home');
  const builderBar = document.getElementById('bld-start-bar');
  if (executeScreen) executeScreen.style.display = 'none';
  if (builderScreen) builderScreen.style.display = 'none';
  if (homeScreen) homeScreen.style.display = 'block';
  if (builderBar) builderBar.style.display = 'none';

  if (typeof renderDiary === 'function') renderDiary();
  if (typeof renderCalendar === 'function') renderCalendar();
  if (typeof renderProgress === 'function') renderProgress();
  updateCtaLabel();
  toast('Тренировка сохранена');
}
window.saveCurrentWorkout = saveCurrentWorkout;

// ==================== HOME ====================
function renderHome() {
  try { profile = JSON.parse(localStorage.getItem('fs-profile') || 'null'); }
  catch (error) { profile = null; }

  document.getElementById('home-empty').style.display = 'none';
  document.getElementById('home-content').style.display = 'block';

  const lastWorkoutDiv = document.getElementById('last-workout-info');
  if (lastWorkoutDiv) {
    if (diary.length > 0) {
      const last = diary[0];
      let dateDisplay = last.date;
      if (dateDisplay.includes(',')) dateDisplay = dateDisplay.split(',')[0];
      lastWorkoutDiv.textContent = String(last.type || 'Тренировка').replace(/\s*\+\s*/g, ' · ') + (dateDisplay ? ' ' + dateDisplay : '');
    } else {
      lastWorkoutDiv.innerHTML = `Нет тренировок`;
    }
  }

  renderWater();
  updateReminderUI();

  const scrollArea = document.querySelector('.scroll-area');
  if (scrollArea) scrollArea.scrollTop = 0;
}
window.renderHome = renderHome;

// ==================== STATS ====================
function renderStats() {
  if (!profile) return;

  const bmr      = Math.round(calcBMR(profile));
  const baseTdee = Math.round(bmr * profile.activity);

  // ── Поправка на стаж тренировок ──
  const expVal   = parseFloat(profile.exp || 0);
  const coachVal = profile.coach || 'no';
  const expFactors = { 0: 0.97, 0.5: 0.98, 1: 1.00, 2: 1.02, 3: 1.04, 5: 1.06 };
  let expFactor = expFactors[expVal] !== undefined ? expFactors[expVal] : 1.00;
  if (coachVal === 'now' || coachVal === 'past') expFactor = Math.min(expFactor + 0.01, 1.07);
  const tdee     = Math.round(baseTdee * expFactor);
  const expDelta = tdee - baseTdee;

  // Авто-коррекция цели по соотношению текущего и целевого веса
  const w = +profile.weight;
  const t = +profile.target;
  let smartGoal = profile.goal;
  if (w && t) {
    if      (t > w + 1)  smartGoal = 'gain';
    else if (t < w - 1)  smartGoal = 'loss';
    else                  smartGoal = 'maintain';
  }
  const contradiction = profile.goal && smartGoal !== profile.goal;
  if (contradiction) {
    profile.goal = smartGoal;
    const sel = document.getElementById('p-goal');
    if (sel) sel.value = smartGoal;
    localStorage.setItem('fs-profile', JSON.stringify(profile));
  }

  // Рекомендация с учётом возраста
  const _statsAge = Number(profile.age) || 25;
  let rec = tdee;
  if (profile.goal === 'loss') rec -= (_statsAge > 55 ? 300 : 400);
  if (profile.goal === 'gain') rec += (_statsAge > 55 ? 200 : 300);
  rec = Math.max(1200, rec);

  const ideal = t ? t + ' кг' : '—';
  document.getElementById('s-ideal').textContent = ideal;
  document.getElementById('s-bmr').textContent   = bmr  + ' ккал';
  document.getElementById('s-tdee').textContent  = tdee + ' ккал';
  document.getElementById('s-kcal').textContent  = rec  + ' ккал';
  // сохраняем поправку в глобал для попапа
  window._expDelta = expDelta;
  window._expFactor = expFactor;
  window._expVal = expVal;
  window._coachVal = coachVal;

  // ===== ИМТ =====
  const h_m = (profile.height || 175) / 100;
  const curBMI  = profile.weight ? +(profile.weight / (h_m * h_m)).toFixed(1) : null;
  const targBMI = t               ? +(t              / (h_m * h_m)).toFixed(1) : null;
  const bmiEl    = document.getElementById('s-bmi');
  const bmiBadge = document.getElementById('s-bmi-badge');
  const bmiLabel = document.getElementById('s-bmi-label');
  function bmiCategory(b) {
    if (b < 16)   return { label: 'Критический дефицит', color: '#b91c1c', bg: 'rgba(185,28,28,0.12)' };
    if (b < 18.5) return { label: 'Дефицит массы',       color: '#d97706', bg: 'rgba(217,119,6,0.12)' };
    if (b < 25)   return { label: 'Норма',                color: '#16a34a', bg: 'rgba(22,163,74,0.12)' };
    if (b < 27)   return { label: 'Предызбыток',          color: '#84cc16', bg: 'rgba(132,204,22,0.12)' };
    if (b < 30)   return { label: 'Выше нормы',           color: '#d97706', bg: 'rgba(217,119,6,0.12)' };
    if (b < 35)   return { label: 'Ожирение I',           color: '#dc2626', bg: 'rgba(220,38,38,0.12)' };
    if (b < 40)   return { label: 'Ожирение II',          color: '#b91c1c', bg: 'rgba(185,28,28,0.15)' };
    return               { label: 'Ожирение III',         color: '#7f1d1d', bg: 'rgba(127,29,29,0.18)' };
  }
  if (bmiEl && curBMI) {
    const cat = bmiCategory(curBMI);
    bmiEl.textContent = curBMI;
    bmiEl.style.color = cat.color;
    if (bmiBadge) {
      bmiBadge.textContent = cat.label;
      bmiBadge.style.color = cat.color;
      bmiBadge.style.background = cat.bg;
      bmiBadge.style.display = 'inline-block';
    }
    if (bmiLabel) {
      if (targBMI) {
        const tcat = bmiCategory(targBMI);
        // При наборе мышечной массы ИМТ 25-30 — норма для спортсмена
        const isGain = profile.goal === 'gain';
        const muscleNote = (isGain && targBMI >= 25 && targBMI < 30)
          ? ' <span style="color:var(--text-muted);font-size:10px;">(норма для набора мышц)</span>'
          : '';
        bmiLabel.innerHTML = 'Сейчас: ' + curBMI + ' &nbsp;·&nbsp; <span style="color:' + tcat.color + '">Цель: ' + targBMI + ' (' + tcat.label + ')</span>' + muscleNote;
      } else {
        bmiLabel.textContent = 'Индекс массы тела';
      }
    }
  }

  const goalLabels = {
    loss:     (_statsAge > 55)
                ? '🔥 Цель: Похудение  •  −300 ккал от TDEE (норма 55+)'
                : '🔥 Цель: Похудение  •  −400 ккал от TDEE',
    maintain: '⚖️ Цель: Поддержание  •  ±0 ккал',
    gain:     (_statsAge > 55)
                ? '💪 Цель: Набор  •  +200 ккал к TDEE (норма 55+)'
                : (_statsAge < 18
                    ? '💪 Цель: Рост  •  +200 ккал к TDEE (до 18 лет)'
                    : '💪 Цель: Набор массы  •  +300 ккал к TDEE')
  };
  const fixLabels = { loss: 'Похудение', maintain: 'Поддержание', gain: 'Набор массы' };
  const banner = document.getElementById('stats-goal-banner');
  let txt = goalLabels[profile.goal] || '';
  if (contradiction) {
    txt += '\n⚠️ Цель автоматически скорректирована на «' + (fixLabels[smartGoal] || smartGoal) + '» — соответствует твоим весам';
  }
  banner.style.whiteSpace = 'pre-line';
  banner.textContent = txt;
}

function showStatsTip(key) {
  var expLabels = {'0':'новичок','0.5':'до 6 мес','1':'6-12 мес','2':'1-2 года','3':'2-5 лет','5':'5+ лет'};
  var coachLabels = {'no':'самостоятельно','past':'опыт с тренером','now':'с тренером сейчас'};
  var expLbl   = expLabels[String(window._expVal  !== undefined ? window._expVal  : 0)] || '';
  var coachLbl = coachLabels[window._coachVal || 'no'] || '';
  var delta    = window._expDelta || 0;
  var sign     = delta > 0 ? '+' : '';
  var factor   = window._expFactor || 1;
  var tdeeBody = 'BMR × коэффициент активности. Столько калорий ты тратишь в реальности с учётом тренировок и образа жизни.';
  if (factor !== 1.00) {
    tdeeBody += '\n\nПоправка стажа (' + expLbl + (coachLbl !== 'самостоятельно' ? ', ' + coachLbl : '') + '): ' + sign + delta + ' ккал\nОпытные атлеты сжигают больше; новички — чуть меньше, пока тело адаптируется.';
  }
  var tips = {
    goal: { title: 'Цель', body: 'Целевой вес, к которому ты стремишься. Влияет на выбор стратегии: похудение, поддержание или набор массы.' },
    bmi:  { title: 'ИМТ', body: 'ИМТ = вес / рост². Норма: 18.5–24.9. При наборе мышечной массы ИМТ 25–27 допустим — мышцы тяжелее жира.' },
    bmr:  { title: 'BMR', body: 'Калории, которые тело сжигает в полном покое — на дыхание, сердце, органы. Формула Миффлина–Сан Жеора.' },
    tdee: { title: 'TDEE', body: tdeeBody },
    kcal: { title: 'Рекомендуемые ккал', body: 'TDEE ± поправка на цель:\n• Похудение: −400 ккал (−300 после 55 лет)\n• Поддержание: без изменений\n• Набор массы: +300 ккал (+200 после 55 лет)\n\nМинимум — 1200 ккал.' }
  };
  var t = tips[key];
  if (!t) return;

  document.getElementById('nutrient-info-overlay')?.remove();
  var overlay = document.createElement('div');
  overlay.id = 'stats-tip-overlay';
  overlay.className = 'nutrient-info-overlay';
  overlay.innerHTML = '<section class="nutrient-info-panel" role="dialog" aria-modal="true" aria-labelledby="stats-tip-title">' +
    '<button type="button" class="nutrient-info-close" aria-label="Закрыть">×</button>' +
    '<h2 id="stats-tip-title"></h2><div class="nutrient-info-body"></div></section>';
  overlay.querySelector('h2').textContent = t.title;
  overlay.querySelector('.nutrient-info-body').textContent = t.body;
  overlay.querySelector('.nutrient-info-close').onclick = function() { overlay.remove(); };
  overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
  document.body.appendChild(overlay);
}
window.showStatsTip = showStatsTip;
window.renderStats = renderStats;

// ==================== DIARY & BODY LOG ====================
// FIX: добавлен уникальный id для каждой тренировки
function generateWorkoutId() {
  return Date.now() + '_' + Math.random().toString(36).slice(2);
}

function diaryIso(value) {
  const parts = (value || '').split(',')[0].trim().split('.');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : value || '';
}

function renderDiary() {
  const dl = document.getElementById('diary-list');
  if (!dl) return;
  const countEl = document.getElementById('diary-count');
  const summaryEl = document.getElementById('diary-summary');
  if (countEl) countEl.textContent = `${diary.length} ${diary.length === 1 ? 'тренировка' : diary.length < 5 ? 'тренировки' : 'тренировок'}`;
  if (summaryEl) summaryEl.textContent = diary.length ? `Всего записей: ${diary.length}` : 'Добавляйте тренировки в разделе «Тренировка»';
  if (!diary.length) { dl.innerHTML = '<div class="diary-empty">Тренировок пока нет</div>'; if (typeof renderBodyLog === 'function') renderBodyLog(); return; }
  const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const sorted = [...diary].sort((a,b) => diaryIso(b.date).localeCompare(diaryIso(a.date)));
  const years = new Map();
  sorted.forEach(e => {
    const p = (e.date || '').split(',')[0].trim().split('.');
    const year = p.length === 3 ? p[2] : 'other', month = p.length === 3 ? p[1] : 'other';
    if (!years.has(year)) years.set(year, new Map());
    const ms = years.get(year);
    if (!ms.has(month)) ms.set(month, { label: p.length === 3 ? months[Number(month)-1] : 'История', entries:[], kcal:0 });
    const g = ms.get(month); g.entries.push(e); g.kcal += Number(e.kcal) || 0;
  });
  let html = '', yi = 0;
  years.forEach((monthMap, year) => {
    const yId = `history-year-${yi}`;
    const yearTitle = year === 'other' ? 'История тренировок' : year;
    html += `<section class="history-year"><button class="history-year-head" type="button" onclick="toggleHistoryGroup('${yId}',this)"><span>${yearTitle}</span><small>${[...monthMap.values()].reduce((n,g)=>n+g.entries.length,0)} тренировок</small></button><div id="${yId}" class="history-year-content">`;
    let mi = 0;
    monthMap.forEach((g, month) => {
      const mId = `history-month-${yi}-${mi}`;
      const countWord = g.entries.length === 1 ? 'тренировка' : g.entries.length < 5 ? 'тренировки' : 'тренировок';
      html += `<section class="history-month"><button class="history-month-head" type="button" onclick="toggleHistoryGroup('${mId}',this)"><span><b class="history-month-title">${g.label}</b><small class="history-month-meta">${g.entries.length} ${countWord}${g.kcal ? ` · ${g.kcal} ккал` : ''}</small></span></button><div class="history-rows" id="${mId}">`;
      g.entries.forEach(e => {
        const p = (e.date || '').split(',')[0].trim().split('.'), day = p[0] || '—';
        const weekday = p.length === 3 ? new Date(`${p[2]}-${p[1]}-${p[0]}T00:00:00`).toLocaleDateString('ru-RU',{weekday:'short'}).replace('.','') : '';
        const exerciseCount = (e.exercises || '').split('\n').filter(Boolean).length;

        html += `<article class="compact-history-entry"><div class="history-entry-heading"><button class="history-row" type="button" aria-haspopup="dialog" data-workout-index="${diary.indexOf(e)}" onclick="openWorkoutHistoryDetails(this)"><span class="history-date"><b>${day}</b><small>${weekday}</small></span><span class="history-main"><b>${escCalNote(e.type || 'Тренировка')}</b><small>${exerciseCount ? `${exerciseCount} упр.` : 'Без упражнений'}${e.kcal ? ` · ${e.kcal} ккал` : ''}</small></span></button><button type="button" class="history-more-actions" data-id="${escCalNote(String(e.id))}" aria-label="Действия с тренировкой" aria-haspopup="menu" aria-expanded="false" onclick="toggleHistoryWorkoutActions(this)">⋮</button></div></article>`;
      });
      html += `</div></section>`; mi++;
    });
    html += `</div></section>`; yi++;
  });
  dl.innerHTML = html;
  if (typeof renderBodyLog === 'function') renderBodyLog();
}
window.renderDiary = renderDiary;

function toggleHistoryGroup(id, button) {
  const content = document.getElementById(id); if (!content) return;
  const open = content.classList.toggle('history-group-open');
  button.classList.toggle('history-group-open', open);
  button.setAttribute('aria-expanded',String(open));
}
window.toggleHistoryGroup = toggleHistoryGroup;

function showMoreHistory(monthIndex) {
  document.querySelectorAll(`#history-month-${monthIndex} .history-row-hidden`).forEach(el => el.classList.remove('history-row-hidden'));
  const btn = document.getElementById(`history-more-${monthIndex}`); if (btn) btn.remove();
}
window.showMoreHistory = showMoreHistory;

function delDiary(id) {
  const entry=diary.find(e=>String(e.id)===String(id));if(!entry)return;
  confirmDanger({
    title:'Удалить запись?',
    message:escCalNote(String(entry.type||'Тренировка').replace(/\s*\+\s*/g,' · ')+(entry.date?' · '+entry.date:'')),
    hideIcon:true,
    confirmText:'Удалить',
    onConfirm:()=>{
      const remaining=diary.filter(e=>String(e.id)!==String(id));
      try{localStorage.setItem('fs-diary',JSON.stringify(remaining));}
      catch(error){console.error(error);toast('Не удалось удалить тренировку. Данные не изменены.');return;}
      diary=remaining;
      renderDiary();renderCalendar();
      if(window._calSelectedDate&&typeof showCalDay==='function')showCalDay(window._calSelectedDate);
      toast('🗑 Удалено');
    }
  });
}
window.delDiary=delDiary;

(function(){
  let active=null;
  function close(restoreFocus){
    if(!active)return;
    const trigger=active.trigger;
    trigger.setAttribute('aria-expanded','false');active.menu.remove();active=null;
    if(restoreFocus&&trigger.isConnected)trigger.focus();
  }
  window.toggleHistoryWorkoutActions=function(trigger){
    if(active?.trigger===trigger){close(true);return;}close(false);
    const menu=document.createElement('div');menu.className='scheduled-floating-menu history-workout-menu';menu.setAttribute('role','menu');
    const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.setAttribute('role','menuitem');remove.textContent='Удалить';
    remove.onclick=function(){const id=trigger.dataset.id;close(false);delDiary(id);};menu.appendChild(remove);
    document.body.appendChild(menu);active={trigger,menu};trigger.setAttribute('aria-expanded','true');
    const t=trigger.getBoundingClientRect(),m=menu.getBoundingClientRect();
    const vw=document.documentElement.clientWidth||window.innerWidth,vh=window.innerHeight;
    menu.style.maxWidth=Math.max(0,vw-16)+'px';menu.style.maxHeight=Math.max(0,vh-16)+'px';
    menu.style.left=Math.max(8,Math.min(t.left-m.width-6,vw-m.width-8))+'px';
    menu.style.top=Math.max(8,Math.min(t.top,vh-m.height-8))+'px';
    remove.focus({preventScroll:true});
  };
  document.addEventListener('click',function(e){if(active&&!active.menu.contains(e.target)&&!active.trigger.contains(e.target))close(false);});
  document.addEventListener('keydown',function(e){
    if(!active)return;
    if(e.key==='Escape'){e.preventDefault();close(true);}
    else if(e.key==='Tab')close(false);
  });
  document.addEventListener('scroll',function(e){if(active&&!active.menu.contains(e.target))close(false);},true);
  window.addEventListener('resize',function(){close(false);});
})();

function renderWlog() {
  // Weight is rendered together with body measurements in renderBodyLog.
}

function populateProgSelect() {
  const sel = document.getElementById('prog-select');
  if (!sel) return;
  const cur = sel.value;
  const names = Object.keys(exlog).sort();
  sel.innerHTML = '<option value="">— Выбери упражнение —</option>' +
    names.map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>${n}</option>`).join('');
}

function renderProgress() {
  populateProgSelect();
  const sel = document.getElementById('prog-select');
  const chartEl = document.getElementById('prog-chart');
  const tableEl = document.getElementById('prog-table');
  const prEl = document.getElementById('prog-pr');
  if (!sel || !chartEl || !tableEl) return;

  const name = sel.value;
  if (!name || !exlog[name] || !exlog[name].length) {
    chartEl.innerHTML = '';
    tableEl.innerHTML = '<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:16px">Нет данных. Сохрани тренировку с этим упражнением.</div>';
    if (prEl) prEl.innerHTML = '';
    return;
  }

  const entries = exlog[name].slice(-20);
  const kgVals = entries.map(e => e.kg || 0);
  const maxKg = Math.max(...kgVals) || 1;
  if (prEl) prEl.innerHTML = maxKg > 0 ? `<span class="prog-pr-badge">🏆 ПР: ${maxKg} кг</span>` : '';

  let bars = '';
  const barW = Math.max(20, Math.min(44, Math.floor(300 / entries.length)));
  entries.forEach((e, i) => {
    const pct = maxKg > 0 ? Math.round((e.kg / maxKg) * 100) : 0;
    const prev = i > 0 ? entries[i - 1].kg : e.kg;
    const diff = e.kg - prev;
    const color = diff > 0 ? '#22c55e' : diff < 0 ? '#ef4444' : 'var(--accent)';
    bars += `
      <div style="display:inline-flex;flex-direction:column;align-items:center;margin:0 2px;vertical-align:bottom">
        <div style="font-size:9px;color:${color};font-weight:600;margin-bottom:2px">${e.kg > 0 ? e.kg + 'кг' : ''}</div>
        <div style="width:${barW}px;height:${Math.max(4, Math.round(pct * 0.8))}px;background:${color};border-radius:3px 3px 0 0;opacity:0.85"></div>
        <div style="font-size:8px;color:var(--text-muted);margin-top:3px;max-width:${barW}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.date.split('.').slice(0,2).join('/')}</div>
      </div>
    `;
  });
  chartEl.innerHTML = `<div style="display:flex;align-items:flex-end;padding:8px 0 4px;overflow-x:auto;min-height:80px">${bars}</div>`;

  const rows = [...entries].reverse().map((e, i, arr) => {
    const prev = arr[i + 1];
    let tag = '';
    if (e.kg > 0) {
      if (!prev || e.kg > prev.kg) tag = '<span class="prog-tag up">↑ +' + (prev ? (e.kg - prev.kg).toFixed(1) : '') + ' кг</span>';
      else if (e.kg < prev.kg) tag = '<span class="prog-tag down">↓</span>';
      else tag = '<span class="prog-tag same">= стабильно</span>';
    }
    const vol = e.s && e.r ? `${e.s}×${e.r}` : '—';
    return `<tr><td>${e.date}</td><td><strong>${e.kg > 0 ? e.kg + ' кг' : 'б/веса'}</strong></td><td style="color:var(--text-muted)">${vol}</td><td>${tag}</td></tr>`;
  }).join('');

  tableEl.innerHTML = `
    <table class="prog-table">
      <thead><tr><th>Дата</th><th>Вес</th><th>Подх×Пов</th><th>Δ</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}
window.renderProgress = renderProgress;

// ==================== КАЛЕНДАРЬ ====================
let calCurrentYear = null;
let calCurrentMonth = null;

function initCalendarDefaults() {
  const now = new Date();
  calCurrentYear = now.getFullYear();
  calCurrentMonth = now.getMonth();
}

function changeCalMonth(delta) {
  if (calCurrentYear === null) initCalendarDefaults();
  calCurrentMonth += delta;
  if (calCurrentMonth < 0) {
    calCurrentMonth = 11;
    calCurrentYear--;
  }
  if (calCurrentMonth > 11) {
    calCurrentMonth = 0;
    calCurrentYear++;
  }
  renderCalendar();
}
window.changeCalMonth = changeCalMonth;

function getCalendarNotes(){try{const n=JSON.parse(localStorage.getItem('fs-calendar-notes')||'{}');return n&&typeof n==='object'&&!Array.isArray(n)?n:{}}catch(e){return{}}}
function escCalNote(t){const e=document.createElement('div');e.textContent=String(t||'');return e.innerHTML}
function calIso(d){const p=String(d||'').split('.');return p.length===3?`${p[2]}-${p[1]}-${p[0]}`:''}
function calDate(i){const p=String(i||'').split('-');return p.length===3?`${p[2]}.${p[1]}.${p[0]}`:''}
function openCalendarNoteSheet(d){const date=d||window._calSelectedDate||calDate(new Date()),old=getCalendarNotes()[date]||'';let o=document.getElementById('calendar-note-overlay'),s=document.getElementById('calendar-note-sheet');if(!o){o=document.createElement('div');o.id='calendar-note-overlay';o.className='sheet-overlay';o.onclick=closeCalendarNoteSheet;document.body.appendChild(o)}if(!s){s=document.createElement('div');s.id='calendar-note-sheet';s.className='bottom-sheet calendar-note-sheet';document.body.appendChild(s)}s.innerHTML=`<div class="sheet-handle"></div><div class="calendar-note-sheet-head"><div><div class="calendar-note-eyebrow">КАЛЕНДАРЬ</div><div class="sheet-title">Заметка в календаре</div></div><button type="button" class="calendar-note-close" onclick="closeCalendarNoteSheet()" aria-label="Закрыть">×</button></div><div class="sheet-field calendar-note-date-field"><label for="cal-note-date">Дата</label><div class="calendar-note-date-control"><input id="cal-note-date" type="date" value="${calIso(date)}"><button type="button" class="calendar-note-voice" aria-label="Голосовой ввод" title="Диктовка заметки" onclick="startCalendarNoteVoice(this)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"></path></svg></button></div></div><div class="sheet-field calendar-note-text-field"><label for="cal-note-text">Заметка</label><textarea id="cal-note-text" maxlength="500" placeholder="Например: замерить вес, купить продукты, день отдыха…"></textarea><div class="calendar-note-helper">До 500 символов</div></div><div class="calendar-note-actions"><button type="button" class="calendar-note-cancel" onclick="closeCalendarNoteSheet()">Отмена</button><button type="button" class="sheet-add-btn" onclick="saveCalendarNote()">Сохранить</button></div>`;document.getElementById('cal-note-text').value=old;o.classList.add('show');s.classList.add('show')}
function startCalendarNoteVoice(button){
 const note=document.getElementById('cal-note-text'),btn=button||document.querySelector('.calendar-note-voice');if(!note)return;
 fsVoice.toggle('calendar-note',{button:btn,valid:()=>note.isConnected&&document.getElementById('calendar-note-sheet')?.classList.contains('show'),onText:text=>{note.value=note.value.trim()?note.value.trimEnd()+' '+text:text;note.dispatchEvent(new Event('input',{bubbles:true}));}});
}
window.startCalendarNoteVoice = startCalendarNoteVoice;

function closeCalendarNoteSheet(){window.fsVoice?.stop('calendar-note');document.getElementById('calendar-note-overlay')?.classList.remove('show');document.getElementById('calendar-note-sheet')?.classList.remove('show')}
function saveCalendarNote(){const iso=document.getElementById('cal-note-date')?.value,text=document.getElementById('cal-note-text')?.value.trim();if(!iso){toast('Выбери дату');return}const d=calDate(iso),n=getCalendarNotes();if(text)n[d]=text;else delete n[d];localStorage.setItem('fs-calendar-notes',JSON.stringify(n));closeCalendarNoteSheet();const [y,m]=iso.split('-');calCurrentYear=+y;calCurrentMonth=+m-1;renderCalendar();showCalDay(d);toast(text?'Заметка сохранена':'Заметка удалена')}
function deleteCalendarNote(d){const n=getCalendarNotes();delete n[d];localStorage.setItem('fs-calendar-notes',JSON.stringify(n));renderCalendar();showCalDay(d);toast('Заметка удалена')}
window.openCalendarNoteSheet=openCalendarNoteSheet;window.closeCalendarNoteSheet=closeCalendarNoteSheet;window.saveCalendarNote=saveCalendarNote;window.deleteCalendarNote=deleteCalendarNote;

function getWaterDrinkJournal(){try{const value=JSON.parse(localStorage.getItem('fs-water-drinks')||'[]');return Array.isArray(value)?value:[];}catch(error){return [];}}
function saveWaterDrinkJournal(entries){localStorage.setItem('fs-water-drinks',JSON.stringify(entries));}
function getWaterDateKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function renderCalendar() {
  const grid=document.getElementById('calendar-grid'),detail=document.getElementById('cal-day-detail'),empty=document.getElementById('calendar-empty'),monthLabel=document.getElementById('cal-month-label');
  if(!grid)return;
  if(calCurrentYear===null)initCalendarDefaults();
  const year=calCurrentYear,month=calCurrentMonth,first=new Date(year,month,1),daysInMonth=new Date(year,month+1,0).getDate();
  const monthNames=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  if(monthLabel)monthLabel.textContent=monthNames[month]+' '+year;
  const workoutDays={},foodDays={},waterDays={},noteDays=getCalendarNotes();
  if(Array.isArray(diary))diary.forEach(d=>{const k=d.date?d.date.split(',')[0].trim():'';if(k)workoutDays[k]=1});
  JSON.parse(localStorage.getItem('fs-nutrition')||'[]').forEach(e=>{if(e.date)foodDays[e.date]=1});
  const hist=JSON.parse(localStorage.getItem('fs-water-hist')||'[]'),cur=JSON.parse(localStorage.getItem('fs-water')||'{}');
  hist.forEach(e=>{if(e.date&&Number(e.amount)>0){const [y,m,d]=e.date.split('-');waterDays[`${d}.${m}.${y}`]=1}});
  if(cur.date&&Number(cur.amount)>0){const [y,m,d]=cur.date.split('-');waterDays[`${d}.${m}.${y}`]=1}
  const plannedDays=typeof getPlannedWorkoutsForMonth==='function'?getPlannedWorkoutsForMonth(year,month):{};
  const scheduledDays=typeof scheduledWorkoutDays==='function'?scheduledWorkoutDays():new Set();
  let html='',offset=(first.getDay()+6)%7;
  for(let i=0;i<offset;i++)html+='<div class="cal-blank"></div>';
  for(let d=1;d<=daysInMonth;d++){
    const dd=String(d).padStart(2,'0'),mm=String(month+1).padStart(2,'0'),dateStr=`${dd}.${mm}.${year}`;
    const today=d===new Date().getDate()&&month===new Date().getMonth()&&year===new Date().getFullYear();
    const wt=workoutDays[dateStr],food=foodDays[dateStr],water=waterDays[dateStr],note=noteDays[dateStr],planned=plannedDays[dateStr],isPlanned=planned&&!planned.rest;
    const marks=[water?'water':'',food?'food':'',wt||isPlanned?'workout':'',note?'note':''].filter(Boolean).map(x=>`<i class="cal-mark ${x}"></i>`).join('');
    const scheduled=scheduledDays.has(dateStr);
    html+=`<button type="button" onclick="showCalDay('${dateStr}')" class="cal-cell${scheduled?' has-scheduled-workout':''}${today?' cal-cell-today':''}${window.calSelectedDate===dateStr?' cal-cell-selected':''}${wt||isPlanned?' has-workout':''}${food?' has-food':''}${water?' has-water':''}${note?' has-note':''}" aria-label="${dateStr}"><span>${d}</span><b class="cal-marks">${marks}</b></button>`;
  }
  grid.innerHTML=html;
  if(detail)detail.style.display='none';
  const anyData=Object.keys(workoutDays).length||Object.keys(foodDays).length||Object.keys(waterDays).length||Object.keys(noteDays).length||Object.keys(plannedDays).length||scheduledDays.size;
  if(empty)empty.style.display=anyData?'none':'block';
}
window.renderCalendar=renderCalendar;

function getCalendarWorkoutSummary(entries){
  const categoryLabels={chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио'};
  const normalizeExerciseName=value=>String(value||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
  const exerciseCategories=new Map();
  if(typeof ALLEXERCISES!=='undefined'&&ALLEXERCISES){
    Object.entries(ALLEXERCISES).forEach(([category,exercises])=>{
      (Array.isArray(exercises)?exercises:[]).forEach(exercise=>{
        const name=normalizeExerciseName(exercise?.n||exercise?.name||exercise||'');
        if(name) exerciseCategories.set(name,category);
      });
    });
  }
  const getCategory=name=>{
    const normalized=normalizeExerciseName(name);
    if(exerciseCategories.has(normalized)) return exerciseCategories.get(normalized);
    for(const [exerciseName,category] of exerciseCategories){
      if(exerciseName&&((normalized.includes(exerciseName)&&exerciseName.length>4)||(exerciseName.includes(normalized)&&normalized.length>4))) return category;
    }
    if(/бицепс|сгибан.*рук|молот|подъем.*(?:штанг|гантел).*рук/.test(normalized)) return 'biceps';
    if(/трицепс|разгибан.*рук|француз|узк.*хват|отжиман.*скам/.test(normalized)) return 'triceps';
    if(/груд|жим.*(?:лежа|гантел)|разводк/.test(normalized)) return 'chest';
    if(/спин|тяга|подтягиван/.test(normalized)) return 'back';
    if(/ног|присед|выпад|икр|сгибан.*ног|разгибан.*ног/.test(normalized)) return 'legs';
    if(/плеч|дельт|жим.*стоя|махи/.test(normalized)) return 'shoulders';
    if(/ягод|мост/.test(normalized)) return 'glutes';
    if(/пресс|скручиван|планк/.test(normalized)) return 'abs';
    if(/предплеч|кист/.test(normalized)) return 'forearms';
    if(/бег|ходьб|велосипед|кардио/.test(normalized)) return 'cardio';
    return 'other';
  };
  const groups=[];
  const byCategory=new Map();
  const addExercise=(name,kcalShare)=>{
    const category=getCategory(name);
    if(!byCategory.has(category)){
      const group={category,label:categoryLabels[category]||'Другое',exerciseCount:0,kcalRaw:0,kcal:0};
      byCategory.set(category,group);
      groups.push(group);
    }
    const group=byCategory.get(category);
    group.exerciseCount+=1;
    group.kcalRaw+=kcalShare;
  };
  let totalExercises=0;
  let totalKcal=0;
  (Array.isArray(entries)?entries:[]).forEach(entry=>{
    const exercises=String(entry?.exercises||'').split(/\n|<br\s*\/?\s*>/i).map(line=>line.trim()).filter(Boolean);
    const entryKcal=Math.max(0,Number(entry?.kcal)||0);
    totalKcal+=entryKcal;
    totalExercises+=exercises.length;
    const kcalShare=exercises.length?entryKcal/exercises.length:0;
    exercises.forEach(line=>addExercise(line.split(':')[0].trim(),kcalShare));
  });
  groups.forEach(group=>{group.kcal=Math.round(group.kcalRaw);});
  const roundedTotal=groups.reduce((sum,group)=>sum+group.kcal,0);
  if(groups.length&&totalKcal&&roundedTotal!==Math.round(totalKcal)) groups[groups.length-1].kcal+=Math.round(totalKcal)-roundedTotal;
  return {groups,totalExercises,totalKcal:Math.round(totalKcal)};
}

function toggleCalWorkout(id,button){
  const body=document.getElementById(id);
  if(!body) return;
  const open=body.classList.toggle('open');
  button.classList.toggle('open',open);
  button.setAttribute('aria-expanded',String(open));
}
window.toggleCalWorkout=toggleCalWorkout;


// Calendar detail rendering: structured workouts and legacy diary entries.
function calendarWorkoutExercises(entry){
  const detailed=Array.isArray(entry.exerciseDetails)?entry.exerciseDetails:null;
  if(detailed&&detailed.length)return detailed.map(ex=>({
    name:String(ex.name||ex.n||'Упражнение'),category:ex.category||'',
    sets:Array.isArray(ex.sets)?ex.sets.map(set=>({r:set.r??null,kg:set.kg??null})):[],raw:''
  }));
  return String(entry.exercises||'').split(/\n|<br\s*\/?\s*>/i).map(line=>line.trim()).filter(Boolean).map(line=>{
    const split=line.indexOf(':');
    const name=split<0?line:line.slice(0,split).trim(),raw=split<0?'':line.slice(split+1).trim();
    const sets=[];
    const pattern=/(\d+)\s*[×xх*]\s*(\d+)(?:\s*(?:[-–—]\s*|\(\s*)(\d+(?:[.,]\d+)?)\s*кг\s*\)?)?/gi;
    let match;
    while((match=pattern.exec(raw))!==null){
      const count=Math.min(200,Number(match[1]));
      for(let i=0;i<count;i++)sets.push({r:Number(match[2]),kg:match[3]===undefined?null:Number(match[3].replace(',','.'))});
    }
    return {name,category:'',sets,raw};
  });
}
function calendarWorkoutGroup(ex){
  const labels={chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио'};
  if(labels[ex.category])return labels[ex.category];
  const summary=getCalendarWorkoutSummary([{exercises:ex.name,kcal:0}]);
  return summary.groups[0]?.label||'Другое';
}

// Compact read-only set descriptions shared by plans, history and calendar.
function compactWorkoutExerciseHTML(ex){
  const name=String(ex.name||ex.n||'Упражнение');
  const sets=Array.isArray(ex.sets)?ex.sets:[];
  let html='<section class="compact-workout-exercise"><b>'+escCalNote(name)+'</b>';
  if(!sets.length)return html+'<p class="compact-workout-missing">'+escCalNote(ex.raw||'Данные подходов не сохранены')+'</p></section>';
  const groups=new Map();
  sets.forEach(set=>{
    const known=set.kg!==null&&set.kg!==undefined&&String(set.kg).trim()!==''&&Number.isFinite(Number(set.kg));
    const w=known?Number(set.kg):null;
    const hasReps=set.r!==null&&set.r!==undefined&&String(set.r).trim()!==''&&Number.isFinite(Number(set.r));
    const r=hasReps?Math.round(Number(set.r)):'—';
    if(!groups.has(w))groups.set(w,[]);
    groups.get(w).push(String(r));
  });
  html+='<div class="compact-workout-sets">';
  groups.forEach((reps,w)=>{
    const line=w===null?reps.join('·'):(w===0?'б/в: ':String(w)+'×')+reps.join('·');
    const description=(w===null?'Вес не указан':w===0?'Без внешнего веса':w+' кг')+'. Повторения по подходам: '+reps.join(', ');
    html+='<span class="compact-workout-set" aria-label="'+escCalNote(description)+'" title="'+escCalNote(description)+'">'+escCalNote(line)+'</span>';
  });
  return html+'</div></section>';
}
function compactWorkoutEntryHTML(entry){
  const exercises=calendarWorkoutExercises(entry);
  return exercises.length?exercises.map(compactWorkoutExerciseHTML).join(''):'<p class="compact-workout-missing">Упражнения не сохранены</p>';
}
function openWorkoutHistoryDetails(button){
  const entry=diary[Number(button.dataset.workoutIndex)];
  if(!entry||document.getElementById('fs-history-detail'))return;
  const dialog=document.createElement('dialog');
  dialog.id='fs-history-detail';dialog.setAttribute('aria-labelledby','fs-history-detail-title');
  dialog.innerHTML=`<style>
    #fs-history-detail{position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,560px);max-width:100%;max-height:88vh;max-height:88dvh;box-sizing:border-box;padding:0;border:1px solid var(--border);border-radius:24px 24px 0 0;background:var(--card,#fff);color:var(--text,#182820);overflow:hidden}
    #fs-history-detail::backdrop{background:#0009}
    .fs-hd-layout{display:flex;flex-direction:column;max-height:87vh;max-height:87dvh}
    .fs-hd-grip{height:36px;flex:none;display:grid;place-items:center;touch-action:none;user-select:none;cursor:grab}
    .fs-hd-grip i{width:42px;height:5px;border-radius:8px;background:var(--accent,#16865e)}
    .fs-hd-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 16px 10px}
    .fs-hd-head h2{margin:0;font-size:19px;overflow-wrap:anywhere}
    .fs-hd-head button{min-height:44px;padding:0 10px;background:transparent;color:inherit;border:1px solid var(--border);border-radius:12px;font:inherit}
    .fs-hd-body{overflow-y:auto;overscroll-behavior:contain;padding:0 16px calc(18px + env(safe-area-inset-bottom));overflow-wrap:anywhere}
    .fs-hd-card{border:1px solid var(--border);border-radius:14px;padding:12px;margin:10px 0}
    .fs-hd-card h3,.fs-hd-card p{margin:0 0 6px}.fs-hd-card small{color:var(--text-light)}
    .fs-hd-card ol{margin:8px 0 0;padding-left:22px}.fs-hd-card li{padding:3px 0}
    .fs-hd-note{white-space:pre-wrap}
  </style><div class="fs-hd-layout"><div class="fs-hd-grip" aria-hidden="true"><i></i></div><div class="fs-hd-head"><h2 id="fs-history-detail-title"></h2><button type="button" autofocus>Закрыть</button></div><div class="fs-hd-body"></div></div>`;
  dialog.querySelector('h2').textContent=entry.type||'Тренировка';
  const body=dialog.querySelector('.fs-hd-body');
  function add(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.appendChild(el);return el;}
  if(entry.date)add(body,'small',entry.date);
  const exercises=calendarWorkoutExercises(entry);
  if(!exercises.length)add(body,'p','Упражнения не сохранены');
  function known(n){return n!=null&&String(n).trim()!==''&&Number.isFinite(Number(n));}
  exercises.forEach(ex=>{
    const card=add(body,'section','');card.className='fs-hd-card';
    add(card,'h3',ex.name);
    const group=calendarWorkoutGroup(ex);
    add(card,'small',group==='Другое'?'Группа мышц не указана':group);
    if(!ex.sets.length){add(card,'p',ex.raw||'Данные подходов не сохранены');return;}
    const list=add(card,'ol','');
    ex.sets.forEach(set=>add(list,'li',
      (known(set.kg)?(Number(set.kg)===0?'Без внешнего веса':set.kg+' кг'):'Вес не указан')+' · '+
      (known(set.r)?set.r+' повт.':'Повторения не указаны')));
  });
  const feel=entry.feel||{}, rating=Number(feel.rpe), scale=Number(feel.scale)===5?5:10;
  const labels=['очень легко','легко','умеренно','тяжело','очень тяжело'];
  const hasRating=Number.isInteger(rating)&&rating>=1&&rating<=scale;
  const comment=typeof feel.text==='string'?feel.text.trim():'';
  if(hasRating||comment){
    const card=add(body,'section','');card.className='fs-hd-card';
    if(hasRating)add(card,'p','Нагрузка: '+rating+' из '+scale+(scale===5?' — '+labels[rating-1]:''));
    if(comment)add(card,'p','Комментарий: '+comment).className='fs-hd-note';
  }
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();if(button.isConnected)button.focus({preventScroll:true});},{once:true});
  const grip=dialog.querySelector('.fs-hd-grip');
  let drag=null;
  grip.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};grip.setPointerCapture(e.pointerId);};
  grip.onpointermove=e=>{if(drag?.id===e.pointerId)dialog.style.transform='translateY('+Math.max(0,e.clientY-drag.y)+'px)';};
  grip.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const dy=e.clientY-drag.y,dx=Math.abs(e.clientX-drag.x);
    drag=null;dialog.style.transform='';if(dy>=60&&dy>dx)dialog.close();
  };
  grip.onlostpointercapture=grip.onpointercancel=()=>{drag=null;dialog.style.transform='';};
  document.body.appendChild(dialog);dialog.showModal();
}
window.openWorkoutHistoryDetails=openWorkoutHistoryDetails;
function renderCalendarWorkoutDetails(entries){
  return entries.map((entry,index)=>'<div class="cal-workout-session compact-workout-session">'+
    (entries.length>1?'<div class="compact-session-label">Тренировка '+(index+1)+'</div>':'')+
    compactWorkoutEntryHTML(entry)+'</div>').join('');
}
function renderCalendarMeals(entries){
  const labels={breakfast:'Завтрак',lunch:'Обед',dinner:'Ужин',snack:'Перекус',other:'Приём пищи не указан'};
  const groups={breakfast:[],lunch:[],dinner:[],snack:[],other:[]};
  entries.forEach(entry=>groups[Object.prototype.hasOwnProperty.call(labels,entry.mealType)?entry.mealType:'other'].push(entry));
  return Object.keys(groups).filter(key=>groups[key].length).map(key=>{
    const items=groups[key],kcal=items.reduce((sum,e)=>sum+(Number(e.kcal)||0),0);
    let html=`<div class="cal-meal-group"><div class="cal-meal-group-head"><b>${labels[key]}</b><small>${Math.round(kcal)} ккал</small></div>`;
    items.forEach(e=>{
      const name=String(e.name||'Продукт').replace(/^\s*\d{1,2}:\d{2}\s*[-–—·]?\s*/, '');
      html+=`<div class="cal-food-item"><span>${escCalNote(name)}</span><small>${foodEntryStatsHTML(e)}</small></div>`;
    });return html+'</div>';
  }).join('');
}

function showCalDay(dateStr) {
  window._calSelectedDate=dateStr;
  const detail=document.getElementById('cal-day-detail'),title=document.getElementById('cal-day-title'),entries=document.getElementById('cal-day-entries');
  if(!entries||!title)return;
  const parts=dateStr.split('.'),isoDate=`${parts[2]}-${parts[1]}-${parts[0]}`;
  const dayDiary=Array.isArray(diary)?diary.filter(d=>d.date&&d.date.startsWith(dateStr)):[];
  const calendarNote=getCalendarNotes()[dateStr]||'';
  const allFood=JSON.parse(localStorage.getItem('fs-nutrition')||'[]'),dayNutr=allFood.filter(e=>e.date===dateStr);
  const sum=k=>dayNutr.reduce((s,e)=>s+(Number(e[k])||0),0),totalKcal=sum('kcal'),totalProt=sum('protein'),totalFat=sum('fat'),totalCarbs=sum('carbs');
  const waterHist=JSON.parse(localStorage.getItem('fs-water-hist')||'[]'),waterToday=JSON.parse(localStorage.getItem('fs-water')||'{"date":"","amount":0}');
  const waterAmount=waterToday.date===isoDate?(waterToday.amount||0):((waterHist.find(h=>h.date===isoDate)||{}).amount||0);
  const waterGoal=typeof calcWaterGoal==='function'?calcWaterGoal(profile):((profile&&profile.weight)?Math.round(profile.weight*30):2000),waterPct=Math.min(100,Math.round(waterAmount/waterGoal*100));
  const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  const weekdays=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
  title.textContent=`${weekdays[new Date(+parts[2],+parts[1]-1,+parts[0]).getDay()]}, ${+parts[0]} ${months[+parts[1]-1]}`;
  let html=typeof renderScheduledWorkoutsForDay==='function'?renderScheduledWorkoutsForDay(isoDate):'';
  if(calendarNote){
    const noteId=`cal-note-${dateStr.replaceAll('.','-')}`;
    const notePreview=String(calendarNote).replace(/\s+/g,' ').trim();
    const noteShort=notePreview.length>72?notePreview.slice(0,72).trimEnd()+'…':notePreview;
    html+=`<section class="cal-detail-block note"><button class="cal-detail-toggle" type="button" onclick="toggleCalNote('${noteId}',this)"><span><b>Заметка</b><small class="cal-note-preview" data-note-full="${encodeURIComponent(String(calendarNote))}" data-note-short="${encodeURIComponent(noteShort)}">${escCalNote(noteShort)}</small></span><i>⌄</i></button><div class="cal-note-body" id="${noteId}"><div class="cal-note-actions"><button type="button" class="cal-note-icon-btn" onclick="openCalendarNoteSheet('${dateStr}')" aria-label="Изменить" title="Изменить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg></button><button type="button" class="cal-note-icon-btn danger" onclick="deleteCalendarNote('${dateStr}')" aria-label="Удалить" title="Удалить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v5M14 11v5"></path></svg></button></div></div></section>`;
  }
  if(dayDiary.length){
    const workoutSummary=getCalendarWorkoutSummary(dayDiary);
    const workoutId=`cal-workout-${dateStr.replaceAll('.','-')}`;
    const musclesText=workoutSummary.groups.map(group=>group.label).join(' - ');
    const workoutMeta=[musclesText,`${workoutSummary.totalExercises} упр.`,workoutSummary.totalKcal?`${workoutSummary.totalKcal} ккал`:'' ].filter(Boolean).join(' · ');
    html+=`<section class="cal-detail-block workout"><button class="cal-detail-toggle" type="button" onclick="toggleCalWorkout('${workoutId}',this)"><span><b>Тренировка</b><small>${workoutMeta}</small></span></button><div class="cal-workout-body" id="${workoutId}">`;
    html+=renderCalendarWorkoutDetails(dayDiary);
    html+='</div></section>';
  }
  if(dayNutr.length){
    const foodId=`cal-food-${dateStr.replaceAll('.','-')}`;
    html+=`<section class="cal-detail-block food"><button class="cal-detail-toggle" type="button" onclick="toggleCalFood('${foodId}',this)"><span><b>Питание</b><small>${foodStatsHTML(totalKcal,Math.round(totalProt),Math.round(totalFat),Math.round(totalCarbs))}</small></span><i>⌄</i></button><div class="cal-food-body" id="${foodId}">`;
    html+=renderCalendarMeals(dayNutr);html+='</div></section>';
  }
  if(waterAmount>0){
    const waterId=`cal-water-${dateStr.replaceAll('.','-')}`;
    const drinks=getWaterDrinkJournal().filter(item=>item.date===isoDate);
    const drinkRows=drinks.map(item=>`<div class="cal-water-item"><span>${escCalNote(item.name)}</span><small>${Math.round(Number(item.amount)||0)} мл</small></div>`).join('');
    html+=`<section class="cal-detail-block water"><button class="cal-detail-toggle" type="button" onclick="toggleCalWater('${waterId}',this)"><span><b>Вода</b><small>${waterPct}% из суточной нормы</small></span><i>⌄</i></button><div class="cal-water-body" id="${waterId}">${drinkRows?`<div class="cal-water-drinks">${drinkRows}</div>`:''}<div class="cal-water"><b>${waterAmount}</b><span>из ${waterGoal} мл</span></div><div class="cal-water-bar"><i style="width:${waterPct}%"></i></div></div></section>`;
  }
  entries.innerHTML=html;
  if(detail)detail.style.display=html?'block':'none';
}
window.showCalDay=showCalDay;

function toggleCalWater(id,button){const body=document.getElementById(id);if(!body)return;const open=body.classList.toggle('open');button.classList.toggle('open',open);}
window.toggleCalWater=toggleCalWater;

function toggleCalNote(id,button){
  const body=document.getElementById(id);if(!body)return;
  const open=body.classList.toggle('open');button.classList.toggle('open',open);
  const preview=button.querySelector('.cal-note-preview');
  if(preview){preview.textContent=decodeURIComponent(open?preview.dataset.noteFull:preview.dataset.noteShort);preview.classList.toggle('expanded',open);}
  button.setAttribute('aria-expanded',String(open));
}
window.toggleCalNote=toggleCalNote;

function toggleCalFood(id,button){const body=document.getElementById(id);if(!body)return;const open=body.classList.toggle('open');button.classList.toggle('open',open)}
window.toggleCalFood=toggleCalFood;

function openCalAddSheet(dateStr) {
  // Этот вызов теперь ниоткуда не происходит, но оставляем заглушку
  toast('Добавление тренировки через календарь отключено');
}
window.openCalAddSheet = openCalAddSheet;

function delDiaryFromCal(id, dateStr) {
  confirmDanger({
    title: 'Удалить тренировку?',
    message: 'Тренировка будет удалена из дневника без возможности восстановления.',
    onConfirm: () => {
  diary = diary.filter(e => e.id !== id);
  localStorage.setItem('fs-diary', JSON.stringify(diary));
  renderCalendar();
  setTimeout(() => showCalDay(dateStr), 50);
  toast('🗑 Тренировка удалена');
}
  });
}
window.delDiaryFromCal = delDiaryFromCal;

function editDiaryFromCal(id, dateStr) {
  const entry = diary.find(e => e.id === id);
  if (!entry) return;
  window._editCalId = id;
  window._editCalDateStr = dateStr;
  document.getElementById('cal-edit-type').value = entry.type || '';
  document.getElementById('cal-edit-exercises').value = (entry.exercises || '').replace(/<br>/g, '\n');
  document.getElementById('cal-edit-overlay').style.display = 'flex';
}
window.editDiaryFromCal = editDiaryFromCal;

function saveCalEdit() {
  const id = window._editCalId;
  const dateStr = window._editCalDateStr;
  const idx = diary.findIndex(e => e.id === id);
  if (idx === -1) return;
  const d = diary[idx];
  d.type = document.getElementById('cal-edit-type').value.trim() || d.type;
  d.exercises = document.getElementById('cal-edit-exercises').value.trim();
  delete d.exerciseDetails;
  localStorage.setItem('fs-diary', JSON.stringify(diary));
  closeCalEdit();
  renderCalendar();
  setTimeout(() => showCalDay(dateStr), 50);
  toast('✅ Тренировка обновлена');
}
window.saveCalEdit = saveCalEdit;

function closeCalEdit() {
  document.getElementById('cal-edit-overlay').style.display = 'none';
}
window.closeCalEdit = closeCalEdit;

// ==================== ЭНЦИКЛОПЕДИЯ ====================


// Голосовой поиск в справочнике: упражнения и продукты.
let knowledgeVoiceRecognition = null;
let knowledgeVoiceButton = null;

function startKnowledgeVoice(inputId,renderFunction,button){
 const input=document.getElementById(inputId);if(!input)return;
 const page=currentPage;
 fsVoice.toggle('knowledge:'+inputId,{button,valid:()=>input.isConnected&&currentPage===page,onText:text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));if(typeof window[renderFunction]==='function')window[renderFunction]();}});
}
window.startKnowledgeVoice = startKnowledgeVoice;

let kbFoodFilter = 'all';
function openKnowledgeSection(section) {
  document.querySelectorAll('#page-encyclopedia .knowledge-home, #page-encyclopedia .knowledge-panel').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(section === 'home' ? 'knowledge-home' : 'knowledge-' + section);
  if (target) target.classList.add('active');
  const allSections=document.getElementById('knowledge-all-sections');
  if(allSections)allSections.hidden=section==='home';
  if (section === 'exercises') renderEncyclopedia();
  if (section === 'foods') renderKnowledgeFoods();
  if (section === 'supplements') renderSportsSupplements();
  const scroller=document.querySelector('.scroll-area'); if(scroller) scroller.scrollTop=0;
}
window.openKnowledgeSection=openKnowledgeSection;
function clearEncSearch(){const i=document.getElementById('enc-search');if(i){i.value='';i.focus();renderEncyclopedia();}}
window.clearEncSearch=clearEncSearch;
function foodCategory(f){const n=String(f.n||'').toLowerCase();if(/куриц|индейк|говядин|свинин|рыб|тунц|семг|минта|кревет|кальмар|творог|яйц/.test(n))return'protein';if(/огур|помидор|капуст|морков|свекл|броккол|кабач|лук/.test(n))return'vegetables';if(/яблок|банан|апельсин|виноград|груш|черник|клубник/.test(n))return'fruit';if(/овся|греч|рис|макарон|булгур|перлов|кускус|пшено|хлеб|лаваш|картоф/.test(n))return'carbs';if(/орех|миндал|арахис|масло/.test(n))return'fats';return'other';}
function knowledgeFoodCategory(food){return String(food.category||'').trim()||'Без категории';}
function knowledgeFoodCategories(){
 const foods=typeof FOOD_DB!=='undefined'&&Array.isArray(FOOD_DB)?FOOD_DB:[];
 return Array.from(new Set(foods.map(knowledgeFoodCategory))).sort((a,b)=>a.localeCompare(b,'ru'));
}
function filterKnowledgeFoods(cat){kbFoodFilter=cat;renderKnowledgeFoods();}
window.filterKnowledgeFoods=filterKnowledgeFoods;
function clearKnowledgeFoodSearch(){const i=document.getElementById('kb-food-search');if(i){i.value='';i.focus();renderKnowledgeFoods();}}
window.clearKnowledgeFoodSearch=clearKnowledgeFoodSearch;
;
function renderKnowledgeFoods(){
 const list=document.getElementById('kb-food-list'),countEl=document.getElementById('kb-food-count'),input=document.getElementById('kb-food-search');
 if(!list)return;
 const foods=typeof FOOD_DB!=='undefined'&&Array.isArray(FOOD_DB)?FOOD_DB:[];
 const q=input?.value||'',fav=foodPickerFavorites(),categories=knowledgeFoodCategories();
 if(kbFoodFilter!=='all'&&!categories.includes(kbFoodFilter))kbFoodFilter='all';
 const found=(foodSearchNorm(q)?searchFoodPrefix(q,foods.length):foods).filter(f=>kbFoodFilter==='all'||knowledgeFoodCategory(f)===kbFoodFilter);
 list.innerHTML=found.map(f=>{
   const saved=fav.has(f.n),privateFood=isMyFoodName(f.n),name=foodCartEscape(f.n);
   return `<div class="knowledge-item food"><div class="knowledge-food-details"><b>${name}</b>${foodCategoryHTML(f.n,f.category)}<small>${foodStatsHTML(f.kcal,f.p,f.f,f.c,f.unit||'100 г')}</small></div>${privateFood?'':`<button type="button" class="food-library-star knowledge-food-star ${saved?'is-favorite':''}" data-name="${name}" onclick="toggleKnowledgeFoodFavorite(this.dataset.name)" aria-pressed="${saved}" aria-label="${saved?'Убрать из избранного':'Добавить в избранное'}: ${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg></button>`}</div>`;
 }).join('')||'<div class="knowledge-empty">Ничего не найдено. Измени запрос или фильтр.</div>';
 if(countEl)countEl.textContent=found.length;
 const filters=document.getElementById('kb-food-filters');
 if(filters)filters.innerHTML=[['all','Все'],...categories.map(category=>[category,category])].map(([key,label])=>`<button type="button" class="knowledge-chip ${kbFoodFilter===key?'active':''}" data-category="${foodCartEscape(key)}" aria-pressed="${kbFoodFilter===key}" onclick="filterKnowledgeFoods(this.dataset.category)">${foodCartEscape(label)}</button>`).join('');
}
function toggleKnowledgeFoodFavorite(name){
 if(!setFoodFavoriteState(name))return;
 const scroller=document.querySelector('.scroll-area'),position=scroller?.scrollTop||0;
 renderKnowledgeFoods();
 if(scroller)scroller.scrollTop=position;
}
window.renderKnowledgeFoods=renderKnowledgeFoods;
window.toggleKnowledgeFoodFavorite=toggleKnowledgeFoodFavorite;

let encCat = 'all';
let favExs = new Set(JSON.parse(localStorage.getItem('fs-fav-exs') || '[]'));

function filterEnc(cat, btn) {
  encCat = cat;
  document.querySelectorAll('.enc-filter-btn').forEach(b => b.classList.remove('enc-filter-active'));
  if (btn) btn.classList.add('enc-filter-active');
  renderEncyclopedia();
}
window.filterEnc = filterEnc;

function renderEncyclopedia() {
  const clearButton = document.getElementById('enc-search-clear');
  if (clearButton) clearButton.hidden = !(document.getElementById('enc-search')?.value || '').length;
  const q = (document.getElementById('enc-search')?.value || '').toLowerCase().trim();
  const listEl = document.getElementById('enc-list');
  const countEl = document.getElementById('enc-count');
  if (!listEl) return;

  let out = '';
  let count = 0;

  for (const [cat, exs] of Object.entries(ALL_EXERCISES)) {
    if (encCat !== 'all' && encCat !== 'favs' && encCat !== cat) continue;
    for (let i = 0; i < exs.length; i++) {
      const e = exs[i];
      const favKey = `${cat}-${i}`;
      if (encCat === 'favs' && !favExs.has(favKey)) continue;
      if (q && !e.n.toLowerCase().includes(q)) continue;
      const isFav = favExs.has(favKey);

      out += `
        <div class="enc-item" style="display:flex; align-items:center; padding:12px 0; border-bottom:1px solid var(--border);">
          <button type="button" class="enc-exercise-name" data-exercise-name="${escapeSearchAttr(e.n)}" data-exercise-category="${escapeSearchAttr(cat)}" onclick="showWorkoutExerciseInfo(this.dataset.exerciseName,this,this.dataset.exerciseCategory)" aria-haspopup="dialog">${escapeSearchAttr(e.n)}</button>
<button type="button" class="enc-bookmark ${isFav ? 'is-favorite' : ''}" onclick="toggleFav('${favKey}')" aria-pressed="${isFav}" aria-label="${isFav ? 'Убрать из избранного' : 'Добавить в избранное'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg></button>
        </div>
      `;
      count++;
    }
  }

  if (count === 0) out = '<div style="text-align:center;padding:30px;color:var(--text-muted)">Ничего не найдено 🔍</div>';
  listEl.innerHTML = out;
  if (countEl) countEl.textContent = count + ' упражнений';

  if (listEl) {
    listEl.style.marginTop = '0';
    listEl.style.paddingTop = '0';
  }

  const scrollArea = document.querySelector('.scroll-area');
  if (scrollArea) {
    scrollArea.scrollTop = 0;
    scrollArea.scrollTo(0, 0);
  }
  window.scrollTo(0, 0);

  const filterContainer = document.getElementById('enc-filter-btns');
  if (filterContainer) {
    const cats = Object.keys(ALL_EXERCISES);
    const categoryLabels = {
      chest: 'Грудные', back: 'Спина', legs: 'Ноги', shoulders: 'Плечи',
      biceps: 'Бицепс', triceps: 'Трицепс', glutes: 'Ягодицы',
      abs: 'Пресс', forearms: 'Предплечья', cardio: 'Кардио'
    };
    filterContainer.innerHTML = `
      <button class="enc-filter-btn ${encCat === 'all' ? 'enc-filter-active' : ''}" onclick="filterEnc('all',this)">Все</button>
      ${cats.map(cat => `<button class="enc-filter-btn ${encCat === cat ? 'enc-filter-active' : ''}" onclick="filterEnc('${cat}',this)">${categoryLabels[cat] || cat}</button>`).join('')}
      <button class="enc-filter-btn ${encCat === 'favs' ? 'enc-filter-active' : ''}" onclick="filterEnc('favs',this)">Избранное</button>
    `;
  }

  // При вводе нельзя терять фокус: иначе после первой буквы поле перестаёт принимать текст.
  // Перерисовка списка и фильтров не должна прерывать печать.
}
window.renderEncyclopedia = renderEncyclopedia;

function toggleEncCard(id) {
  // заглушка
}
window.toggleEncCard = toggleEncCard;

function toggleFav(favKey) {
  if (favExs.has(favKey)) favExs.delete(favKey);
  else favExs.add(favKey);
  localStorage.setItem('fs-fav-exs', JSON.stringify([...favExs]));
  renderEncyclopedia();
  toast(favExs.has(favKey) ? 'Добавлено в избранное' : 'Убрано из избранного');
}
window.toggleFav = toggleFav;

// ==================== ПИТАНИЕ ====================
let nutrEntries = JSON.parse(localStorage.getItem('fs-nutrition') || '[]');

function getNutritionTargets(profileData) {
  const p = profileData || {};
  const bmr = typeof calcBMR === 'function' ? calcBMR(p) : 0;
  if (!p.weight || !bmr) return { kcal: 2000, protein: 126, fat: 56, carbs: 230, bmr: 0, tdee: 2000 };
  const activity = Number(p.activity) || 1.55;
  const exp = parseFloat(p.exp || 0);
  const expFactors = { 0: 0.97, 0.5: 0.98, 1: 1, 2: 1.02, 3: 1.04, 5: 1.06 };
  let factor = expFactors[exp] !== undefined ? expFactors[exp] : 1;
  if (p.coach === 'now' || p.coach === 'past') factor = Math.min(factor + 0.01, 1.07);
  const age = Number(p.age) || 25;
  const tdee = Math.round(bmr * activity * factor);
  let kcal = tdee;
  if (p.goal === 'loss') kcal -= age > 55 ? 300 : 400;
  if (p.goal === 'gain') kcal += age > 55 ? 200 : 300;
  kcal = Math.max(1200, kcal);
  const protein = Math.round((Number(p.weight) || 70) * (age > 55 ? (p.goal === 'gain' ? 2.4 : 2) : (p.goal === 'gain' ? 2.2 : 1.8)));
  const fat = Math.round(kcal * 0.25 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs, bmr, tdee };
}
window.getNutritionTargets = getNutritionTargets;

function renderNutrEntries() {
  const _baseDate = new Date();
  _baseDate.setDate(_baseDate.getDate() + (window._nutrOffset || 0));
  const today = _baseDate.toLocaleDateString('ru-RU');
  const todayEntries = nutrEntries.filter(e => e.date === today);
  if (typeof renderMealAnalytics === 'function') renderMealAnalytics();

  // Обновляем секции приёмов пищи
  const mealTypes = ['breakfast','lunch','dinner','snack'];
  mealTypes.forEach(function(mt) {
    const items = todayEntries.filter(e => (e.mealType || 'breakfast') === mt);
    const kcalTotal = items.reduce((s, e) => s + (+e.kcal || 0), 0);
    const kcalEl = document.getElementById('meal-kcal-' + mt);
    if (kcalEl) kcalEl.textContent = Math.round(kcalTotal) + ' ккал';
    const listEl = document.getElementById('meal-items-' + mt);
    if (!listEl) return;
    if (!items.length) {
      listEl.innerHTML = '<div class="meal-empty">Нет записей</div>';
      return;
    }
    listEl.innerHTML = items.map(function(e) {
      return '<div class="meal-item" onclick="editNutrEntry(\'' + e.id + '\')">' +
        '<div class="meal-item-info">' +
          '<div class="meal-item-name">' + e.name + '</div>' +
          foodCategoryHTML(e.name, e.category) +
          '<div class="meal-item-meta">' + foodEntryStatsHTML(e) + '</div>' +
        '</div>' +
        '<button onclick="event.stopPropagation();removeNutrEntryById(\'' + e.id + '\')" class="meal-item-del">✕</button>' +
      '</div>';
    }).join('');
  });

  const totals = todayEntries.reduce((a, e) => ({
    kcal:    a.kcal    + (+e.kcal    || 0),
    protein: a.protein + (+e.protein || 0),
    carbs:   a.carbs   + (+e.carbs   || 0),
    fat:     a.fat     + (+e.fat     || 0)
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

  /* ---- nutrition targets are shared across the app ---- */
  const _pr = JSON.parse(localStorage.getItem('fs-profile') || '{}');
  const _targets = getNutritionTargets(_pr);
  const _kGoal = _targets.kcal;
  const _pGoal = _targets.protein;
  const _fGoal = _targets.fat;
  const _cGoal = _targets.carbs;
  const _cons  = Math.round(totals.kcal);
  const _left  = Math.max(0, _kGoal - _cons);
  const _s = (id,v) => { const e=document.getElementById(id); if(e) e.textContent=v; };
  _s('nutr-consumed',  _cons);
  _s('nutr-remaining', _left);
  _s('nutr-goal-kcal', _kGoal);
  // Gauge 240°: длина дуги = (240/360)*2π*90 ≈ 377
  const _GARC = 377;
  const _arc = document.getElementById('nutr-arc-main');
  if (_arc) {
    const _pct = Math.min(1, _kGoal > 0 ? _cons / _kGoal : 0);
    const _len = (_pct * _GARC).toFixed(1);
    _arc.setAttribute('stroke-dasharray', _len + ' ' + _GARC);
    // Два цвета: зелёный — в норме, красный — свыше нормы
    const _ratio = _kGoal > 0 ? _cons / _kGoal : 0; _arc.setAttribute('stroke', _ratio > 1.05 ? '#ef4444' : (_ratio < 0.7 ? '#f59e0b' : '#22c55e'));
  }
  // Метка под числом
  const _lbl = document.getElementById('nutr-gauge-label');
  if (_lbl) {
    const _over = _kGoal > 0 && _cons > _kGoal * 1.05;
    _lbl.textContent = _over ? 'Свыше нормы' : ('Осталось ' + _left + ' ккал');
    _lbl.style.color = _over ? '#ef4444' : 'var(--text-light)';
  }
  const _bar = (cId,gId,bId,cur,goal) => {
    _s(cId, Math.round(cur)); _s(gId, goal);
    const b=document.getElementById(bId);
    if(b) b.style.width = Math.min(100, goal>0?(cur/goal*100):0).toFixed(1)+'%';
  };
  _bar('carbs-current','carbs-goal-val','carbs-bar', totals.carbs,   _cGoal);
  _bar('prot-current', 'prot-goal-val', 'prot-bar',  totals.protein, _pGoal);
  _bar('fat-current',  'fat-goal-val',  'fat-bar',   totals.fat,     _fGoal);

  // date label
  const _dlbl = document.getElementById('nutr-date-label');
  if (_dlbl) {
    const _off = window._nutrOffset || 0;
    if (_off === 0) {
      _dlbl.textContent = '📅 СЕГОДНЯ';
    } else {
      const _d = new Date(); _d.setDate(_d.getDate() + _off);
      const _mn = ['ЯНВ','ФЕВ','МАР','АПР','МАЙ','ИЮН','ИЮЛ','АВГ','СЕН','ОКТ','НОЯ','ДЕК'];
      _dlbl.textContent = '📅 ' + _d.getDate() + ' ' + _mn[_d.getMonth()];
    }
  }

  // burned calories (from workout diary for today)
  const _burnedEl = document.getElementById('nutr-burned');
  if (_burnedEl) {
    const _todayStr = new Date().toLocaleDateString('ru-RU');
    const _burned = (typeof diary !== 'undefined' ? diary : [])
      .filter(e => e.date && (e.date === _todayStr || e.date.startsWith(_todayStr)))
      .reduce((s, e) => s + (Number(e.kcal) || 0), 0);
    _burnedEl.textContent = _burned;
  }

  // slide 2 — «Другие нутриенты»: пять выбранных показателей (см. updateNutrExtras)
  const _extras = todayEntries.reduce((acc, e) => {
    const x = nutrEntryExtras(e);
    Object.keys(acc).forEach(k => { acc[k] += x[k] || 0; });
    return acc;
  }, { fiber: 0, sugar: 0, sodium: 0, satfat: 0, potassium: 0, caffeine: 0 });
  _extras.caffeine += nutrManualCaffeine(today);
  try { updateNutrExtras(_extras); } catch (_e) { if (window.console) console.error('nutrients card', _e); }
  // Render recipe & plan cards
  if (typeof renderRecipesCard === 'function') renderRecipesCard();
  if (typeof renderNutrPlansCard === 'function') renderNutrPlansCard();
}

function addNutrEntry(mealType) {
  const name = document.getElementById('nutr-meal-name').value.trim() || 'Блюдо';
  const kcal    = parseFloat(document.getElementById('nutr-kcal').value)    || 0;
  const protein = parseFloat(document.getElementById('nutr-protein').value) || 0;
  const carbs   = parseFloat(document.getElementById('nutr-carbs').value)   || 0;
  const fat     = parseFloat(document.getElementById('nutr-fat').value)     || 0;
  nutrEntries.push({
    id: Date.now() + '_' + Math.random().toString(36).slice(2),
    name,
    kcal: Math.round(kcal),
    protein: +protein.toFixed ? +protein.toFixed(1) : +protein,
    carbs:   +carbs.toFixed   ? +carbs.toFixed(1)   : +carbs,
    fat:     +fat.toFixed     ? +fat.toFixed(1)      : +fat,
    mealType: mealType || window._currentMealType || 'breakfast',
    date: (function(){ var d=new Date(); d.setDate(d.getDate()+(window._nutrOffset||0)); return d.toLocaleDateString('ru-RU'); })()
  });
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  ['nutr-meal-name', 'nutr-kcal', 'nutr-protein', 'nutr-carbs', 'nutr-fat'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  renderNutrEntries();
}
window.addNutrEntry = addNutrEntry;

function removeNutrEntry(idx) {
  const today = new Date().toLocaleDateString('ru-RU');
  const entry = nutrEntries.filter(e => e.date === today)[idx];
  if (!entry) return;
  if (!confirm('Удалить запись «' + entry.name + '»?')) return;
  if (entry.id) {
    nutrEntries = nutrEntries.filter(e => e.id !== entry.id);
  } else {
    let removed = false;
    nutrEntries = nutrEntries.filter(e => {
      const same = e.date === entry.date && e.name === entry.name && e.kcal === entry.kcal;
      if (!removed && same) { removed = true; return false; }
      return true;
    });
  }
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  renderNutrEntries();
  toast('🗑 Запись удалена');
}
window.removeNutrEntry = removeNutrEntry;

function removeNutrEntryById(id) {
  if (!confirm('Удалить запись?')) return;
  nutrEntries = nutrEntries.filter(e => e.id !== id);
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  renderNutrEntries();
  toast('🗑 Запись удалена');
}
window.removeNutrEntryById = removeNutrEntryById;

// Открыть food picker для конкретного приёма пищи
function openMealPicker(mealType) {
  window._currentMealType = mealType;
  openFoodPicker();
}
window.openMealPicker = openMealPicker;

// Показывает bottom sheet выбора приёма пищи (для CTA кнопки)
function openMealPickerSheet() {
  var existing = document.getElementById('meal-picker-sheet');
  if (existing) {
    document.getElementById('meal-picker-overlay').classList.add('show');
    existing.classList.add('show');
    return;
  }
  var ov = document.createElement('div');
  ov.id = 'meal-picker-overlay';
  ov.className = 'sheet-overlay';
  ov.onclick = closeMealPickerSheet;
  document.body.appendChild(ov);

  var sh = document.createElement('div');
  sh.id = 'meal-picker-sheet';
  sh.className = 'bottom-sheet';
  sh.innerHTML = '<div class="sheet-handle"></div>' +
    '<div class="sheet-title">Куда добавить?</div>' +
    '<div style="display:flex;flex-direction:column;gap:10px;" id="meal-pick-list"></div>';
  document.body.appendChild(sh);

  var meals = [
    {id:'breakfast', icon:'🌅', label:'Завтрак'},
    {id:'lunch',     icon:'☀️',  label:'Обед'},
    {id:'dinner',    icon:'🌙', label:'Ужин'},
    {id:'snack',     icon:'🍎', label:'Перекус'}
  ];
  var list = sh.querySelector('#meal-pick-list');
  meals.forEach(function(m) {
    var btn = document.createElement('button');
    btn.className = 'meal-pick-sheet-btn';
    btn.innerHTML = '<span>' + m.icon + '</span> ' + m.label;
    btn.addEventListener('click', function() {
      closeMealPickerSheet();
      openMealPicker(m.id);
    });
    list.appendChild(btn);
  });

  setTimeout(function() {
    sh.style.transform = 'translateY(0)';
    ov.classList.add('show');
    sh.classList.add('show');
    attachGramsSheetGestures();
    var inp = document.getElementById('grams-input');
    if (inp) {
      inp.addEventListener('focus', function() { try { inp.select(); } catch(e){} }, {once:true});
    }
  }, 10);
}
window.openMealPickerSheet = openMealPickerSheet;

function closeMealPickerSheet() {
  var ov = document.getElementById('meal-picker-overlay');
  var sh = document.getElementById('meal-picker-sheet');
  if (ov) ov.classList.remove('show');
  if (sh) sh.classList.remove('show');
}
window.closeMealPickerSheet = closeMealPickerSheet;

// Переключение секций приёмов пищи
function toggleMealSection(mt) {
  const items = document.getElementById('meal-items-' + mt);
  const arrow = document.getElementById('meal-arrow-' + mt);
  if (!items) return;
  const isOpen = items.classList.contains('open');
  items.classList.toggle('open', !isOpen);
  if (arrow) arrow.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(90deg)';
}
window.toggleMealSection = toggleMealSection;

// ==================== ГОТОВЫЙ ПЛАН ПИТАНИЯ ====================
const NUTRITION_PLAN_2626 = {
  title: 'Рацион 2626 ккал (6 приёмов)',
  meals: [
    {
      time: '08:00', meal_type: 'Завтрак',
      items: [
        { name: 'Овсяная каша на молоке', weight_g: 250, protein: 8.8, fat: 8.0, carbs: 37.5, kcal: 255 },
        { name: 'Яйцо куриное', weight_g: 110, protein: 14.3, fat: 12.5, kcal: 172, carbs: 0.7 },
        { name: 'Банан', weight_g: 120, protein: 1.8, fat: 0.1, carbs: 25.2, kcal: 108 },
        { name: 'Масло сливочное', weight_g: 10, protein: 0.1, fat: 8.2, carbs: 0.1, kcal: 75 }
      ]
    },
    {
      time: '11:30', meal_type: 'Перекус',
      items: [
        { name: 'Творог 5%', weight_g: 150, protein: 25.5, fat: 7.5, carbs: 2.7, kcal: 181 },
        { name: 'Мёд', weight_g: 15, protein: 0.1, fat: 0.0, carbs: 12.0, kcal: 49 },
        { name: 'Грецкий орех', weight_g: 15, protein: 2.3, fat: 9.8, carbs: 1.1, kcal: 98 }
      ]
    },
    {
      time: '14:00', meal_type: 'Обед',
      items: [
        { name: 'Куриная грудка', weight_g: 150, protein: 34.7, fat: 1.8, carbs: 0.0, kcal: 165 },
        { name: 'Гречневая каша отварная', weight_g: 250, protein: 9.8, fat: 2.0, carbs: 49.8, kcal: 253 },
        { name: 'Помидор свежий', weight_g: 80, protein: 0.5, fat: 0.2, carbs: 3.4, kcal: 16 },
        { name: 'Огурец свежий', weight_g: 80, protein: 0.6, fat: 0.1, carbs: 2.4, kcal: 12 },
        { name: 'Перец болгарский', weight_g: 80, protein: 0.8, fat: 0.1, carbs: 4.3, kcal: 22 },
        { name: 'Масло оливковое', weight_g: 15, protein: 0.0, fat: 14.9, carbs: 0.0, kcal: 135 }
      ]
    },
    {
      time: '17:00', meal_type: 'Полдник',
      items: [
        { name: 'Хлебцы цельнозерновые', weight_g: 25, protein: 2.3, fat: 0.3, carbs: 18.0, kcal: 85 },
        { name: 'Сыр Российский', weight_g: 50, protein: 11.6, fat: 14.8, carbs: 0.0, kcal: 182 },
        { name: 'Яблоко зелёное', weight_g: 150, protein: 0.6, fat: 0.6, carbs: 14.7, kcal: 71 }
      ]
    },
    {
      time: '19:30', meal_type: 'Ужин',
      items: [
        { name: 'Горбуша запечённая', weight_g: 150, protein: 31.5, fat: 10.5, carbs: 0.0, kcal: 222 },
        { name: 'Картофель отварной', weight_g: 200, protein: 4.0, fat: 0.8, carbs: 33.4, kcal: 164 },
        { name: 'Спаржа тушёная', weight_g: 150, protein: 2.9, fat: 0.2, carbs: 4.8, kcal: 30 },
        { name: 'Сметана 10%', weight_g: 20, protein: 0.6, fat: 2.0, carbs: 0.6, kcal: 23 }
      ]
    },
    {
      time: '22:00', meal_type: 'На ночь (казеин)',
      items: [
        { name: 'Кефир 1%', weight_g: 250, protein: 7.5, fat: 2.5, carbs: 9.5, kcal: 100 },
        { name: 'Отруби ржаные', weight_g: 10, protein: 1.1, fat: 0.3, carbs: 3.2, kcal: 19 }
      ]
    }
  ]
};

function loadNutritionPlan() {
  if (!confirm('Загрузить готовый план «' + NUTRITION_PLAN_2626.title + '» на сегодня?\nВсе продукты будут добавлены в дневник питания за сегодня.')) return;
  const today = new Date().toLocaleDateString('ru-RU');
  let added = 0;
  NUTRITION_PLAN_2626.meals.forEach(meal => {
    meal.items.forEach(item => {
      nutrEntries.push({
        id: Date.now() + '_' + Math.random().toString(36).slice(2),
        name: meal.time + ' ' + meal.meal_type + ': ' + item.name + ' (' + item.weight_g + 'г)',
        kcal: item.kcal,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        date: today
      });
      added++;
    });
  });
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  renderNutrEntries();
  toast('✅ Добавлено ' + added + ' продуктов из плана!');
}
window.loadNutritionPlan = loadNutritionPlan;

// ==================== БАЗА ПРОДУКТОВ: ВЫБОР ====================
const FOOD_MEAL_TITLES = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин', snack: 'Перекус' };
const NUTRITION_PAGE_TITLE = '🍽️ Питание';

function openFoodPicker() {
  resetFoodVoicePortion();
  foodPickerTab=null;
  resetFoodLibraryControls();
  const input = document.getElementById('food-search');
  if (input) input.value = '';
  renderFoodPicker();
  refreshFoodCart();
  goTo('foodpick', FOOD_MEAL_TITLES[window._currentMealType] || 'Продукты');
  const sa = document.querySelector('.scroll-area');
  if (sa) sa.scrollTop = 0;
  if (input) { try { input.blur(); } catch (e) {} }
}


// Выбор приёма пищи в заголовке страницы поиска. Поиск не получает фокус автоматически.
function syncFoodMealHeading() {
  const h=document.getElementById('header-title');if(!h)return;
  const meal=window._currentMealType||'breakfast';
  h.innerHTML='<span class="food-meal-heading"><span class="food-meal-label">'+foodCartEscape(FOOD_MEAL_TITLES[meal]||'Завтрак')+'</span><svg class="food-meal-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg><select id="food-meal-select" aria-label="Приём пищи" onchange="changeFoodPickerMeal(this.value)">'+Object.keys(FOOD_MEAL_TITLES).map(k=>'<option value="'+k+'" '+(meal===k?'selected':'')+'>'+FOOD_MEAL_TITLES[k]+'</option>').join('')+'</select></span>';
}
function changeFoodPickerMeal(meal) {
  if(!Object.prototype.hasOwnProperty.call(FOOD_MEAL_TITLES,meal))return;
  const input=document.getElementById('food-search');if(input)input.blur();
  const select=document.getElementById('food-meal-select');if(select)select.blur();
  window._currentMealType=meal;
  closeFoodCart();
  const label=document.querySelector('#header-title .food-meal-label');
  if(label)label.textContent=FOOD_MEAL_TITLES[meal];
  refreshFoodCart();
}
window.changeFoodPickerMeal=changeFoodPickerMeal;

function closeFoodPicker() {
  resetFoodVoicePortion();
  if(foodVoiceRecognition)foodVoiceRecognition.abort();
  const input = document.getElementById('food-search');
  if (input) input.blur();
  goTo('nutrition', NUTRITION_PAGE_TITLE);
}
window.closeFoodPicker = closeFoodPicker;
window.openFoodPicker = openFoodPicker;

let _foodSearchIndex = null;
let _foodSearchIndexSize = -1;

function foodSearchNorm(value) {
  return String(value == null ? '' : value).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}

function foodSearchBuildIndex() {
  const db = Array.isArray(FOOD_DB) ? FOOD_DB : [];
  if (_foodSearchIndex && _foodSearchIndexSize === db.length) return _foodSearchIndex;
  _foodSearchIndex = db.map(function(item) {
    const n = foodSearchNorm(item.n);
    return { item: item, n: n, words: n.split(' ') };
  });
  _foodSearchIndexSize = db.length;
  return _foodSearchIndex;
}

// Поиск по началу названия или начала любого слова: «ру» -> «Рукола», «Салат из руколы», но не «Груша».
function searchFoodPrefix(query, limit) {
  const qn = foodSearchNorm(query);
  if (!qn) return [];
  const qWords = qn.split(' ');
  const found = [];
  foodSearchBuildIndex().forEach(function(entry) {
    let rank;
    if (entry.n.indexOf(qn) === 0) {
      rank = 0;
    } else {
      const ok = qWords.every(function(qw) {
        return entry.words.some(function(w) { return w.indexOf(qw) === 0; });
      });
      if (!ok) return;
      rank = entry.words[0].indexOf(qWords[0]) === 0 ? 1 : 2;
    }
    found.push({ rank: rank, entry: entry });
  });
  found.sort(function(a, b) {
    return a.rank - b.rank || a.entry.n.length - b.entry.n.length || a.entry.n.localeCompare(b.entry.n, 'ru');
  });
  return found.slice(0, limit || 60).map(function(x) { return x.entry.item; });
}
window.searchFoodPrefix = searchFoodPrefix;


function foodCategoryLabel(name, savedCategory) {
  if (savedCategory) return savedCategory;
  const db = typeof FOOD_DB !== 'undefined' ? FOOD_DB : [];
  const f = pickerFoodByName(name);
  return f && f.category ? f.category : '';
}
function foodCategoryHTML(name, savedCategory) {
  const cat = foodCategoryLabel(name, savedCategory);
  return cat ? '<div class="food-category-label" style="font-size:12px;line-height:1.35;color:var(--text-light);font-weight:500;margin:3px 0 5px">' + foodCartEscape(cat) + '</div>' : '';
}

// ===== История / Избранное / собственные продукты =====
let foodPickerTab = null;
let foodPickerSortOpen = false;
let foodLibraryMenuOpen=false;
let foodLibrarySelecting=false;
let foodLibrarySelected=new Set();
function foodPickerRead(key, fallback) {
  try { const value=JSON.parse(localStorage.getItem(key)); return value == null ? fallback : value; }
  catch(e) { return fallback; }
}
function foodPickerNames(key) {
  const a=foodPickerRead(key,[]);return Array.isArray(a)?a.filter(v=>typeof v==='string'):[];
}
function foodPickerStore(key, value) {
  try {localStorage.setItem(key,JSON.stringify(value));return true;} catch(e) {toast('Не удалось сохранить: хранилище недоступно или заполнено');return false;}
}
function ownFoods() {
  const a=myFoodRead();
  return Array.isArray(a)?a.filter(f=>f&&typeof f.n==='string'&&Number.isFinite(f.kcal)):[];
}
function pickerAllFoods() {return (typeof FOOD_DB!=='undefined'?FOOD_DB:[]).concat(ownFoods());}
function pickerFoodByName(name) {return ownFoods().find(f=>f.n===name)||(typeof FOOD_DB!=='undefined'?FOOD_DB.find(f=>f.n===name):null);}
function foodPickerFavorites() {return new Set(foodPickerNames('fs-food-favorites').filter(n=>!isMyFoodName(n)));}
const FOOD_HISTORY_TTL=14*24*60*60*1000;
function foodPickerRecentNames() {
  const now=Date.now(),cutoff=now-FOOD_HISTORY_TTL;
  let saved=foodPickerNames('fs-food-recent').filter(n=>!isMyFoodName(n));
  const raw=foodPickerRead('fs-food-recent-used-at',null);
  let dates=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:null;
  if(!dates){
    dates={};
    const journalDates=new Map();
    for(const entry of (Array.isArray(nutrEntries)?nutrEntries:[])){
      const parts=String(entry.date||'').split('.');
      if(parts.length!==3)continue;
      const year=Number(parts[2]),month=Number(parts[1]),day=Number(parts[0]);
      const date=new Date(year,month-1,day);
      if(date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)continue;
      const time=Math.min(now,date.getTime());
      if(entry.name&&!isMyFoodName(entry.name))journalDates.set(entry.name,Math.max(journalDates.get(entry.name)||0,time));
    }
    if(!foodPickerRead('fs-food-history-managed',false)){
      saved=Array.from(new Set(saved.concat(Array.from(journalDates.keys()))));
    }
    for(const name of saved)dates[name]=journalDates.has(name)?journalDates.get(name):now;
  }
  const names=Array.from(new Set(saved)).filter(name=>Number.isFinite(dates[name])&&dates[name]>cutoff)
    .sort((a,b)=>dates[b]-dates[a]).slice(0,40);
  const active=Object.fromEntries(names.map(name=>[name,dates[name]]));
  foodPickerStore('fs-food-recent-used-at',active);
  foodPickerStore('fs-food-recent',names);
  foodPickerStore('fs-food-history-managed',true);
  return names;
}
function rememberFoodPickerProduct(name) {
  if(isMyFoodName(name))return;
  const names=[name].concat(foodPickerRecentNames().filter(n=>n!==name)).slice(0,40);
  const dates=foodPickerRead('fs-food-recent-used-at',{});
  const updated=Object.fromEntries(names.map(n=>[n,n===name?Date.now():dates[n]]));
  if(foodPickerStore('fs-food-recent-used-at',updated))foodPickerStore('fs-food-recent',names);
}

// Порция из голосового поиска действует только для текущего запроса.
let foodVoicePortion=null;
let foodVoiceRecognition=null;
function resetFoodVoicePortion(){foodVoicePortion=null;}
function parseFoodVoiceQuery(text){
  const original=String(text||'').trim();
  const normalized=original.toLowerCase().replace(/ё/g,'е');
  const unitRx='(?:миллилитр(?:а|ов|ы)?|килограмм(?:а|ов|ы)?|грамм(?:а|ов|ы)?|литр(?:а|ов|ы)?|мл|кг|г|л)';
  const units=new RegExp('(^|\\s)(\\d+(?:[.,]\\d+)?)\\s*('+unitRx+')(?![а-яa-z])','i');
  let match=units.exec(normalized), amount=null, start=0, end=0, unit='г';
  if(match){amount=Number(match[2].replace(',','.'));unit=match[3];start=match.index;end=start+match[0].length;}
  if(!match){
    const words={ноль:0,один:1,одна:1,одно:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19,двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90,сто:100,двести:200,триста:300,четыреста:400,пятьсот:500,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900,тысяча:1000};
    const wordRx=new RegExp('(^|\\s)((?:(?:'+Object.keys(words).join('|')+')\\s+)+)('+unitRx+')(?![а-яa-z])','i');
    match=wordRx.exec(normalized);
    if(match){amount=match[2].trim().split(/\s+/).reduce((sum,w)=>sum+words[w],0);unit=match[3];start=match.index;end=start+match[0].length;}
  }
  if(!match)return {query:original,portion:null};
  if(/^(кг|килограмм)/.test(unit)){amount*=1000;unit='г';}
  else if(/^(л|литр)/.test(unit)){amount*=1000;unit='мл';}
  else unit=/^(мл|миллилитр)/.test(unit)?'мл':'г';
  const query=(original.slice(0,start)+' '+original.slice(end)).replace(/\s+/g,' ').replace(/^[\s,.;:]+|[\s,.;:]+$/g,'').trim();
  if(!query||!Number.isFinite(amount)||amount<1||amount>9999)return {query:original,portion:null};
  return {query,portion:{amount:+amount.toFixed(2),unit,query:foodSearchNorm(query)}};
}
function applyFoodVoiceQuery(text){
  resetFoodVoicePortion();
  const parsed=parseFoodVoiceQuery(text),input=document.getElementById('food-search');
  if(!input)return;
  input.value=parsed.query;
  foodVoicePortion=parsed.portion;
  foodPickerTab=null;resetFoodLibraryControls();renderFoodPicker();
  input.blur();
}
window.applyFoodVoiceQuery=applyFoodVoiceQuery;
function startFoodPickerVoice(){
 const button=document.getElementById('food-mic-btn'),voiceTab=foodPickerTab,voiceForm=document.getElementById('my-food-form');
 if(!fsVoice.isActive('food-picker'))resetFoodVoicePortion();
 foodVoiceRecognition=fsVoice.toggle('food-picker',{button,valid:()=>currentPage==='foodpick'&&foodPickerTab===voiceTab,onEnd:()=>{foodVoiceRecognition=null;},onText:text=>{
  if(voiceTab==='add'){if(voiceForm===document.getElementById('my-food-form'))window.fsPrivateFoodVoice?.(text);}
  else if(window.handleBatchMealVoice&&window.handleBatchMealVoice(text)){}else applyFoodVoiceQuery(text);
 }});
}
window.startFoodPickerVoice=startFoodPickerVoice;
function bindFoodPickerVoice(){
  const button=document.getElementById('food-mic-btn');
  if(button)button.onclick=startFoodPickerVoice;
}
bindFoodPickerVoice();
window.addEventListener('load',bindFoodPickerVoice);
document.addEventListener('input',function(e){if(e.target.id==='food-search')resetFoodVoicePortion();},true);

function selectFoodPickerTab(tab) {
  resetFoodVoicePortion();
  const next=['favorites','add','mine'].includes(tab)?tab:'recent';
  const input=document.getElementById('food-search');
  const wasSearching=!!foodSearchNorm(input?.value||'');
  if(input){input.value='';input.blur();}
  foodPickerTab=next==='add'?'add':(!wasSearching&&foodPickerTab===next?null:next);
  if(next==='mine'||next==='add')myFoodView={mode:next==='add'?'choose':'list',kind:'product',id:null};
  myFoodEditingPick=false;
  foodPickerSortOpen=false;foodLibraryMenuOpen=false;foodLibrarySelecting=false;foodLibrarySelected.clear();
  renderFoodPicker();
}
window.selectFoodPickerTab=selectFoodPickerTab;
function setFoodFavoriteState(name){
  if(isMyFoodName(name))return false;
  const fav=foodPickerFavorites();if(fav.has(name))fav.delete(name);else fav.add(name);
  return foodPickerStore('fs-food-favorites',Array.from(fav));
}
function toggleFoodPickerFavorite(name) {
  if(!setFoodFavoriteState(name))return;
  const sa=document.querySelector('.scroll-area'),pos=sa?sa.scrollTop:0;
  renderFoodPicker();if(sa)sa.scrollTop=pos;
}
window.toggleFoodPickerFavorite=toggleFoodPickerFavorite;
function getFoodPickerSort() {
  const modes=foodPickerRead('fs-food-library-sort',{});
  const v=modes&&modes[foodPickerTab];return ['recent','az','za'].includes(v)?v:'recent';
}
function toggleFoodPickerSort() {
  if(['own','recipes','add'].includes(foodPickerTab))foodPickerTab='recent';foodPickerSortOpen=!foodPickerSortOpen;foodLibraryMenuOpen=false;renderFoodPicker();}
window.toggleFoodPickerSort=toggleFoodPickerSort;
function setFoodPickerSort(mode) {
  if(!['recent','az','za'].includes(mode))return;
  const old=foodPickerRead('fs-food-library-sort',{}),modes=old&&typeof old==='object'&&!Array.isArray(old)?old:{};
  modes[foodPickerTab]=mode;foodPickerStore('fs-food-library-sort',modes);foodPickerSortOpen=false;renderFoodPicker();
}
window.setFoodPickerSort=setFoodPickerSort;
function foodLibrarySort(items) {
  const mode=getFoodPickerSort();
  if(mode==='az'||mode==='za')return items.slice().sort((a,b)=>(mode==='az'?1:-1)*a.n.localeCompare(b.n,'ru',{numeric:true,sensitivity:'base'}));
  const recent=foodPickerRecentNames(),order=new Map(recent.map((n,i)=>[n,i]));
  const favAdded=Array.from(foodPickerFavorites()).reverse(),fallback=new Map(favAdded.map((n,i)=>[n,i]));
  const rank=n=>order.has(n)?order.get(n):1000+(fallback.has(n)?fallback.get(n):10000);
  return items.slice().sort((a,b)=>rank(a.n)-rank(b.n));
}

function resetFoodLibraryControls() {
  foodLibraryMenuOpen=false;foodPickerSortOpen=false;foodLibrarySelecting=false;foodLibrarySelected.clear();
}
function toggleFoodLibraryMenu() {
  if(foodPickerTab==='add'){return;}
  if(!foodPickerTab||['own','recipes'].includes(foodPickerTab))foodPickerTab='recent';
  foodLibraryMenuOpen=!foodLibraryMenuOpen;foodPickerSortOpen=false;renderFoodPicker();
}
window.toggleFoodLibraryMenu=toggleFoodLibraryMenu;
function foodLibraryActiveNames() {
  if(foodPickerTab==='mine')return myFoodVisibleRows().map(x=>x.id);
  return foodPickerTab==='favorites'?Array.from(foodPickerFavorites()):foodPickerRecentNames();
}
function beginFoodLibrarySelection() {
  myFoodEditingPick=false;
  const input=document.getElementById('food-search');if(input){input.value='';input.blur();}
  foodLibraryMenuOpen=false;foodPickerSortOpen=false;foodLibrarySelected.clear();foodLibrarySelecting=true;renderFoodPicker();
}
window.beginFoodLibrarySelection=beginFoodLibrarySelection;
function cancelFoodLibrarySelection() {
  myFoodEditingPick=false;
  foodLibrarySelecting=false;foodLibrarySelected.clear();renderFoodPicker();
}
window.cancelFoodLibrarySelection=cancelFoodLibrarySelection;
function toggleFoodLibrarySelection(name) {
  if(foodLibrarySelected.has(name))foodLibrarySelected.delete(name);else foodLibrarySelected.add(name);
  const sa=document.querySelector('.scroll-area'),pos=sa?sa.scrollTop:0;renderFoodPicker();if(sa)sa.scrollTop=pos;
}
window.toggleFoodLibrarySelection=toggleFoodLibrarySelection;
function removeFoodLibraryNames(names, tab) {
  const remove=new Set(names);
  const target=tab||foodPickerTab;
  if(target==='mine'){myFoodDeleteMany(names);return;}
  const key=target==='favorites'?'fs-food-favorites':'fs-food-recent';
  const current=target==='favorites'?Array.from(foodPickerFavorites()):foodPickerRecentNames();
  const values=current.filter(n=>!remove.has(n));
  if(!foodPickerStore(key,values))return;
  resetFoodLibraryControls();renderFoodPicker();
}
function deleteSelectedFoodLibrary() {
  if(!foodLibrarySelected.size)return;
  const tab=foodPickerTab;
  const names=Array.from(foodLibrarySelected);
  confirmDanger({
    title:tab==='mine'?'Удалить выбранные записи?':'Удалить выбранные продукты?',
    confirmText:'Удалить',
    compact:true,
    onConfirm:function(){removeFoodLibraryNames(names,tab);}
  });
}
window.deleteSelectedFoodLibrary=deleteSelectedFoodLibrary;
function clearFoodLibrary() {
  const tab=foodPickerTab;
  const names=foodLibraryActiveNames();
  if(!names.length){foodLibraryMenuOpen=false;renderFoodPicker();return;}
  const input=document.getElementById('food-search');if(input)input.blur();
  foodLibraryMenuOpen=false;renderFoodPicker();
  confirmDanger({
    title:tab==='mine'?(myFoodKindFilter==='recipe'?'Удалить все рецепты?':myFoodKindFilter==='product'?'Удалить все продукты?':'Очистить мою еду?'):tab==='favorites'?'Очистить избранное?':'Очистить историю?',
    confirmText:'Удалить',
    compact:true,
    onConfirm:function(){
      const search=document.getElementById('food-search');if(search)search.value='';
      removeFoodLibraryNames(names,tab);
    }
  });
}
window.clearFoodLibrary=clearFoodLibrary;
document.addEventListener('click',function(e){
  if(foodLibraryMenuOpen&&!e.target.closest('.food-library-overflow')){
    foodLibraryMenuOpen=false;
    document.querySelector('.food-library-action-menu')?.remove();
    document.querySelector('.food-library-more')?.setAttribute('aria-expanded','false');
  }
  if(foodPickerSortOpen&&!e.target.closest('.food-sort-button,.food-sort-menu')){
    foodPickerSortOpen=false;
    document.querySelector('.food-sort-menu')?.remove();
    document.querySelector('.food-sort-button')?.setAttribute('aria-expanded','false');
  }
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&(foodLibraryMenuOpen||foodPickerSortOpen||foodLibrarySelecting||myFoodEditingPick)){myFoodEditingPick=false;resetFoodLibraryControls();renderFoodPicker();}
});
function foodLibraryRow(f,fav) {
  if(foodLibrarySelecting){
    const checked=foodLibrarySelected.has(f.n);
    return `<div class="food-pick-item food-library-row food-library-select-row ${checked?'selected':''}">
      <button type="button" class="food-library-main" data-name="${foodCartEscape(f.n)}" onclick="toggleFoodLibrarySelection(this.dataset.name)" aria-label="${checked?'Снять выделение: ':'Выбрать: '}${foodCartEscape(f.n)}">
        <span class="food-library-name">${foodCartEscape(f.n)}</span>${foodCategoryHTML(f.n)}
        <span class="food-library-meta">${foodStatsHTML(f.kcal,f.p,f.f,f.c,f.unit||'100 г')}</span>
      </button>
      <button type="button" class="food-library-add" role="checkbox" aria-checked="${checked}" data-name="${foodCartEscape(f.n)}" onclick="toggleFoodLibrarySelection(this.dataset.name)" aria-label="Выбрать: ${foodCartEscape(f.n)}"><span class="food-library-checkbox" aria-hidden="true">${checked?'✓':''}</span></button>
    </div>`;
  }
  return `<div class="food-pick-item food-library-row">
    <button type="button" class="food-library-main" data-name="${foodCartEscape(f.n)}" onclick="applyFoodItem(this.dataset.name)">
      <span class="food-library-name">${foodCartEscape(f.n)}</span>${foodCategoryHTML(f.n)}
      <span class="food-library-meta">${foodStatsHTML(f.kcal,f.p,f.f,f.c,f.unit||'100 г')}</span>
    </button>
    <button type="button" class="food-library-star ${fav.has(f.n)?'is-favorite':''}" data-name="${foodCartEscape(f.n)}" onclick="toggleFoodPickerFavorite(this.dataset.name)" aria-pressed="${fav.has(f.n)}" aria-label="${fav.has(f.n)?'Убрать из избранного':'Добавить в избранное'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg></button>
  </div>`;
}
function ownFoodFormHTML() {
  return `<section class="food-own-panel food-own-inline" aria-labelledby="food-own-title">
    <div class="food-own-head"><h2 id="food-own-title">Свой продукт</h2></div>
    <form id="food-own-form" novalidate>
      <label class="food-own-field">Название<input id="food-own-name" type="text" maxlength="160" autocomplete="off"></label>
      <label class="food-own-field">Значения<select id="food-own-unit"><option value="г">100 г</option><option value="мл">100 мл</option></select></label>
      <div class="food-own-grid">
        <label class="food-own-field">Калории, ккал<input id="food-own-kcal" type="text" inputmode="decimal" placeholder="0"></label>
        <label class="food-own-field">Белки, г<input id="food-own-p" type="text" inputmode="decimal" placeholder="0"></label>
        <label class="food-own-field">Жиры, г<input id="food-own-f" type="text" inputmode="decimal" placeholder="0"></label>
        <label class="food-own-field">Углеводы, г<input id="food-own-c" type="text" inputmode="decimal" placeholder="0"></label>
      </div>
      <div id="food-own-error" class="food-own-error" role="alert"></div>
      <button type="submit" class="food-own-save">Сохранить продукт</button>
    </form></section>`;
}
function openOwnFoodForm() {
  resetFoodVoicePortion();
  resetFoodLibraryControls();
  const input=document.getElementById('food-search');
  if(input){input.value='';input.blur();}
  foodPickerTab='own';
  renderFoodPicker();
}
window.openOwnFoodForm=openOwnFoodForm;
function closeOwnFoodForm() {
  const el=document.getElementById('food-own-overlay');
  if(el)el.remove();
  const form=document.getElementById('food-own-form');
  const active=document.activeElement;
  if(form&&active&&form.contains(active))active.blur();
  if(foodPickerTab==='own')foodPickerTab=null;
}
window.closeOwnFoodForm=closeOwnFoodForm;

// Удаление своего продукта и его порций только из выбранной корзины.
function privateFoodForPortion(item){
  if(!item)return null;
  const rows=myFoodRead();
  if(item.myFoodId!=null)return rows.find(x=>String(x.id)===String(item.myFoodId))||null;
  const matches=rows.filter(x=>x.n===item.name);
  return matches.length===1?matches[0]:null;
}
function requestDeleteOwnFood(){
  const entry=privateFoodForPortion(window._gramsItem);
  if(!entry){toast('Не удалось определить запись для удаления. Откройте её заново из «Моей еды».');return;}
  const id=String(entry.id),recipe=entry.kind==='recipe';
  confirmDanger({
    title:recipe?'Удалить рецепт?':'Удалить продукт?',
    message:'Запись будет удалена из «Моей еды». Уже добавленные порции в дневнике останутся.',
    confirmText:'Удалить',
    onConfirm:function(){
      if(!myFoodDeleteMany([id]))return;
      if(myFoodRead().some(x=>String(x.id)===id)){toast('Не удалось удалить запись');return;}
      window._cartEditReturn=false;
      closeGramsSheet();
      renderFoodPicker();refreshFoodCart();
      toast(recipe?'Рецепт удалён':'Продукт удалён');
    }
  });
}
window.requestDeleteOwnFood=requestDeleteOwnFood;

function saveOwnFood() {
  const name=document.getElementById('food-own-name').value.trim().replace(/\s+/g,' ');
  const error=document.getElementById('food-own-error');
  if(!name){error.textContent='Введите название продукта.';return;}
  if(pickerAllFoods().some(f=>foodSearchNorm(f.n)===foodSearchNorm(name))){error.textContent='Такое название уже есть. Уточните бренд или добавьте «мой рецепт».';return;}
  const values={};
  for(const key of ['kcal','p','f','c']){
    const raw=document.getElementById('food-own-'+key).value.trim().replace(',','.');
    const n=Number(raw);
    if(!raw||!Number.isFinite(n)||n<0||n>(key==='kcal'?1000:100)){error.textContent='Заполните все поля: ккал от 0 до 1000, БЖУ от 0 до 100. Можно указать 0.';return;}
    values[key]=n;
  }
  if(values.p+values.f+values.c>100.5){error.textContent='Сумма белков, жиров и углеводов не должна превышать 100 г.';return;}
  const u=document.getElementById('food-own-unit').value;
  const f=Object.assign({n:name,unit:'100 '+u,category:'Свой продукт',source:'Пользователь',createdAt:Date.now()},values);
  const all=ownFoods();all.push(f);if(!foodPickerStore('fs-own-foods',all))return;
  const fav=foodPickerFavorites();fav.add(name);
  const savedToFavorites=foodPickerStore('fs-food-favorites',Array.from(fav));
  closeOwnFoodForm();
  foodPickerTab='favorites';
  resetFoodLibraryControls();
  renderFoodPicker();
  if(savedToFavorites)toast('Сохранено в избранном');
}
window.saveOwnFood=saveOwnFood;
function renderFoodPicker() {
  const q=document.getElementById('food-search')?.value||'';
  if(foodVoicePortion&&foodVoicePortion.query!==foodSearchNorm(q))resetFoodVoicePortion();
  const clear=document.getElementById('food-search-clear');if(clear)clear.hidden=!q.length;
  const box=document.getElementById('food-picker-list');if(!box)return;
  if(typeof FOOD_DB==='undefined'){box.innerHTML='<div class="food-library-empty">База продуктов не загружена.</div>';return;}
  const hasQuery=!!foodSearchNorm(q),fav=foodPickerFavorites();
  if(hasQuery&&foodLibrarySelecting){foodLibrarySelecting=false;foodLibrarySelected.clear();}
  const mode=getFoodPickerSort(),labels={recent:'Сначала недавние',az:'По алфавиту: А–Я',za:'По алфавиту: Я–А'};
  const menu=foodPickerSortOpen?'<div class="food-sort-menu" role="group" aria-label="Порядок продуктов">'+Object.keys(labels).map(k=>`<button type="button" class="${mode===k?'active':''}" aria-pressed="${mode===k}" onclick="setFoodPickerSort('${k}')">${labels[k]}</button>`).join('')+'</div>':'';
  const bar=`<div class="food-library-bar">
    <button type="button" class="food-sort-button" onclick="toggleFoodPickerSort()" aria-label="Сортировка: ${labels[mode]}" aria-expanded="${foodPickerSortOpen}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 20V4m-4 4 4-4 4 4M17 4v16m-4-4 4 4 4-4"/></svg></button>
    <div class="food-library-tabs" role="tablist" aria-label="Мои продукты">
      <button type="button" role="tab" aria-selected="${!hasQuery&&foodPickerTab==='recent'}" class="food-library-tab ${!hasQuery&&foodPickerTab==='recent'?'active':''}" onclick="selectFoodPickerTab('recent')">История</button>
      <button type="button" role="tab" aria-selected="${!hasQuery&&foodPickerTab==='favorites'}" class="food-library-tab ${!hasQuery&&foodPickerTab==='favorites'?'active':''}" onclick="selectFoodPickerTab('favorites')">Избранное</button>
    </div><button type="button" class="food-library-create food-library-mine ${!hasQuery&&foodPickerTab==='mine'?'active':''}" aria-pressed="${!hasQuery&&foodPickerTab==='mine'}" onclick="selectFoodPickerTab('mine')">Моя еда</button><button type="button" class="food-library-create food-library-add-tab ${!hasQuery&&foodPickerTab==='add'?'active':''}" aria-pressed="${!hasQuery&&foodPickerTab==='add'}" onclick="selectFoodPickerTab('add')">Добавить</button>
    <div class="food-library-overflow"><button type="button" class="food-library-more" onclick="toggleFoodLibraryMenu()" aria-label="Действия со списком" aria-expanded="${foodLibraryMenuOpen}" aria-haspopup="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>
    ${foodLibraryMenuOpen?`<div class="food-library-action-menu" role="menu" aria-label="${foodPickerTab==='mine'?'Моя еда':foodPickerTab==='favorites'?'Избранное':'История'}">${foodPickerTab==='mine'?'<button type="button" role="menuitem" onclick="myFoodBeginEditing()">Изменить</button>':''}<button type="button" role="menuitem" onclick="beginFoodLibrarySelection()">Выбрать</button><button type="button" role="menuitem" class="danger" onclick="clearFoodLibrary()">Очистить</button></div>`:''}</div>
  ${menu}</div>`;
  if(!hasQuery&&['mine','add'].includes(foodPickerTab)){
    box.innerHTML=bar+'<section id="my-food-content" aria-label="Моя еда"></section>';
    myFoodRender(document.getElementById('my-food-content'));return;
  }
  let items;
  if(hasQuery){
    
    items=searchFoodPrefix(q);
  }else{
    const names=foodPickerTab==='favorites'?Array.from(fav):foodPickerRecentNames();
    items=foodPickerTab?foodLibrarySort(names.map(pickerFoodByName).filter(Boolean)):[];
  }
  let body=items.map(f=>foodLibraryRow(f,fav)).join('');
  if(!items.length&&(hasQuery||foodPickerTab))body='<div class="food-library-empty">'+(hasQuery?'Ничего не найдено. Создайте запись в разделе «Моя еда».':'Пусто')+'</div>';
  const selection=foodLibrarySelecting?`<div class="food-library-selection-tools"><button type="button" onclick="cancelFoodLibrarySelection()">Отмена</button><button type="button" class="danger" onclick="deleteSelectedFoodLibrary()" ${foodLibrarySelected.size?'':'disabled'}>Удалить</button></div>`:'';
  box.innerHTML=bar+selection+body;
}
window.renderFoodPicker = renderFoodPicker;

function clearFoodPickerSearch() {
  resetFoodVoicePortion();
  const input = document.getElementById('food-search');
  if (input) { input.value = ''; input.focus(); }
  renderFoodPicker();
}
window.clearFoodPickerSearch = clearFoodPickerSearch;

function applyFoodItem(name) {
  const item = pickerFoodByName(name);
  if (!item) return;
  const query=document.getElementById('food-search')?.value||'';
  const portion=foodVoicePortion&&foodVoicePortion.query===foodSearchNorm(query)?foodVoicePortion:null;
  closeAllSheets();
  openGramsSheet({ name:item.n, kcal100:item.kcal, p100:item.p, c100:item.c, f100:item.f, unit:/мл/i.test(item.unit||'')?'мл':'г', initialAmount:portion?.amount, initialUnit:portion?.unit }, null);
}
window.applyFoodItem = applyFoodItem;

// Открыть шторку редактирования граммов
function openGramsSheet(item100, entryId) {
  window._gramsItem    = item100;
  window._gramsEntryId = entryId;

  const existing = entryId ? nutrEntries.find(e => e.id === entryId) : null;
  const grams = existing ? (existing.grams || 100) : (item100.initialUnit&&item100.initialUnit!==(item100.baseUnit||item100.unit||'г')&&!liquidDensity(item100)?100:(item100.initialAmount || 100));
  const sourceFood = typeof FOOD_DB !== 'undefined' ? FOOD_DB.find(f => f.n === item100.name) : null;
  item100.baseUnit = item100.baseUnit || (sourceFood ? (/мл/i.test(sourceFood.unit || '') ? 'мл' : 'г') : (item100.unit || (existing && existing.unit) || 'г'));
  window._gramsUnit = (existing && existing.unit) || item100.unit || item100.baseUnit;
  if (!existing && !liquidDensity(item100)) window._gramsUnit = item100.baseUnit;
  if(!existing&&item100.initialUnit){
    if(item100.initialUnit===item100.baseUnit||liquidDensity(item100))window._gramsUnit=item100.initialUnit;
    else toast('Нет данных для перевода г/мл. Укажите порцию в единицах базы.');
  }

  let ov = document.getElementById('grams-overlay');
  let sh = document.getElementById('grams-sheet');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'grams-overlay';
    ov.className = 'sheet-overlay';
    ov.onclick = closeGramsSheet;
    document.body.appendChild(ov);
    sh = document.createElement('div');
    sh.id = 'grams-sheet';
    sh.className = 'bottom-sheet';
    document.body.appendChild(sh);
  }

  sh.innerHTML = buildGramsSheetHTML(item100, grams);
  syncGramsUnitView();
  recalcGrams(grams);

  setTimeout(function() {
    sh.style.transform = 'translateY(0)';
    ov.classList.add('show');
    sh.classList.add('show');
    attachGramsSheetGestures();
    layoutGramsSheet();
    var inp = document.getElementById('grams-input');
    if (inp) {
      inp.addEventListener('focus', function() {
        try { inp.select(); } catch(e){}
        setTimeout(layoutGramsSheet, 120);
        setTimeout(layoutGramsSheet, 400);
      });
      inp.addEventListener('blur', function() { setTimeout(layoutGramsSheet, 120); });
    }
  }, 10);
}
window.openGramsSheet = openGramsSheet;

function attachGramsSheetGestures() {
  var sh = document.getElementById('grams-sheet');
  if (!sh || sh._gramsGesturesAttached) return;
  sh._gramsGesturesAttached = true;

  var startY = 0;
  var currentY = 0;
  var dragging = false;

  sh.addEventListener('touchstart', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
    var t = e.touches ? e.touches[0] : e;
    startY = t.clientY;
    currentY = startY;
    dragging = true;
    sh.style.transition = 'none';
  }, { passive: true });

  sh.addEventListener('touchmove', function(e) {
    if (!dragging) return;
    var t = e.touches ? e.touches[0] : e;
    currentY = t.clientY;
    var delta = currentY - startY;

    if (delta > 0) {
      sh.style.transform = 'translateY(' + delta + 'px)';
    }
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }, { passive: false });

  sh.addEventListener('touchend', function(e) {
    if (!dragging) return;
    dragging = false;
    var delta = currentY - startY;
    sh.style.transition = 'transform 0.25s cubic-bezier(0.32,0.72,0,1)';

    if (delta > 80) {
      sh.style.transform = 'translateY(100%)';
      setTimeout(closeGramsSheet, 200);
    } else {
      sh.style.transform = 'translateY(0)';
    }
  });
}

function foodStatsHTML(kcal, protein, fat, carbs, quantity='', colored=false) {
  const num=v=>Number.isFinite(Number(v))?String(Number(v)):'0';
  const letter=(text,color)=>colored?'<span style="color:'+color+'">'+text+'</span>':text;
  return Math.round(Number(kcal)||0)+' ккал: '+
    letter('Б','#ec4899')+' '+num(protein)+' · '+
    letter('Ж','#eab308')+' '+num(fat)+' · '+
    letter('У','#22c55e')+' '+num(carbs)+
    (quantity?' · '+foodCartEscape(quantity):'');
}
function foodEntryStatsHTML(entry) {
  return foodStatsHTML(entry.kcal,entry.protein,entry.fat,entry.carbs,
    entry.grams?entry.grams+' '+(entry.unit||'г'):'');
}

function gramsBaseSummaryHTML(item, unit) {
  return foodStatsHTML(item.kcal100,item.p100,item.f100,item.c100,'100 '+unit,true);
}

function buildGramsSheetHTML(item, grams) {
  const unit = window._gramsUnit || 'г';
  return '<div class="sheet-handle"></div>' +
    '<div class="grams-sheet-name">' + foodCartEscape(item.name) + '</div>' +
    '<div style="text-align:center">' + foodCategoryHTML(item.name, item.category) + '</div>' +
    '<div class="grams-sheet-sub" id="grams-sheet-sub">' + gramsBaseSummaryHTML(item, item.baseUnit || unit) + '</div>' +

    '<div class="grams-entry">' +
      '<button type="button" class="grams-round-btn" aria-label="Минус 10" onclick="stepGrams(-10)">−</button>' +
      '<div class="grams-input-wrap">' +
        '<input id="grams-input" type="number" inputmode="decimal" enterkeyhint="done" value="' + grams + '" min="1" max="9999"' +
          ' oninput="recalcGrams(+this.value||0)" onkeydown="if(event.key===\'Enter\'){this.blur();}">' +
        '<button type="button" id="grams-unit-btn" class="grams-unit-btn" aria-label="Единица измерения: ' + unit + '. Нажмите, чтобы переключить" onclick="toggleGramsUnit()">' + unit + '</button>' +
      '</div>' +
      '<button type="button" class="grams-round-btn" aria-label="Плюс 10" onclick="stepGrams(10)">+</button>' +
    '</div>' +

    '<div class="grams-summary">' +
      '<div class="grams-macro k"><div class="grams-macro-val" id="grams-kcal">0</div><div class="grams-macro-lbl">ккал</div></div>' +
      '<div class="grams-macro p"><div class="grams-macro-val" id="grams-prot">0</div><div class="grams-macro-lbl">Белки, г</div></div>' +
      '<div class="grams-macro f"><div class="grams-macro-val" id="grams-fat">0</div><div class="grams-macro-lbl">Жиры, г</div></div>' +
      '<div class="grams-macro c"><div class="grams-macro-val" id="grams-carb">0</div><div class="grams-macro-lbl">Углеводы, г</div></div>' +
    '</div>' +

    '<button class="grams-save-btn" onclick="saveGramsEntry()">Добавить</button>';
}

// Переключатель единиц: граммы (г) <-> миллилитры (мл). Значения КБЖУ в базе даны на 100 единиц.

// Приближённые плотности г/мл: FAO/INFOODS Density Database v2.
// Для кефира/ряженки используется оценка по жидким молочным продуктам, не точное измерение бренда.
function liquidDensity(item) {
  const n = String(item.name || '').toLowerCase().replace(/ё/g, 'е');
  if (/сух|порош|сгущ|морожен|каша|шоколад|сыр|творог|соус|печень|торт/.test(n)) return null;
  if (/^суп(?:\s|-|$)/.test(n)) return 1; // Приближение, явно показанное в окне порции.
  if (/^(кефир|ряженка|простокваша|молоко)(\s|$)/.test(n) && !/кокос|миндал|соев|овсян/.test(n)) return 1.03;
  if (/^масло\s+(оливков|подсолнечн|кукурузн|соев|растительн)/.test(n)) {
    if (/оливков/.test(n)) return 0.918;
    if (/подсолнечн/.test(n)) return 0.96;
    if (/кукурузн/.test(n)) return 0.922;
    if (/соев/.test(n)) return 0.927;
    return 0.92;
  }
  return null;
}

function gramsPortionFactor(amount) {
  const item = window._gramsItem;
  const base = item.baseUnit || 'г';
  const chosen = window._gramsUnit || base;
  if (chosen === base) return amount / 100;
  const rho = liquidDensity(item);
  if (!rho) return amount / 100;
  return (base === 'г' ? amount * rho : amount / rho) / 100;
}

function syncGramsUnitView() {
  const item = window._gramsItem;
  if (!item) return;
  const base = item.baseUnit || 'г';
  const chosen = window._gramsUnit || base;
  const rho = liquidDensity(item);
  const btn = document.getElementById('grams-unit-btn');
  if (btn) {
    btn.textContent = chosen;
    btn.disabled = !rho;
    btn.style.opacity = rho ? '1' : '.65';
    btn.setAttribute('aria-label', rho ? 'Единица: ' + chosen + '. Переключить г/мл' : 'Единица: ' + chosen + '. Нет данных для перевода');
  }
  const sub = document.getElementById('grams-sheet-sub');
  if (sub) {
    sub.innerHTML = gramsBaseSummaryHTML(item, base);
    if (chosen !== base && rho) sub.appendChild(document.createTextNode(' · 1 мл ≈ ' + String(rho).replace('.', ',') + ' г' + (/^суп(?:\s|-|$)/i.test(item.name)?' (приблизительно; точнее — взвесить порцию)':'')));
  }
}
function toggleGramsUnit() {
  if (!window._gramsItem || !liquidDensity(window._gramsItem)) return;
  window._gramsUnit = window._gramsUnit === 'мл' ? 'г' : 'мл';
  syncGramsUnitView();
  const inp = document.getElementById('grams-input');
  recalcGrams(inp ? (+inp.value || 0) : 0);
}
window.toggleGramsUnit = toggleGramsUnit;

function layoutGramsSheet() {
  const sh = document.getElementById('grams-sheet');
  if (!sh || !sh.classList.contains('show')) return;
  const vv = window.visualViewport;
  const vh = vv ? vv.height : window.innerHeight;
  const off = vv ? vv.offsetTop : 0;
  sh.style.maxHeight = Math.max(240, Math.floor(vh - 24)) + 'px';
  const top = Math.max(12, Math.round((vh - sh.offsetHeight) / 2 - vh * 0.04));
  sh.style.top = Math.round(off + top) + 'px';
}

(function() {
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', layoutGramsSheet);
    window.visualViewport.addEventListener('scroll', layoutGramsSheet);
  }
  window.addEventListener('resize', layoutGramsSheet);
})();

function recalcGrams(g) {
  const item = window._gramsItem;
  if (!item) return;
  const k = gramsPortionFactor(g);
  const kGoal = 2000;
  const kcal = Math.round(item.kcal100 * k);
  const pct  = Math.min(1, kcal / kGoal);
  const arc  = document.getElementById('grams-arc');
  if (arc) arc.setAttribute('stroke-dasharray', (pct * 314).toFixed(1) + ' 314');
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('grams-kcal', kcal);
  set('grams-prot', (+item.p100 * k).toFixed(1));
  set('grams-fat',  (+item.f100 * k).toFixed(1));
  set('grams-carb', (+item.c100 * k).toFixed(1));
}
window.recalcGrams = recalcGrams;

function stepGrams(delta) {
  const inp = document.getElementById('grams-input');
  if (!inp) return;
  const v = Math.max(1, Math.min(9999, (+inp.value || 100) + delta));
  inp.value = v;
  recalcGrams(v);
}
window.stepGrams = stepGrams;

function saveGramsEntry() {
  const inp = document.getElementById('grams-input');
  const g = Math.max(1, +inp.value || 100);
  const item = window._gramsItem;
  const resetPickerAfterSave=currentPage==='foodpick'&&!window._gramsEntryId;
  const k = gramsPortionFactor(g);
  const kcal    = Math.round(item.kcal100 * k);
  const protein = +((+item.p100 * k).toFixed(1));
  const carbs   = +((+item.c100 * k).toFixed(1));
  const fat     = +((+item.f100 * k).toFixed(1));

  if (window._gramsEntryId) {
    const idx = nutrEntries.findIndex(e => e.id === window._gramsEntryId);
    if (idx !== -1) {
      nutrEntries[idx] = Object.assign({}, nutrEntries[idx], { grams: g, unit: window._gramsUnit || 'г', kcal, protein, carbs, fat });
      localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
    }
  } else {
    document.getElementById('nutr-meal-name').value = item.name;
    document.getElementById('nutr-kcal').value      = kcal;
    document.getElementById('nutr-protein').value   = protein;
    document.getElementById('nutr-carbs').value     = carbs;
    document.getElementById('nutr-fat').value       = fat;
    const entry = {
      id: Date.now() + '_' + Math.random().toString(36).slice(2),
      name: item.name,
      myFoodId:item.myFoodId||null,
      kcal, protein, carbs, fat,
      grams: g,
      category: foodCategoryLabel(item.name, item.category),
      unit: window._gramsUnit || 'г',
      mealType: window._currentMealType || 'breakfast',
      date: (function(){ var d=new Date(); d.setDate(d.getDate()+(window._nutrOffset||0)); return d.toLocaleDateString('ru-RU'); })()
    };
    nutrEntries.push(entry);
    localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  }

  if(!item.myFoodId)rememberFoodPickerProduct(item.name);
  if(resetPickerAfterSave){
    resetFoodVoicePortion();
    const search=document.getElementById('food-search');
    if(search){search.value='';search.blur();}
    foodPickerTab=item.myFoodId?'mine':null;
    resetFoodLibraryControls();
  }
  closeGramsSheet();
  renderNutrEntries();
  renderFoodPicker();
  toast('✅ ' + item.name + ' — ' + g + ' ' + (window._gramsUnit || 'г'));
}
window.saveGramsEntry = saveGramsEntry;

function closeGramsSheet() {
  const gi = document.getElementById('grams-input');
  if (gi) { try { gi.blur(); } catch (e) {} }
  const ov = document.getElementById('grams-overlay');
  const sh = document.getElementById('grams-sheet');
  if (ov) ov.classList.remove('show');
  if (sh) {
    sh.classList.remove('show');
    sh.style.transition = '';
    sh.style.transform = 'translateY(100%)';
    setTimeout(function(){
      if (sh && !sh.classList.contains('show')) sh.style.transform = '';
    }, 220);
  }
  window._gramsItem = null;
  window._gramsEntryId = null;
}
window.closeGramsSheet = closeGramsSheet;

function editNutrEntry(entryId) {
  const entry = nutrEntries.find(e => e.id === entryId);
  if (!entry) return;
  const dbItem = pickerFoodByName(entry.name);
  let item100;
  if (dbItem) {
    item100 = { name: dbItem.n, kcal100: dbItem.kcal, p100: dbItem.p, c100: dbItem.c, f100: dbItem.f, baseUnit: /мл/i.test(dbItem.unit||'') ? 'мл' : 'г', category: dbItem.category };
  } else {
    const g = entry.grams || 100;
    const k = 100 / g;
    item100 = {
      name: entry.name,
      kcal100: +(+entry.kcal * k).toFixed(1),
      p100:    +(+entry.protein * k).toFixed(1),
      c100:    +(+entry.carbs * k).toFixed(1),
      f100:    +(+entry.fat * k).toFixed(1)
    };
  }
  window._currentMealType = entry.mealType;
  openGramsSheet(item100, entryId);
}
window.editNutrEntry = editNutrEntry;

// ==================== ГОЛОСОВОЙ ВВОД ====================
let recognition = null;
let isListening = false;

function toggleVoice(){startVoice();}
window.toggleVoice=toggleVoice;
function startVoice(){
 const btn=document.getElementById('nav-mic-btn'),page=currentPage;
 recognition=fsVoice.toggle('global',{button:btn,valid:()=>currentPage===page,onState:state=>{isListening=state==='listening';},onEnd:()=>{recognition=null;isListening=false;hideVoiceResult();},onText:handleVoiceResult});
}
function stopVoice(){fsVoice.stop('global');recognition=null;isListening=false;hideVoiceResult();}

function showVoiceResult() {
  // Распознанная команда используется обработчиками, но не показывается сверху экрана.
}

function hideVoiceResult() {
  const el = document.getElementById('voice-result');
  if (el) {
    el.classList.remove('show');
    el.textContent = '';
  }
}

function handleVoiceResult(text) {
  const builderVisible = document.getElementById('wt-builder')?.style.display !== 'none';
  if (currentPage === 'workout' && builderVisible) {
    handleVoiceForBuilder(text);
    return;
  }
  if (currentPage === 'nutrition') {
    handleVoiceForNutrition(text);
    showVoiceResult('✅ "' + text + '"');
    return;
  }
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
    if (active.type === 'number') {
      const m = text.match(/(\d+(?:[.,]\d+)?)/);
      if (m) active.value = m[1].replace(',', '.');
    } else {
      active.value = text;
    }
    active.dispatchEvent(new Event('input'));
    showVoiceResult('✅ "' + text + '"');
    return;
  }
  if (currentPage === 'encyclopedia') {
    const enc = document.getElementById('enc-search');
    if (enc) {
      enc.value = text;
      enc.dispatchEvent(new Event('input'));
    }
    showVoiceResult('🔍 "' + text + '"');
    return;
  }
  toast('🎤 "' + text + '"');
  showVoiceResult('🎤 "' + text + '"');
}

const WORDS_TO_NUM = {
  'один':1, 'одного':1, 'одну':1, 'одним':1,
  'два':2, 'две':2, 'двух':2, 'двумя':2,
  'три':3, 'трёх':3, 'тремя':3,
  'четыре':4, 'четырёх':4, 'четырьмя':4,
  'пять':5, 'пяти':5, 'пятью':5,
  'шесть':6, 'шести':6, 'шестью':6,
  'семь':7, 'семи':7, 'семью':7,
  'восемь':8, 'восьми':8, 'восемью':8,
  'девять':9, 'девяти':9, 'девятью':9,
  'десять':10, 'десяти':10, 'десятью':10,
  'одиннадцать':11, 'двенадцать':12, 'тринадцать':13, 'четырнадцать':14,
  'пятнадцать':15, 'шестнадцать':16, 'семнадцать':17, 'восемнадцать':18, 'девятнадцать':19, 'двадцать':20
};

function parseWordNum(str) {
  const n = parseInt(str);
  if (!isNaN(n)) return n;
  return WORDS_TO_NUM[str.toLowerCase()] || null;
}

function fuzzyMatchExercise(query) {
  query = query.toLowerCase().trim();
  const allEx = [];
  for (const [cat, exs] of Object.entries(ALL_EXERCISES)) {
    for (const e of exs) allEx.push({ ...e, cat });
  }
  const qWords = query.split(/\s+/).filter(w => w.length > 2);
  let best = null;
  let bestScore = 0;
  for (const e of allEx) {
    const name = e.n.toLowerCase();
    let score = 0;
    if (name.includes(query)) score += 100;
    for (const w of qWords) {
      if (name.includes(w)) score += 10;
    }
    for (const w of qWords) {
      if (w.length >= 4) {
        const nWords = name.split(/\s+/);
        for (const nw of nWords) {
          if (nw.startsWith(w.substring(0, 4))) score += 5;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return bestScore >= 5 ? best : null;
}

function parseVoiceForBuilder(text) {
  const lower = text.toLowerCase();
  let sets = null, reps = null, kg = null;
  const setsMatch = lower.match(/(\w+)\s+(?:подход|сет|подхода|подходов|сетов|сета)/);
  if (setsMatch) sets = parseWordNum(setsMatch[1]);
  const repsMatch = lower.match(/(?:по\s+)?(\w+)\s+(?:раз|повтор|повторени|повторений|повторения)/);
  if (repsMatch) reps = parseWordNum(repsMatch[1]);
  if (!reps) {
    const byMatch = lower.match(/по\s+(\w+)/);
    if (byMatch) reps = parseWordNum(byMatch[1]);
  }
  const kgMatch = lower.match(/(\d+)\s*(?:кг|килограмм|кило)/);
  if (kgMatch) kg = parseInt(kgMatch[1]);
  let exName = lower
    .replace(/(\w+\s+)?(?:подход|сет|подхода|подходов|сетов|сета)/g, '')
    .replace(/(?:по\s+)?(?:\w+\s+)?(?:раз|повтор|повторени[а-я]*)/g, '')
    .replace(/по\s+\w+/g, '')
    .replace(/\d+\s*(?:кг|килограмм|кило)?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { exName, sets: sets || 3, reps: reps || 10, kg: kg || 0 };
}

function handleVoiceForBuilder(text) {
  const { exName, sets, reps, kg } = parseVoiceForBuilder(text);
  if (!exName || exName.length < 2) {
    toast('🎤 Не удалось распознать упражнение');
    return;
  }
  const found = fuzzyMatchExercise(exName);
  if (!found) {
    toast('🎤 Упражнение не найдено: "' + exName + '"');
    return;
  }
  selectMuscle(found.cat);
  if (!pickerChecked[found.cat]) pickerChecked[found.cat] = new Set();
  pickerChecked[found.cat].add(found.n);
  if (!pickerParams[found.cat]) pickerParams[found.cat] = {};
  pickerParams[found.cat][found.n] = { s: sets, r: reps, kg: kg || found.kg };
  renderExPicker(found.cat);
  updateBldStartBar();
  showVoiceResult('✅ ' + found.n + ' — ' + sets + '×' + reps + (kg ? ' · ' + kg + ' кг' : ''));
  toast('✅ Добавлено: ' + found.n);
}

function handleVoiceForNutrition(text) {
  const lower = text.toLowerCase();
  const weightMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:грамм|гр|г)\b/);
  let grams = weightMatch ? parseFloat(weightMatch[1].replace(',', '.')) : 100;
  let namePart = lower.replace(/на завтрак|на обед|на ужин|перекус/gi, '').trim();
  if (weightMatch) namePart = namePart.slice(0, weightMatch.index).trim();
  let mealName = namePart.replace(/[^a-zа-яё0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim();

  const found = FOOD_DB.find(f => f.n.toLowerCase() === mealName.toLowerCase() || f.n.toLowerCase().includes(mealName));
  if (found) {
    const factor = grams / 100;
    document.getElementById('nutr-meal-name').value = found.n + ' (' + grams + ' г)';
    document.getElementById('nutr-kcal').value = Math.round(found.kcal * factor);
    document.getElementById('nutr-protein').value = (found.p * factor).toFixed(1);
    document.getElementById('nutr-carbs').value = (found.c * factor).toFixed(1);
    document.getElementById('nutr-fat').value = (found.f * factor).toFixed(1);
    showVoiceResult('✅ ' + found.n + ' ' + grams + 'г');
  } else {
    if (document.getElementById('nutr-meal-name')) document.getElementById('nutr-meal-name').value = mealName;
    showVoiceResult('🔍 "' + text + '"');
  }
}

window._nutrOffset = 0;
function changeNutrDate(delta) {
  window._nutrOffset = (window._nutrOffset || 0) + delta;
  if (window._nutrOffset > 0) window._nutrOffset = 0;
  renderNutrEntries();
}
window.changeNutrDate = changeNutrDate;


function renderMealAnalytics(){
 var ch=document.getElementById('meal-macro-chart'),out=document.getElementById('meal-analytics-totals');if(!ch||!out)return;
 var period=window.mealAnalyticsPeriod||'day',shift=Number(window._mealPeriodShift)||0,base=new Date();base.setHours(0,0,0,0);base.setDate(base.getDate()+(window._nutrOffset||0));var start=new Date(base),end=new Date(base);
 if(period==='day'){start.setDate(start.getDate()+shift);end=new Date(start)}else if(period==='week'){end.setDate(end.getDate()+shift*7);start.setDate(end.getDate()-6)}else if(period==='year'){start=new Date(base.getFullYear()+shift,0,1);end=new Date(base.getFullYear()+shift,11,31)}else{start.setDate(1);start.setMonth(start.getMonth()+shift);end=new Date(start.getFullYear(),start.getMonth()+1,0)}
 var fmt=d=>d.toLocaleDateString('ru-RU'),ds=[],cur=new Date(start);while(cur<=end){ds.push(fmt(cur));cur.setDate(cur.getDate()+1)}
 var entries=Array.isArray(window.nutrEntries)?window.nutrEntries:Array.isArray(nutrEntries)?nutrEntries:[],t=entries.filter(x=>ds.indexOf(String(x.date||'').trim())>=0).reduce((a,x)=>{a.k+=Number(x.kcal)||0;a.p+=Number(x.protein)||0;a.f+=Number(x.fat)||0;a.c+=Number(x.carbs)||0;return a},{k:0,p:0,f:0,c:0});
 var label=document.getElementById('meal-period-label');if(label)label.textContent=period==='day'?(shift===0?'Сегодня':shift===-1?'Вчера':start.getDate()+ ' '+['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][start.getMonth()]):period==='week'?'Неделя · '+start.getDate()+'–'+end.getDate()+' '+['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][end.getMonth()]:['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'][start.getMonth()];
 var v=[t.p*4,t.f*9,t.c*4],sum=v[0]+v[1]+v[2],pc=n=>sum?Math.round(n/sum*100):0;var seen={};entries.forEach(function(x){var d=String(x.date||'').trim();if(ds.indexOf(d)>=0&&(Number(x.kcal)||0)>0)seen[d]=1});var nd=Object.keys(seen).length,kk=period==='day'?Math.round(t.k):(nd?Math.round(t.k/nd):0),kt=kk>=100000?Math.round(kk/1000)+'к':kk>=10000?(kk/1000).toFixed(1).replace('.0','')+'к':String(kk);out.innerHTML='<div class="meal-total k"><b>'+kt+'</b><span>'+(period==='day'?'ккал':'ккал/день')+'</span></div><div class="meal-total p"><b>'+pc(v[0])+'%</b><span>Белки</span></div><div class="meal-total f"><b>'+pc(v[1])+'%</b><span>Жиры</span></div><div class="meal-total c"><b>'+pc(v[2])+'%</b><span>Углеводы</span></div>';if(!sum){ch.innerHTML='<div class="meal-chart-empty">Нет данных за выбранный период</div>';return}
 var cx=150,cy=72,r=96,dep=22,cols=['#ec4899','#f59e0b','#22c55e'],dark=['#9d174d','#a16207','#15803d'],ang=-Math.PI/2,svg='<svg viewBox="45 0 210 180" preserveAspectRatio="xMidYMid meet"><ellipse cx="150" cy="156" rx="96" ry="18" fill="rgba(0,0,0,.12)"/>';function point(a,y){return[cx+r*Math.cos(a),y+r*.58*Math.sin(a)]}v.forEach((val,i)=>{var b=ang+val/sum*Math.PI*2,A=point(ang,cy),B=point(b,cy),C=point(b,cy+dep),D=point(ang,cy+dep),l=b-ang>Math.PI?1:0;svg+='<path d="M '+A[0]+' '+A[1]+' A '+r+' '+r*.58+' 0 '+l+' 1 '+B[0]+' '+B[1]+' L '+C[0]+' '+C[1]+' A '+r+' '+r*.58+' 0 '+l+' 0 '+D[0]+' '+D[1]+' Z" fill="'+dark[i]+'"/>';ang=b});ang=-Math.PI/2;v.forEach((val,i)=>{var b=ang+val/sum*Math.PI*2,A=point(ang,cy),B=point(b,cy),l=b-ang>Math.PI?1:0;svg+='<path d="M 150 82 L '+A[0]+' '+A[1]+' A '+r+' '+r*.58+' 0 '+l+' 1 '+B[0]+' '+B[1]+' Z" fill="'+cols[i]+'" stroke="var(--bg)" stroke-width="3"/>';ang=b});ch.innerHTML=svg+'</svg>';
}
window.renderMealAnalytics=renderMealAnalytics;
setTimeout(renderMealAnalytics, 0);

// ===== РЕЦЕПТЫ И ПЛАНЫ =====
// ==================== РЕЦЕПТЫ ====================
const RECIPES = [
  {
    id: 'r1',
    name: 'Куриная грудка с рисом',
    emoji: '🍗',
    time: '25 мин',
    kcal: 450,
    protein: 48,
    carbs: 42,
    fat: 6,
    tags: ['Высокий белок', 'Обед'],
    mealType: 'lunch',
    ingredients: [
      { name: 'Куриная грудка', grams: 200, kcal: 220, protein: 42, carbs: 0, fat: 4.4 },
      { name: 'Рис варёный', grams: 150, kcal: 174, protein: 3.6, carbs: 38.4, fat: 0.3 },
      { name: 'Оливковое масло', grams: 10, kcal: 90, protein: 0, carbs: 0, fat: 10 },
      { name: 'Свежие овощи', grams: 100, kcal: 25, protein: 1.2, carbs: 4.5, fat: 0.3 },
    ]
  },
  {
    id: 'r2',
    name: 'Овсянка с бананом',
    emoji: '🥣',
    time: '10 мин',
    kcal: 340,
    protein: 12,
    carbs: 58,
    fat: 7,
    tags: ['Завтрак', 'Углеводы'],
    mealType: 'breakfast',
    ingredients: [
      { name: 'Овсяные хлопья', grams: 80, kcal: 288, protein: 9.6, carbs: 51, fat: 5.6 },
      { name: 'Банан', grams: 100, kcal: 89, protein: 1.1, carbs: 23, fat: 0.3 },
      { name: 'Молоко 2%', grams: 150, kcal: 63, protein: 4.8, carbs: 6.9, fat: 2.4 },
    ]
  },
  {
    id: 'r3',
    name: 'Омлет с овощами',
    emoji: '🍳',
    time: '15 мин',
    kcal: 280,
    protein: 22,
    carbs: 8,
    fat: 18,
    tags: ['Завтрак', 'Низкие углеводы'],
    mealType: 'breakfast',
    ingredients: [
      { name: 'Яйцо куриное', grams: 150, kcal: 215, protein: 18, carbs: 1.2, fat: 15 },
      { name: 'Перец болгарский', grams: 60, kcal: 20, protein: 0.7, carbs: 4, fat: 0.2 },
      { name: 'Шпинат', grams: 40, kcal: 9, protein: 1.2, carbs: 1.1, fat: 0.2 },
      { name: 'Сыр', grams: 20, kcal: 70, protein: 4.2, carbs: 0.6, fat: 5.8 },
    ]
  },
  {
    id: 'r4',
    name: 'Творог с ягодами',
    emoji: '🫐',
    time: '5 мин',
    kcal: 220,
    protein: 24,
    carbs: 22,
    fat: 4,
    tags: ['Перекус', 'Высокий белок'],
    mealType: 'snack',
    ingredients: [
      { name: 'Творог 5%', grams: 200, kcal: 174, protein: 22, carbs: 5.6, fat: 10 },
      { name: 'Ягоды (замороженные)', grams: 100, kcal: 46, protein: 1, carbs: 11, fat: 0.4 },
      { name: 'Мёд', grams: 10, kcal: 32, protein: 0, carbs: 8.5, fat: 0 },
    ]
  },
  {
    id: 'r5',
    name: 'Лосось с брокколи',
    emoji: '🐟',
    time: '30 мин',
    kcal: 400,
    protein: 40,
    carbs: 12,
    fat: 22,
    tags: ['Ужин', 'Омега-3'],
    mealType: 'dinner',
    ingredients: [
      { name: 'Лосось', grams: 200, kcal: 280, protein: 38, carbs: 0, fat: 14 },
      { name: 'Брокколи', grams: 200, kcal: 68, protein: 5.6, carbs: 11.2, fat: 0.8 },
      { name: 'Оливковое масло', grams: 10, kcal: 90, protein: 0, carbs: 0, fat: 10 },
      { name: 'Лимон', grams: 30, kcal: 10, protein: 0.3, carbs: 3.2, fat: 0.1 },
    ]
  },
  {
    id: 'r6',
    name: 'Протеиновый смузи',
    emoji: '🥤',
    time: '5 мин',
    kcal: 310,
    protein: 30,
    carbs: 36,
    fat: 5,
    tags: ['Перекус', 'После тренировки'],
    mealType: 'snack',
    ingredients: [
      { name: 'Протеин (1 мерная)' , grams: 30, kcal: 120, protein: 24, carbs: 3, fat: 1.5 },
      { name: 'Банан', grams: 100, kcal: 89, protein: 1.1, carbs: 23, fat: 0.3 },
      { name: 'Молоко 2%', grams: 200, kcal: 84, protein: 6.4, carbs: 9.2, fat: 3.2 },
      { name: 'Арахисовая паста', grams: 10, kcal: 60, protein: 2.5, carbs: 2, fat: 5 },
    ]
  }
];

// Планы питания
const NUTR_PLANS = [
  {
    id: 'plan_loss',
    name: 'Похудение',
    emoji: '🔥',
    kcal: 1600,
    desc: '~1600 ккал, дефицит 400 ккал. Высокий белок.',
    color: 'ef4444',
    days: [
      { time: '08:00', mealType: 'breakfast', name: 'Омлет с овощами', kcal: 280, protein: 22, carbs: 8, fat: 18 },
      { time: '11:00', mealType: 'snack',     name: 'Творог с ягодами', kcal: 180, protein: 22, carbs: 14, fat: 3 },
      { time: '13:30', mealType: 'lunch',     name: 'Куриная грудка с овощами', kcal: 350, protein: 42, carbs: 18, fat: 8 },
      { time: '16:00', mealType: 'snack',     name: 'Яблоко + миндаль 20г', kcal: 150, protein: 4, carbs: 22, fat: 8 },
      { time: '19:00', mealType: 'dinner',    name: 'Рыба с брокколи на пару', kcal: 320, protein: 38, carbs: 10, fat: 12 },
      { time: '21:00', mealType: 'snack',     name: 'Казеиновый творог', kcal: 120, protein: 18, carbs: 8, fat: 2 },
    ]
  },
  {
    id: 'plan_maintain',
    name: 'Поддержание',
    emoji: '⚖️',
    kcal: 2000,
    desc: '~2000 ккал. Сбалансированный рацион.',
    color: '22c55e',
    days: [
      { time: '08:00', mealType: 'breakfast', name: 'Овсянка с бананом и орехами', kcal: 380, protein: 12, carbs: 60, fat: 10 },
      { time: '10:30', mealType: 'snack',     name: 'Протеиновый йогурт', kcal: 160, protein: 18, carbs: 14, fat: 2 },
      { time: '13:00', mealType: 'lunch',     name: 'Куриная грудка с рисом', kcal: 450, protein: 48, carbs: 42, fat: 6 },
      { time: '16:00', mealType: 'snack',     name: 'Творог с ягодами', kcal: 220, protein: 24, carbs: 22, fat: 4 },
      { time: '19:00', mealType: 'dinner',    name: 'Лосось с брокколи', kcal: 400, protein: 40, carbs: 12, fat: 22 },
      { time: '21:00', mealType: 'snack',     name: 'Кефир 1%', kcal: 90, protein: 8, carbs: 10, fat: 1 },
    ]
  },
  {
    id: 'plan_gain',
    name: 'Набор массы',
    emoji: '💪',
    kcal: 2800,
    desc: '~2800 ккал, профицит +300-400. Акцент на белок.',
    color: 'a78bfa',
    days: [
      { time: '08:00', mealType: 'breakfast', name: 'Овсянка + 3 яйца + тост', kcal: 580, protein: 30, carbs: 68, fat: 18 },
      { time: '10:30', mealType: 'snack',     name: 'Протеиновый смузи', kcal: 380, protein: 35, carbs: 40, fat: 8 },
      { time: '13:00', mealType: 'lunch',     name: 'Говядина с гречкой и овощами', kcal: 600, protein: 52, carbs: 55, fat: 16 },
      { time: '16:00', mealType: 'snack',     name: 'Орехи + банан', kcal: 280, protein: 8, carbs: 35, fat: 14 },
      { time: '19:00', mealType: 'dinner',    name: 'Куриная грудка с макаронами', kcal: 620, protein: 50, carbs: 72, fat: 10 },
      { time: '21:00', mealType: 'snack',     name: 'Творог с арахисовой пастой', kcal: 280, protein: 28, carbs: 12, fat: 16 },
    ]
  }
];

// ——— РЕНДЕР карточки рецептов ———
function renderNutrQuickCard() {
  var wrap = document.getElementById('nutr-quick-card');
  if (!wrap) return;
  wrap.innerHTML = `
    <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
      <span style="font-weight:700;font-size:14px;color:var(--text)">🍽️ Инструменты питания</span>
    </div>
    <div class="card-body" style="padding-top:8px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <button onclick="event.stopPropagation();openRecipesPanel()" class="nutr-quick-btn">
          <div class="nutr-quick-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 2h18v6a9 9 0 01-18 0V2z"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="12" y1="8" x2="12" y2="22"/><line x1="6" y1="22" x2="18" y2="22"/>
            </svg>
          </div>
          <div class="nutr-quick-label">Рецепты</div>
        </button>
        <button onclick="event.stopPropagation();openPlansPanel()" class="nutr-quick-btn">
          <div class="nutr-quick-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="10" y2="16"/><line x1="10" y1="16" x2="14" y2="12"/>
            </svg>
          </div>
          <div class="nutr-quick-label">План питания</div>
        </button>
      </div>
    </div>
  `;
}
window.renderNutrQuickCard = renderNutrQuickCard;

function openRecipesPanel() {
  var ov = document.getElementById('recipes-panel-overlay');
  var sh = document.getElementById('recipes-panel-sheet');
  if (ov && sh) { ov.classList.add('show'); sh.classList.add('show'); return; }
  ov = document.createElement('div');
  ov.id = 'recipes-panel-overlay';
  ov.className = 'sheet-overlay';
  ov.onclick = function(){ closeRecipesPanel(); };
  document.body.appendChild(ov);
  sh = document.createElement('div');
  sh.id = 'recipes-panel-sheet';
  sh.className = 'bottom-sheet';
  sh.style.maxHeight = '85vh';
  sh.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-title">🍳 Рецепты</div>
    <div style="padding:0 16px 20px;overflow-y:auto;max-height:65vh;">
      <div class="recipe-chips" style="margin-bottom:12px;">
        ${RECIPES.map(r => `<button class="recipe-chip" onclick="event.stopPropagation();closeRecipesPanel();setTimeout(function(){openRecipeSheet('${r.id}')},180)">
          <span class="recipe-chip-emoji">${r.emoji}</span>
          <span class="recipe-chip-name">${r.name}</span>
          <span class="recipe-chip-kcal">${r.kcal} ккал</span>
        </button>`).join('')}
      </div>
      <button onclick="closeRecipesPanel();setTimeout(openAddRecipeSheet,180)" style="margin-top:4px;width:100%;padding:11px;background:var(--accent);color:#fff;border:none;border-radius:12px;font-size:0.85rem;font-weight:700;cursor:pointer;">+ Добавить рецепт</button>
    </div>
  `;
  document.body.appendChild(sh);
  // свайп вниз для закрытия
  var sy=0, cy=0, drag=false;
  sh.addEventListener('touchstart', function(e){ if(e.target.tagName==='BUTTON') return; sy=e.touches[0].clientY; cy=sy; drag=true; sh.style.transition='none'; },{passive:true});
  sh.addEventListener('touchmove', function(e){ if(!drag) return; e.preventDefault(); cy=e.touches[0].clientY; var dy=Math.max(0,cy-sy); sh.style.transform='translateY('+dy+'px)'; },{passive:false});
  sh.addEventListener('touchend', function(){ if(!drag) return; drag=false; var dy=cy-sy; sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; if(dy>80){closeRecipesPanel();}else{sh.style.transform='translateY(0)';} });
  setTimeout(function(){ sh.style.transform='translateY(0)'; ov.classList.add('show'); sh.classList.add('show'); }, 10);
  // блокируем скролл страницы
  document.body.style.overflow = 'hidden';
  var sa = document.querySelector('.scroll-area');
  if (sa) sa.style.overflow = 'hidden';
}
window.openRecipesPanel = openRecipesPanel;

function closeRecipesPanel() {
  var ov = document.getElementById('recipes-panel-overlay');
  var sh = document.getElementById('recipes-panel-sheet');
  if (sh) { sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; sh.style.transform='translateY(100%)'; }
  if (ov) ov.classList.remove('show');
  // разблокируем скролл
  document.body.style.overflow = '';
  var sa = document.querySelector('.scroll-area');
  if (sa) sa.style.overflow = '';
  setTimeout(function(){
    var o2=document.getElementById('recipes-panel-overlay');
    var s2=document.getElementById('recipes-panel-sheet');
    if(o2) o2.remove();
    if(s2) s2.remove();
  }, 260);
}
window.closeRecipesPanel = closeRecipesPanel;

function openPlansPanel() {
  var ov = document.getElementById('plans-panel-overlay');
  var sh = document.getElementById('plans-panel-sheet');
  if (ov && sh) { ov.classList.add('show'); sh.classList.add('show'); return; }
  ov = document.createElement('div');
  ov.id = 'plans-panel-overlay';
  ov.className = 'sheet-overlay';
  ov.onclick = function(){ closePlansPanel(); };
  document.body.appendChild(ov);
  sh = document.createElement('div');
  sh.id = 'plans-panel-sheet';
  sh.className = 'bottom-sheet';
  sh.style.maxHeight = '85vh';
  sh.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-title">📋 Планы питания</div>
    <div style="padding:0 16px 20px;overflow-y:auto;max-height:65vh;">
      <div style="font-size:0.78rem;color:var(--text-light);margin-bottom:10px;">Нажми на план — рацион загрузится в дневник питания на сегодня</div>
      ${NUTR_PLANS.map(p => `
        <div class="nutr-plan-row" onclick="event.stopPropagation();closePlansPanel();confirmLoadPlan('${p.id}')">
          <div class="nutr-plan-left">
            <span class="nutr-plan-emoji">${p.emoji}</span>
            <div>
              <div class="nutr-plan-name">${p.name}</div>
              <div class="nutr-plan-desc">${p.desc}</div>
            </div>
          </div>
          <div class="nutr-plan-kcal">${p.kcal} ккал</div>
        </div>`).join('')}
    </div>
  `;
  document.body.appendChild(sh);
  // свайп вниз для закрытия
  var sy=0, cy=0, drag=false;
  sh.addEventListener('touchstart', function(e){ if(e.target.tagName==='BUTTON') return; sy=e.touches[0].clientY; cy=sy; drag=true; sh.style.transition='none'; },{passive:true});
  sh.addEventListener('touchmove', function(e){ if(!drag) return; e.preventDefault(); cy=e.touches[0].clientY; var dy=Math.max(0,cy-sy); sh.style.transform='translateY('+dy+'px)'; },{passive:false});
  sh.addEventListener('touchend', function(){ if(!drag) return; drag=false; var dy=cy-sy; sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; if(dy>80){closePlansPanel();}else{sh.style.transform='translateY(0)';} });
  setTimeout(function(){ sh.style.transform='translateY(0)'; ov.classList.add('show'); sh.classList.add('show'); }, 10);
  // блокируем скролл страницы
  document.body.style.overflow = 'hidden';
  var sa = document.querySelector('.scroll-area');
  if (sa) sa.style.overflow = 'hidden';
}
window.openPlansPanel = openPlansPanel;

function closePlansPanel() {
  var ov = document.getElementById('plans-panel-overlay');
  var sh = document.getElementById('plans-panel-sheet');
  if (sh) { sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; sh.style.transform='translateY(100%)'; }
  if (ov) ov.classList.remove('show');
  // разблокируем скролл
  document.body.style.overflow = '';
  var sa = document.querySelector('.scroll-area');
  if (sa) sa.style.overflow = '';
  setTimeout(function(){
    var o2=document.getElementById('plans-panel-overlay');
    var s2=document.getElementById('plans-panel-sheet');
    if(o2) o2.remove();
    if(s2) s2.remove();
  }, 260);
}
window.closePlansPanel = closePlansPanel;

// legacy stubs
function renderRecipesCard() { renderNutrQuickCard(); }
function renderNutrPlansCard() {}
window.renderRecipesCard = renderRecipesCard;
window.renderNutrPlansCard = renderNutrPlansCard;

function confirmLoadPlan(planId) {
  const plan = NUTR_PLANS.find(p => p.id === planId);
  if (!plan) return;
  if (!confirm(`Загрузить план «${plan.name}» (~${plan.kcal} ккал) в дневник питания на сегодня?`)) return;
  loadNutrPlanToday(plan);
}
window.confirmLoadPlan = confirmLoadPlan;

function loadNutrPlanToday(plan) {
  const today = (function() { const d = new Date(); d.setDate(d.getDate() + (window.nutrOffset || 0)); return d.toLocaleDateString('ru-RU'); })();
  let added = 0;
  plan.days.forEach(item => {
    const entry = {
      id: Date.now() + '' + Math.random().toString(36).slice(2),
      name: `${item.time} ${item.name}`,
      kcal: item.kcal,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      grams: null,
      mealType: item.mealType,
      date: today
    };
    if (typeof nutrEntries !== 'undefined') nutrEntries.push(entry);
    added++;
  });
  if (typeof nutrEntries !== 'undefined') localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  renderNutrEntries();
  toast(`✅ Загружено ${added} приёмов пищи`);
}
window.loadNutrPlanToday = loadNutrPlanToday;

// ==================== SIMULATION ====================
function runSimulation() {
  const start   = parseFloat(document.getElementById('sim-start')?.value);
  const target  = parseFloat(document.getElementById('sim-target')?.value);
  const weeks   = parseInt(document.getElementById('sim-weeks')?.value);
  const freq    = parseInt(document.getElementById('sim-freq')?.value) || 3;
  const deficit = parseFloat(document.getElementById('sim-deficit')?.value) || -400;

  ['sim-start','sim-target','sim-weeks'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.value) { el.style.borderColor = '#ef4444'; setTimeout(() => el.style.borderColor = '', 2000); }
    else el.style.borderColor = '';
  });

  if (!start || !target || !weeks) return;
  // Валидация реалистичности цели в симуляции
  if (target < 10 || target > 400) {
    const warnEl2 = document.getElementById('sim-warn');
    if (warnEl2) {
      warnEl2.innerHTML = '<div class="sim-warn-item">❗ Целевой вес ' + target + ' кг нереалистичен. Введи значение от 20 до 300 кг.</div>';
      warnEl2.style.display = 'block';
    }
    return;
  }
  if (Math.abs(start - target) < 0.1) {
    const warnEl2 = document.getElementById('sim-warn');
    if (warnEl2) {
      warnEl2.innerHTML = '<div class="sim-warn-item">⚠️ Текущий и целевой вес совпадают — цель не задана. Измени целевой вес.</div>';
      warnEl2.style.display = 'block';
    }
    return;
  }

  const output = document.getElementById('sim-output');
  const barsEl = document.getElementById('sim-bars');
  const concEl = document.getElementById('sim-conclusion');
  const chartEl = document.getElementById('sim-chart');
  const kpiEl  = document.getElementById('sim-kpi');
  const warnEl = document.getElementById('sim-warn');
  if (!output || !barsEl || !concEl) return;

  const weeklyChange = (deficit * 7) / 7700;
  const step = Math.max(1, Math.floor(weeks / 8));
  const maxDelta = Math.abs(weeklyChange * weeks) || 1;

  // --- KPI ---
  const totalChange = +(weeklyChange * weeks).toFixed(1);
  const finalWeight = +(start + totalChange).toFixed(1);
  const reached = deficit < 0 ? finalWeight <= target : finalWeight >= target;
  const weeksToGoal = Math.abs((target - start) / (weeklyChange || 0.001));
  const tdeeVal = profile ? Math.round(calcBMR(profile) * profile.activity) : 2000;
  const _simAge = Number(profile?.age) || 25;
  let rec = tdeeVal;
  if (profile?.goal === 'loss') rec -= (_simAge > 55 ? 300 : 400);
  if (profile?.goal === 'gain') rec += (_simAge > 55 ? 200 : 300);
  const eatPerDay = Math.max(1200, rec + deficit);

  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="sim-kpi-grid">
        <div class="sim-kpi-item">
          <div class="sim-kpi-val" style="color:var(--accent)">${weeklyChange > 0 ? '+' : ''}${weeklyChange.toFixed(2)} кг</div>
          <div class="sim-kpi-lbl">изменение/нед</div>
        </div>
        <div class="sim-kpi-item">
          <div class="sim-kpi-val">${finalWeight} кг</div>
          <div class="sim-kpi-lbl">вес через ${weeks} нед</div>
        </div>
        <div class="sim-kpi-item">
          <div class="sim-kpi-val" style="color:var(--accent)">${eatPerDay}</div>
          <div class="sim-kpi-lbl">ккал/день для цели</div>
        </div>
        <div class="sim-kpi-item">
          <div class="sim-kpi-val">${reached ? '✅ ' + weeks + ' нед' : '~' + Math.ceil(weeksToGoal) + ' нед'}</div>
          <div class="sim-kpi-lbl">${reached ? 'цель достигнута' : 'нужно для цели'}</div>
        </div>
      </div>`;
  }

  // --- WARNING ---
  if (warnEl) {
    const warnings = [];
    const _warnAge = Number(profile?.age) || 25;
    const _maxSafeDeficit = _warnAge > 55 ? -400 : -700;
    const _maxSafeSurplus = _warnAge > 55 ?  400 :  700;
    if (deficit < _maxSafeDeficit) warnings.push(_warnAge > 55
      ? '⚠️ После 55 лет дефицит более 400 ккал/день ускоряет потерю мышечной массы'
      : '⚠️ Дефицит больше 700 ккал/день — риск потери мышц и слабости');
    if (deficit > _maxSafeSurplus) warnings.push(_warnAge > 55
      ? '⚠️ После 55 лет профицит более 400 ккал/день даёт преимущественно жир'
      : '⚠️ Профицит больше 700 ккал/день — высокий набор жира');
    if (eatPerDay < 1200) warnings.push('⚠️ Менее 1200 ккал/день — слишком мало для нормального обмена веществ');
    if (_warnAge < 18 && deficit < 0) warnings.push('⚠️ До 18 лет дефицит калорий нежелателен — организм ещё растёт');
    if (freq < 2 && deficit < -300) warnings.push('💡 Добавь тренировки — без них при дефиците теряются мышцы');
    warnEl.innerHTML = warnings.map(w => `<div class="sim-warn-item">${w}</div>`).join('');
    warnEl.style.display = warnings.length ? 'block' : 'none';
  }

  // --- SVG CHART ---
  if (chartEl) {
    const points = [];
    for (let w = 0; w <= weeks; w++) {
      points.push({ w, kg: +(start + weeklyChange * w).toFixed(2) });
    }
    const W = 280, H = 100, padX = 28, padY = 12;
    const minKg = Math.min(...points.map(p => p.kg), target) - 1;
    const maxKg = Math.max(...points.map(p => p.kg), target) + 1;
    const range = maxKg - minKg || 1;
    const px = p => padX + (p.w / weeks) * (W - padX * 2);
    const py = p => H - padY - ((p.kg - minKg) / range) * (H - padY * 2);
    const targetY = H - padY - ((target - minKg) / range) * (H - padY * 2);

    const polyline = points.map(p => `${px(p)},${py(p)}`).join(' ');
    const area = `${padX},${H - padY} ` + points.map(p => `${px(p)},${py(p)}`).join(' ') + ` ${px(points[points.length-1])},${H - padY}`;

    // x-axis labels
    const xLabels = [0, Math.round(weeks/2), weeks].map(w => {
      const xp = padX + (w / weeks) * (W - padX * 2);
      return `<text x="${xp}" y="${H}" text-anchor="middle" font-size="8" fill="var(--text-light)">${w === 0 ? 'Старт' : w + ' нед'}</text>`;
    }).join('');

    // y-axis labels
    const yLabels = [minKg+1, target, maxKg-1].map(kg => {
      const yp = H - padY - ((kg - minKg) / range) * (H - padY * 2);
      return `<text x="${padX - 4}" y="${yp + 3}" text-anchor="end" font-size="8" fill="var(--text-light)">${kg.toFixed(0)}</text>`;
    }).join('');

    chartEl.innerHTML = `
      <div style="font-size:11px;color:var(--text-light);font-weight:600;margin-bottom:6px;">📈 График изменения веса</div>
      <svg viewBox="0 0 ${W} ${H + 10}" style="width:100%;overflow:visible;">
        <defs>
          <linearGradient id="simGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <!-- target line -->
        <line x1="${padX}" y1="${targetY}" x2="${W - padX}" y2="${targetY}"
          stroke="var(--accent)" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
        <text x="${W - padX + 2}" y="${targetY + 3}" font-size="8" fill="var(--accent)">${target} кг</text>
        <!-- area -->
        <polygon points="${area}" fill="url(#simGrad)"/>
        <!-- line -->
        <polyline points="${polyline}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- start dot -->
        <circle cx="${px(points[0])}" cy="${py(points[0])}" r="3.5" fill="var(--accent)"/>
        <text x="${px(points[0])}" y="${py(points[0]) - 5}" text-anchor="middle" font-size="8" fill="var(--text)">${start} кг</text>
        <!-- end dot -->
        <circle cx="${px(points[points.length-1])}" cy="${py(points[points.length-1])}" r="3.5" fill="${reached ? '#22c55e' : 'var(--accent)'}"/>
        <text x="${px(points[points.length-1])}" y="${py(points[points.length-1]) - 5}" text-anchor="middle" font-size="8" fill="var(--text)">${finalWeight} кг</text>
        ${xLabels}
        ${yLabels}
      </svg>`;
  }

  // --- BARS ---
  let bars = '';
  for (let w = 0; w <= weeks; w += step) {
    const projected = +(start + weeklyChange * w).toFixed(1);
    const delta = Math.abs(projected - start);
    const pct = Math.min(100, Math.max(4, (delta / maxDelta) * 100));
    const cls = deficit < 0 ? 'loss' : deficit > 0 ? 'gain' : 'same';
    bars += `
      <div class="sim-bar-row">
        <span class="wlbl">${w === 0 ? 'Старт' : w + ' нед'}</span>
        <div class="sim-bar-bg">
          <div class="sim-bar-fill ${cls}" style="width:${w === 0 ? 4 : pct}%">${projected} кг</div>
        </div>
      </div>`;
  }

  // --- CONCLUSION ---
  let conclusion = `<b>Через ${weeks} нед:</b> ~${finalWeight} кг`;
  if (reached) {
    conclusion += ` ✅ Цель ${target} кг достигнута!`;
  } else {
    conclusion += ` — цель ${target} кг ещё не достигнута.`;
    conclusion += `<br>Нужно ~<b>${Math.ceil(weeksToGoal)} нед</b> при дефиците ${deficit} ккал/день.`;
  }
  if (freq >= 3) {
    conclusion += `<br><span style="color:var(--accent);font-size:0.82em">🏋️ ${freq} тр/нед — отличный темп для сохранения мышц</span>`;
  }

  barsEl.innerHTML = bars;
  concEl.innerHTML = conclusion;
  output.style.display = 'block';
}
window.runSimulation = runSimulation;
// ==================== ГОЛОСОВОЙ ВВОД В ШТОРКАХ ====================
let _sheetRec = null;
let _sheetMicActive = false;

window.startSheetVoice=function(inputId,callbackName,clickedButton){
 const input=document.getElementById(inputId);if(!input)return;
 const btn=clickedButton||input.parentElement?.querySelector('button[aria-label="Голосовой ввод"]'),page=currentPage;
 const owner=input.closest('.bottom-sheet');
 _sheetRec=fsVoice.toggle('input:'+inputId,{button:btn,valid:()=>input.isConnected&&currentPage===page&&(!owner||owner.classList.contains('show')),onEnd:()=>{_sheetRec=null;_sheetMicActive=false;},onState:state=>{_sheetMicActive=state==='listening';},onText:text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));if(callbackName&&typeof window[callbackName]==='function')window[callbackName]();}});
};

// Возврат из конструктора без потери сохранённой истории.
function exitWorkoutBuilder() {
  confirmDanger({
    title:'Прекратить создание тренировки?',
    message:'',
    confirmText:'Прекратить',
    hideIcon:true,
    onConfirm:()=>{
      customWt=[];
      pickerChecked={};pickerParams={};activeMuscle=null;
      if(typeof editMode!=='undefined')editMode=false;
      if(typeof clearWorkoutFlowState==='function')clearWorkoutFlowState();
      else localStorage.removeItem('fs-workout-flow-state');
      const input=document.getElementById('builder-ex-search');if(input)input.value='';
      const name=document.getElementById('wt-name-input');if(name)name.value='';
      ['builder-selected-exercises','builder-ex-search-list'].forEach(id=>{
        const el=document.getElementById(id);if(el){el.innerHTML='';el.hidden=id==='builder-selected-exercises';if(id==='builder-ex-search-list')el.style.display='none';}
      });
      if(typeof syncBuilderExerciseClear==='function')syncBuilderExerciseClear();
      currentWtScreen='home';
      if(typeof showWtScreen==='function')showWtScreen('home');
      const builder=document.getElementById('wt-builder'),home=document.getElementById('wt-home'),execute=document.getElementById('wt-execute');
      if(builder){builder.style.display='none';builder.classList.remove('has-muscle-picker','has-selection');builder.removeAttribute('data-mode');}
      if(execute)execute.style.display='none';if(home)home.style.display='block';
      if(typeof updateCtaLabel==='function')updateCtaLabel();
      if(typeof renderDiary==='function')renderDiary();
    }
  });
}
window.exitWorkoutBuilder = exitWorkoutBuilder;

const goToWithWorkoutHistory = window.goTo;
window.goTo = function(id, title) {
  goToWithWorkoutHistory(id, title);
  if (id === 'workout' && typeof renderDiary === 'function') renderDiary();
};


const NUTRIENT_INFO = {
  fiber: {title:'Клетчатка', body:`Пищевые волокна из овощей, фруктов, бобовых, цельных злаков, орехов и семян. Они поддерживают работу кишечника, дольше сохраняют сытость и помогают более плавно повышать уровень глюкозы после еды.

Ориентир: 30 г в день. Увеличивайте количество постепенно и пейте достаточно воды.`},
  sugar: {title:'Добавленный сахар', body:`Это сахар и сиропы, которые добавляют при производстве или приготовлении: например, в сладкие напитки, десерты, соусы и сладкие йогурты. Сахар, который естественно есть в целом фрукте или молоке, сюда не относится.

Ориентир: до 50 г в день. Чем меньше сладких напитков и ультраобработанных сладостей, тем легче оставаться в лимите.`},
  sodium: {title:'Натрий', body:`Минерал, который регулирует баланс жидкости, нервные импульсы и сокращение мышц. Основной источник в рационе — соль, а также колбасы, сыры, готовые соусы и полуфабрикаты.

Ориентир: до 2 300 мг натрия в день. При высоком давлении врач может рекомендовать более низкую цель.`},
  satfat: {title:'Насыщенные жиры', body:`Тип жиров, которого обычно много в жирном мясе, колбасах, сливочном масле, жирных молочных продуктах, выпечке и кокосовом масле. Избыток может повышать уровень LDL-холестерина у части людей.

Ориентир: до 20 г в день. Чаще выбирайте рыбу, орехи, семена, авокадо и растительные масла.`},
  potassium: {title:'Калий', body:`Минерал для работы мышц, нервной системы и поддержания нормального давления. Его источники: картофель, бобовые, зелень, овощи, фрукты, молочные продукты и рыба.

Ориентир: 3 500 мг в день. При болезнях почек или приёме некоторых лекарств цель нужно согласовать с врачом.`}
};
function showNutrientInfo(key) {
  const item=NUTRIENT_INFO[key]; if(!item) return;
  document.getElementById('nutrient-info-overlay')?.remove();
  const overlay=document.createElement('div'); overlay.id='nutrient-info-overlay'; overlay.className='nutrient-info-overlay';
  overlay.innerHTML='<section class="nutrient-info-panel" role="dialog" aria-modal="true" aria-labelledby="nutrient-info-title"><button type="button" class="nutrient-info-close" aria-label="Закрыть">×</button><h2 id="nutrient-info-title"></h2><div class="nutrient-info-body"></div></section>';
  overlay.querySelector('h2').textContent=item.title; overlay.querySelector('.nutrient-info-body').textContent=item.body;
  overlay.querySelector('.nutrient-info-close').onclick=()=>overlay.remove(); overlay.onclick=e=>{if(e.target===overlay) overlay.remove();}; document.body.appendChild(overlay);
}
window.showNutrientInfo=showNutrientInfo;

/* ===== «Другие нутриенты»: 5 строк с выбором показателя, включая кофеин ===== */
NUTRIENT_INFO.caffeine = {title:'Кофеин', body:`Стимулятор из кофе, чая, колы, энергетиков, какао и шоколада. В небольших дозах повышает бодрость и работоспособность, но избыток вызывает тревожность, учащённое сердцебиение, проблемы со сном и повышение давления.\n\nОриентиры (FDA, EFSA): до 400 мг в день для здоровых взрослых и не более ~200 мг за один приём. При беременности и кормлении — до 200 мг в день; при гипертонии, аритмии, тревожных расстройствах и приёме некоторых лекарств лимит нужно обсудить с врачом.\n\nСодержание кофеина в продуктах приблизительное: оно зависит от сорта, крепости и способа приготовления. Предтренировочные добавки, таблетки и капсулы добавляйте кнопкой «＋» у строки — в базе продуктов их кофеина нет. Лимит меняется в окне «⇄».`};

function nutrCaffeineLimit(){
  const v = parseInt(localStorage.getItem('fs-caffeine-limit'), 10);
  return (v === 200 || v === 300 || v === 400) ? v : 400;
}
function nutrCatalog(){
  return {
    fiber:     {label:'Клетчатка',         unit:'г',  goal:30,   kind:'goal',  color:'#a78bfa', id:'nutr-fiber'},
    sugar:     {label:'Добавленный сахар', unit:'г',  goal:50,   kind:'limit', color:'#f472b6', id:'nutr-sugar'},
    sodium:    {label:'Натрий',            unit:'мг', goal:2300, kind:'limit', color:'#f59e0b', id:'nutr-sodium'},
    satfat:    {label:'Насыщенные жиры',   unit:'г',  goal:20,   kind:'limit', color:'#ef4444', id:'nutr-satfat'},
    potassium: {label:'Калий',             unit:'мг', goal:3500, kind:'goal',  color:'#22c55e', id:'nutr-pot'},
    caffeine:  {label:'Кофеин',            unit:'мг', goal:nutrCaffeineLimit(), kind:'limit', color:'#b7791f', id:'nutr-caffeine'}
  };
}
function nutrDefaultSlots(){ return ['fiber','sugar','sodium','satfat','potassium']; }
function nutrSlots(){
  try{
    const v = JSON.parse(localStorage.getItem('fs-nutr-slots') || 'null'), cat = nutrCatalog();
    if(Array.isArray(v) && v.length === 5 && v.every(k => cat[k]) && new Set(v).size === 5) return v;
  }catch(error){}
  return nutrDefaultSlots();
}

/* Кофеин в записи питания, мг. В food-db.js кофеина нет, поэтому для продуктов — оценка по названию (на 100 г/мл),
   для напитков карточки «Вода» — значения из entry.micro. Основа: USDA FoodData Central, FDA, данные производителей. */
function nutrEntryCaffeine(e){
  if(e.micro && e.micro.caffeine !== undefined) return +e.micro.caffeine || 0;
  const g = +e.grams || 0;
  if(!g) return 0;
  const n = String(e.name || '').toLowerCase().replace(/ё/g, 'е');
  const cat = String(e.category || '');
  const drink = cat === 'Напитки' || cat === 'Напиток' || e.unit === 'мл';
  let per100 = 0;
  if(/без кофеина|безкофеин|декаф/.test(n)) per100 = 0;
  else if(drink){
    const dry = /сух|зерн|гранулир|порошок/.test(n);
    if(/пиво|вино|сидр|виски|джин|водка/.test(n)) per100 = 0;
    else if(/энергетическ|энергетик|red bull|burn|adrenaline|monster/.test(n)) per100 = 32;
    else if(/\bкола\b|cola|пепси|pepsi|кока/.test(n)) per100 = 10;
    else if(/какао/.test(n)) per100 = /порошок|терт|крупка/.test(n) ? (/алкализ/.test(n) ? 78 : 230) : 0;
    else if(/кедрокофе|гречишн|каркаде|ромашк|ройбос|ройбуш|клитори|klitoria|трав|имбир/.test(n)) per100 = 0;
    else if(/кофе|кофейн|эспрессо|капучино|латте|американо|мокко|раф\b|флэт|макиато|глясе/.test(n)){
      if(/3 в 1|3в1/.test(n)) per100 = 250;
      else if(dry){
        if(/растворим|гранулир|maxwell|чибо|nescafe/.test(n)) per100 = 3000;
        else if(/зелен/.test(n)) per100 = 1000;
        else if(/кофейный напиток/.test(n)) per100 = 0;
        else per100 = 1500;
      }
      else if(/эспрессо-тоник/.test(n)) per100 = 60;
      else if(/эспрессо|ристретто/.test(n) && !/макиато|латте|капучино/.test(n)) per100 = 210;
      else if(/кофейный напиток|айс|бабл|бамбл|icafe|xpress|глясе|ирланд|венск|со сгущ|с молоком|латте|раф\b|флэт|макиато|мокко|капучино/.test(n)) per100 = 30;
      else per100 = 40;
    }
    else if(/матча/.test(n)) per100 = dry ? 2000 : 12;
    else if(/nestea|нести|липтон/.test(n)) per100 = 5;
    else if(/\bчай\b|чай /.test(n)){
      if(dry) per100 = /каркаде|ройбос|ройбуш|гречишн/.test(n) ? 0 : 2500;
      else if(/зелен|белый/.test(n)) per100 = /зелен/.test(n) ? 12 : 15;
      else per100 = 20;
    }
  } else if(/^(горький |темный )?шоколад(?![а-яa-z])/.test(n)){
    const pm = n.match(/(\d{2,3})(?:[.,]\d+)?\s*%/), pct = pm ? +pm[1] : 0;
    if(/бел(ый|ая)/.test(n)) per100 = 0;
    else if(pct >= 60) per100 = 80;
    else if(pct >= 45 || /темн|горьк|dark|bitter/.test(n)) per100 = 43;
    else per100 = 20;
  }
  return +(per100 * g / 100).toFixed(1);
}

/* Кофеин, добавленный вручную (предтренировочные, таблетки, капсулы): fs-caffeine-log */
function nutrViewDate(){
  const d = new Date(); d.setDate(d.getDate() + (window._nutrOffset || 0));
  return d.toLocaleDateString('ru-RU');
}
function nutrCaffeineLog(){
  try{ const v = JSON.parse(localStorage.getItem('fs-caffeine-log') || '[]'); return Array.isArray(v) ? v : []; }
  catch(error){ return []; }
}
function nutrManualCaffeine(dateRu){
  return nutrCaffeineLog().reduce((s, x) => s + (x.date === dateRu ? (+x.mg || 0) : 0), 0);
}

/* Вклад записи в «Другие нутриенты»: реальные данные напитков, у остальных — прежняя оценка от БЖУ */
function nutrEntryExtras(e){
  let m = e.micro;
  if(!m && e.fromWater){
    try{
      let vol = +e.grams || 0;
      if(!vol){ const mm = String(e.name).match(/,\s*(\d+)\s*мл/); vol = mm ? +mm[1] : 0; }
      m = drinkMicroFor(drinkNameOfEntry(e), vol);
    }catch(error){ m = null; }
  }
  if(m){
    return {fiber:+m.fiber||0, sugar:+m.sugar||0, sodium:+m.sodium||0, satfat:+m.satfat||0, potassium:+m.potassium||0,
            caffeine: m.caffeine !== undefined ? (+m.caffeine||0) : nutrEntryCaffeine(e)};
  }
  const kc = +e.kcal || 0, cb = +e.carbs || 0, ft = +e.fat || 0;
  return {fiber:cb*0.15, sugar:cb*0.40, sodium:kc*1.0, satfat:ft*0.35, potassium:kc*0.5, caffeine:nutrEntryCaffeine(e)};
}

function nutrFmt(n){ return Number(n).toLocaleString('ru-RU'); }
function updateNutrExtras(extras){
  const list = document.querySelector('.nutr-extra-list');
  if(!list) return;
  window._nutrExtrasLast = extras;
  const slots = nutrSlots(), cat = nutrCatalog();
  const sig = slots.join(',') + '|' + nutrCaffeineLimit();
  if(list.dataset.sig !== sig){
    list.innerHTML = slots.map((key, i) => {
      const c = cat[key];
      return '<div class="' + (i < 4 ? 'ui-inline-41' : 'ui-inline-52') + '" data-nutr-key="' + key + '">' +
        '<div class="ui-inline-42">' +
          '<span class="ui-inline-43"><span class="ui-inline-44">' + c.label + '</span>' +
            '<button aria-label="Что такое ' + c.label + '" class="nutr-info-btn" onclick="showNutrientInfo(\'' + key + '\')" type="button">i</button>' +
            '<button aria-label="Заменить показатель: ' + c.label + '" class="nutr-info-btn nutr-swap-btn" onclick="openNutrSlotPicker(' + i + ')" type="button">⇄</button>' +
            (key === 'caffeine' ? '<button aria-label="Добавить кофеин вручную" class="nutr-info-btn nutr-swap-btn" onclick="openCaffeineLogSheet()" type="button">＋</button>' : '') +
          '</span>' +
          '<span class="ui-inline-45"><b id="' + c.id + '" class="ui-inline-46">0</b> / ' + nutrFmt(c.goal) + ' ' + c.unit + '</span>' +
        '</div>' +
        '<div class="ui-inline-47"><div class="nutr-bar-fill" data-pct="0" style="height:100%;width:0%;background:' + c.color + ';border-radius:9999px;transition:width 1s cubic-bezier(0.16,1,0.3,1)"></div></div>' +
        (key === 'caffeine' ? '<div class="nutr-caff-warn" hidden style="margin-top:6px;font-size:12px;font-weight:600"></div>' : '') +
      '</div>';
    }).join('');
    list.dataset.sig = sig;
  }
  slots.forEach((key, i) => {
    const row = list.children[i]; if(!row) return;
    const c = cat[key], val = Number(extras[key]) || 0;
    const over = c.kind === 'limit' && val > c.goal;
    const pct = Math.min(100, c.goal > 0 ? val / c.goal * 100 : 0);
    const b = row.querySelector('b'), bar = row.querySelector('.nutr-bar-fill');
    if(b){ b.textContent = nutrFmt(Math.round(val)); b.style.color = over ? '#ef4444' : ''; }
    if(bar){
      bar.dataset.pct = pct.toFixed(1);
      bar.style.background = over ? '#dc2626' : c.color;
      if(window.nutrSlide === 1) requestAnimationFrame(() => { bar.style.width = pct.toFixed(1) + '%'; });
    }
    const warn = row.querySelector('.nutr-caff-warn');
    if(warn){
      if(val > c.goal){
        warn.hidden = false; warn.style.color = '#ef4444';
        warn.textContent = '⚠ Превышен дневной лимит кофеина (' + c.goal + ' мг)';
      } else if(val >= c.goal * 0.8){
        warn.hidden = false; warn.style.color = '#f59e0b';
        warn.textContent = 'Близко к лимиту кофеина: осталось ' + Math.max(0, Math.round(c.goal - val)) + ' мг';
      } else warn.hidden = true;
    }
  });
}
window.updateNutrExtras = updateNutrExtras;

/* ── Нижние окна: закрываются свайпом вниз, крестиком, тапом по затемнению и клавишей Esc ── */
function nutrSheetClose(prefix){
  const ov = document.getElementById(prefix + '-overlay'), sh = document.getElementById(prefix + '-sheet');
  if(ov) ov.classList.remove('show');
  if(sh){ sh.style.transition = ''; sh.classList.remove('show'); sh.style.transform = 'translateY(100%)'; }
  setTimeout(() => {
    const o = document.getElementById(prefix + '-overlay'), s2 = document.getElementById(prefix + '-sheet');
    if(o && !o.classList.contains('show')) o.remove();
    if(s2 && !s2.classList.contains('show')) s2.remove();
  }, 320);
}
function nutrSheetGestures(sh, closeFn){
  let startY = 0, curY = 0, active = false, moved = false;
  const skip = el => el && el.closest && el.closest('input,textarea,select');
  const begin = y => { startY = curY = y; active = true; moved = false; };
  const move = (y, ev) => {
    if(!active) return;
    curY = y;
    const d = curY - startY;
    if(d > 6 && sh.scrollTop <= 0){
      moved = true;
      sh.style.transition = 'none';
      sh.style.transform = 'translateY(' + d + 'px)';
      if(ev && ev.cancelable) ev.preventDefault();
    } else if(!moved && d < -6){ active = false; }
  };
  const end = () => {
    if(!active) return;
    active = false;
    if(!moved) return;
    sh.style.transition = 'transform .25s cubic-bezier(0.32,0.72,0,1)';
    if(curY - startY > 80) closeFn(); else sh.style.transform = 'translateY(0)';
  };
  sh.addEventListener('touchstart', e => { if(skip(e.target)) return; begin(e.touches[0].clientY); }, {passive:true});
  sh.addEventListener('touchmove',  e => move(e.touches[0].clientY, e), {passive:false});
  sh.addEventListener('touchend', end);
  sh.addEventListener('touchcancel', end);
  // мышь (компьютер): тянуть вниз за любое место окна, кроме полей ввода
  sh.addEventListener('mousedown', e => {
    if(e.button !== 0 || skip(e.target)) return;
    begin(e.clientY);
    const mm = ev => move(ev.clientY, ev);
    const mu = () => {
      document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu);
      const was = moved; end();
      if(was){ const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; sh.addEventListener('click', stop, {capture:true, once:true}); setTimeout(() => sh.removeEventListener('click', stop, true), 0); }
    };
    document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu);
  });
}
function nutrSheetOpen(prefix, html, closeFn){
  ['overlay', 'sheet'].forEach(k => { const el = document.getElementById(prefix + '-' + k); if(el) el.remove(); });
  const ov = document.createElement('div'); ov.id = prefix + '-overlay'; ov.className = 'sheet-overlay'; ov.onclick = closeFn;
  const sh = document.createElement('div'); sh.id = prefix + '-sheet'; sh.className = 'bottom-sheet';
  sh.style.maxHeight = '86vh'; sh.style.overflowY = 'auto'; sh.style.overscrollBehavior = 'contain';
  sh.style.paddingBottom = 'calc(env(safe-area-inset-bottom,0px) + 28px)';
  sh.style.maxWidth = '560px'; sh.style.margin = '0 auto';
  sh.innerHTML = '<button type="button" aria-label="Закрыть" style="position:absolute;top:10px;right:14px;width:32px;height:32px;border-radius:10px;border:1px solid var(--border);background:var(--card-inner);color:var(--text-light);font-size:15px;line-height:1;z-index:2">✕</button>' + html;
  sh.firstChild.onclick = closeFn;
  document.body.appendChild(ov); document.body.appendChild(sh);
  nutrSheetGestures(sh, closeFn);
  setTimeout(() => { sh.style.transform = 'translateY(0)'; ov.classList.add('show'); sh.classList.add('show'); }, 10);
  if(!window.__nutrSheetEsc){
    window.__nutrSheetEsc = true;
    document.addEventListener('keydown', e => {
      if(e.key !== 'Escape') return;
      [['caff-log', closeCaffeineLogSheet], ['nutr-slot', closeNutrSlotPicker]].forEach(p => {
        const s = document.getElementById(p[0] + '-sheet');
        if(s && s.classList.contains('show')) p[1]();
      });
    });
  }
  return sh;
}
function closeNutrSlotPicker(){ nutrSheetClose('nutr-slot'); }
function chooseNutrSlot(i, key){
  const slots = nutrSlots().slice(), cat = nutrCatalog();
  if(!cat[key] || i < 0 || i > 4) return;
  const j = slots.indexOf(key);
  if(j >= 0 && j !== i) slots[j] = slots[i];
  slots[i] = key;
  localStorage.setItem('fs-nutr-slots', JSON.stringify(slots));
  closeNutrSlotPicker();
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
  toast('Показатель заменён: ' + cat[key].label);
}
function resetNutrSlots(){
  localStorage.removeItem('fs-nutr-slots');
  closeNutrSlotPicker();
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
  toast('Показатели возвращены по умолчанию');
}
function setCaffeineLimit(v){
  localStorage.setItem('fs-caffeine-limit', String(v));
  document.querySelectorAll('#nutr-slot-sheet [data-caff-limit]').forEach(btn => {
    const on = Number(btn.dataset.caffLimit) === v;
    btn.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
    btn.style.color = on ? 'var(--accent)' : 'var(--text)';
  });
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
}
function openNutrSlotPicker(i){
  const slots = nutrSlots(), cat = nutrCatalog(), cur = slots[i], extras = window._nutrExtrasLast || {};
  const limit = nutrCaffeineLimit();
  const sh = nutrSheetOpen('nutr-slot',
    '<div class="sheet-handle"></div><div class="sheet-title">Показатель в строке ' + (i + 1) + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px" id="nutr-slot-list"></div>' +
    '<div style="margin-top:12px;font-size:12px;color:var(--text-light)">Дневной лимит кофеина</div>' +
    '<div style="display:flex;gap:8px;margin-top:6px">' + [200, 300, 400].map(v =>
      '<button type="button" data-caff-limit="' + v + '" onclick="setCaffeineLimit(' + v + ')" style="flex:1;padding:9px;border-radius:12px;background:var(--card-inner);font-weight:600;border:1px solid ' + (v === limit ? 'var(--accent)' : 'var(--border)') + ';color:' + (v === limit ? 'var(--accent)' : 'var(--text)') + '">' + v + ' мг</button>').join('') + '</div>' +
    '<div style="margin-top:6px;font-size:11px;color:var(--text-light)">400 — здоровые взрослые, 200 — беременность и кормление (FDA, EFSA)</div>' +
    '<div style="display:flex;gap:8px;margin-top:12px">' +
      '<button type="button" onclick="resetNutrSlots()" style="flex:1;padding:11px;border-radius:12px;background:transparent;border:1px solid var(--border);color:var(--text-light)">По умолчанию</button>' +
      '<button type="button" onclick="closeNutrSlotPicker()" style="flex:1;padding:11px;border-radius:12px;background:var(--card-inner);border:1px solid var(--border);color:var(--text);font-weight:600">Закрыть</button>' +
    '</div>',
    closeNutrSlotPicker);
  const listEl = sh.querySelector('#nutr-slot-list');
  Object.keys(cat).forEach(key => {
    const c = cat[key], at = slots.indexOf(key);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'meal-pick-sheet-btn';
    btn.style.justifyContent = 'space-between'; btn.style.padding = '11px 14px';
    if(key === cur) btn.style.borderColor = 'var(--accent)';
    const note = key === cur ? '✓ сейчас' : (at >= 0 ? 'в строке ' + (at + 1) + ' — поменяются' : '');
    const val = (Number(extras[key]) || 0);
    btn.innerHTML = '<span style="font-size:.95rem">' + c.label + '</span><span style="font-size:.75rem;color:var(--text-light);font-weight:500">' +
      (note ? note + ' · ' : '') + nutrFmt(Math.round(val)) + ' / ' + nutrFmt(c.goal) + ' ' + c.unit + '</span>';
    btn.onclick = () => chooseNutrSlot(i, key);
    listEl.appendChild(btn);
  });
}

/* ── Кофеин вручную (предтренировочный комплекс, таблетки, капсулы) ── */
function closeCaffeineLogSheet(){ nutrSheetClose('caff-log'); }
function addManualCaffeine(mg, label){
  mg = Math.round(Number(mg) || 0);
  if(mg < 1 || mg > 1000){ toast('Укажите кофеин от 1 до 1000 мг'); return; }
  const log = nutrCaffeineLog();
  log.push({id: Date.now() + '_' + Math.random().toString(36).slice(2), date: nutrViewDate(), mg: mg, label: String(label || 'Кофеин').slice(0, 40)});
  localStorage.setItem('fs-caffeine-log', JSON.stringify(log));
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
  toast(mg > 200 ? '+' + mg + ' мг. Разовая доза выше 200 мг — осторожно' : '+' + mg + ' мг кофеина');
  openCaffeineLogSheet();
}
function removeManualCaffeine(id){
  localStorage.setItem('fs-caffeine-log', JSON.stringify(nutrCaffeineLog().filter(x => x.id !== id)));
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
  openCaffeineLogSheet();
}
function submitManualCaffeine(){
  const mg = document.getElementById('caff-log-mg'), lb = document.getElementById('caff-log-label');
  addManualCaffeine(mg ? mg.value : 0, lb ? lb.value.trim() : '');
}
function openCaffeineLogSheet(){
  const day = nutrViewDate(), items = nutrCaffeineLog().filter(x => x.date === day);
  const total = items.reduce((s, x) => s + (+x.mg || 0), 0);
  const esc = v => String(v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const chip = 'flex:1;padding:10px 0;border-radius:12px;background:var(--card-inner);border:1px solid var(--border);color:var(--text);font-weight:600';
  nutrSheetOpen('caff-log',
    '<div class="sheet-handle"></div><div class="sheet-title">Кофеин вручную</div>' +
    '<div style="font-size:12px;color:var(--text-light);margin-bottom:8px">Предтренировочный комплекс, таблетки, капсулы, гели — смотрите мг на упаковке. Продукты и напитки из базы считаются автоматически.</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:8px">' + [100, 150, 200, 300].map(v =>
      '<button type="button" style="' + chip + '" onclick="document.getElementById(\'caff-log-mg\').value=' + v + '">' + v + '</button>').join('') + '</div>' +
    '<div style="display:flex;gap:8px"><input id="caff-log-mg" type="number" inputmode="numeric" min="1" max="1000" placeholder="мг" style="width:90px;padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text)">' +
    '<input id="caff-log-label" type="text" maxlength="40" placeholder="Например: предтреник" style="flex:1;min-width:0;padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text)"></div>' +
    '<button type="button" class="sheet-add-btn" style="margin-top:10px;width:100%" onclick="submitManualCaffeine()">Добавить</button>' +
    '<div style="margin-top:14px;font-size:12px;color:var(--text-light)">Добавлено за ' + esc(day) + (items.length ? ': ' + total + ' мг' : '') + '</div>' +
    (items.length ? items.map(x =>
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)"><span>' + esc(x.label) + ' · <b>' + (+x.mg || 0) + ' мг</b></span>' +
      '<button type="button" aria-label="Удалить" onclick="removeManualCaffeine(\'' + esc(x.id) + '\')" style="background:none;border:none;color:var(--text-light);font-size:16px;padding:4px 8px">✕</button></div>').join('')
      : '<div style="padding:8px 0;font-size:13px;color:var(--text-light)">Пока ничего нет</div>') +
    '<button type="button" onclick="closeCaffeineLogSheet()" style="margin-top:12px;width:100%;padding:11px;border-radius:12px;background:var(--card-inner);border:1px solid var(--border);color:var(--text);font-weight:600">Закрыть</button>',
    closeCaffeineLogSheet);
}
Object.assign(window, {openNutrSlotPicker, closeNutrSlotPicker, chooseNutrSlot, resetNutrSlots, setCaffeineLimit,
  nutrEntryExtras, nutrEntryCaffeine, nutrManualCaffeine, openCaffeineLogSheet, closeCaffeineLogSheet, addManualCaffeine, removeManualCaffeine, submitManualCaffeine});


// === ЕДИНЫЙ ДИАЛОГ УДАЛЕНИЯ ===
function confirmDanger({ title = 'Удалить?', message = 'Действие необратимо.', confirmText = 'Удалить', onConfirm, compact = false, hideIcon = false }) {
  document.getElementById('danger-confirm-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'danger-confirm-overlay';
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-dialog" role="dialog" aria-modal="true">
      ${compact || hideIcon ? '' : '<div class="confirm-icon">!</div>'}
      <h2${compact || !message ? ' style="margin-bottom:20px"' : ''}>${title}</h2>
      ${compact || !message ? '' : '<p>' + message + '</p>'}
      <div class="confirm-actions">
        <button class="confirm-btn-cancel" type="button">Отмена</button>
        <button class="confirm-btn-danger" type="button">${confirmText}</button>
      </div>
    </div>
  `;
  const close = () => overlay.remove();
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.querySelector('.confirm-btn-cancel').onclick = close;
  overlay.querySelector('.confirm-btn-danger').onclick = () => { close(); onConfirm?.(); };
  document.body.appendChild(overlay);
}
window.confirmDanger = confirmDanger;


// FITSIM MEAL SLIDER — RELIABLE FIX
(function () {
  'use strict';

  var mealIndex = 0;
  var initialized = false;

  function getTrack() { return document.getElementById('meal-slides'); }
  function getOuter() { return document.querySelector('.meal-slides-outer'); }
  function getDots() { return document.querySelectorAll('#page-nutrition .meal-dots-in-card .meal-dot'); }

  function syncMealSliderHeight() {
    var outer=getOuter(),track=getTrack();
    if(!outer||!track)return;
    var mealsSlide=track.children[0],analyticsSlide=track.children[1];
    var mealsCard=mealsSlide&&mealsSlide.querySelector('.card');
    if(!mealsCard)return;
    var rect=mealsCard.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return;
    // The meals card is the only source of truth; never resize it to match analytics.
    var cardHeight=rect.height+'px';
    if(outer.style.getPropertyValue('--meal-reference-height')!==cardHeight){
      outer.style.setProperty('--meal-reference-height',cardHeight);
    }
    var slide=track.children[mealIndex];
    if(!slide)return;
    var height=Math.ceil(slide.getBoundingClientRect().height);
    if(height>0&&outer.style.height!==height+'px')outer.style.height=height+'px';
  }
  var mealHeightFrame=0;
  function scheduleMealSliderHeight(){
    if(mealHeightFrame)return;
    mealHeightFrame=requestAnimationFrame(function(){mealHeightFrame=0;syncMealSliderHeight();});
  }

  function applyTransform(animate) {
    var track = getTrack();
    if (!track) return;
    track.style.transition = animate === false
      ? 'none'
      : 'transform 0.42s cubic-bezier(0.16, 1, 0.3, 1)';
    track.style.transform = 'translate3d(' + (-50 * mealIndex) + '%, 0, 0)';
  }

  function updateDots() {
    var dots = getDots();
    for (var i = 0; i < dots.length; i++) {
      var isActive = (i % 2) === mealIndex;
      dots[i].classList.toggle('meal-dot-active', isActive);
      dots[i].setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  }

  window.mealGoTo = function (index, animate) {
    index = Number(index);
    if (isNaN(index)) index = 0;
    mealIndex = Math.max(0, Math.min(1, index));
    window.mealSlide = mealIndex;
    window._mealSlide = mealIndex;
    applyTransform(animate !== false);
    updateDots();
    syncMealSliderHeight();
    scheduleMealSliderHeight();
    if (mealIndex === 1 && typeof window.renderMealAnalytics === 'function') {
      setTimeout(function () {
        try { window.renderMealAnalytics(); } catch (error) { console.warn('renderMealAnalytics:', error); }
      }, 50);
    }
  };

  function onDotClick(event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var dot = target.closest('#page-nutrition .meal-dots-in-card .meal-dot');
    if (!dot) return;
    var dots = Array.prototype.slice.call(getDots());
    var index = dots.indexOf(dot);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    window.mealGoTo(index % 2, true);
  }

  function initSwipe() {
    var outer = getOuter();
    if (!outer || outer._fitsimMealSwipeReady) return;
    outer._fitsimMealSwipeReady = true;

    var startX = 0, startY = 0, lastX = 0;
    var dragging = false, horizontal = false, startIndex = 0;

    outer.addEventListener('touchstart', function (event) {
      if (event.touches.length !== 1) return;
      startX = lastX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      dragging = true;
      horizontal = false;
      startIndex = mealIndex;
    }, { passive: true });

    outer.addEventListener('touchmove', function (event) {
      if (!dragging || event.touches.length !== 1) return;
      lastX = event.touches[0].clientX;
      var dx = lastX - startX;
      var dy = event.touches[0].clientY - startY;
      if (!horizontal) {
        if (Math.abs(dx) < 10) return;
        horizontal = Math.abs(dx) > Math.abs(dy);
      }
      if (!horizontal) return;
      if (event.cancelable) event.preventDefault();

      var track = getTrack();
      if (!track) return;
      var width = outer.getBoundingClientRect().width || window.innerWidth;
      var edge = (startIndex === 0 && dx > 0) || (startIndex === 1 && dx < 0);
      var resistance = edge ? 0.3 : 1;
      var percent = startIndex * 50 - (dx / width) * 50 * resistance;
      percent = Math.max(0, Math.min(50, percent));
      track.style.transition = 'none';
      track.style.transform = 'translate3d(-' + percent + '%, 0, 0)';
    }, { passive: false });

    function finishSwipe() {
      if (!dragging) return;
      dragging = false;
      var dx = lastX - startX;
      if (horizontal && Math.abs(dx) >= 40) {
        window.mealGoTo(dx < 0 ? startIndex + 1 : startIndex - 1, true);
      } else {
        window.mealGoTo(startIndex, true);
      }
    }

    outer.addEventListener('touchend', finishSwipe, { passive: true });
    outer.addEventListener('touchcancel', finishSwipe, { passive: true });
  }

  function init() {
    if (initialized) return true;
    if (!getTrack() || !getOuter()) return false;
    initialized = true;
    mealIndex = Math.max(0, Math.min(1, Number(window._mealSlide || window.mealSlide || 0)));
    initSwipe();
    if(typeof ResizeObserver==='function'){
      var observer=new ResizeObserver(scheduleMealSliderHeight);
      Array.prototype.forEach.call(getTrack().children,function(slide){observer.observe(slide);});
    }else{
      new MutationObserver(scheduleMealSliderHeight).observe(getTrack(),{childList:true,subtree:true,attributes:true});
    }
    window.addEventListener('resize',scheduleMealSliderHeight);
    document.addEventListener('click',scheduleMealSliderHeight);
    document.addEventListener('click', onDotClick, true);
    window.mealGoTo(mealIndex, false);
    window.addEventListener('pageshow', function () { window.mealGoTo(mealIndex, false); });
    return true;
  }

  function tryInit() {
    if (init()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (init() || tries > 20) clearInterval(timer);
    }, 100);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryInit, { once: true });
  else tryInit();
  window.addEventListener('load', tryInit);
// ===== RECIPE FUNCTIONS =====

// Открытие карточки рецепта
window.openRecipeSheet = function(recipeId) {
  var recipe = RECIPES.find(r => r.id === recipeId);
  if (!recipe) return;

  var ov = document.getElementById('recipe-sheet-overlay');
  var sh = document.getElementById('recipe-sheet');
  if (ov && sh) { ov.classList.add('show'); sh.classList.add('show'); return; }

  ov = document.createElement('div');
  ov.id = 'recipe-sheet-overlay';
  ov.className = 'sheet-overlay';
  ov.onclick = window.closeRecipeSheet;
  document.body.appendChild(ov);

  sh = document.createElement('div');
  sh.id = 'recipe-sheet';
  sh.className = 'bottom-sheet';
  sh.style.maxHeight = '85vh';
  sh.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-title">${recipe.emoji} ${recipe.name}</div>
    <div style="padding:0 16px 20px;overflow-y:auto;max-height:65vh;">
      <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
        <span style="background:var(--input-bg);padding:6px 12px;border-radius:10px;font-size:12px;font-weight:700;">⏱️ ${recipe.time}</span>
        <span style="background:var(--accent);color:#fff;padding:6px 12px;border-radius:10px;font-size:12px;font-weight:700;">${recipe.kcal} ккал</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:20px;">
        <div style="background:rgba(236,72,153,0.12);padding:12px;border-radius:12px;text-align:center;">
          <div style="font-size:18px;font-weight:800;color:#ec4899;">${recipe.protein}г</div>
          <div style="font-size:11px;color:var(--text-light);font-weight:600;">Белки</div>
        </div>
        <div style="background:rgba(34,197,94,0.12);padding:12px;border-radius:12px;text-align:center;">
          <div style="font-size:18px;font-weight:800;color:#22c55e;">${recipe.carbs}г</div>
          <div style="font-size:11px;color:var(--text-light);font-weight:600;">Углеводы</div>
        </div>
        <div style="background:rgba(245,158,11,0.12);padding:12px;border-radius:12px;text-align:center;">
          <div style="font-size:18px;font-weight:800;color:#f59e0b;">${recipe.fat}г</div>
          <div style="font-size:11px;color:var(--text-light);font-weight:600;">Жиры</div>
        </div>
      </div>
      ${(recipe.ingredients||[]).length > 0 ? `
      <div style="font-weight:700;margin-bottom:10px;">Ингредиенты:</div>
      ${(recipe.ingredients||[]).map(ing => `
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
          <span>${ing.name}</span>
          <span style="color:var(--text-light);font-weight:600;">${ing.grams}г</span>
        </div>
      `).join('')}
      ` : ''}
      <div style="margin-top:16px;">
        <div style="font-weight:700;margin-bottom:8px;">Добавить в:</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button onclick="window.addRecipeToMeal('${recipe.id}','breakfast')" style="padding:12px;background:rgba(251,146,60,0.15);color:#fb923c;border:1px solid rgba(251,146,60,0.3);border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">🍳 Завтрак</button>
          <button onclick="window.addRecipeToMeal('${recipe.id}','lunch')" style="padding:12px;background:rgba(34,197,94,0.15);color:#22c55e;border:1px solid rgba(34,197,94,0.3);border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">🍲 Обед</button>
          <button onclick="window.addRecipeToMeal('${recipe.id}','dinner')" style="padding:12px;background:rgba(99,102,241,0.15);color:#818cf8;border:1px solid rgba(99,102,241,0.3);border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">🍽️ Ужин</button>
          <button onclick="window.addRecipeToMeal('${recipe.id}','snack')" style="padding:12px;background:rgba(236,72,153,0.15);color:#ec4899;border:1px solid rgba(236,72,153,0.3);border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">🍎 Перекус</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(sh);

  var sy=0, cy=0, drag=false;
  sh.addEventListener('touchstart', function(e){ if(e.target.tagName==='BUTTON') return; sy=e.touches[0].clientY; cy=sy; drag=true; sh.style.transition='none'; },{passive:true});
  sh.addEventListener('touchmove', function(e){ if(!drag) return; e.preventDefault(); cy=e.touches[0].clientY; var dy=Math.max(0,cy-sy); sh.style.transform='translateY('+dy+'px)'; },{passive:false});
  sh.addEventListener('touchend', function(){ if(!drag) return; drag=false; var dy=cy-sy; sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; if(dy>80){window.closeRecipeSheet();}else{sh.style.transform='translateY(0)';} });

  setTimeout(() => { sh.classList.add('show'); ov.classList.add('show'); sh.style.transform='translateY(0)'; }, 10);
};

// Закрытие карточки рецепта
window.closeRecipeSheet = function() {
  var ov = document.getElementById('recipe-sheet-overlay');
  var sh = document.getElementById('recipe-sheet');
  if (ov) ov.classList.remove('show');
  if (sh) { sh.classList.remove('show'); sh.style.transform = 'translateY(100%)'; }
  setTimeout(() => { if (ov) ov.remove(); if (sh) sh.remove(); }, 300);
};

// Добавление рецепта в выбранный приём пищи
window.addRecipeToMeal = function(recipeId, mealType) {
  var recipe = RECIPES.find(r => r.id === recipeId);
  if (!recipe) return;

  window.closeRecipeSheet();

  var item100 = { name: recipe.name, kcal100: recipe.kcal, p100: recipe.protein, c100: recipe.carbs, f100: recipe.fat };
  window.currentMealType = mealType;
  window.openGramsSheet(item100, null);

  toast('Выбрано: ' + (mealType==='breakfast'?'Завтрак':mealType==='lunch'?'Обед':mealType==='dinner'?'Ужин':'Перекус'));
};

// Открытие формы добавления нового рецепта
window.openAddRecipeSheet = function() {
  var ov = document.getElementById('add-recipe-overlay');
  var sh = document.getElementById('add-recipe-sheet');
  if (ov && sh) { ov.classList.add('show'); sh.classList.add('show'); return; }

  ov = document.createElement('div');
  ov.id = 'add-recipe-overlay';
  ov.className = 'sheet-overlay';
  ov.onclick = window.closeAddRecipeSheet;
  document.body.appendChild(ov);

  sh = document.createElement('div');
  sh.id = 'add-recipe-sheet';
  sh.className = 'bottom-sheet';
  sh.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-title">Добавить рецепт</div>
    <div style="padding:16px 20px 24px;overflow-y:auto;max-height:70vh;">
      <div class="sheet-field">
        <label>Название</label>
        <input type="text" id="new-recipe-name" placeholder="Например: Овсянка с бананом" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
        <div class="sheet-field">
          <label>Ккал</label>
          <input type="number" id="new-recipe-kcal" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
        </div>
        <div class="sheet-field">
          <label>Время (мин)</label>
          <input type="number" id="new-recipe-time" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px;">
        <div class="sheet-field">
          <label>Белки (г)</label>
          <input type="number" id="new-recipe-protein" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
        </div>
        <div class="sheet-field">
          <label>Жиры (г)</label>
          <input type="number" id="new-recipe-fat" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
        </div>
        <div class="sheet-field">
          <label>Углеводы (г)</label>
          <input type="number" id="new-recipe-carbs" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" />
        </div>
      </div>
      <button onclick="window.saveNewRecipe()" style="width:100%;padding:14px;background:var(--accent);color:#fff;border:none;border-radius:14px;font-size:15px;font-weight:700;cursor:pointer;">Сохранить рецепт</button>
    </div>
  `;
  document.body.appendChild(sh);

  var sy=0, cy=0, drag=false;
  sh.addEventListener('touchstart', function(e){ if(e.target.tagName==='BUTTON') return; sy=e.touches[0].clientY; cy=sy; drag=true; sh.style.transition='none'; },{passive:true});
  sh.addEventListener('touchmove', function(e){ if(!drag) return; e.preventDefault(); cy=e.touches[0].clientY; var dy=Math.max(0,cy-sy); sh.style.transform='translateY('+dy+'px)'; },{passive:false});
  sh.addEventListener('touchend', function(){ if(!drag) return; drag=false; var dy=cy-sy; sh.style.transition='transform 0.25s cubic-bezier(0.32,0.72,0,1)'; if(dy>80){window.closeAddRecipeSheet();}else{sh.style.transform='translateY(0)';} });

  setTimeout(() => { sh.classList.add('show'); ov.classList.add('show'); sh.style.transform='translateY(0)'; }, 10);
};

// Закрытие формы добавления рецепта
window.closeAddRecipeSheet = function() {
  var ov = document.getElementById('add-recipe-overlay');
  var sh = document.getElementById('add-recipe-sheet');
  if (ov) ov.classList.remove('show');
  if (sh) { sh.classList.remove('show'); sh.style.transform = 'translateY(100%)'; }
  setTimeout(() => { if (ov) ov.remove(); if (sh) sh.remove(); }, 300);
};

// Сохранение нового рецепта
window.saveNewRecipe = function() {
  var name = document.getElementById('new-recipe-name')?.value.trim();
  var kcal = parseFloat(document.getElementById('new-recipe-kcal')?.value) || 0;
  var time = document.getElementById('new-recipe-time')?.value.trim() || '0 мин';
  var protein = parseFloat(document.getElementById('new-recipe-protein')?.value) || 0;
  var fat = parseFloat(document.getElementById('new-recipe-fat')?.value) || 0;
  var carbs = parseFloat(document.getElementById('new-recipe-carbs')?.value) || 0;

  if (!name) { toast('Введите название рецепта'); return; }

  var newRecipe = {
    id: 'r' + Date.now(),
    name: name,
    emoji: '🍽️',
    time: time,
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    fat: Math.round(fat),
    carbs: Math.round(carbs),
    tags: ['Пользовательский'],
    ingredients: []
  };

  RECIPES.push(newRecipe);
  localStorage.setItem('fs-recipes', JSON.stringify(RECIPES));

  window.closeAddRecipeSheet();
  window.openRecipesPanel();
  toast('Рецепт сохранён: ' + name);
};

// Загрузка рецептов из localStorage
var savedRecipes = localStorage.getItem('fs-recipes');
if (savedRecipes) {
  try {
    var userRecipes = JSON.parse(savedRecipes);
    var existingIds = RECIPES.map(r => r.id);
    userRecipes.forEach(function(r) { if (!existingIds.includes(r.id)) RECIPES.push(r); });
  } catch(e) { console.warn('Failed to load saved recipes:', e); }
}

// Переключение периода аналитики питания (День/Неделя/Месяц)
window.setMealAnalyticsPeriod = function(period, btn) {
  window.mealAnalyticsPeriod = period;

  // Переключаем класс active на кнопках
  document.querySelectorAll('.meal-period-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btn) btn.classList.add('active');

  // Обновляем label
  var label = document.getElementById('meal-period-label');
  if (label) {
    var names = { day: 'День', week: 'Неделя', month: 'Месяц' };
    label.textContent = names[period] || period;
  }

  // Перерисовываем аналитику
  if (typeof window.renderMealAnalytics === 'function') {
    window.renderMealAnalytics();
  }
};



// ===== SWIPE DOWN TO CLOSE =====
function attachSwipeDown(sheetEl, opts) {
  if (!sheetEl || sheetEl.id==='body-sheet' || sheetEl._fitsimSwipeAttached) return;
  sheetEl._fitsimSwipeAttached = true;
  opts = opts || {};
  var scrollSel = opts.scrollSelector || null;
  var closeFn = opts.closeFn || function() {
    if (typeof closeAllSheets === 'function') closeAllSheets();
  };
  var THRESHOLD = 80;
  var sy = 0, cy = 0;
  var dragging = false, decided = false, allow = false, startScroll = 0;

  function getScroll() {
    if (scrollSel) {
      var el = sheetEl.querySelector(scrollSel);
      if (el) return el.scrollTop;
    }
    return sheetEl.scrollTop || 0;
  }
  function resetTransform() {
    sheetEl.style.transition = '';
    sheetEl.style.transform  = '';
  }

  sheetEl.addEventListener('touchstart', function(e) {
    var tag = (e.target.tagName || '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' ||
        tag === 'SELECT' || tag === 'LABEL') return;
    sy = cy = e.touches[0].clientY;
    startScroll = getScroll();
    dragging = true;
    decided = false;
    allow = false;
    sheetEl.style.transition = 'none';
  }, { passive: true });

  sheetEl.addEventListener('touchmove', function(e) {
    if (!dragging) return;
    cy = e.touches[0].clientY;
    var dy = cy - sy;

    if (!decided) {
      if (Math.abs(dy) < 6) return;
      decided = true;
      // Свайп вниз закрывает шторку только если её содержимое не прокручено
      allow = (dy > 0 && startScroll <= 0);
    }
    if (!allow) {
      // Пользователь скроллит вверх — отдаём жест браузеру
      if (dy < 0) { dragging = false; resetTransform(); }
      return;
    }
    if (e.cancelable) e.preventDefault();
    sheetEl.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
  }, { passive: false });

  function finish() {
    if (!dragging) return;
    dragging = false;
    if (!allow) { resetTransform(); return; }
    var dy = cy - sy;
    sheetEl.style.transition = 'transform 0.25s cubic-bezier(0.32,0.72,0,1)';
    if (dy > THRESHOLD) {
      sheetEl.style.transform = 'translateY(100%)';
      setTimeout(function() {
        if (closeFn) closeFn();
        resetTransform();
      }, 240);
    } else {
      sheetEl.style.transform = 'translateY(0)';
      setTimeout(resetTransform, 260);
    }
  }
  sheetEl.addEventListener('touchend', finish);
  sheetEl.addEventListener('touchcancel', function() {
    dragging = false;
    resetTransform();
  });
}
window.attachSwipeDown = attachSwipeDown;

// Measurements use a standalone page, never a swipe-dismiss sheet.

// Calendar note sheet — создаётся динамически.
// Навешиваем свайп через обёртку над openCalendarNoteSheet().
(function() {
  function bindNoteSheet() {
    var sh = document.getElementById('calendar-note-sheet');
    if (sh && !sh._fitsimSwipeAttached) {
      attachSwipeDown(sh, {
        closeFn: function() {
          if (typeof window.closeCalendarNoteSheet === 'function') {
            window.closeCalendarNoteSheet();
          }
        }
      });
    }
  }
  if (typeof window.openCalendarNoteSheet === 'function') {
    var _orig = window.openCalendarNoteSheet;
    window.openCalendarNoteSheet = function(d) {
      _orig(d);
      setTimeout(bindNoteSheet, 0);   // ждём, пока шторка появится в DOM
    };
  }
})();


}());


// CLICKABLE ENCYCLOPEDIA HEADER BACK TO HOME
(function () {
  function bindEncyclopediaHomeBack() {
    var page = document.getElementById('page-encyclopedia');
    if (!page || page.dataset.homeBackBound === '1') return;
    var header = page.querySelector('.card-header');
    if (!header) return;
    var text = header.textContent.replace(/\s+/g, ' ').trim();
    if (text !== 'Справочник') return;
    page.dataset.homeBackBound = '1';
    header.classList.add('encyclopedia-home-back');
    header.setAttribute('role', 'button');
    header.setAttribute('tabindex', '0');
    header.setAttribute('aria-label', 'Вернуться на главный экран');
    header.addEventListener('click', function (event) {
      if (event.target.closest('button, input, a')) return;
      goTo('home', 'FitSim');
    });
    header.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        goTo('home', 'FitSim');
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindEncyclopediaHomeBack, { once: true });
  else bindEncyclopediaHomeBack();
  window.addEventListener('load', bindEncyclopediaHomeBack);
}());

/* FITSIM: пользовательские рецепты — смайлик и ингредиенты с граммовкой */
(function() {
  window.openAddRecipeSheet = function() {
    var ov = document.getElementById('add-recipe-overlay');
    var sh = document.getElementById('add-recipe-sheet');
    if (ov && sh) { ov.classList.add('show'); sh.classList.add('show'); return; }
    ov = document.createElement('div');
    ov.id = 'add-recipe-overlay'; ov.className = 'sheet-overlay';
    ov.onclick = window.closeAddRecipeSheet;
    document.body.appendChild(ov);
    sh = document.createElement('div');
    sh.id = 'add-recipe-sheet'; sh.className = 'bottom-sheet'; sh.style.maxHeight = 'calc(100dvh - 20px)';
    sh.innerHTML = `
      <div class="sheet-handle"></div>
      <div class="sheet-title">Добавить рецепт</div>
      <div style="padding:0 20px 24px;overflow-y:auto;max-height:76vh;">
        <div style="display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:10px;align-items:start;">
          <div class="sheet-field" style="min-width:0;">
            <label>Название</label>
            <input type="text" id="new-recipe-name" placeholder="Например: Овсянка с бананом" style="box-sizing:border-box;width:100%;height:50px;padding:10px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;line-height:1.2;outline:none;" />
          </div>
          <div class="sheet-field" style="min-width:0;">
            <label>Смайлик</label>
            <input type="text" id="new-recipe-emoji" value="🍽️" maxlength="8" aria-label="Смайлик рецепта" style="box-sizing:border-box;width:100%;height:50px;padding:8px 4px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:18px;line-height:1;text-align:center;outline:none;" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div class="sheet-field"><label>Ккал</label><input type="number" inputmode="decimal" min="0" id="new-recipe-kcal" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" /></div>
          <div class="sheet-field"><label>Время (мин)</label><input type="number" inputmode="numeric" min="0" id="new-recipe-time" placeholder="" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" /></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:18px;">
          <div class="sheet-field"><label>Белки (г)</label><input type="number" inputmode="decimal" min="0" id="new-recipe-protein" placeholder="" style="width:100%;padding:12px 10px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" /></div>
          <div class="sheet-field"><label>Жиры (г)</label><input type="number" inputmode="decimal" min="0" id="new-recipe-fat" placeholder="" style="width:100%;padding:12px 10px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" /></div>
          <div class="sheet-field"><label>Углеводы (г)</label><input type="number" inputmode="decimal" min="0" id="new-recipe-carbs" placeholder="" style="width:100%;padding:12px 10px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:15px;outline:none;" /></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 10px;"><div style="font-size:15px;font-weight:800;color:var(--text);">Ингредиенты</div><button type="button" onclick="window.addRecipeIngredientRow()" style="padding:8px 11px;background:var(--input-bg);color:var(--accent);border:1px solid var(--border);border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">＋ Добавить</button></div>
        <div id="new-recipe-ingredients" style="display:flex;flex-direction:column;gap:8px;margin-bottom:18px;"></div>
        <button onclick="window.saveNewRecipe()" style="width:100%;padding:14px;background:var(--accent);color:#fff;border:none;border-radius:14px;font-size:15px;font-weight:700;cursor:pointer;">Сохранить рецепт</button>
      </div>`;
    document.body.appendChild(sh);
    window.addRecipeIngredientRow();
    var sy=0, cy=0, drag=false;
    sh.addEventListener('touchstart', function(e){ if(['BUTTON','INPUT'].includes(e.target.tagName)) return; sy=e.touches[0].clientY; cy=sy; drag=true; sh.style.transition='none'; }, {passive:true});
    sh.addEventListener('touchmove', function(e){ if(!drag)return; e.preventDefault(); cy=e.touches[0].clientY; sh.style.transform='translateY('+Math.max(0,cy-sy)+'px)'; }, {passive:false});
    sh.addEventListener('touchend', function(){ if(!drag)return; drag=false; sh.style.transition='transform .25s cubic-bezier(.32,.72,0,1)'; if(cy-sy>80) window.closeAddRecipeSheet(); else sh.style.transform='translateY(0)'; });
    setTimeout(function(){ sh.classList.add('show'); ov.classList.add('show'); sh.style.transform='translateY(0)'; }, 10);
  };

  window.addRecipeIngredientRow = function(name, grams) {
    var list=document.getElementById('new-recipe-ingredients'); if(!list)return;
    var row=document.createElement('div');
    row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) 92px 36px;gap:8px;align-items:center;';
    row.innerHTML=`<div class="new-recipe-ingredient-field"><input class="new-recipe-ingredient-name" type="text" value="" autocomplete="off" style="box-sizing:border-box;width:100%;height:44px;padding:10px 12px;border-radius:11px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:14px;outline:none"></div><div class="new-recipe-ingredient-field"><input class="new-recipe-ingredient-grams" type="number" value="" min="0" autocomplete="off" style="box-sizing:border-box;width:100%;height:44px;padding:10px 8px;border-radius:11px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:14px;text-align:center;outline:none"><\/div><button type="button" aria-label="Удалить ингредиент" style="width:38px;height:38px;min-width:38px;min-height:38px;padding:0;border:1px solid var(--border);border-radius:9px;background:var(--input-bg);color:#ef4444;font-size:17px;line-height:1;cursor:pointer;pointer-events:auto">×</button>`; list.appendChild(row);
  const removeBtn = row.querySelector('button[aria-label="Удалить ингредиент"]');
  if (removeBtn) removeBtn.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); row.remove(); });
  };

  window.closeAddRecipeSheet = function(){ var ov=document.getElementById('add-recipe-overlay'),sh=document.getElementById('add-recipe-sheet'); if(ov)ov.classList.remove('show'); if(sh){sh.classList.remove('show');sh.style.transform='translateY(100%)';} setTimeout(function(){if(ov)ov.remove();if(sh)sh.remove();},300); };
  window.saveNewRecipe = function(){
    var name=document.getElementById('new-recipe-name')?.value.trim(), emoji=document.getElementById('new-recipe-emoji')?.value.trim()||'🍽️';
    if(!name){toast('Введите название рецепта');return;}
    var ingredients=[], rows=document.querySelectorAll('#new-recipe-ingredients > div');
    for(var i=0;i<rows.length;i++){var n=rows[i].querySelector('.new-recipe-ingredient-name').value.trim(), raw=rows[i].querySelector('.new-recipe-ingredient-grams').value;if(!n&&!raw)continue;var g=parseFloat(raw);if(!n){toast('Введите название ингредиента');return;}if(!Number.isFinite(g)||g<=0){toast('Укажите граммовку для: '+n);return;}ingredients.push({name:n,grams:Math.round(g*10)/10});}
    var mins=parseFloat(document.getElementById('new-recipe-time')?.value)||0;
    var recipe={id:'r'+Date.now(),name:name,emoji:emoji,time:mins>0?Math.round(mins)+' мин':'0 мин',kcal:Math.round(parseFloat(document.getElementById('new-recipe-kcal')?.value)||0),protein:Math.round(parseFloat(document.getElementById('new-recipe-protein')?.value)||0),fat:Math.round(parseFloat(document.getElementById('new-recipe-fat')?.value)||0),carbs:Math.round(parseFloat(document.getElementById('new-recipe-carbs')?.value)||0),tags:['Пользовательский'],ingredients:ingredients};
    RECIPES.push(recipe);localStorage.setItem('fs-recipes',JSON.stringify(RECIPES));window.closeAddRecipeSheet();window.openRecipesPanel();toast('Рецепт сохранён: '+name);
  };
})();

/* FITSIM — редактирование рецептов и возврат из формы изменения */
(function(){
  var deletedKey='fs-deleted-recipe-ids', overridesKey='fs-recipe-overrides', editMode=false;
  function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'')||fallback;}catch(e){return fallback;}}
  function write(key,value){localStorage.setItem(key,JSON.stringify(value));}
  var removed=read(deletedKey,[]), changed=read(overridesKey,{});
  for(var x=RECIPES.length-1;x>=0;x--){if(removed.indexOf(RECIPES[x].id)!==-1)RECIPES.splice(x,1);else if(changed[RECIPES[x].id])Object.assign(RECIPES[x],changed[RECIPES[x].id]);}
  var pen='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  var bin='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>';
  function action(fn,id,icon,color,label){return '<button type="button" aria-label="'+label+'" title="'+label+'" onclick="event.stopPropagation();'+fn+'(\''+id+'\')" style="width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:1px solid var(--border);border-radius:10px;background:var(--input-bg);color:'+color+';cursor:pointer;">'+icon+'</button>';}
  function draw(sh){var list=RECIPES.map(function(r){var controls=editMode?'<span style="display:flex;gap:6px;flex-shrink:0;">'+action('openRecipeEditor',r.id,pen,'var(--accent)','Изменить рецепт')+action('deleteRecipe',r.id,bin,'#ef4444','Удалить рецепт')+'</span>':'';var click=editMode?'openRecipeEditor(\''+r.id+'\')':'closeRecipesPanel();setTimeout(function(){openRecipeSheet(\''+r.id+'\')},180)';return '<div class="recipe-chip" role="button" tabindex="0" onclick="event.stopPropagation();'+click+'"><span class="recipe-chip-emoji">'+r.emoji+'</span><span class="recipe-chip-name">'+r.name+'</span><span class="recipe-chip-kcal">'+r.kcal+' ккал</span>'+controls+'</div>';}).join('');sh.innerHTML='<div class="sheet-handle"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 16px;margin:0 0 14px;"><div class="sheet-title" style="margin:0;">🔍 Рецепты</div><button type="button" aria-label="Редактировать рецепты" title="Редактировать рецепты" onclick="toggleRecipesEditing()" style="width:42px;height:42px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:1px solid '+(editMode?'var(--accent)':'var(--border)')+';border-radius:10px;background:'+(editMode?'rgba(34,197,94,.14)':'var(--input-bg)')+';color:'+(editMode?'var(--accent)':'var(--text-light)')+';cursor:pointer;">'+pen+'</button></div><div class="recipes-panel-scroll" style="padding:0 16px 20px;overflow-y:auto;max-height:65vh;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;"><div class="recipe-chips" style="margin-bottom:12px;">'+list+'</div>'+(editMode?'<div style="font-size:12px;color:var(--text-light);text-align:center;margin:4px 0 12px;">Нажмите на рецепт, чтобы изменить его.</div>':'')+'<button onclick="closeRecipesPanel();setTimeout(openAddRecipeSheet,180)" style="margin-top:4px;width:100%;padding:11px;background:var(--accent);color:#fff;border:0;border-radius:12px;font-size:.85rem;font-weight:700;cursor:pointer;">+ Добавить рецепт</button></div>';}
  window.renderInlineRecipes=function(host){if(host)draw(host);};
  function bindRecipesSwipe(sh){
    var sy=0,dy=0,lastY=0,lastT=0,vel=0,drag=false,decided=false,list=null,startTop=0;
    sh.addEventListener('touchstart',function(e){
      if(e.touches.length!==1)return;
      list=sh.querySelector('.recipes-panel-scroll');
      sy=lastY=e.touches[0].clientY;lastT=Date.now();dy=0;vel=0;drag=false;decided=false;
      startTop=list?list.scrollTop:0;
    },{passive:true});
    sh.addEventListener('touchmove',function(e){
      var y=e.touches[0].clientY,d=y-sy;
      if(!decided){
        if(Math.abs(d)<6)return;
        decided=true;
        var onList=list&&list.contains(e.target);
        drag=d>0&&(!onList||(list.scrollTop<=0&&startTop<=0));
        if(drag)sh.style.transition='none';
      }
      if(!drag)return;
      if(e.cancelable)e.preventDefault();
      dy=Math.max(0,d);
      sh.style.transform='translateY('+dy+'px)';
      var now=Date.now();vel=(y-lastY)/Math.max(1,now-lastT);lastY=y;lastT=now;
    },{passive:false});
    function end(){
      if(!drag)return;
      drag=false;
      if(dy>90||vel>0.6){closeRecipesPanel();}
      else{sh.style.transition='transform .25s cubic-bezier(.32,.72,0,1)';sh.style.transform='translateY(0)';}
    }
    sh.addEventListener('touchend',end,{passive:true});
    sh.addEventListener('touchcancel',end,{passive:true});
  }
  window.openRecipesPanel=openRecipesPanel=function(){
    if(typeof currentPage!=='undefined'&&currentPage==='foodpick'){
      const input=document.getElementById('food-search');
      if(input){input.value='';input.blur();}
      resetFoodVoicePortion();resetFoodLibraryControls();foodPickerTab='recipes';renderFoodPicker();return;
    }
    var ov=document.getElementById('recipes-panel-overlay'),sh=document.getElementById('recipes-panel-sheet');if(ov&&sh){draw(sh);return;}ov=document.createElement('div');ov.id='recipes-panel-overlay';ov.className='sheet-overlay';ov.onclick=function(){closeRecipesPanel();};document.body.appendChild(ov);sh=document.createElement('div');sh.id='recipes-panel-sheet';sh.className='bottom-sheet';sh.style.maxHeight='85vh';draw(sh);document.body.appendChild(sh);bindRecipesSwipe(sh);document.body.style.overflow='hidden';var sa=document.querySelector('.scroll-area');if(sa)sa.style.overflow='hidden';setTimeout(function(){ov.classList.add('show');sh.classList.add('show');},10);};
  window.toggleRecipesEditing=function(){editMode=!editMode;var sh=document.getElementById('recipes-panel-inline')||document.getElementById('recipes-panel-sheet');if(sh)draw(sh);};
  window.exitRecipeEditor=function(){if(typeof closeAddRecipeSheet==='function')closeAddRecipeSheet();editMode=true;setTimeout(function(){openRecipesPanel();},180);};
  window.openRecipeEditor=function(id){var r=RECIPES.find(function(v){return v.id===id;});if(!r)return;closeRecipesPanel();setTimeout(function(){openAddRecipeSheet();setTimeout(function(){var title=document.querySelector('#add-recipe-sheet .sheet-title');if(title)title.innerHTML='<button type="button" onclick="exitRecipeEditor()" style="border:0;background:none;padding:0;color:var(--text);font:800 1rem inherit;cursor:pointer;">‹ Изменить рецепт</button>';function fill(s,v){var e=document.querySelector(s);if(e)e.value=v==null?'':v;}fill('#new-recipe-name',r.name);fill('#new-recipe-emoji',r.emoji||'🍽️');fill('#new-recipe-kcal',r.kcal);fill('#new-recipe-time',String(r.time||'').replace(/\D/g,''));fill('#new-recipe-protein',r.protein);fill('#new-recipe-fat',r.fat);fill('#new-recipe-carbs',r.carbs);var box=document.getElementById('new-recipe-ingredients');if(box){box.innerHTML='';(r.ingredients||[]).forEach(function(ing){addRecipeIngredientRow();var row=box.lastElementChild;row.querySelector('.new-recipe-ingredient-name').value=ing.name||'';row.querySelector('.new-recipe-ingredient-grams').value=ing.grams||'';});if(!box.children.length)addRecipeIngredientRow();}var btn=document.querySelector('#add-recipe-sheet button[onclick*="saveNewRecipe"]');if(btn){btn.textContent='Сохранить изменения';btn.onclick=function(){saveRecipeChanges(id);};}},30);},280);};
  window.saveRecipeChanges=function(id){var r=RECIPES.find(function(v){return v.id===id;});if(!r)return;var name=document.getElementById('new-recipe-name')?.value.trim();if(!name){toast('Введите название рецепта');return;}var ingredients=[],rows=document.querySelectorAll('#new-recipe-ingredients > div');for(var i=0;i<rows.length;i++){var n=rows[i].querySelector('.new-recipe-ingredient-name').value.trim(),raw=rows[i].querySelector('.new-recipe-ingredient-grams').value,g=parseFloat(raw);if(!n&&!raw)continue;if(!n){toast('Введите название ингредиента');return;}if(!Number.isFinite(g)||g<=0){toast('Укажите граммовку для: '+n);return;}ingredients.push({name:n,grams:Math.round(g*10)/10});}var mins=parseFloat(document.getElementById('new-recipe-time')?.value)||0;Object.assign(r,{name:name,emoji:document.getElementById('new-recipe-emoji')?.value.trim()||'🍽️',time:mins>0?Math.round(mins)+' мин':'0 мин',kcal:Math.round(parseFloat(document.getElementById('new-recipe-kcal')?.value)||0),protein:Math.round(parseFloat(document.getElementById('new-recipe-protein')?.value)||0),fat:Math.round(parseFloat(document.getElementById('new-recipe-fat')?.value)||0),carbs:Math.round(parseFloat(document.getElementById('new-recipe-carbs')?.value)||0),ingredients:ingredients});var all=read(overridesKey,{});all[id]=r;write(overridesKey,all);localStorage.setItem('fs-recipes',JSON.stringify(RECIPES));if(typeof closeAddRecipeSheet==='function')closeAddRecipeSheet();toast('Рецепт обновлён');editMode=true;setTimeout(openRecipesPanel,180);};
  window.deleteRecipe=function(id){var r=RECIPES.find(function(v){return v.id===id;});if(!r||!confirm('Удалить рецепт «'+r.name+'»?'))return;var del=read(deletedKey,[]);if(del.indexOf(id)===-1)del.push(id);write(deletedKey,del);var old=read(overridesKey,{});delete old[id];write(overridesKey,old);RECIPES.splice(RECIPES.indexOf(r),1);localStorage.setItem('fs-recipes',JSON.stringify(RECIPES));var sh=document.getElementById('recipes-panel-inline')||document.getElementById('recipes-panel-sheet');if(sh)draw(sh);toast('Рецепт удалён');};
})();

/* FITSIM — отдельное поле способа приготовления в форме нового рецепта */
(function(){
  var preparationStoreKey='fs-recipe-preparation';
  function readPreparation(){try{return JSON.parse(localStorage.getItem(preparationStoreKey)||'{}');}catch(e){return {};}}
  function savePreparation(data){localStorage.setItem(preparationStoreKey,JSON.stringify(data));}
  function escapeHtml(value){return String(value||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c];});}
  var originalOpen=window.openAddRecipeSheet;
  if(typeof originalOpen==='function'){
    window.openAddRecipeSheet=function(){originalOpen();setTimeout(function(){
      if(document.getElementById('new-recipe-preparation'))return;
      var list=document.getElementById('new-recipe-ingredients');if(!list)return;
      var block=document.createElement('div');block.className='sheet-field';block.style.cssText='margin:0 0 18px;';
      block.innerHTML='<label>Как приготовить</label><textarea id="new-recipe-preparation" placeholder="Напишите или вставьте способ приготовления..." style="box-sizing:border-box;width:100%;min-height:112px;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--input-bg);color:var(--text);font:inherit;font-size:15px;line-height:1.45;outline:none;resize:vertical;"></textarea>';
      list.parentNode.insertBefore(block,list);
    },40);};
  }
  var originalSave=window.saveNewRecipe;
  if(typeof originalSave==='function')window.saveNewRecipe=function(){var name=document.getElementById('new-recipe-name')?.value.trim();if(!name){originalSave();return;}var before=RECIPES.length;originalSave();if(RECIPES.length>before){var recipe=RECIPES[RECIPES.length-1],data=readPreparation();data[recipe.id]=document.getElementById('new-recipe-preparation')?.value||'';recipe.preparation=data[recipe.id];savePreparation(data);localStorage.setItem('fs-recipes',JSON.stringify(RECIPES));}};
  var originalDetail=window.openRecipeSheet;
  if(typeof originalDetail==='function')window.openRecipeSheet=function(id){originalDetail(id);setTimeout(function(){var data=readPreparation(),text=data[id]||(RECIPES.find(function(r){return r.id===id;})||{}).preparation||'';if(!text)return;var sheet=document.getElementById('recipe-sheet');if(!sheet||sheet.querySelector('.recipe-preparation-block'))return;var block=document.createElement('div');block.className='recipe-preparation-block';block.style.cssText='margin:16px 0 0;padding:12px 0;border-top:1px solid var(--border);';block.innerHTML='<div style="font-weight:700;margin-bottom:8px;">Как приготовить:</div><div style="color:var(--text-light);font-size:14px;line-height:1.55;white-space:pre-wrap;">'+escapeHtml(text)+'</div>';var target=sheet.querySelector('[style*="margin-top:16px"]');if(target)target.parentNode.insertBefore(block,target);},50);};
})();

/* FITSIM — отмечать выбранную дату без рамки */
(function(){
  var originalShowCalDay=window.showCalDay;
  window.showCalDay=function(date){
    window.calSelectedDate=date;
    if(typeof originalShowCalDay==='function') originalShowCalDay(date);
    var cells=document.querySelectorAll('#calendar-grid .cal-cell');
    cells.forEach(function(cell){cell.classList.toggle('cal-cell-selected',cell.getAttribute('aria-label')===date);});
  };
})();


/* КБЖУ и микронутриенты напитков на 100 мл — карточка «Вода» ⇄ «Перекус» (синхронизация в обе стороны) */
const WATER_DRINK_NUTRITION = {
  'Вода':            {kcal:0,  p:0,   f:0,   c:0},
  'Минеральная вода':{kcal:0,  p:0,   f:0,   c:0},
  'Травяной чай':    {kcal:0,  p:0,   f:0,   c:0},
  'Зелёный чай':     {kcal:0,  p:0,   f:0,   c:0},
  'Чёрный чай':      {kcal:0,  p:0,   f:0,   c:0},
  'Компот':          {kcal:45, p:0,   f:0,   c:11},
  'Молоко/кефир':    {kcal:50, p:3,   f:2,   c:4.7},
  'Йогурт':          {kcal:65, p:3.5, f:2.5, c:8},
  'Сок натуральный': {kcal:45, p:0.4, f:0,   c:10},
  'Лимонад':         {kcal:42, p:0,   f:0,   c:10.5},
  'Какао':           {kcal:68, p:3,   f:2.5, c:11},
  'Кофе':            {kcal:2,  p:0.1, f:0,   c:0},
  'Латте':           {kcal:60, p:3.2, f:3,   c:4.8},
  'Капучино':        {kcal:42, p:2.8, f:2.8, c:4},
  'Газировка':       {kcal:40, p:0,   f:0,   c:10},
  'Кола':            {kcal:42, p:0,   f:0,   c:10.6},
  'Квас':            {kcal:30, p:0.3, f:0,   c:5.2},
  'Энергетик':       {kcal:45, p:0,   f:0,   c:11},
  'Пиво':            {kcal:43, p:0.5, f:0,   c:3.5}
};
/* Приблизительные микронутриенты на 100 мл: клетчатка/сахар/насыщ. жир — г, натрий/калий/кофеин — мг */
const WATER_DRINK_MICRO = {
  'Вода':            {fiber:0,   sugar:0,   sodium:0,  satfat:0,   potassium:0,   caffeine:0},
  'Минеральная вода':{fiber:0,   sugar:0,   sodium:0,  satfat:0,   potassium:0,   caffeine:0},
  'Травяной чай':    {fiber:0,   sugar:0,   sodium:1,  satfat:0,   potassium:10,  caffeine:0},
  'Зелёный чай':     {fiber:0,   sugar:0,   sodium:1,  satfat:0,   potassium:8,   caffeine:12},
  'Чёрный чай':      {fiber:0,   sugar:0,   sodium:3,  satfat:0,   potassium:37,  caffeine:20},
  'Компот':          {fiber:0.1, sugar:10,  sodium:3,  satfat:0,   potassium:60,  caffeine:0},
  'Молоко/кефир':    {fiber:0,   sugar:4.7, sodium:50, satfat:1.3, potassium:150, caffeine:0},
  'Йогурт':          {fiber:0,   sugar:7,   sodium:50, satfat:1.6, potassium:160, caffeine:0},
  'Сок натуральный': {fiber:0.2, sugar:9,   sodium:2,  satfat:0,   potassium:150, caffeine:0},
  'Лимонад':         {fiber:0,   sugar:10,  sodium:5,  satfat:0,   potassium:2,   caffeine:0},
  'Какао':           {fiber:0.3, sugar:9,   sodium:55, satfat:1.5, potassium:150, caffeine:2},
  'Кофе':            {fiber:0,   sugar:0,   sodium:2,  satfat:0,   potassium:50,  caffeine:40},
  'Латте':           {fiber:0,   sugar:3.5, sodium:40, satfat:1.8, potassium:120, caffeine:30},
  'Капучино':        {fiber:0,   sugar:3.2, sodium:35, satfat:1.7, potassium:110, caffeine:40},
  'Газировка':       {fiber:0,   sugar:10,  sodium:10, satfat:0,   potassium:1,   caffeine:0},
  'Кола':            {fiber:0,   sugar:10.6,sodium:4,  satfat:0,   potassium:2,   caffeine:10},
  'Квас':            {fiber:0,   sugar:4.5, sodium:15, satfat:0,   potassium:20,  caffeine:0},
  'Энергетик':       {fiber:0,   sugar:11,  sodium:20, satfat:0,   potassium:5,   caffeine:32},
  'Пиво':            {fiber:0,   sugar:0.3, sodium:4,  satfat:0,   potassium:30,  caffeine:0}
};
function drinkNutritionFor(name){return WATER_DRINK_NUTRITION[name]||{kcal:0,p:0,f:0,c:0};}
function drinkMicroFor(name, vol){
  const m = WATER_DRINK_MICRO[name]; if(!m) return null;
  const k = (Number(vol) || 0) / 100, r = {};
  Object.keys(m).forEach(key => { r[key] = +(m[key] * k).toFixed(1); });
  return r;
}
window.drinkNutritionFor = drinkNutritionFor;
window.drinkMicroFor = drinkMicroFor;

/* Название напитка из записи питания (для старых записей — из «Кофе, 200 мл») */
function drinkNameOfEntry(e){
  if(e && e.drinkName) return e.drinkName;
  const n = String((e && e.name) || ''), i = n.lastIndexOf(', ');
  return i > 0 ? n.slice(0, i) : n;
}
/* Коэффициент гидратации: из журнала, иначе из списка напитков на карточке */
function drinkHydrationCoef(name, journalEntry){
  if(journalEntry){
    if(journalEntry.coef !== undefined && journalEntry.coef !== null && journalEntry.coef !== '') return Number(journalEntry.coef) || 0;
    const raw = Number(journalEntry.rawAmount) || 0;
    if(raw > 0) return (Number(journalEntry.amount) || 0) / raw;
  }
  const sel = document.getElementById('water-drink-type');
  if(sel){
    for(let i = 0; i < sel.options.length; i++){
      if(sel.options[i].text.trim() === name) return parseFloat(sel.options[i].value) || 0;
    }
  }
  return 1;
}
/* Изменить счётчик воды за указанную дату (сегодня — карточка, раньше — история) */
function adjustWaterByDate(dateKey, deltaMl){
  deltaMl = Math.round(Number(deltaMl) || 0);
  if(!deltaMl) return;
  try{
    if(dateKey === waterLocalDateKey()){
      waterData.amount = Math.max(0, (Number(waterData.amount) || 0) + deltaMl);
      localStorage.setItem('fs-water', JSON.stringify(waterData));
    } else if(Array.isArray(waterHistory)){
      const h = waterHistory.find(x => x.date === dateKey);
      if(h){
        h.amount = Math.max(0, (Number(h.amount) || 0) + deltaMl);
        localStorage.setItem('fs-water-hist', JSON.stringify(waterHistory));
      }
    }
    if(typeof renderWater === 'function') renderWater();
  }catch(error){ if(window.console) console.error('water sync failed', error); }
}

function addDrinkNutrition(name, vol, drinkId){
  if(!Array.isArray(nutrEntries) || !name || !vol) return null;
  const m = drinkNutritionFor(name), k = vol / 100;
  const micro = drinkMicroFor(name, vol);
  const kcal = Math.round(m.kcal * k);
  const hasMacros = (m.p || m.f || m.c) > 0;
  if(kcal === 0 && !hasMacros) return null;
  const entry = {
    id: 'drink-' + drinkId,
    name: name + ', ' + vol + ' мл',
    drinkName: name,
    kcal: kcal,
    protein: +(m.p * k).toFixed(1),
    carbs:   +(m.c * k).toFixed(1),
    fat:     +(m.f * k).toFixed(1),
    grams: vol,
    unit: 'мл',
    micro: micro,
    mealType: 'snack',
    category: 'Напиток',
    date: new Date().toLocaleDateString('ru-RU'),
    fromWater: true
  };
  const idx = nutrEntries.findIndex(e => e.id === entry.id);
  if(idx !== -1){
    entry.mealType = nutrEntries[idx].mealType || entry.mealType;
    entry.date = nutrEntries[idx].date || entry.date;
    nutrEntries[idx] = entry;
  } else nutrEntries.push(entry);
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
  return entry;
}
function removeDrinkNutrition(drinkId){
  const id = 'drink-' + drinkId;
  if(Array.isArray(nutrEntries)) nutrEntries = nutrEntries.filter(e => e.id !== id);
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  if(typeof renderNutrEntries === 'function') renderNutrEntries();
}
window.addDrinkNutrition = addDrinkNutrition;
window.removeDrinkNutrition = removeDrinkNutrition;

/* ── Карточка «Вода» → «Питание» ── */
(function bindWaterDrinkJournal(){
  if(window.addWaterDrink && window.addWaterDrink.__fitSimJournalWrapped) return;
  const originalAddWaterDrink = window.addWaterDrink;
  if(typeof originalAddWaterDrink !== 'function'){
    // карточка воды рендерится инлайн-скриптом — ждём её
    setTimeout(bindWaterDrinkJournal, 150);
    return;
  }
  const wrapped = function(direction){
    const typeEl = document.getElementById('water-drink-type');
    const volEl  = document.getElementById('water-add-val');
    const opt  = typeEl && typeEl.options[typeEl.selectedIndex] ? typeEl.options[typeEl.selectedIndex] : null;
    const name = opt ? opt.text.trim() : 'Вода';
    const coef = typeEl ? (parseFloat(typeEl.value) || 0) : 1;
    const vol  = volEl ? (Math.round(Number(volEl.value)) || 0) : 0;
    const before = JSON.parse(localStorage.getItem('fs-water') || '{"amount":0}').amount || 0;
    originalAddWaterDrink(direction);
    const after = JSON.parse(localStorage.getItem('fs-water') || '{"amount":0}').amount || 0;
    const delta = Math.abs(after - before);
    const effective = Math.round(vol * coef);
    const hasNutrition = (function(){
      const m = drinkNutritionFor(name);
      return Math.round(m.kcal * vol / 100) > 0 || (m.p || m.f || m.c) > 0;
    })();

    if(direction > 0 && vol > 0 && (effective > 0 || hasNutrition)){
      const drinks = getWaterDrinkJournal();
      const drinkId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const entry = {id: drinkId, date: getWaterDateKey(), name, amount: effective, rawAmount: vol, coef: coef};
      const nutr = addDrinkNutrition(name, vol, drinkId);
      if(nutr) entry.nutrId = nutr.id;
      drinks.push(entry);
      saveWaterDrinkJournal(drinks);
    }

    if(direction < 0){
      const drinks = getWaterDrinkJournal();
      const today = getWaterDateKey();
      let match = -1;
      for(let i = drinks.length - 1; i >= 0; i--){
        if(drinks[i].date === today && drinks[i].name === name && Number(drinks[i].rawAmount) === vol){ match = i; break; }
      }
      if(match >= 0){
        const e = drinks[match];
        const diff = (Number(e.amount) || 0) - delta;
        if(diff) adjustWaterByDate(today, -diff);
        if(e.nutrId) removeDrinkNutrition(e.id);
        drinks.splice(match, 1);
        saveWaterDrinkJournal(drinks);
        return;
      }
      if(delta > 0){
        let left = delta;
        for(let i = drinks.length - 1; i >= 0 && left > 0; i--){
          if(drinks[i].date !== today) continue;
          const prev = Number(drinks[i].amount) || 0;
          if(prev <= 0) continue;
          const used = Math.min(prev, left);
          drinks[i].amount = prev - used; left -= used;
          if(drinks[i].amount <= 0){
            if(drinks[i].nutrId) removeDrinkNutrition(drinks[i].id);
            drinks.splice(i, 1);
          } else {
            const rawNew = Math.max(1, Math.round((Number(drinks[i].rawAmount) || 0) * drinks[i].amount / prev));
            drinks[i].rawAmount = rawNew;
            if(drinks[i].nutrId) addDrinkNutrition(drinks[i].name, rawNew, drinks[i].id);
          }
        }
        saveWaterDrinkJournal(drinks);
      }
    }
  };
  wrapped.__fitSimJournalWrapped = true;
  window.addWaterDrink = wrapped;
})();

/* ── «Питание» → карточка «Вода»: удаление и правка порции напитка ── */
(function bindNutritionDrinkSync(){
  if(window.__fitSimDrinkNutrSync) return;
  window.__fitSimDrinkNutrSync = true;

  function findJournalIndex(drinks, entry){
    return drinks.findIndex(d => d.nutrId === entry.id || ('drink-' + d.id) === entry.id);
  }

  const origRemove = window.removeNutrEntryById;
  if(typeof origRemove === 'function'){
    window.removeNutrEntryById = function(id){
      const entry = Array.isArray(nutrEntries) ? nutrEntries.find(e => String(e.id) === String(id)) : null;
      const result = origRemove.apply(this, arguments);
      if(entry && entry.fromWater && !nutrEntries.some(e => e.id === entry.id)){
        const drinks = getWaterDrinkJournal();
        const idx = findJournalIndex(drinks, entry);
        if(idx >= 0){
          adjustWaterByDate(drinks[idx].date, -(Number(drinks[idx].amount) || 0));
          drinks.splice(idx, 1);
          saveWaterDrinkJournal(drinks);
        } else {
          const name = drinkNameOfEntry(entry);
          const ml = Math.round((Number(entry.grams) || 0) * drinkHydrationCoef(name, null));
          if(entry.date === new Date().toLocaleDateString('ru-RU')) adjustWaterByDate(getWaterDateKey(), -ml);
        }
      }
      return result;
    };
  }

  const origEdit = window.editNutrEntry;
  if(typeof origEdit === 'function'){
    window.editNutrEntry = function(entryId){
      const entry = Array.isArray(nutrEntries) ? nutrEntries.find(e => String(e.id) === String(entryId)) : null;
      if(!entry || !entry.fromWater) return origEdit.apply(this, arguments);
      const name = drinkNameOfEntry(entry), m = drinkNutritionFor(name);
      if(!entry.grams){
        const mm = String(entry.name).match(/,\s*(\d+)\s*мл/);
        entry.grams = mm ? +mm[1] : 100;
      }
      entry.unit = 'мл';
      window._currentMealType = entry.mealType;
      openGramsSheet({name: name, kcal100: m.kcal, p100: m.p, c100: m.c, f100: m.f, baseUnit: 'мл', unit: 'мл', category: 'Напиток'}, entry.id);
    };
  }

  const origSave = window.saveGramsEntry;
  if(typeof origSave === 'function'){
    window.saveGramsEntry = function(){
      const eid = window._gramsEntryId;
      const before = eid && Array.isArray(nutrEntries) ? nutrEntries.find(e => e.id === eid) : null;
      const result = origSave.apply(this, arguments);
      if(before && before.fromWater){
        const e = nutrEntries.find(x => x.id === eid);
        if(e){
          const name = drinkNameOfEntry(e), vol = Math.round(Number(e.grams) || 0);
          e.drinkName = name;
          e.name = name + ', ' + vol + ' мл';
          e.unit = 'мл';
          e.micro = drinkMicroFor(name, vol);
          localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
          const drinks = getWaterDrinkJournal();
          const idx = findJournalIndex(drinks, e);
          if(idx >= 0){
            const j = drinks[idx];
            const coef = drinkHydrationCoef(name, j);
            const newEff = Math.round(vol * coef);
            adjustWaterByDate(j.date, newEff - (Number(j.amount) || 0));
            j.amount = newEff; j.rawAmount = vol; j.coef = coef; j.name = name;
            saveWaterDrinkJournal(drinks);
          }
          if(typeof renderNutrEntries === 'function') renderNutrEntries();
        }
      }
      return result;
    };
  }
})();


(function(){
  function placeIngredientHeader(){
    var list=document.getElementById('new-recipe-ingredients');
    if(!list || document.getElementById('new-recipe-ingredient-header')) return;
    var h=document.createElement('div');
    h.id='new-recipe-ingredient-header';
    h.className='new-recipe-ingredient-header';
    h.innerHTML='<span>Ингредиент</span><span>Вес (г)</span><span></span>';
    list.parentNode.insertBefore(h,list);
  }
  var open=window.openAddRecipeSheet;
  if(typeof open==='function') window.openAddRecipeSheet=function(){open.apply(this,arguments);setTimeout(placeIngredientHeader,60);};
})();


/* FITSIM — month selector for the Month period only */
(function(){
'use strict';
var names=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function isMonth(){return(window.mealAnalyticsPeriod||'day')==='month'}
function close(){var o=document.getElementById('meal-month-picker-overlay'),s=document.getElementById('meal-month-picker-sheet');if(o)o.classList.remove('show');if(s)s.classList.remove('show');document.body.style.overflow=''}
function choose(m){var now=new Date(),shift=m-now.getMonth();window._mealPeriodShift=shift;close();if(typeof window.renderMealAnalytics==='function')window.renderMealAnalytics()}
function open(){if(!isMonth())return;var now=new Date(),o=document.getElementById('meal-month-picker-overlay'),s=document.getElementById('meal-month-picker-sheet');if(!o){o=document.createElement('div');o.id='meal-month-picker-overlay';o.onclick=close;document.body.appendChild(o)}if(!s){s=document.createElement('div');s.id='meal-month-picker-sheet';document.body.appendChild(s)}var active=(now.getMonth()+(window._mealPeriodShift||0)+12)%12;s.innerHTML='<div class="mp-handle"></div><div class="mp-list">'+names.map(function(n,i){return'<button type="button" class="mp-row'+(i===active?' is-active':'')+'" data-month="'+i+'"><span class="mp-label">'+(i===active?'<span class="mp-dot"></span>':'')+n+'</span></button>'}).join('')+'</div><button type="button" class="mp-close">Отмена</button>';s.querySelectorAll('.mp-row').forEach(function(b){b.onclick=function(){choose(Number(b.dataset.month))}});s.querySelector('.mp-close').onclick=close;o.classList.add('show');s.classList.add('show');document.body.style.overflow='hidden'}
function bind(){var l=document.getElementById('meal-period-label');if(!l)return;l.classList.toggle('is-clickable',isMonth());if(!l._monthPickerBound){l._monthPickerBound=true;l.onclick=function(){if(isMonth())open()}}}
window.openMealMonthPicker=open;window.closeMealMonthPicker=close;setTimeout(bind,0);window.addEventListener('load',bind)
})();


/* FITSIM — authoritative analytics labels */
(function(){
  function fix(){
    var l=document.getElementById('meal-period-label');if(!l)return;
    var p=window.mealAnalyticsPeriod||'day',now=new Date();
    if(p==='year')l.textContent=String(now.getFullYear());
    else if(p==='week')l.textContent='Неделя';
    l.className='meal-period-label' + ((p==='day'||p==='month'||p==='year') ? ' is-clickable' : '');
  }
  var r=window.renderMealAnalytics;if(typeof r==='function'&&!r.__labelFix){var w=function(){r.apply(this,arguments);fix();};w.__labelFix=true;window.renderMealAnalytics=w;}
  var set=window.setMealAnalyticsPeriod;if(typeof set==='function'&&!set.__labelFix){var ws=function(period,btn){set.call(this,period,btn);fix();};ws.__labelFix=true;window.setMealAnalyticsPeriod=ws;}
  setTimeout(fix,0);window.addEventListener('load',fix);
})();


/* FITSIM — year selector: 2026⌄ with available years */
(function(){
  function isYear(){return(window.mealAnalyticsPeriod||'day')==='year'}
  function close(){var o=document.getElementById('meal-year-picker-overlay'),s=document.getElementById('meal-year-picker-sheet');if(o)o.classList.remove('show');if(s)s.classList.remove('show');document.body.style.overflow=''}
  function open(){if(!isYear())return;var o=document.getElementById('meal-year-picker-overlay'),s=document.getElementById('meal-year-picker-sheet');if(!o){o=document.createElement('div');o.id='meal-year-picker-overlay';o.onclick=close;document.body.appendChild(o)}if(!s){s=document.createElement('div');s.id='meal-year-picker-sheet';document.body.appendChild(s)}var now=new Date(),years=[now.getFullYear()];try{JSON.parse(localStorage.getItem('fs-nutrition')||'[]').forEach(function(e){var p=String(e.date||'').split('.'),y=Number(p[2]);if(y&&y<=now.getFullYear()&&years.indexOf(y)<0)years.push(y)})}catch(e){}years.sort(function(a,b){return b-a});var active=now.getFullYear()+(Number(window._mealPeriodShift)||0);s.innerHTML='<div class="mp-handle"></div><div class="mp-title">Выбери год</div><div class="mp-list">'+years.map(function(y){return'<button type="button" class="mp-row'+(y===active?' is-active':'')+'" data-year="'+y+'"><span class="mp-label">'+(y===active?'<span class="mp-dot"></span>':'')+y+'</span></button>'}).join('')+'</div><button type="button" class="mp-close">Отмена</button>';s.querySelectorAll('.mp-row').forEach(function(b){b.onclick=function(){var y=Number(b.dataset.year);window._mealPeriodShift=y-now.getFullYear();close();if(typeof window.renderMealAnalytics==='function')window.renderMealAnalytics()}});s.querySelector('.mp-close').onclick=close;o.classList.add('show');s.classList.add('show');document.body.style.overflow='hidden'}
  function bind(){var l=document.getElementById('meal-period-label');if(!l)return;l.classList.toggle('is-clickable',isYear());if(!l._yearBound){l._yearBound=true;l.addEventListener('click',function(){if(isYear())open()})}}
  var old=window.renderMealAnalytics;if(typeof old==='function'&&!old.__yearPicker){var w=function(){old.apply(this,arguments);bind()};w.__yearPicker=true;window.renderMealAnalytics=w}
  setTimeout(bind,0);window.addEventListener('load',bind);window.openMealYearPicker=open;window.closeMealYearPicker=close
})();

/* FITSIM — final period label state */
(function(){
  var busy=false;
  function sync(){
    if(busy)return;
    var l=document.getElementById('meal-period-label');if(!l)return;
    busy=true;
    try{
      var p=window.mealAnalyticsPeriod||'day';
      var txt=null;
      if(p==='year')txt=String(new Date().getFullYear());
      else if(p==='week')txt='Неделя';
      if(txt!==null&&l.textContent!==txt)l.textContent=txt;
      var want=(p==='day'||p==='month'||p==='year');
      if(l.classList.contains('is-clickable')!==want)l.classList.toggle('is-clickable',want);
    }finally{busy=false;}
  }
  var r=window.renderMealAnalytics;
  if(typeof r==='function'&&!r.__finalLabel){
    var w=function(){var res=r.apply(this,arguments);sync();return res;};
    w.__finalLabel=true;
    ['__labelFix','yearPicker','monthPicker'].forEach(function(k){if(r[k])w[k]=r[k];});
    window.renderMealAnalytics=w;
  }
  var set=window.setMealAnalyticsPeriod;
  if(typeof set==='function'&&!set.__finalLabel){
    var ws=function(){var res=set.apply(this,arguments);sync();return res;};
    ws.__finalLabel=true;
    window.setMealAnalyticsPeriod=ws;
  }
  setTimeout(sync,0);setTimeout(sync,300);
  window.addEventListener('load',sync);
  function watch(){
    var l=document.getElementById('meal-period-label');
    if(!l||l.__labelWatch||typeof MutationObserver==='undefined')return;
    l.__labelWatch=true;
    new MutationObserver(function(){sync();}).observe(l,{attributes:true,attributeFilter:['class']});
  }
  watch();setTimeout(watch,300);window.addEventListener('load',watch);
})();

// ==================== ЭКРАН ВЫБОРА ПРОДУКТА ====================
(function() {
  const baseGoTo = window.goTo;
  window.goTo = function(id, title) {
    baseGoTo(id, title);
    const back = document.getElementById('header-back-btn');
    if (back) back.hidden = id !== 'foodpick';
    if (id !== 'foodpick') closeOwnFoodForm();
    if (id !== 'foodpick' && typeof closeFoodCart === 'function') closeFoodCart();
    if (id === 'foodpick') {
      syncFoodMealHeading();
      const nav = document.getElementById('nav-nutrition');
      if (nav) nav.classList.add('active');
    }
  };
})();

// ==================== КОРЗИНА ВЫБРАННОГО ПРИЁМА ПИЩИ ====================
function foodCartEscape(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function foodCartEntries() {
  const d = new Date();
  d.setDate(d.getDate() + (window._nutrOffset || 0));
  const day = d.toLocaleDateString('ru-RU');
  const mt = window._currentMealType || 'breakfast';
  return nutrEntries.filter(e => e.date === day && (e.mealType || 'breakfast') === mt);
}

function foodCartPlural(n) {
  const a = n % 100, b = n % 10;
  if (a >= 11 && a <= 14) return 'продуктов';
  if (b === 1) return 'продукт';
  if (b >= 2 && b <= 4) return 'продукта';
  return 'продуктов';
}

function refreshFoodCart() {
  const btn = document.getElementById('food-cart-btn');
  const items = foodCartEntries();
  if (btn) {
    btn.classList.toggle('has-items', items.length > 0);
    btn.setAttribute('aria-label', items.length ? 'Корзина: ' + items.length + ' ' + foodCartPlural(items.length) : 'Корзина: пусто');
    const cnt = document.getElementById('food-cart-count');
    if (cnt) cnt.textContent = items.length ? String(items.length) : '';
  }
  const sheet = document.getElementById('food-cart-sheet');
  if (sheet && sheet.classList.contains('show')) renderFoodCart();
}
window.refreshFoodCart = refreshFoodCart;

function renderFoodCart() {
  const list = document.getElementById('food-cart-list');
  const title = document.getElementById('food-cart-title');
  const sum = document.getElementById('food-cart-sum');
  if (!list) return;
  const items = foodCartEntries();
  if (title) title.textContent = FOOD_MEAL_TITLES[window._currentMealType] || 'Корзина';
  const kcal = items.reduce((s, e) => s + (+e.kcal || 0), 0);
  if (sum) {
    sum.textContent = items.length ? items.length + ' ' + foodCartPlural(items.length) + ' · ' + Math.round(kcal) + ' ккал' : '';
    sum.hidden = !items.length;
  }
  if (!items.length) {
    list.innerHTML = '<div class="food-cart-empty">Добавленные продукты появятся здесь.</div>';
    layoutFoodCart();
    return;
  }
  list.innerHTML = items.map(function(e) {
    const meta = foodEntryStatsHTML(e);
    return '<div class="food-cart-row" data-id="' + foodCartEscape(e.id) + '">' +
      '<button class="food-cart-main" type="button"><b>' + foodCartEscape(e.name) + '</b>' + foodCategoryHTML(e.name, e.category) + '<small>' + meta + '</small></button>' +
      '<button class="meal-item-del food-cart-del" type="button" aria-label="Удалить">✕</button>' +
      '</div>';
  }).join('');
  layoutFoodCart();
}

function layoutFoodCart() {
  const sh = document.getElementById('food-cart-sheet');
  if (!sh) return;
  const vv = window.visualViewport;
  const vh = vv ? vv.height : window.innerHeight;
  const top = Math.max(12, Math.round((vh - sh.offsetHeight) / 2 - vh * 0.05));
  sh.style.top = top + 'px';
}

function openFoodCart() {
  let ov = document.getElementById('food-cart-overlay');
  let sh = document.getElementById('food-cart-sheet');
  if (!sh) {
    ov = document.createElement('div');
    ov.id = 'food-cart-overlay';
    ov.className = 'sheet-overlay';
    ov.onclick = closeFoodCart;
    document.body.appendChild(ov);
    sh = document.createElement('div');
    sh.id = 'food-cart-sheet';
    sh.className = 'bottom-sheet';
    sh.innerHTML = '<div class="sheet-handle"></div>' +
      '<div class="food-cart-head"><div class="food-cart-title" id="food-cart-title"></div><div class="food-cart-sum" id="food-cart-sum"></div></div>' +
      '<div id="food-cart-list"></div>';
    document.body.appendChild(sh);
    sh.querySelector('#food-cart-list').addEventListener('click', function(ev) {
      const row = ev.target.closest('.food-cart-row');
      if (!row) return;
      const id = row.getAttribute('data-id');
      if (ev.target.closest('.food-cart-del')) deleteFoodCartEntry(id);
      else if (ev.target.closest('.food-cart-main')) editFoodCartEntry(id);
    });
    if (typeof window.attachSwipeDown === 'function') {
      window.attachSwipeDown(sh, {
        scrollSelector: '#food-cart-list',
        closeFn: function() {
          sh.style.transition = 'none';
          sh.style.opacity = '0';
          closeFoodCart();
        }
      });
    }
  }
  renderFoodCart();
  sh.style.opacity = '';
  requestAnimationFrame(function() {
    ov.classList.add('show');
    sh.classList.add('show');
  });
}
window.openFoodCart = openFoodCart;

function closeFoodCart() {
  const ov = document.getElementById('food-cart-overlay');
  const sh = document.getElementById('food-cart-sheet');
  if (ov) ov.classList.remove('show');
  if (sh) sh.classList.remove('show');
}
window.closeFoodCart = closeFoodCart;

function editFoodCartEntry(id) {
  closeFoodCart();
  window._cartEditReturn = true;
  setTimeout(function() { editNutrEntry(id); }, 120);
}

function deleteFoodCartEntry(id) {
  if (!nutrEntries.some(e => e.id === id)) return;
  nutrEntries = nutrEntries.filter(e => e.id !== id);
  localStorage.setItem('fs-nutrition', JSON.stringify(nutrEntries));
  renderNutrEntries();
  toast('🗑 Запись удалена');
}

(function() {
  const baseRender = window.renderNutrEntries;
  if (typeof baseRender === 'function') {
    window.renderNutrEntries = function() {
      const result = baseRender.apply(this, arguments);
      refreshFoodCart();
      return result;
    };
  }
  const baseClose = window.closeGramsSheet;
  if (typeof baseClose === 'function') {
    window.closeGramsSheet = function() {
      const result = baseClose.apply(this, arguments);
      if (window._cartEditReturn) {
        window._cartEditReturn = false;
        if (currentPage === 'foodpick') setTimeout(openFoodCart, 260);
      }
      return result;
    };
  }
})();

/* Unified private food library. Nutrition values are per 100 g/ml. */
let myFoodView={mode:'list',kind:'product',id:null};
let myFoodEditingPick=false;
function myFoodRead(){
  const a=foodPickerRead('fs-my-food',[]),deleted=new Set(foodPickerNames('fs-my-food-deleted'));
  return (Array.isArray(a)?a:[]).filter(x=>x&&typeof x.n==='string'&&!deleted.has('id:'+String(x.id))&&!(x.legacy&&deleted.has('legacy:'+x.legacy))).map((x,i)=>({...x,id:x.id==null?'mf-recovered-'+i:String(x.id)}));
}
let myFoodKindFilter=foodPickerRead('fs-my-food-filter','product')==='recipe'?'recipe':'product';
function myFoodVisibleRows(){return myFoodRead().filter(x=>(x.kind==='recipe'?'recipe':'product')===myFoodKindFilter);}
function myFoodFilter(kind){
  if(!['product','recipe'].includes(kind))return;
  myFoodKindFilter=kind;foodPickerStore('fs-my-food-filter',kind);resetFoodLibraryControls();myFoodEditingPick=false;renderFoodPicker();
}
window.myFoodFilter=myFoodFilter;
function myFoodRequestDeleteSelected(){
  const ids=Array.from(foodLibrarySelected,String),visible=new Set(myFoodVisibleRows().map(x=>String(x.id)));
  const selected=ids.filter(id=>visible.has(id));
  if(!selected.length){toast('Сначала отметьте записи для удаления');return;}
  confirmDanger({title:'Удалить выбранные записи?',message:'',confirmText:'Удалить',onConfirm:function(){myFoodDeleteMany(selected);}});
}
window.myFoodRequestDeleteSelected=myFoodRequestDeleteSelected;
function myFoodDeleteMany(ids){
  const remove=new Set(ids.map(String)),rows=myFoodRead(),deleted=rows.filter(x=>remove.has(String(x.id)));
  if(!deleted.length){toast('Записи не выбраны');return false;}
  const ledger=foodPickerNames('fs-my-food-deleted'),nextLedger=new Set(ledger);
  deleted.forEach(x=>{nextLedger.add('id:'+String(x.id));if(x.legacy)nextLedger.add('legacy:'+x.legacy);});
  if(!foodPickerStore('fs-my-food-deleted',Array.from(nextLedger)))return false;
  if(!foodPickerStore('fs-my-food',rows.filter(x=>!remove.has(String(x.id))))){foodPickerStore('fs-my-food-deleted',ledger);return false;}
  if(myFoodRead().some(x=>remove.has(String(x.id)))){toast('Не удалось удалить записи');return false;}
  myFoodEditingPick=false;myFoodView={mode:'list',kind:'product',id:null};foodPickerTab='mine';resetFoodLibraryControls();renderFoodPicker();return true;
}
function myFoodNames(){return new Set(myFoodRead().map(x=>x.n).concat(foodPickerNames('fs-my-food-names')));}
function isMyFoodName(name){return myFoodNames().has(name);}
function myFoodMigrate(){
  const raw=foodPickerRead('fs-my-food',[]);
  if(Array.isArray(raw)&&raw.some(x=>x&&(x.id==null||typeof x.id!=='string'))) {if(!foodPickerStore('fs-my-food',myFoodRead()))return;}
  if(foodPickerRead('fs-my-food-migrated',false))return;
  const old=foodPickerRead('fs-own-foods',[]), prep=foodPickerRead('fs-recipe-preparation',{});
  const rows=myFoodRead(), used=new Set(rows.map(x=>x.legacy)), deleted=new Set(foodPickerNames('fs-my-food-deleted'));
  (Array.isArray(old)?old:[]).forEach((f,i)=>{const key='food:'+i;if(!used.has(key)&&!deleted.has('legacy:'+key)&&f&&typeof f.n==='string')rows.push({...f,id:'mf-old-'+i,kind:'product',legacy:key});});
  (typeof RECIPES!=='undefined'?RECIPES:[]).forEach((r,i)=>{const key='recipe:'+r.id;if(!used.has(key)&&!deleted.has('legacy:'+key))rows.push({id:'mr-old-'+i,legacy:key,kind:'recipe',n:r.name,kcal:+r.kcal||0,p:+r.protein||0,f:+r.fat||0,c:+r.carbs||0,unit:'100 г',category:'Рецепт',ingredients:r.ingredients||[],preparation:prep[r.id]||r.preparation||''});});
  if(!foodPickerStore('fs-my-food',rows))return;
  if(!foodPickerStore('fs-my-food-names',Array.from(new Set(rows.map(x=>x.n)))))return;
  foodPickerStore('fs-my-food-migrated',true);
}
function myFoodOpen(mode='list',kind='product',id=null){
  const input=document.getElementById('food-search');if(input){input.value='';input.blur();}
  resetFoodVoicePortion();resetFoodLibraryControls();myFoodEditingPick=false;foodPickerTab=mode==='list'?'mine':'add';myFoodView={mode,kind,id};renderFoodPicker();
}
function myFoodCancelForm(){
  if(myFoodView.id!=null){
    myFoodKindFilter=myFoodView.kind==='recipe'?'recipe':'product';
    foodPickerStore('fs-my-food-filter',myFoodKindFilter);
    myFoodOpen('list',myFoodKindFilter);
  }else myFoodOpen('choose');
}
window.myFoodCancelForm=myFoodCancelForm;
function myFoodRender(host){
  if(!host)return;
  const esc=foodCartEscape, rows=myFoodView.mode==='list'?myFoodVisibleRows():myFoodRead();
  if(myFoodView.mode==='choose'){
    host.innerHTML='<div class="my-food-choices"><button type="button" onclick="myFoodOpen(\'form\',\'product\')">Продукт</button><button type="button" onclick="myFoodOpen(\'form\',\'recipe\')">Рецепт</button></div>';return;
  }
  if(myFoodView.mode==='form'){
    const item=rows.find(x=>x.id===myFoodView.id)||{}, recipe=myFoodView.kind==='recipe';
    const fields=[['kcal','Калории, ккал'],['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г']].map(([k,label])=>'<label class="food-own-field" title="'+label+'">'+({kcal:'Ккал',p:'Белки',f:'Жиры',c:'Углеводы'}[k])+'<input id="my-food-'+k+'" type="text" inputmode="decimal" value="'+esc(item[k]??'')+'" placeholder="0"></label>').join('');
    host.innerHTML='<div class="my-food-head"><h2>'+(item.id?'Изменить':'Новый')+' '+(recipe?'рецепт':'продукт')+'</h2><button type="button" onclick="myFoodCancelForm()">Отмена</button></div><form id="my-food-form" class="my-food-compact-form" novalidate><div class="my-food-name-line"><label class="food-own-field">Название<input id="my-food-name" type="text" maxlength="160" autocomplete="off" value="'+esc(item.n||'')+'"></label><label class="food-own-field my-food-basis"><span>На</span><select id="my-food-unit" aria-label="КБЖУ на 100 г или 100 мл"><option value="г">100 г</option><option value="мл" '+(/мл/.test(item.unit||'')?'selected':'')+'>100 мл</option></select></label></div><div class="food-own-grid">'+fields+'</div>'+(recipe?'<div id="my-food-ingredients"></div><label class="food-own-field">Способ приготовления<textarea id="my-food-preparation" rows="3">'+esc(item.preparation||'')+'</textarea></label>':'')+'<div id="my-food-error" class="food-own-error" role="alert"></div><button class="food-own-save" type="submit">Сохранить</button></form>';
    host.querySelector('form').onsubmit=e=>{e.preventDefault();myFoodSave();};
    if(recipe){const ingredients=item.ingredients?.length?item.ingredients:[{}];ingredients.forEach(x=>myFoodIngredient(x));}return;
  }
  const mode=getFoodPickerSort();
  if(mode==='az'||mode==='za')rows.sort((a,b)=>(mode==='az'?1:-1)*a.n.localeCompare(b.n,'ru',{numeric:true,sensitivity:'base'}));
  const selecting=foodLibrarySelecting, editing=myFoodEditingPick;
  const tools=selecting?'<div class="food-library-selection-tools"><button type="button" onclick="cancelFoodLibrarySelection()">Отмена</button><button type="button" class="danger" onclick="myFoodRequestDeleteSelected()" '+(foodLibrarySelected.size?'':'disabled')+'>Удалить</button></div>':editing?'<div class="food-library-selection-tools"><button type="button" onclick="myFoodEndEditing()">Отмена</button></div>':'';
  const filterLabels={product:'Продукты',recipe:'Рецепты'};
  const filters='<div class="my-food-filters" role="group" aria-label="Тип моей еды">'+Object.entries(filterLabels).map(([k,label])=>'<button type="button" class="'+(myFoodKindFilter===k?'active':'')+'" aria-pressed="'+(myFoodKindFilter===k)+'" data-kind="'+k+'" onclick="myFoodFilter(this.dataset.kind)">'+label+'</button>').join('')+'</div>';
  host.innerHTML=((selecting||editing)?'<div class="my-food-selection-header">'+filters+tools+'</div>':filters+tools)+(rows.length?rows.map(x=>{
    const checked=foodLibrarySelected.has(x.id);
    return '<div class="my-food-row '+(selecting?'food-library-row food-library-select-row ':'')+(checked&&selecting?'selected':'')+'"><button type="button" class="my-food-main" data-id="'+esc(x.id)+'" onclick="'+(selecting?'toggleFoodLibrarySelection':editing?'myFoodEdit':'myFoodPortion')+'(this.dataset.id)" '+(selecting?'aria-label="'+(checked?'Снять выделение: ':'Выбрать: ')+esc(x.n)+'"':'')+'><span>'+esc(x.n)+'</span><small>'+(x.kind==='recipe'?'Рецепт':'Продукт')+' · '+foodStatsHTML(x.kcal,x.p,x.f,x.c,x.unit||'100 г')+'</small></button>'+(selecting?'<button type="button" class="food-library-add" role="checkbox" aria-checked="'+checked+'" data-id="'+esc(x.id)+'" onclick="toggleFoodLibrarySelection(this.dataset.id)" aria-label="Выбрать: '+esc(x.n)+'"><span class="food-library-checkbox" aria-hidden="true">'+(checked?'✓':'')+'</span></button>':'')+'</div>';
  }).join(''):'<div class="food-library-empty">В этом списке пока нет записей.<br>Создайте их во вкладке «Добавить».</div>');
}
function myFoodIngredient(item={},afterRow=null){
  const host=document.getElementById('my-food-ingredients');if(!host)return;
  const row=document.createElement('div');row.className='my-food-ingredient';
  const unit=item.unit==='мл'?'мл':'г';
  row.innerHTML='<button type="button" class="my-food-ing-add" aria-label="Добавить ингредиент ниже" onclick="myFoodIngredient({},this.parentElement)">+</button><input class="my-food-ing-name" aria-label="Ингредиент" placeholder="Ингредиент" value="'+foodCartEscape(item.name||'')+'"><div class="my-food-amount-unit"><input class="my-food-ing-grams" aria-label="Количество ингредиента" placeholder="0" inputmode="decimal" value="'+foodCartEscape(item.amount??item.grams??'')+'"><select class="my-food-ing-unit" aria-label="Единицы ингредиента"><option value="г">г</option><option value="мл" '+(unit==='мл'?'selected':'')+'>мл</option></select></div><button type="button" class="my-food-ing-remove" aria-label="Убрать ингредиент" onclick="myFoodRemoveIngredient(this.parentElement)">×</button>';
  if(afterRow&&afterRow.parentElement===host)host.insertBefore(row,afterRow.nextSibling);else host.appendChild(row);
}
function myFoodRemoveIngredient(row){
  const host=document.getElementById('my-food-ingredients');if(!host||row.parentElement!==host)return;
  row.remove();if(!host.children.length)myFoodIngredient();
}
window.myFoodRemoveIngredient=myFoodRemoveIngredient;
function myFoodSave(){
  const error=document.getElementById('my-food-error'), get=id=>document.getElementById('my-food-'+id), rows=myFoodRead();
  const n=get('name').value.trim().replace(/\s+/g,' ');
  if(!n){error.textContent='Введите название.';return;}
  if(rows.some(x=>x.id!==myFoodView.id&&foodSearchNorm(x.n)===foodSearchNorm(n))){error.textContent='Такое название уже есть в «Моей еде».';return;}
  const values={};for(const k of ['kcal','p','f','c']){const raw=get(k).value.trim().replace(',','.');const v=Number(raw);if(!raw||!Number.isFinite(v)||v<0||v>(k==='kcal'?1000:100)){error.textContent='Заполните КБЖУ: ккал от 0 до 1000, БЖУ от 0 до 100.';return;}values[k]=v;}
  if(values.p+values.f+values.c>100.5){error.textContent='Сумма БЖУ не должна превышать 100 г.';return;}
  const ingredients=[];if(myFoodView.kind==='recipe'){
    for(const row of document.querySelectorAll('#my-food-ingredients .my-food-ingredient')){const name=row.querySelector('.my-food-ing-name').value.trim(), raw=row.querySelector('.my-food-ing-grams').value.trim().replace(',','.');if(!name&&!raw)continue;const grams=Number(raw);if(!name||!Number.isFinite(grams)||grams<=0){error.textContent='Укажите название и положительное количество каждого ингредиента.';return;}ingredients.push({name,grams,amount:grams,unit:row.querySelector('.my-food-ing-unit').value});}
    if(!ingredients.length){error.textContent='Добавьте хотя бы один ингредиент.';return;}
  }
  const old=rows.find(x=>x.id===myFoodView.id);
  const item={...old,id:old?.id||'my-'+Date.now()+'-'+Math.random().toString(36).slice(2),kind:myFoodView.kind,n,...values,unit:'100 '+get('unit').value,category:myFoodView.kind==='recipe'?'Рецепт':'Свой продукт',ingredients,preparation:get('preparation')?.value.trim()||''};
  const next=old?rows.map(x=>x.id===old.id?item:x):rows.concat(item);
  if(!foodPickerStore('fs-my-food',next))return;
  foodPickerStore('fs-my-food-names',Array.from(new Set(foodPickerNames('fs-my-food-names').concat(n,old?.n||[]))));
  myFoodKindFilter=item.kind==='recipe'?'recipe':'product';
  foodPickerStore('fs-my-food-filter',myFoodKindFilter);
  myFoodOpen();toast('Сохранено в «Моей еде»');
}
function myFoodEdit(id){const item=myFoodRead().find(x=>x.id===id);if(item)myFoodOpen('form',item.kind,id);}
function myFoodDelete(id){
  const item=myFoodRead().find(x=>x.id===String(id));if(!item)return;
  confirmDanger({title:'Удалить «'+foodCartEscape(item.n)+'»?',message:'Записи в дневнике питания останутся.',confirmText:'Удалить',onConfirm:function(){myFoodDeleteMany([item.id]);}});
}
function myFoodPortion(id){const item=myFoodRead().find(x=>x.id===id);if(!item)return;openGramsSheet({name:item.n,kcal100:item.kcal,p100:item.p,c100:item.c,f100:item.f,unit:/мл/.test(item.unit)?'мл':'г',category:item.category,myFoodId:item.id},null);}
myFoodMigrate();
Object.assign(window,{myFoodOpen,myFoodIngredient,myFoodSave,myFoodEdit,myFoodDelete,myFoodPortion});
(function(){
  const originalOwn=window.openOwnFoodForm, originalRecipes=window.openRecipesPanel;
  window.openOwnFoodForm=openOwnFoodForm=function(){myFoodOpen('choose');};
  window.openRecipesPanel=openRecipesPanel=function(){if(currentPage==='foodpick')myFoodOpen();else originalRecipes();};
})();

function myFoodBeginEditing(){
  resetFoodLibraryControls();myFoodEditingPick=true;myFoodView={mode:'list',kind:'product',id:null};renderFoodPicker();
}
function myFoodEndEditing(){myFoodEditingPick=false;renderFoodPicker();}
Object.assign(window,{myFoodBeginEditing,myFoodEndEditing});

/* Private-form dictation uses the existing food microphone session. */
(function(){
  var target=null;
  document.addEventListener('focusin',function(e){if(e.target.closest&&e.target.closest('#my-food-form'))target=e.target;});
  function normalize(text){
    var map={ноль:0,один:1,одна:1,одно:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19,двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90,сто:100,двести:200,триста:300,четыреста:400,пятьсот:500,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900};
    var word='(?:'+Object.keys(map).sort(function(a,b){return b.length-a.length;}).join('|')+')';
    var rx=new RegExp('(^|[^а-яё])('+word+'(?:[ -]+'+word+')*)(?![а-яё])','gi');
    return String(text).toLowerCase().replace(/ё/g,'е').replace(rx,function(_,p,v){return p+v.split(/[ -]+/).reduce(function(sum,w){return sum+map[w];},0);}).replace(/(\d+)\s+(?:запятая|точка|целых)\s+(\d+)/g,'$1.$2').replace(/(\d),(\d)/g,'$1.$2');
  }
  function number(text){var s=normalize(text);if(/минус|-\s*\d/.test(s))return null;var m=s.match(/\d+(?:\.\d+)?/);return m?Number(m[0]):null;}
  function put(id,value,append){var el=document.getElementById('my-food-'+id);if(!el)return false;el.value=append&&el.value?el.value.trim()+'\n'+value:String(value);return true;}
  function ingredientRows(){return Array.from(document.querySelectorAll('#my-food-ingredients .my-food-ingredient'));}
  function ingredients(text){
    if(!document.getElementById('my-food-ingredients')){toast('Сначала откройте форму «Рецепт».');return false;}
    var value=normalize(text);
    var pieces=value.split(/[,;\n]+|\s+и\s+/i).map(function(x){return x.trim();}).filter(Boolean);
    var parsed=[];
    var weight=/([^\d]+?)\s+(\d+(?:\.\d+)?)\s*(миллилитр(?:а|ов|ы)?|мл|килограмм(?:а|ов)?|кг|грамм(?:а|ов|ы)?|гр\.?|г|литр(?:а|ов|ы)?|л)?(?=$|[\s,.])/gi;
    var simple=['лук','морковь','картофель','капуста','свекла','огурец','помидор','чеснок','рис','соль','перец','масло','вода','яйцо','молоко','мука','сахар'];
    pieces.forEach(function(piece){
      var match,found=false;weight.lastIndex=0;var end=0;
      while((match=weight.exec(piece))){
        var amount=Number(match[2]), rawUnit=match[3]||'',unit=/^(мл|миллилитр|л|литр)/i.test(rawUnit)?'мл':'г';
        if(/^(кг|килограмм|л$|литр)/i.test(rawUnit))amount*=1000;
        parsed.push({name:match[1].trim(),amount:amount,unit:unit,explicitUnit:!!rawUnit});found=true;end=weight.lastIndex;
      }
      if(found){var rest=piece.slice(end).trim();if(rest)parsed.push({name:rest,amount:'',unit:'г'});return;}
      var words=piece.split(/\s+/);(words.length>1&&words.every(function(w){return simple.includes(w);})?words:[piece]).forEach(function(name){parsed.push({name:name,amount:'',unit:'г'});});
    });
    parsed.forEach(function(item){
      if(!item.name)return;var rows=ingredientRows();
      var row=rows.find(function(r){return foodSearchNorm(r.querySelector('.my-food-ing-name').value)===foodSearchNorm(item.name);});
      if(row){if(item.amount!==''){row.querySelector('.my-food-ing-grams').value=item.amount;if(item.explicitUnit)row.querySelector('.my-food-ing-unit').value=item.unit;}return;}
      row=rows.find(function(r){return !r.querySelector('.my-food-ing-name').value.trim()&&!r.querySelector('.my-food-ing-grams').value.trim();});
      if(row){row.querySelector('.my-food-ing-name').value=item.name;row.querySelector('.my-food-ing-grams').value=item.amount;row.querySelector('.my-food-ing-unit').value=item.unit;}
      else myFoodIngredient(item);
    });return parsed.length>0;
  }

  function canonicalNutrition(text){
    // Leave ingredient quantities and cooking instructions untouched.
    var stop=String(text).search(/(?:^|[\s,;])(?:ингредиент(?:ы)?|ингридиент(?:ы)?|способ приготовления|как готовить|как приготовить|приготовление)(?=$|[\s:,.])/i);
    var head=stop<0?String(text):String(text).slice(0,stop), tail=stop<0?'':String(text).slice(stop);
    var labels='(?:бел(?:ок|ка|ки|ков|ку|ком|ке|кам|ками|ках)|жир(?:ы|а|ов|у|ом|е|ам|ами|ах)?|углевод(?:ы|а|ов|у|ом|е|ам|ами|ах)?|калори(?:я|и|й|ю|ей|ями|ях|ям)|калорийность|ккал)';
    var words='(?:ноль|нуль|один|одна|одно|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать|тринадцать|четырнадцать|пятнадцать|шестнадцать|семнадцать|восемнадцать|девятнадцать|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|двести|триста|четыреста|пятьсот|шестьсот|семьсот|восемьсот|девятьсот)';
    var basic='(?:\\d+(?:[.,]\\d+)?|'+words+'(?:[ -]+'+words+')*)';
    var num='('+basic+'(?:\\s+(?:запятая|точка|целых)\\s+'+basic+')?)';
    var unit='(?:грамм(?:а|ов)?|граммы|гр\\.?|г)';
    var rx=new RegExp('(^|[^а-яё0-9])(?:('+labels+')\\s*[:—=-]?\\s*'+num+'(?:\\s*'+unit+'(?=$|[^а-яё]))?|'+num+'\\s*(?:'+unit+'\\s*)?('+labels+'))(?=$|[^а-яё0-9])','gi');
    return head.replace(rx,function(all,prefix,before,valueAfter,valueBefore,after){
      var label=(before||after).toLowerCase(), raw=valueAfter||valueBefore;
      var n=number(raw);if(n===null)return all;
      var canonical=/^бел/.test(label)?'белки':/^жир/.test(label)?'жиры':/^углевод/.test(label)?'углеводы':'калории';
      return prefix+canonical+' '+n+' ';
    })+tail;
  }

  window.fsPrivateFoodVoice=function(text){
    if(currentPage!=='foodpick'||foodPickerTab!=='add')return;
    var phrase=String(text||'').trim(), type=phrase.match(/^(?:создать\s+)?(рецепт|продукт)(?=$|[\s,:.])/i);
    if(myFoodView.mode!=='form')myFoodOpen('form',type&&type[1].toLowerCase()==='продукт'?'product':/рецепт|ингр|приготов/i.test(phrase)?'recipe':'product');
    if(type)phrase=phrase.slice(type[0].length).replace(/^[\s,:.]+/,'');
    if(!phrase){toast('Продиктуйте название или нужное поле.');return;}
    phrase=canonicalNutrition(phrase);
    var rx=/(^|[\s,;])(название|калории|калорийность|калорий|ккал|белки|белков|жиры|жиров|углеводы|углеводов|кбжу|ингредиенты|ингридиенты|ингредиент|ингридиент|способ приготовления|как готовить|как приготовить|приготовление|вес|граммовка)(?=$|[\s:,.])/gi;
    var marks=[],m;while((m=rx.exec(phrase))){marks.push({start:m.index,end:rx.lastIndex,key:m[2].toLowerCase()});if(/^(способ|как |приготовление)/i.test(m[2]))break;}
    var changed=false;
    // Text before the first field label is the record name, not a search query.
    if(marks.length&&marks[0].start>0){
      var leading=phrase.slice(0,marks[0].start).trim()
        .replace(/[\s,;:.]+$/g,'')
        .replace(/(?:[\s,;]+)(?:его|ее|её|их)(?:\s+(?:кбжу|к\s*б\s*ж\s*у))?$/i,'')
        .replace(/[\s,;:.]+$/g,'');
      if(leading)changed=put('name',leading)||changed;
    }
    marks.forEach(function(mark,i){
      var v=phrase.slice(mark.end,i+1<marks.length?marks[i+1].start:phrase.length).replace(/^[\s:,.]+|[\s;]+$/g,'');if(!v)return;
      var key=mark.key;
      if(key==='название')changed=put('name',v)||changed;
      else if(/^инг/.test(key))changed=ingredients(v)||changed;
      else if(/^(способ|как |приготовление)/.test(key))changed=put('preparation',v,true)||changed;
      else if(key==='кбжу'){var values=normalize(v).match(/\d+(?:\.\d+)?/g)||[];if(values.length===4)['kcal','p','f','c'].forEach(function(k,j){changed=put(k,values[j])||changed;});else toast('Назовите калории, белки, жиры и углеводы отдельно.');}
      else if(/^(вес|граммовка)/.test(key)){
        var n=number(v),rows=ingredientRows(),row=rows.find(function(r){var name=r.querySelector('.my-food-ing-name').value.trim();return name&&foodSearchNorm(v).includes(foodSearchNorm(name));});
        if(!row&&target&&target.isConnected&&target.closest)row=target.closest('.my-food-ingredient');
        if(!row)row=rows[rows.length-1];
        if(row&&n!==null){var liquid=/мл|миллилитр|(?:^|\s)л(?:$|\s)|литр/i.test(v),large=/кг|килограмм|(?:^|\s)л(?:$|\s)|(?:^|\s)литр/i.test(v);row.querySelector('.my-food-ing-grams').value=n*(large?1000:1);if(/мл|миллилитр|литр|грамм|(?:^|\s)(?:г|гр|кг|л)(?:$|\s)/i.test(v))row.querySelector('.my-food-ing-unit').value=liquid?'мл':'г';changed=true;}else toast('Вес укажите у ингредиента рецепта.');
      }else{var n=number(v);if(n!==null)changed=put(/^(кал|ккал)/.test(key)?'kcal':/^бел/.test(key)?'p':/^жир/.test(key)?'f':'c',n)||changed;}
    });
    if(!marks.length){
      if(target&&target.isConnected&&target.closest&&target.closest('#my-food-form')){
        if(/^my-food-(kcal|p|f|c)$/.test(target.id)||target.classList.contains('my-food-ing-grams')){var n=number(phrase);if(n!==null){target.value=n;changed=true;}}
        else if(target.tagName==='INPUT'||target.tagName==='TEXTAREA'){target.value=target.tagName==='TEXTAREA'&&target.value?target.value+'\n'+phrase:phrase;changed=true;}
      }else changed=put('name',phrase);
    }
    if(!changed)toast('Скажите название поля, например «название», «калории» или «ингредиенты».');
  };
})();


// ===== Голосовой ввод приготовления =====
(function(){
  var IDS=['my-food-preparation','new-recipe-preparation'];
  var COMMANDS=['способ приготовления','как приготовить','как готовить','метод приготовления','технология приготовления','пошаговый рецепт','приготовление','рецепт','шаги'];
  var rec=null,target=null;

  function clean(text){
    var v=String(text||'').trim(),low=v.toLowerCase();
    for(var i=0;i<COMMANDS.length;i++){
      if(low.indexOf(COMMANDS[i])===0){v=v.slice(COMMANDS[i].length);break;}
    }
    return v.replace(/^[\s:—–-]+/,'').trim();
  }
  function panel(){
    var p=document.getElementById('prep-voice-panel');
    if(p)return p;
    p=document.createElement('div');
    p.id='prep-voice-panel';
    p.className='prep-voice-panel';
    p.innerHTML='<div class="prep-voice-head"><strong>Приготовление</strong><button type="button" class="prep-voice-close" aria-label="Закрыть">×</button></div>'+
      '<div class="prep-voice-status" id="prep-voice-status">Нажмите микрофон и скажите способ приготовления</div>'+
      '<textarea id="prep-voice-text" rows="4" placeholder="Распознанный текст появится здесь"></textarea>'+
      '<div class="prep-voice-actions">'+
      '<button type="button" class="prep-voice-mic" id="prep-voice-mic" aria-label="Запись"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"></path></svg></button>'+
      '<button type="button" class="prep-voice-clear">Очистить</button>'+
      '<button type="button" class="prep-voice-done">Готово</button></div>';
    document.body.appendChild(p);
    p.querySelector('.prep-voice-close').onclick=closePanel;
    p.querySelector('#prep-voice-mic').onclick=toggle;
    p.querySelector('.prep-voice-clear').onclick=function(){document.getElementById('prep-voice-text').value='';};
    p.querySelector('.prep-voice-done').onclick=apply;
    return p;
  }
  function status(t){var s=document.getElementById('prep-voice-status');if(s)s.textContent=t;}
  function stop(){window.fsVoice.stop('prep');rec=null;}
  function toggle(){
    var out=document.getElementById('prep-voice-text'),mic=document.getElementById('prep-voice-mic');
    rec=window.fsVoice.toggle('prep',{button:mic,continuous:true,maxMs:90000,
      valid:()=>document.getElementById('prep-voice-panel')?.classList.contains('show'),
      onState:state=>status(state==='listening'?'Слушаю…':state==='starting'?'Включаю микрофон…':'Запись остановлена'),
      onEnd:()=>{rec=null;},onText:text=>{var t=clean(text);if(t)out.value=out.value?out.value.replace(/\s+$/,'')+' '+t:t;}
    });
  }
  function openPanel(field){
    target=field||null;
    var p=panel();
    var out=document.getElementById('prep-voice-text');
    out.value=target?target.value:'';
    p.classList.add('show');
    document.body.classList.add('prep-voice-open');
  }
  function closePanel(){
    stop();
    var p=document.getElementById('prep-voice-panel');if(p)p.classList.remove('show');
    document.body.classList.remove('prep-voice-open');
  }
  function apply(){
    var out=document.getElementById('prep-voice-text');
    if(target&&target.isConnected&&out){
      target.value=out.value.trim();
      target.dispatchEvent(new Event('input',{bubbles:true}));
    }
    closePanel();
    if(typeof toast==='function')toast('Приготовление добавлено');
  }

  function micIcon(){
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"></path></svg>';
  }
  function addMic(){
    IDS.forEach(function(id){
      var field=document.getElementById(id);
      if(!field||field.dataset.prepMic)return;
      field.dataset.prepMic='1';
      var wrap=document.createElement('div');
      wrap.className='prep-voice-wrap';
      field.parentNode.insertBefore(wrap,field);
      wrap.appendChild(field);
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='prep-voice-mic-btn';
      btn.setAttribute('aria-label','Голосовой ввод приготовления');
      btn.title='Голосовой ввод приготовления';
      btn.innerHTML=micIcon();
      btn.addEventListener('click',function(ev){
        ev.preventDefault();ev.stopPropagation();
        openPanel(field);
        toggle();
      });
      wrap.appendChild(btn);
    });
  }
  var timer=null;
  var mo=new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(addMic,30);});
  function start(){addMic();mo.observe(document.body,{childList:true,subtree:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
  window.startPrepVoice=function(field){openPanel(field);toggle();};
  window.closePrepVoicePanel=closePanel;
})();


// ===== Пакетный голосовой ввод приёма пищи =====
(function(){
  const MEALS={завтрак:'breakfast',обед:'lunch',ужин:'dinner',перекус:'snack'};
  const MEAL_TITLES={breakfast:'Завтрак',lunch:'Обед',dinner:'Ужин',snack:'Перекус'};
  let batchItems=[];

  function splitItems(text){
    return String(text||'')
      .replace(/^\s*(завтрак|обед|ужин|перекус)\s*[:,-]?\s*/i,'')
      .split(/[,;]|\s+и\s+/i)
      .map(x=>x.trim())
      .filter(x=>x.length>1);
  }
  function detectMeal(text){
    const low=String(text||'').toLowerCase();
    for(const key in MEALS)if(low.includes(key))return MEALS[key];
    return window.currentMealType||'breakfast';
  }
  function parseAmount(raw){
    const text=String(raw||'').toLowerCase().replace(/,/g,'.');
    const unitWords={'г':'г','гр':'г','грамм':'г','граммов':'г','грамма':'г','мл':'мл','миллилитров':'мл','миллилитра':'мл','шт':'шт','штука':'шт','штуки':'шт','штук':'шт'};
    let m=text.match(/(\d+(?:\.\d+)?)\s*(граммов|грамма|грамм|гр|г|миллилитров|миллилитра|мл|штук|штуки|штука|шт)\b/);
    if(m)return{amount:parseFloat(m[1]),unit:unitWords[m[2]]||'г',name:text.slice(0,m.index).trim()};
    const words={'один':1,'одну':1,'одно':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10};
    m=text.match(/(\d+|один|одну|одно|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)\s*(штук|штуки|штука|шт)\b/);
    if(m){const n=/^\d+$/.test(m[1])?parseInt(m[1]):words[m[1]];return{amount:n,unit:'шт',name:text.slice(0,m.index).trim()}}
    return{amount:null,unit:'г',name:text.trim()};
  }
  function findFood(query){
    const q=String(query||'').trim();
    if(!q)return null;
    if(typeof searchFoodPrefix==='function'){
      const found=searchFoodPrefix(q,1);
      if(found&&found.length)return found[0];
    }
    const all=typeof pickerAllFoods==='function'?pickerAllFoods():[];
    const low=q.toLowerCase();
    return all.find(f=>String(f.n||'').toLowerCase()===low)||all.find(f=>String(f.n||'').toLowerCase().includes(low))||null;
  }
  function handleBatchMealVoice(text){
    const parts=splitItems(text);
    const hasMealWord=Object.keys(MEALS).some(k=>String(text).toLowerCase().includes(k));
    if(parts.length<2&&!hasMealWord)return false;
    if(parts.length<1)return false;
    const meal=detectMeal(text);
    batchItems=parts.map(raw=>{
      const parsed=parseAmount(raw);
      const food=findFood(parsed.name);
      return{
        raw,query:parsed.name,food,
        amount:parsed.amount||100,
        unit:parsed.unit,
        include:!!food&&parsed.unit!=='шт',
        grams:parsed.unit==='шт'?null:(parsed.amount||100)
      };
    });
    openBatchPanel(meal);
    return true;
  }
  function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
  function openBatchPanel(meal){
    document.getElementById('batch-meal-overlay')?.remove();
    document.getElementById('batch-meal-sheet')?.remove();
    const ov=document.createElement('div');
    ov.id='batch-meal-overlay';ov.className='sheet-overlay';ov.onclick=closeBatchPanel;
    const sh=document.createElement('div');
    sh.id='batch-meal-sheet';sh.className='bottom-sheet batch-meal-sheet';
    sh.innerHTML='<div class="sheet-handle"></div><div class="batch-meal-head"><div><div class="batch-meal-eyebrow">Голосовой ввод</div><h2>'+(MEAL_TITLES[meal]||'Приём пищи')+'</h2></div><button type="button" class="batch-meal-close" aria-label="Закрыть">×</button></div><div class="batch-meal-list" id="batch-meal-list"></div><div class="batch-meal-actions"><button type="button" class="batch-meal-cancel" onclick="closeBatchPanel()">Отмена</button><button type="button" class="batch-meal-add" onclick="addBatchMealItems()">Добавить выбранное</button></div>';
    document.body.appendChild(ov);document.body.appendChild(sh);
    sh.querySelector('.batch-meal-close').onclick=closeBatchPanel;
    renderBatchRows();
    setTimeout(()=>{ov.classList.add('show');sh.classList.add('show');},10);
    window.currentMealType=meal;
  }
  function renderBatchRows(){
    const host=document.getElementById('batch-meal-list');if(!host)return;
    host.innerHTML=batchItems.map((item,i)=>{
      const name=item.food?item.food.n:item.query;
      const status=item.food?(item.unit==='шт'?'Укажите вес в граммах':'Найдено'):'Не найдено';
      const gramsValue=item.grams==null?'':item.grams;
      return '<div class="batch-row'+(item.food?'':' not-found')+'">'+
        '<label class="batch-check"><input type="checkbox" data-i="'+i+'" '+(item.include?'checked':'')+' onchange="toggleBatchItem('+i+',this.checked)"></label>'+
        '<div class="batch-main"><b>'+esc(name)+'</b><small>'+esc(item.raw)+' · '+esc(status)+'</small></div>'+
        '<div class="batch-amount"><input type="number" inputmode="decimal" min="0" value="'+esc(gramsValue)+'" placeholder="г" onchange="setBatchGrams('+i+',this.value)" '+(item.unit==='шт'?'':'')+'><span>г</span></div>'+
      '</div>';
    }).join('');
  }
  window.toggleBatchItem=function(i,checked){if(batchItems[i])batchItems[i].include=!!checked;};
  window.setBatchGrams=function(i,value){const n=parseFloat(String(value).replace(',','.'));if(batchItems[i])batchItems[i].grams=Number.isFinite(n)&&n>0?n:null;};
  window.closeBatchPanel=function(){
    document.getElementById('batch-meal-overlay')?.classList.remove('show');
    document.getElementById('batch-meal-sheet')?.classList.remove('show');
    setTimeout(()=>{document.getElementById('batch-meal-overlay')?.remove();document.getElementById('batch-meal-sheet')?.remove();},260);
  };
  window.addBatchMealItems=function(){
    const selected=batchItems.filter(x=>x.include&&x.food&&Number.isFinite(x.grams)&&x.grams>0);
    if(!selected.length){toast('Выберите хотя бы один найденный продукт с весом');return;}
    const today=(()=>{const d=new Date();return d.toLocaleDateString('ru-RU');})();
    let added=0;
    selected.forEach(item=>{
      const food=item.food,k=item.grams/100;
      const entry={
        id:Date.now()+Math.random().toString(36).slice(2,7),
        name:food.n,myFoodId:food.myFoodId||null,
        kcal:Math.round((Number(food.kcal)||0)*k),
        protein:+(((Number(food.p)||0)*k).toFixed(1)),
        carbs:+(((Number(food.c)||0)*k).toFixed(1)),
        fat:+(((Number(food.f)||0)*k).toFixed(1)),
        grams:Math.round(item.grams),unit:'г',
        category:food.category||'',mealType:window.currentMealType||'breakfast',date:today
      };
      (typeof nutrEntries!=='undefined'?nutrEntries:window.nutrEntries=[]).push(entry);
      added++;
    });
    if(typeof nutrEntries!=='undefined')localStorage.setItem('fs-nutrition',JSON.stringify(nutrEntries));
    closeBatchPanel();
    if(typeof renderNutrEntries==='function')renderNutrEntries();
    if(typeof renderFoodPicker==='function')renderFoodPicker();
    toast('Добавлено: '+added);
  };
  window.handleBatchMealVoice=handleBatchMealVoice;
})();

// Sports nutrition reference. Informational content, not individual prescriptions.
const FITSIM_SPORTS_SUPPLEMENTS = [
  {
    "id": "protein",
    "name": "Протеин",
    "summary": "Сывороточный, казеин и растительный белок.",
    "verdict": "Удобный способ добрать белок",
    "sections": [
      [
        "Что это и кому нужен",
        "Белковый продукт в порошке. Может быть удобен, если из обычной еды не получается набрать необходимое количество белка. Сам по себе не заменяет тренировки и полноценный рацион. При достаточном белке в питании дополнительная порция не обязательна."
      ],
      [
        "Виды и отличия",
        "Сывороточный белок быстро переваривается. Казеин переваривается медленнее, но не обязателен перед сном. Растительные варианты делают из сои, гороха и других источников; при выборе важны количество белка и аминокислотный состав. Концентрат обычно содержит больше лактозы и жира, чем изолят. Изолят не гарантирует полного отсутствия лактозы: проверяйте этикетку."
      ],
      [
        "Как учитывать в рационе",
        "Считайте массу порошка, а не только граммы белка. Например, при 75 г белка на 100 г порошка порция 30 г даст 22,5 г белка. Калории и остальные БЖУ берите с этикетки. Молоко, фрукты и другие добавки учитывайте отдельно. Суточный белок включает и еду, и коктейль."
      ],
      [
        "Ограничения и выбор",
        "Учитывайте аллергию на молочный белок и переносимость лактозы. При заболеваниях почек количество белка согласуют с врачом. Сравнивайте стоимость одинакового количества белка, а не только банки; избегайте обещаний быстрого роста мышц."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "creatine",
    "name": "Креатин",
    "summary": "Моногидрат, регулярный приём и изменение веса.",
    "verdict": "Хорошо изучен для силовой работы",
    "sections": [
      [
        "Для чего используют",
        "Повышает доступность энергии при повторных коротких высокоинтенсивных усилиях. Может улучшать силу и объём выполняемой работы, помогая адаптации к тренировкам. Для длительной равномерной выносливости польза менее убедительна. Моногидрат — наиболее изученная форма."
      ],
      [
        "Приём и загрузка",
        "Для здоровых взрослых часто изучают 3–5 г моногидрата ежедневно, в том числе в дни отдыха. Загрузка необязательна: без неё насыщение происходит постепенно. В исследованиях также используют около 20 г в сутки, разделённых на 4 порции, 5–7 дней, затем 3–5 г в сутки. Большие разовые порции чаще вызывают дискомфорт ЖКТ. Это справочные схемы, не персональное назначение."
      ],
      [
        "Почему растёт вес",
        "В начале приёма вес может увеличиться из-за удержания воды, в том числе в мышцах. Это не означает автоматического набора жира. Изменение веса оценивайте вместе с динамикой питания и тренировок."
      ],
      [
        "Ограничения",
        "При заболеваниях почек, беременности, грудном вскармливании, возрасте до 18 лет или приёме лекарств решение обсуждают с врачом. Сообщайте о приёме перед анализами: интерпретация креатинина может потребовать учёта добавки."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "gainer",
    "name": "Гейнер",
    "summary": "Белково-углеводная смесь для увеличения калорийности.",
    "verdict": "Удобство питания, а не особый рост мышц",
    "sections": [
      [
        "Что входит в состав",
        "Обычно смесь углеводов и белка; доля жиров, сахаров и дополнительных ингредиентов зависит от продукта. Не путайте размер мерной ложки с порцией: производитель может указывать несколько ложек."
      ],
      [
        "Когда может пригодиться",
        "Когда трудно получать достаточно энергии обычной едой, например при высоком расходе и плохом аппетите. Не обязателен для набора массы и может давать лишние калории, если рацион уже покрывает потребности."
      ],
      [
        "Отличие от протеина и еды",
        "Протеин прежде всего помогает добрать белок, гейнер — общую энергию и углеводы. Смесь из обычных продуктов тоже может решать эту задачу; гейнер не имеет уникального преимущества перед сопоставимым по составу рационом."
      ],
      [
        "Учёт и ограничения",
        "Вносите фактическую массу порошка и данные с упаковки, а жидкость для разведения — отдельно. Учитывайте аллергию, переносимость и необходимость контроля углеводов при диабете. Не назначайте себе большой профицит только из-за рекомендаций на банке."
      ]
    ],
    "url": "https://www.ausport.gov.au/ais/nutrition/supplements/group_a"
  },
  {
    "id": "caffeine",
    "name": "Кофеин и предтренировочные комплексы",
    "summary": "Стимуляция, состав, суммарный кофеин и сон.",
    "verdict": "Эффект возможен, переносимость индивидуальна",
    "sections": [
      [
        "Что даёт кофеин",
        "Может уменьшать ощущение усилия и повышать работоспособность при некоторых нагрузках. Ответ индивидуален: больше стимуляции не обязательно означает лучший результат. Недосып нельзя компенсировать предтреником."
      ],
      [
        "Как читать состав",
        "Ищите количество кофеина на фактическую порцию и число порций в мерной ложке. Учитывайте кофе, чай, энергетики, гели и лекарства с кофеином. Гуарана тоже может быть его источником. Смеси без указания доз отдельных компонентов затрудняют оценку."
      ],
      [
        "Приём и сон",
        "Начинать с высоких доз не стоит. Не сочетайте несколько стимуляторов. Если страдает засыпание или качество сна, уменьшайте потребление и переносите его на более раннее время; чувствительность и длительность эффекта различаются. Не используйте чистый концентрированный порошок кофеина."
      ],
      [
        "Риски",
        "Возможны тревога, дрожь, учащённое сердцебиение, тошнота и бессонница. При нарушениях ритма, неконтролируемом давлении, беременности, возрасте до 18 лет и приёме лекарств нужна отдельная медицинская оценка. Сильная боль в груди или обморок требуют срочной помощи, а не уменьшения дозы."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "beta",
    "name": "Бета-аланин",
    "summary": "Накопительный эффект и покалывание.",
    "verdict": "Для отдельных высокоинтенсивных нагрузок",
    "sections": [
      [
        "Механизм и доказательность",
        "Повышает содержание карнозина в мышцах, участвующего в буферизации кислотности. Потенциально полезен при интенсивных усилиях примерно 1–4 минуты и некоторых повторных нагрузках. Результаты исследований неоднородны; это не универсальная добавка для силы, роста мышц или длительного кардио."
      ],
      [
        "Почему нужен регулярный приём",
        "Работает через постепенное увеличение карнозина, а не как разовый стимулятор. В исследованиях используют 4–6 г в сутки дробными порциями не менее 2–4 недель. Это ориентир из исследований у взрослых, а не обязательная схема для каждого."
      ],
      [
        "Покалывание",
        "Парестезия — покалывание кожи после приёма — известный побочный эффект и не показатель эффективности. Дробление доз и формы с замедленным высвобождением могут его уменьшать. Сыпь, отёк или затруднённое дыхание нельзя списывать на обычное покалывание."
      ],
      [
        "Ограничения",
        "Данных о длительном многолетнем применении меньше, чем о коротких курсах. При заболеваниях, беременности и приёме лекарств нужна консультация; детям не предлагать схемы для взрослых."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "fuel",
    "name": "Углеводные напитки, гели и электролиты",
    "summary": "Энергия, жидкость и соли во время нагрузки.",
    "verdict": "Полезность зависит от длительности и условий",
    "sections": [
      [
        "Когда рассматривают",
        "При длительных нагрузках, особенно более часа, дополнительное поступление углеводов, жидкости и электролитов может быть полезно. Потребность зависит от интенсивности, жары, потоотделения, питания и переносимости. Для обычной короткой тренировки часто достаточно воды и обычного рациона."
      ],
      [
        "Напитки и гели",
        "Спортивный напиток сочетает жидкость с углеводами, иногда с электролитами. Гель — концентрированный источник углеводов; большинство гелей следует запивать водой согласно инструкции. Проверяйте наличие кофеина. Новые продукты сначала испытывают на тренировке, а не на соревновании."
      ],
      [
        "Электролиты",
        "Важен в том числе натрий, теряемый с потом. Не любой электролитный напиток содержит углеводы. Подбирать количество солей и жидкости нужно по условиям, а не по правилу «чем больше, тем лучше». Избыточное питьё тоже опасно."
      ],
      [
        "Отличие от энергетиков и учёт",
        "Энергетик обычно позиционируется как стимулирующий напиток с кофеином; он не равнозначен спортивному напитку для питания и гидратации. Углеводы и калории гелей/напитков учитывайте в дневнике. При болезнях почек, сердца и ограничении натрия состав обсуждают с врачом."
      ]
    ],
    "url": "https://www.ausport.gov.au/ais/nutrition/supplements/group_a"
  },
  {
    "id": "amino",
    "name": "BCAA и EAA",
    "summary": "Три аминокислоты или полный набор незаменимых.",
    "verdict": "Оценивать на фоне всего рациона",
    "sections": [
      [
        "В чём разница",
        "BCAA — лейцин, изолейцин и валин. EAA — все девять незаменимых аминокислот, включая BCAA. Для построения мышечного белка нужен полный набор аминокислот, а не только три."
      ],
      [
        "Что уже есть в еде",
        "Мясо, рыба, яйца, молочные и другие белковые продукты дают аминокислоты; полноценные протеиновые продукты также содержат EAA и BCAA. Покупать несколько добавок с перекрывающимся составом не обязательно."
      ],
      [
        "Насколько оправдан приём",
        "Для BCAA нет убедительных последовательных доказательств дополнительного преимущества для роста мышц при достаточном полноценном белке. EAA могут стимулировать синтез мышечного белка, но это не доказывает, что отдельная банка даст больше долгосрочного результата, чем подходящий рацион."
      ],
      [
        "Практический вывод",
        "Сначала оцените калорийность и суточное поступление белка. Аминокислоты не заменяют полноценное питание. Учитывайте состав, переносимость и ограничения при заболеваниях, а не только надпись «восстановление»."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "citrulline",
    "name": "Цитруллин",
    "summary": "Популярный компонент комплексов для «пампа».",
    "verdict": "Данные ограничены и неоднородны",
    "sections": [
      [
        "Обещания и механизм",
        "Предшественник аргинина, участвующий в обмене оксида азота. Производители обещают усиление кровотока и работоспособности. Ощущение наполненности мышц само по себе не доказывает их рост."
      ],
      [
        "Что показывают исследования",
        "В отдельных исследованиях отмечали улучшение некоторых показателей работы, но результаты неоднородны. Надёжно обещать рост силы, мышц или выносливости каждому пользователю нельзя."
      ],
      [
        "Выбор и ограничения",
        "L-цитруллин и цитруллин-малат не равны по массе действующего цитруллина; важны состав и соотношение компонентов. Возможен дискомфорт ЖКТ. При приёме препаратов, влияющих на давление, согласуйте сочетание с врачом."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "arginine",
    "name": "Аргинин",
    "summary": "Аминокислота, которую рекламируют для кровотока.",
    "verdict": "Слабая поддержка спортивных обещаний",
    "sections": [
      [
        "Что это",
        "Аминокислота из пищи, также синтезируемая организмом; участвует в образовании оксида азота. Участие вещества в физиологическом процессе не означает, что его дополнительный приём улучшит результат."
      ],
      [
        "Доказательность",
        "Исследования не дают убедительных оснований ожидать заметного улучшения силы, выносливости или восстановления у здоровых тренирующихся. Обещания «поднять гормон роста и нарастить мышцы» не следует принимать за доказанный эффект."
      ],
      [
        "Риски",
        "Возможны тошнота, диарея и снижение давления. Не подбирайте большие дозы самостоятельно; при сердечно-сосудистых заболеваниях и приёме лекарств нужна консультация."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "glutamine",
    "name": "Глутамин",
    "summary": "Добавка, которую часто продают для восстановления.",
    "verdict": "Нет убедительной пользы для роста мышц",
    "sections": [
      [
        "Что это",
        "Аминокислота, участвующая во многих обменных процессах. Организм обычно способен её синтезировать. Медицинское применение в отдельных тяжёлых состояниях нельзя переносить на здоровых посетителей зала."
      ],
      [
        "Что известно",
        "В исследованиях силовых тренировок не показано убедительного улучшения мышечной работоспособности или состава тела. Есть отдельные данные о восстановлении, но они не обосновывают обязательный приём всем спортсменам."
      ],
      [
        "Практический вывод",
        "Для здорового человека это не первоочередная покупка ради мышечной массы. Сначала важны программа, сон, достаточная энергия и белок. При заболеваниях не используйте спортивные рекомендации вместо лечения."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/"
  },
  {
    "id": "carnitine",
    "name": "L-карнитин",
    "summary": "Перенос жирных кислот и обещания «жиросжигания».",
    "verdict": "Результаты исследований смешанные",
    "sections": [
      [
        "Что делает в организме",
        "Участвует в транспорте жирных кислот в митохондрии. Из этой функции не следует, что дополнительный приём автоматически ускорит потерю жира."
      ],
      [
        "Работоспособность и снижение веса",
        "Исследования спортивных результатов неоднородны. В обзорах по снижению массы встречается небольшой средний эффект, но он не гарантирован и не означает выраженного жиросжигания у здорового тренирующегося. Добавка не заменяет управление рационом и активностью."
      ],
      [
        "Ограничения",
        "Возможны тошнота, спазмы живота, диарея и специфический запах тела. При судорожных расстройствах и заболеваниях почек требуется медицинская оценка. Медицинские показания при дефиците карнитина — отдельная тема, не схема для фитнеса."
      ]
    ],
    "url": "https://ods.od.nih.gov/factsheets/Carnitine-HealthProfessional/"
  }
];
function renderSportsSupplements(){
 const host=document.getElementById('supp-list');if(!host)return;
 const input=document.getElementById('supp-search'),q=(input?.value||'').trim().toLocaleLowerCase('ru');
 const clear=document.getElementById('supp-search-clear');if(clear)clear.hidden=!(input?.value||'').length;
 const rows=FITSIM_SPORTS_SUPPLEMENTS.filter(item=>!q||[item.name,item.summary,...item.sections.flat()].join(' ').toLocaleLowerCase('ru').includes(q));
 const count=document.getElementById('supp-count');if(count)count.textContent='Найдено тем: '+rows.length;
 host.replaceChildren();
 for(const item of rows){
  const card=document.createElement('details');card.className='supp-card';
  const summary=document.createElement('summary'),name=document.createElement('span'),sub=document.createElement('small');
  name.textContent=item.name;sub.textContent=item.summary;summary.append(name,sub);card.appendChild(summary);
  const body=document.createElement('div');body.className='supp-card-body';
  const verdict=document.createElement('p');verdict.className='supp-verdict';verdict.textContent=item.verdict;body.appendChild(verdict);
  for(const [title,text] of item.sections){const section=document.createElement('section'),heading=document.createElement('h3'),paragraph=document.createElement('p');heading.textContent=title;paragraph.textContent=text;section.append(heading,paragraph);body.appendChild(section);}
  const source=document.createElement('a');source.href=item.url;source.target='_blank';source.rel='noopener noreferrer';source.textContent=item.url.includes('ausport')?'Источник: Australian Institute of Sport ↗':'Источник: NIH Office of Dietary Supplements ↗';body.appendChild(source);card.appendChild(body);host.appendChild(card);
 }
 if(!rows.length){const empty=document.createElement('p');empty.className='supp-count';empty.textContent='Ничего не найдено. Попробуйте другое название.';host.appendChild(empty);}
}
function clearSportsSupplementSearch(){const input=document.getElementById('supp-search');if(input){input.value='';renderSportsSupplements();input.focus();}}
window.renderSportsSupplements=renderSportsSupplements;
window.clearSportsSupplementSearch=clearSportsSupplementSearch;

// Sports nutrition notice uses the same information dialog as nutrition cards.
function showSportsSupplementInfo(){
  NUTRIENT_INFO.sportsSupplements={title:'Спортивное питание',body:"Добавки не заменяют рацион, тренировки и сон. Информация предназначена для взрослых и не является индивидуальным назначением. При заболеваниях, приёме лекарств, беременности и грудном вскармливании обсудите добавки с врачом.\n\nМатериалы проверены: 29 октября 2026. Эффект зависит от задачи и условий; наличие карточки не означает рекомендацию покупать добавку."};
  showNutrientInfo('sportsSupplements');
}
window.showSportsSupplementInfo=showSportsSupplementInfo;

/* FitSim: крестик очистки поиска виден только когда в поле есть хотя бы один символ (в т.ч. смайлик или пробел) */
(function(){
  const PAIRS=[['food-search','food-search-clear'],['builder-ex-search','builder-ex-clear'],['enc-search','enc-search-clear'],['kb-food-search','kb-food-search-clear'],['add-ex-search','add-ex-clear'],['supp-search','supp-search-clear']];
  function syncSearchClearButtons(){
    PAIRS.forEach(function(p){
      const input=document.getElementById(p[0]),btn=document.getElementById(p[1]);
      if(!input||!btn)return;
      const empty=input.value.length===0;
      if(btn.hidden!==empty)btn.hidden=empty;
    });
  }
  function clearAddExSearch(){
    const input=document.getElementById('add-ex-search');
    if(input){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}
    syncSearchClearButtons();
  }
  window.syncSearchClearButtons=syncSearchClearButtons;
  window.clearAddExSearch=clearAddExSearch;
  ['input','change','focusin','focusout','keyup','compositionend'].forEach(function(ev){document.addEventListener(ev,syncSearchClearButtons,true);});
  document.addEventListener('click',function(){setTimeout(syncSearchClearButtons,0);setTimeout(syncSearchClearButtons,150);},true);
  window.addEventListener('pageshow',syncSearchClearButtons);
  setInterval(syncSearchClearButtons,300);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',syncSearchClearButtons);else syncSearchClearButtons();
})();


/* Nutrition analytics: calendar grid for day selection. */
(function(){
  let overlay=null,panel=null,previousOverflow='',trigger=null,year=0,month=0,selectedDate=null;
  const isDay=()=>(window.mealAnalyticsPeriod||'day')==='day';
  const dayKey=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  function base(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+(Number(window._nutrOffset)||0));return d;}
  function current(){const d=base();d.setDate(d.getDate()+(Number(window._mealPeriodShift)||0));return d;}
  function close(){
    if(!overlay)return;overlay.remove();overlay=null;panel=null;document.body.style.overflow=previousOverflow;
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
  }
  function choose(d){window._mealPeriodShift=Math.round((dayKey(d)-dayKey(base()))/86400000);close();window.renderMealAnalytics?.();}
  function render(){
    if(!panel)return;
    panel.querySelector('.meal-day-calendar-title').textContent=new Date(year,month,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    const grid=panel.querySelector('.meal-day-calendar-grid');grid.replaceChildren();
    const today=new Date(),offset=(new Date(year,month,1).getDay()+6)%7;
    let entries=[];try{const a=JSON.parse(localStorage.getItem('fs-nutrition')||'[]');if(Array.isArray(a))entries=a;}catch(e){}
    if(typeof nutrEntries!=='undefined'&&Array.isArray(nutrEntries))entries=entries.concat(nutrEntries);
    const logged=new Set(entries.map(e=>String(e.date||'').trim()));
    for(let i=0;i<offset;i++){const blank=document.createElement('span');blank.setAttribute('aria-hidden','true');grid.appendChild(blank);}
    const count=new Date(year,month+1,0).getDate();
    for(let n=1;n<=count;n++){
      const d=new Date(year,month,n),b=document.createElement('button');b.type='button';b.className='meal-day-calendar-date';b.textContent=n;
      const chosen=dayKey(d)===dayKey(selectedDate),now=dayKey(d)===dayKey(today);
      b.classList.toggle('is-selected',chosen);b.classList.toggle('is-today',now);b.setAttribute('aria-pressed',String(chosen));
      if(now)b.setAttribute('aria-current','date');
      const has=logged.has(d.toLocaleDateString('ru-RU'));b.classList.toggle('has-entries',has);
      b.setAttribute('aria-label',d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})+(has?', есть записи питания':''));
      b.onclick=()=>choose(d);grid.appendChild(b);
    }
  }
  function open(){
    if(!isDay()||overlay)return;
    trigger=document.activeElement;previousOverflow=document.body.style.overflow;
    selectedDate=current();year=selectedDate.getFullYear();month=selectedDate.getMonth();
    overlay=document.createElement('div');overlay.id='meal-day-calendar-overlay';
    panel=document.createElement('section');panel.className='meal-day-calendar-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Выбрать день питания');
    panel.innerHTML='<div class="meal-day-calendar-heading">Выбери день</div><div class="meal-day-calendar-nav"><button type="button" class="prev" aria-label="Предыдущий месяц">‹</button><span class="meal-day-calendar-title" aria-live="polite"></span><button type="button" class="next" aria-label="Следующий месяц">›</button></div><div class="meal-day-calendar-week"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div><div class="meal-day-calendar-grid"></div><div class="meal-day-calendar-footer"><button type="button" class="today">Сегодня</button><button type="button" class="cancel">Отмена</button></div>';
    const change=delta=>{const d=new Date(year,month+delta,1);year=d.getFullYear();month=d.getMonth();render();};
    panel.querySelector('.prev').onclick=()=>change(-1);panel.querySelector('.next').onclick=()=>change(1);
    panel.querySelector('.today').onclick=()=>choose(new Date());panel.querySelector('.cancel').onclick=close;
    overlay.onclick=e=>{if(e.target===overlay)close();};overlay.appendChild(panel);document.body.appendChild(overlay);document.body.style.overflow='hidden';
    render();(panel.querySelector('.is-selected')||panel.querySelector('.prev')).focus({preventScroll:true});
  }
  function sync(){
    const l=document.getElementById('meal-period-label');if(!l)return;
    if(isDay()){
      l.classList.add('is-clickable');l.setAttribute('role','button');l.setAttribute('tabindex','0');l.setAttribute('aria-haspopup','dialog');
      const d=current(),today=new Date(),yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1);
      l.textContent=dayKey(d)===dayKey(today)?'Сегодня':dayKey(d)===dayKey(yesterday)?'Вчера':d.toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
    }
  }
  document.addEventListener('click',e=>{if(isDay()&&e.target.closest?.('#meal-period-label')){e.preventDefault();e.stopImmediatePropagation();open();}},true);
  document.addEventListener('keydown',e=>{
    if(overlay&&e.key==='Escape'){e.preventDefault();close();return;}
    if(isDay()&&e.target.id==='meal-period-label'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open();return;}
    if(overlay&&e.key==='Tab'){
      const items=Array.from(panel.querySelectorAll('button')),first=items[0],last=items.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  },true);
  const r=window.renderMealAnalytics;if(typeof r==='function')window.renderMealAnalytics=function(){const result=r.apply(this,arguments);sync();return result;};
  const s=window.setMealAnalyticsPeriod;if(typeof s==='function')window.setMealAnalyticsPeriod=function(){close();const result=s.apply(this,arguments);sync();return result;};
  window.openMealDayPicker=open;window.closeMealDayPicker=close;
  setTimeout(sync,0);window.addEventListener('load',sync);
})();


/* Unified downward-dismiss gesture for FitSim-owned dialogs and sheets. */
(function(){
 const routes=[['#meal-month-picker-sheet','closeMealMonthPicker'],['#meal-year-picker-sheet','closeMealYearPicker'],['.meal-day-calendar-panel','closeMealDayPicker'],['#food-cart-sheet','closeFoodCart'],['#grams-sheet','closeGramsSheet'],['#calendar-note-sheet','closeCalendarNoteSheet'],['#recipe-sheet','closeRecipeSheet'],['#add-recipe-sheet','closeAddRecipeSheet'],['#recipes-panel-sheet','closeRecipesPanel'],['#plans-panel-sheet','closePlansPanel'],['#meal-picker-sheet','closeMealPickerSheet'],['#batch-meal-sheet','closeBatchPanel'],['#prep-voice-panel','closePrepVoicePanel'],['#edit-ex-sheet','closeAllSheets'],['#add-ex-sheet','closeAllSheets'],['#food-picker-sheet','closeAllSheets'],['#exercise-info-overlay .nutrient-info-panel','closeWorkoutExerciseInfo'],['#scheduled-workout-dialog .nutrient-info-panel',null],['.scheduled-calendar-panel',null],['#stats-tip-overlay .nutrient-info-panel',null],['#nutrient-info-overlay .nutrient-info-panel',null],['#danger-confirm-overlay .confirm-dialog',null],['#cal-edit-overlay>.ui-inline-172','closeCalEdit']];
 let g=null,blockedPanel=null,until=0;
 function reset(s){if(s?.panel.isConnected)s.panel.style.translate=s.previous;}
 function dismiss(s){
  if(s.name&&typeof window[s.name]==='function'){window[s.name]();return;}
  const cancel=s.panel.querySelector('.confirm-btn-cancel,.nutrient-info-close,.cancel,.calendar-note-close,.prep-voice-close');
  if(cancel){cancel.click();return;}s.panel.closest('#scheduled-date-calendar')?._close?.();
 }
 document.addEventListener('touchstart',function(e){
  reset(g);g=null;if(e.touches.length!==1||!e.target.closest||e.target.closest('input,textarea,select,[contenteditable="true"],.exe-drag-handle'))return;
  for(const [selector,name] of routes){const panel=e.target.closest(selector);if(!panel||panel.getBoundingClientRect().height<=0)continue;
   let atTop=true;for(let n=e.target;n&&panel.contains(n);n=n.parentElement){if(n.scrollHeight>n.clientHeight+1&&n.scrollTop>1)atTop=false;if(n===panel)break;}
   const p=e.touches[0];g={panel,name,x:p.clientX,y:p.clientY,dy:0,decided:false,dragging:false,atTop,previous:panel.style.translate};e.stopImmediatePropagation();break;
  }
 },{capture:true,passive:true});
 document.addEventListener('touchmove',function(e){
  if(!g)return;e.stopImmediatePropagation();if(e.touches.length!==1){reset(g);g=null;return;}
  const p=e.touches[0],dx=p.clientX-g.x,dy=p.clientY-g.y;
  if(!g.decided){if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;g.decided=true;g.dragging=g.atTop&&dy>0&&dy>Math.abs(dx)*1.2;}
  if(!g.dragging)return;g.dy=Math.max(0,dy);if(e.cancelable)e.preventDefault();g.panel.style.translate='0 '+Math.min(g.dy,window.innerHeight)+'px';
 },{capture:true,passive:false});
 document.addEventListener('touchend',function(e){
  if(!g)return;const s=g;g=null;e.stopImmediatePropagation();reset(s);
  if(s.dragging&&s.dy>12){blockedPanel=s.panel;until=Date.now()+450;if(e.cancelable)e.preventDefault();if(s.dy>=72)dismiss(s);}
 },{capture:true,passive:false});
 document.addEventListener('touchcancel',function(e){if(g){reset(g);g=null;e.stopImmediatePropagation();}},{capture:true,passive:true});
 document.addEventListener('click',function(e){if(Date.now()<until&&blockedPanel?.contains(e.target)&&e.isTrusted){e.preventDefault();e.stopImmediatePropagation();}},true);
})();






(function(){
 function bindAiMicrophone(){
  const button=document.getElementById('ai-voice-btn');if(!button)return;
  button.onclick=function(){
   const input=document.getElementById('ai-input');if(!input)return;
   window.fsVoice.toggle('ai-input',{button,valid:()=>currentPage==='ai'&&input.isConnected,onText:text=>{input.value=input.value.trim()?input.value.trimEnd()+' '+text:text;input.dispatchEvent(new Event('input',{bubbles:true}));}});
  };
 }
 if(document.readyState==='complete')bindAiMicrophone();else window.addEventListener('load',bindAiMicrophone,{once:true});
})();

/* ==================== ПОЛЕЗНАЯ СТАТИСТИКА ====================
   Сила: расчётный максимум по лучшему подходу упражнения.
   Нагрузка: рабочие подходы по группам мышц за последние 7 дней.
   Регулярность: тренировки за текущую неделю и месяц.
   Тоннаж не используется.
================================================================ */

function fsStatsDateKey(value) {
  const parts = String(value || '').split(',')[0].trim().split('.');
  return parts.length === 3 ? parts[2] + '-' + parts[1].padStart(2, '0') + '-' + parts[0].padStart(2, '0') : String(value || '');
}

function fsStatsBestSet(sets) {
  if (!Array.isArray(sets)) return null;
  let best = null;
  sets.forEach(set => {
    const kg = Number(set.kg) || 0;
    const reps = Number(set.r) || 0;
    if (kg <= 0 || reps <= 0) return;
    const e1rm = kg * (1 + reps / 30);
    if (!best || e1rm > best.e1rm) best = { kg, reps, e1rm };
  });
  return best;
}

function fsStatsExerciseHistory(name) {
  const all = [];
  if (Array.isArray(exlog[name])) all.push(...exlog[name]);
  if (Array.isArray(diary)) {
    diary.forEach(entry => {
      if (!entry || !Array.isArray(entry.exerciseDetails)) return;
      entry.exerciseDetails.forEach(ex => {
        if (String(ex.name || ex.n || '') !== name) return;
        const sets = Array.isArray(ex.sets) ? ex.sets : [];
        if (!sets.length) return;
        const best = fsStatsBestSet(sets);
        if (!best) return;
        all.push({ date: entry.date, kg: best.kg, r: best.reps, s: sets.length });
      });
    });
  }
  const seen = new Set();
  return all
    .filter(item => {
      const key = fsStatsDateKey(item.date) + '|' + item.kg + '|' + item.r + '|' + item.s;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => fsStatsDateKey(b.date).localeCompare(fsStatsDateKey(a.date)));
}

function fsStatsRenderStrength() {
  const wrap = document.getElementById('strength-progress');
  const select = document.getElementById('strength-select');
  if (!wrap || !select) return;

  const names = Object.keys(exlog).sort((a, b) => a.localeCompare(b, 'ru'));
  const current = select.value;
  select.innerHTML = '<option value="">— Выбери упражнение —</option>' +
    names.map(name => `<option value="${name}" ${name === current ? 'selected' : ''}>${name}</option>`).join('');

  const name = select.value;
  const history = name ? fsStatsExerciseHistory(name) : [];

  if (!history.length) {
    wrap.innerHTML = '<div class="fs-stats-empty">Выбери упражнение с весом, чтобы увидеть расчётный максимум.</div>';
    return;
  }

  const points = history
    .map(item => {
      const best = fsStatsBestSet([{ kg: item.kg, r: item.r }]);
      return best ? { date: item.date, e1rm: best.e1rm } : null;
    })
    .filter(Boolean)
    .sort((a, b) => fsStatsDateKey(a.date).localeCompare(fsStatsDateKey(b.date)));

  const currentPoint = points[points.length - 1];
  const monthAgo = new Date();
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  const monthKey = monthAgo.toISOString().slice(0, 10);
  const monthPoint = [...points].reverse().find(point => fsStatsDateKey(point.date) <= monthKey) || points[0];
  const delta = currentPoint.e1rm - monthPoint.e1rm;

  const max = Math.max(...points.map(point => point.e1rm));
  const min = Math.min(...points.map(point => point.e1rm));
  const range = Math.max(1, max - min);
  const bars = points.slice(-14).map(point => {
    const height = 8 + Math.round(((point.e1rm - min) / range) * 44);
    return `<div class="fs-strength-bar" title="${point.date}: ${point.e1rm.toFixed(1)} кг"><span style="height:${height}px"></span></div>`;
  }).join('');

  const deltaClass = delta > 0.5 ? 'up' : delta < -0.5 ? 'down' : '';
  const deltaText = Math.abs(delta) < 0.05 ? 'без изменений' : (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(1) + ' кг';

  wrap.innerHTML = `
    <div class="fs-strength-top">
      <div>
        <div class="fs-strength-value">${currentPoint.e1rm.toFixed(0)}<span> кг</span></div>
        <div class="fs-strength-label">расчётный максимум</div>
      </div>
      <div class="fs-strength-delta ${deltaClass}">${deltaText}</div>
    </div>
    <div class="fs-strength-chart">${bars}</div>
    <div class="fs-stats-note">По лучшему подходу. Растёт при увеличении веса или повторений.</div>
  `;
}

function fsStatsRenderMuscleWeek() {
  const wrap = document.getElementById('muscle-week');
  if (!wrap) return;

  const labels = { chest: 'Грудь', back: 'Спина', legs: 'Ноги', shoulders: 'Плечи', biceps: 'Бицепс', triceps: 'Трицепс', glutes: 'Ягодицы', abs: 'Пресс', forearms: 'Предплечья' };
  const counts = {};
  Object.keys(labels).forEach(key => counts[key] = 0);

  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 6);
  weekAgo.setHours(0, 0, 0, 0);
  const weekAgoKey = weekAgo.toISOString().slice(0, 10);

  if (Array.isArray(diary)) {
    diary.forEach(entry => {
      if (!entry || fsStatsDateKey(entry.date) < weekAgoKey) return;
      const exercises = Array.isArray(entry.exerciseDetails) && entry.exerciseDetails.length
        ? entry.exerciseDetails
        : calendarWorkoutExercises(entry);
      exercises.forEach(ex => {
        const category = typeof workoutExerciseCategory === 'function' ? workoutExerciseCategory(ex) : ex.category;
        if (!labels[category]) return;
        const sets = Array.isArray(ex.sets) ? ex.sets : [];
        counts[category] += sets.filter(set => Number(set.r) > 0).length || 1;
      });
    });
  }

  const max = Math.max(10, ...Object.values(counts));
  const rows = Object.keys(labels).map(key => {
    const value = counts[key];
    const width = Math.round((value / max) * 100);
    return `
      <div class="fs-muscle-row">
        <span class="fs-muscle-name">${labels[key]}</span>
        <div class="fs-muscle-track"><span style="width:${value ? width : 0}%"></span></div>
        <span class="fs-muscle-count">${value}</span>
      </div>
    `;
  }).join('');

  wrap.innerHTML = rows;
}

function fsStatsRenderConsistency() {
  const wrap = document.getElementById('training-consistency');
  if (!wrap) return;

  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  weekStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  let week = 0;
  let month = 0;
  if (Array.isArray(diary)) {
    diary.forEach(entry => {
      if (!entry) return;
      const iso = fsStatsDateKey(entry.date);
      const date = new Date(iso + 'T00:00:00');
      if (isNaN(date.getTime())) return;
      if (date >= weekStart) week++;
      if (date >= monthStart) month++;
    });
  }

  const weekWord = week === 1 ? 'тренировка' : week >= 2 && week <= 4 ? 'тренировки' : 'тренировок';
  const monthWord = month === 1 ? 'тренировка' : month >= 2 && month <= 4 ? 'тренировки' : 'тренировок';
  const note = week === 0 ? 'На этой неделе пока нет тренировок.' : week < 3 ? 'Хорошее начало недели.' : 'Отличная регулярность.';

  wrap.innerHTML = `
    <div class="fs-consistency-row">
      <div><div class="fs-consistency-value">${week}</div><div class="fs-consistency-label">${weekWord} на этой неделе</div></div>
      <div><div class="fs-consistency-value">${month}</div><div class="fs-consistency-label">${monthWord} в этом месяце</div></div>
    </div>
    <div class="fs-stats-note">${note}</div>
  `;
}

function renderUsefulStats() {
  fsStatsRenderStrength();
  fsStatsRenderMuscleWeek();
  fsStatsRenderConsistency();
}
window.renderUsefulStats = renderUsefulStats;
