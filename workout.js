var builderActiveTab = 'muscles';
// Дата тренировки: прошедшая, сегодняшняя или будущая для подготовки плана (локальная).
let workoutDateISO = '';
let activeScheduledWorkoutId=null,scheduledWorkoutEditing=false;
function workoutTodayISO(){
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function validWorkoutDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||'')) return false;
  const [y,m,d]=value.split('-').map(Number), date=new Date(y,m-1,d);
  return date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d;
}
function workoutDiaryDate(){
  if(!validWorkoutDate(workoutDateISO)) return null;
  return workoutDateISO.split('-').reverse().join('.');
}
function syncWorkoutDateInputs(){
  if(!workoutDateISO) workoutDateISO=workoutTodayISO();
  ['builder-workout-date','execute-workout-date'].forEach(id=>{
    const input=document.getElementById(id);
    if(input){
      input.removeAttribute('max');
      // У input[type=date] допустим только ISO-формат YYYY-MM-DD.
      input.value=validWorkoutDate(workoutDateISO)?workoutDateISO:workoutTodayISO();
    }
  });
  const dateBtn=document.querySelector('.builder-date-btn');
  if(dateBtn){
    const isPast=validWorkoutDate(workoutDateISO) && workoutDateISO<workoutTodayISO();
    dateBtn.classList.toggle('is-past',isPast);
    const label='Дата тренировки: '+workoutDateISO.split('-').reverse().join('.');
    dateBtn.title=label; dateBtn.setAttribute('aria-label',label);
  }
  const button=document.getElementById('save-past-workout-btn');
  if(button) button.hidden=!(validWorkoutDate(workoutDateISO) && workoutDateISO<workoutTodayISO());
}
function setWorkoutDate(value){
  if(!validWorkoutDate(value)){
    toast('Укажи корректную дату тренировки');
    syncWorkoutDateInputs(); return;
  }
  workoutDateISO=value;
  syncWorkoutDateInputs();
  saveWorkoutFlowState();
  if(currentWtScreen==='builder')updateBldStartBar();
  if(currentWtScreen==='execute')renderExecute();
}
window.setWorkoutDate=setWorkoutDate;
function workoutEntryDateKey(entry){
  const value=String(entry.date||'').split(',')[0].trim();
  const parts=value.split('.');
  return parts.length===3 ? `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}` : value;
}
function sortWorkoutRecords(diaryEntries,exerciseLog){
  diaryEntries.sort((a,b)=>workoutEntryDateKey(b).localeCompare(workoutEntryDateKey(a)));
  Object.values(exerciseLog).forEach(entries=>{
    if(Array.isArray(entries)) entries.sort((a,b)=>workoutEntryDateKey(a).localeCompare(workoutEntryDateKey(b)));
  });
}
function savePastWorkout(){
  if(!validWorkoutDate(workoutDateISO) || workoutDateISO>=workoutTodayISO()){
    toast('Для переноса старой тренировки выбери прошедшую дату'); return;
  }
  if(!customWt.length){toast('Добавь упражнения');return;}
  if(!confirm(`Сохранить тренировку за ${workoutDiaryDate()}? Все указанные подходы будут записаны как выполненные. Проверь вес и повторения перед сохранением.`)) return;
  customWt.forEach(ex=>{
    if(!Array.isArray(ex.sets_data)) ex.sets_data=Array.from({length:ex.s||1},()=>({r:ex.r||1,kg:ex.kg||0,done:false}));
    ex.sets_data.forEach(set=>set.done=true); ex.done=true;
  });
  saveWorkoutFlowState();
  finishCustomWorkout();
}
window.savePastWorkout=savePastWorkout;

// workout.js — Тренировки: база упражнений, конструктор, выполнение

// ==================== БАЗА УПРАЖНЕНИЙ ====================
const ENCYCLOPEDIA = {
  "biceps":[{"n":"Концентрированные сгибания на бицепс"},{"n":"Сгибание в стиле молоток на скамье Скотта"},{"n":"Сгибание рук в блоке лёжа"},{"n":"Сгибание рук в блоке сидя на корточках"},{"n":"Сгибание рук в кроссовере"},{"n":"Сгибание рук в тренажёре"},{"n":"Сгибание рук на скамье Скотта в блоке"},{"n":"Сгибание одной руки с гантелью на скамье Скотта"},{"n":"Сгибание рук с гантелями стоя, одновременное или поочерёдное"},{"n":"Сгибание рук с гантелями хватом молот"},{"n":"Сгибание рук с разворотом сидя на наклонной скамье"},{"n":"Сгибание рук сидя на наклонной скамье, вместе или поочерёдно"},{"n":"Сгибание рук со штангой или гантелями лёжа на наклонной скамье"},{"n":"Сгибание рук со штангой на скамье Скотта"},{"n":"Сгибание рук со штангой с армбластером"},{"n":"Сгибание руки сидя от колена"},{"n":"Сгибания рук с разворотом стоя или сидя"},{"n":"Сгибания рук со штангой EZ-грифом параллельным хватом"},{"n":"Сгибания рук стоя в кроссовере, «проповедник»"}],
  "chest":[{"n":"Жим в кроссовере горизонтально"},{"n":"Жим в рычажном тренажёре"},{"n":"Жим в Смите лёжа"},{"n":"Жим в Смите под наклоном"},{"n":"Жим гантелей лёжа"},{"n":"Жим гантелей под наклоном"},{"n":"Жим Свенда с гантелями лёжа или под наклоном"},{"n":"Жим штанги лёжа под наклоном"},{"n":"Жим штанги лёжа"},{"n":"Отжимания на брусьях"},{"n":"Отжимания широким хватом"},{"n":"Пуловер лёжа на скамье"},{"n":"Разведение гантелей"},{"n":"Сведение рук в кроссовере снизу"},{"n":"Сведение рук в кроссовере стоя или лёжа"},{"n":"Сведение рук в тренажёре"}],
  "legs":[{"n":"Сгибание ног лёжа"},{"n":"Сгибание ног сидя"},{"n":"Сгибание ног стоя"},{"n":"Жим платформы носками"},{"n":"Подъём на носки сидя в тренажёре"},{"n":"Подъём на носки стоя"},{"n":"Разгибание ног в тренажёре сидя"},{"n":"Разгибание ног в тренажёре одной ногой"},{"n":"Воздушные приседания"},{"n":"Выпады вперёд с гантелями"},{"n":"Выпады назад"},{"n":"Выпады в тренажёре Смита"},{"n":"Гакк-приседания"},{"n":"Жим ногами в тренажёре","desc":"Жим платформы двумя ногами для мышц передней поверхности бедра и ягодиц.","tech":"Прижмите спину и таз к спинке, поставьте стопы на платформу. Опускайте её, пока таз остаётся на сиденье, ведите колени в направлении носков. Выжимайте платформу плавно, не выпрямляя колени резко."},{"n":"Жим ногами одной ногой"},{"n":"Зашагивания на тумбу с гантелями"},{"n":"Приседания в тренажёре Смита"},{"n":"Приседания с гантелями"},{"n":"Приседания со штангой"},{"n":"Фронтальные приседания со штангой"},{"n":"Становая тяга: классика, сумо, трап-гриф"},{"n":"Приведение бедра стоя в тренажёре"},{"n":"Сведение ног сидя в тренажёре"}],
  "glutes":[{"n":"Доброе утро (Good Morning)"},{"n":"Мёртвая тяга на прямых ногах"},{"n":"Румынская тяга"},{"n":"Румынская тяга с гантелями"},{"n":"Румынская тяга в тренажёре Смита"},{"n":"Становая тяга на одной ноге с гантелями"},{"n":"Болгарские приседания"},{"n":"Выпады в Смите с акцентом на ягодицы"},{"n":"Выпады вперёд с акцентом на ягодицы"},{"n":"Выпады на месте с наклоном корпуса"},{"n":"Подъёмы на платформу"},{"n":"Гиперэкстензия с акцентом на ягодицы"},{"n":"Краб с резинкой"},{"n":"Ласточка"},{"n":"Махи ногой в сторону"},{"n":"Отведение бедра стоя в тренажёре"},{"n":"Отведение ноги в сторону в кроссовере"},{"n":"Отведение ноги назад в блоке"},{"n":"Отведение ноги назад в упоре на руках"},{"n":"Отведение ноги вверх на блоке"},{"n":"Отведение ног в тренажёре сидя"},{"n":"Разведение бёдер сидя с резинкой"},{"n":"Разведение ног с резинкой в ягодичном мостике"},{"n":"Разгибание бедра стоя в тренажёре"},{"n":"Хип-траст на скамье"},{"n":"Ягодичный мост в тренажёре"},{"n":"Ягодичный мост в тренажёре Смита на скамье"},{"n":"Ягодичный мост лёжа на полу"}],
  "shoulders":[{"n":"Армейский жим стоя"},{"n":"Жим гантелей сидя или стоя"},{"n":"Жим Арнольда"},{"n":"Жим вверх перед собой в тренажёре"},{"n":"Махи гантелями в стороны стоя или сидя"},{"n":"Махи гантелью одной рукой в сторону"},{"n":"Отведение рук в стороны в тренажёре"},{"n":"Махи гантелями перед собой"},{"n":"Подъём гантелей перед собой лёжа на наклонной скамье"},{"n":"Face Pull с резинкой"},{"n":"Обратная бабочка в тренажёре"},{"n":"Разведения гантелей в наклоне нейтральным хватом"},{"n":"Махи на заднюю дельту лёжа грудью на наклонной скамье"},{"n":"Разведения на задние дельты в наклоне с резинкой"},{"n":"Отведение руки в сторону в наклоне на блоке"},{"n":"Тяга штанги к подбородку"},{"n":"Тяга нижнего блока к подбородку"}],
  "back":[{"n":"Подтягивания широким прямым хватом к груди"},{"n":"Подтягивания параллельным хватом"},{"n":"Подтягивания узким обратным хватом"},{"n":"Тяга верхнего блока широким прямым хватом к груди"},{"n":"Тяга верхнего блока параллельным узким хватом к груди"},{"n":"Тяга верхнего блока обратным хватом к груди"},{"n":"Вертикальная тяга в Хаммере"},{"n":"Горизонтальная тяга блока сидя узким хватом"},{"n":"Тяга нижнего блока параллельным хватом"},{"n":"Горизонтальная рычажная тяга в Хаммере"},{"n":"Тяга Т-грифа с упором грудью"},{"n":"Тяга гантели одной рукой в упоре на скамье"},{"n":"Тяга штанги в наклоне прямым хватом"},{"n":"Тяга штанги в наклоне обратным хватом"},{"n":"Тяга Т-грифа в наклоне"},{"n":"Пуловер на верхнем блоке стоя"},{"n":"Шраги с гантелями"}],
  "triceps":[{"n":"Жим лёжа узким хватом"},{"n":"Жим лёжа узким хватом в тренажёре Смита"},{"n":"Отжимания на брусьях"},{"n":"Отжимания на брусьях в гравитроне узким хватом"},{"n":"Отжимания с узкой постановкой рук"},{"n":"Обратные отжимания от скамьи"},{"n":"Разгибание рук на верхнем блоке"},{"n":"Разгибание рук на блоке с V-образной рукоятью и канатом"},{"n":"Разгибание одной руки в блоке"},{"n":"Французский жим лёжа"},{"n":"Разгибание рук из-за головы в кроссовере"},{"n":"Разгибание рук из-за головы в нижнем блоке"},{"n":"Разгибание одной руки с гантелью из-за головы стоя или сидя"},{"n":"Разгибание одной руки с гантелью лёжа"}],
  "abs":[{"n":"Планка","desc":"Статическое упражнение для мышц живота и стабилизаторов корпуса.","tech":"Поставьте локти под плечи, упритесь носками в пол. Удерживайте корпус в прямой линии, не прогибайте поясницу и дышите ровно."},{"n":"Боковая планка","desc":"Статическое упражнение с акцентом на боковые мышцы живота.","tech":"Лягте на бок, поставьте локоть под плечо и выпрямите ноги. Положите стопы одна на другую или поставьте верхнюю чуть впереди для устойчивости. Упритесь предплечьем в пол и поднимите таз так, чтобы плечи, таз и стопы образовали прямую линию. Дышите ровно. Плавно опуститесь и повторите на другой стороне."},{"n":"Частичный подъём туловища лёжа на полу","desc":"Короткие скручивания на полу для прямой мышцы живота.","tech":"Лягте на спину, согните колени. На выдохе слегка оторвите лопатки от пола, не тяните голову руками. Плавно опуститесь."},{"n":"Скручивания лёжа на наклонной скамье","desc":"Скручивания на наклонной скамье для мышц живота.","tech":"Зафиксируйте ноги и на выдохе приблизьте рёбра к тазу. Не разгоняйтесь и плавно вернитесь в исходное положение."},{"n":"Скручивания в верхнем блоке стоя на коленях","desc":"Скручивания с сопротивлением верхнего блока для мышц живота.","tech":"Встаньте на колени и удерживайте канат у головы. На выдохе направьте рёбра к тазу, не тяните рукоять руками. Плавно выпрямитесь."},{"n":"Обратные скручивания","desc":"Скручивания с подъёмом таза за счёт мышц живота.","tech":"Лягте на спину и согните ноги. Подкрутите таз, слегка отрывая его от пола, затем медленно опуститесь без маха ногами."},{"n":"Подъём ног в висе на локтях","desc":"Подъём ног в упоре на предплечьях для мышц живота.","tech":"Упритесь предплечьями в подушки. Поднимайте колени или ноги без раскачки, слегка подкручивая таз. Опускайте ноги подконтрольно."},{"n":"Поочерёдный подъём ног лёжа на спине","desc":"Поочерёдный подъём ног с удержанием корпуса в стабильном положении.","tech":"Лягте на спину и поднимайте по одной ноге. Опускайте её только до уровня, на котором поясница не начинает прогибаться. Чередуйте стороны."},{"n":"Вакуум","desc":"Дыхательное упражнение на контроль мышц живота.","tech":"После спокойного выдоха мягко втяните живот. Не задерживайте дыхание до дискомфорта: расслабьте живот и вернитесь к обычному дыханию."}],
  "forearms":[{"n":"Сгибание кистей со штангой в упоре сидя","desc":"Сгибание запястий со штангой для мышц внутренней стороны предплечья.","tech":"Сядьте, положите предплечья на опору ладонями вверх, а кисти оставьте за краем. Поднимайте и опускайте гриф движением только в запястьях."},{"n":"Сгибание кисти с гантелью в упоре","desc":"Сгибание запястья с гантелью для мышц внутренней стороны предплечья.","tech":"Положите предплечье на опору ладонью вверх. Сгибайте кисть без движения локтя и плавно опускайте гантель. Повторите другой рукой."},{"n":"Разгибание кисти с гантелью в упоре","desc":"Разгибание запястья с гантелью для мышц тыльной стороны предплечья.","tech":"Положите предплечье на опору ладонью вниз. Поднимайте тыльную сторону кисти, не отрывая предплечье. Медленно опустите гантель и смените руку."},{"n":"Сгибание кистей со штангой за спиной стоя","desc":"Сгибание запястий со штангой за спиной для мышц предплечий.","tech":"Встаньте прямо, держите гриф за бёдрами. Сгибайте кисти, не раскачивая корпус и не поднимая плечи. Плавно опускайте гриф."}]
};
for(const [cat,exs] of Object.entries(ENCYCLOPEDIA)){
  ALL_EXERCISES[cat]=exs.map(ex=>({...ex,s:3,r:12,kg:0,k:30,desc:ex.desc||'',tech:ex.tech||''}));
}
if(!ALL_EXERCISES.glutes)ALL_EXERCISES.glutes=[];
if(!ALL_EXERCISES.glutes.find(e=>e.n==='Ягодичный мостик со штангой')) ALL_EXERCISES.glutes.push({n:'Ягодичный мостик со штангой',s:3,r:15,kg:20,k:40,desc:"Подъём таза со штангой с акцентом на ягодичные мышцы.",tech:"Лягте на спину, согните колени, поставьте стопы на пол и расположите гриф с мягкой накладкой на сгибе бёдер. Поднимите таз за счёт ягодиц, не прогибая поясницу, затем плавно опустите."});
if(!ALL_EXERCISES.back.find(e=>e.n==='Тяга горизонтального блока к поясу')) ALL_EXERCISES.back.push({n:'Тяга горизонтального блока к поясу',s:3,r:10,kg:50,k:45,desc:"Горизонтальная тяга сидя для мышц спины. Рукоять движется к поясу, а корпус остаётся устойчивым.",tech:"Сядьте лицом к блоку, упритесь стопами в платформу и слегка согните колени. Возьмите рукоять и выпрямите корпус. На выдохе потяните рукоять к поясу, ведя локти назад. На вдохе плавно выпрямите руки, позволяя лопаткам разойтись, но не округляя поясницу."});


// ==================== УПРАВЛЕНИЕ ПОТОКОМ ТРЕНИРОВКИ ====================
function saveWorkoutFlowState(){
  const state = {
    currentWtScreen,
    workoutDateISO: workoutDateISO || workoutTodayISO(),
    activeScheduledWorkoutId,scheduledWorkoutEditing,
    customWt,
    editMode,
    workoutTitle: document.getElementById('exe-title')?.textContent || 'Тренировка',
    builderTitle: document.getElementById('wt-name-input')?.value || '',
    pickerChecked: pickerChecked ? Object.fromEntries(Object.entries(pickerChecked).map(([k,v]) => [k, Array.from(v)])) : {},
    pickerParams: pickerParams || {},
    activeMuscle: activeMuscle || null
  };
  localStorage.setItem('fs-workout-flow-state', JSON.stringify(state));
  checkpointScheduledWorkout();
}
function restoreWorkoutFlowState(){
  try {
    const state = JSON.parse(localStorage.getItem('fs-workout-flow-state') || '{}');
    if (!state || typeof state !== 'object') return false;
    workoutDateISO=validWorkoutDate(state.workoutDateISO)?state.workoutDateISO:workoutTodayISO();
    activeScheduledWorkoutId=typeof state.activeScheduledWorkoutId==='string'?state.activeScheduledWorkoutId:null;
    scheduledWorkoutEditing=!!state.scheduledWorkoutEditing;
    syncWorkoutDateInputs();
    if (Array.isArray(state.customWt)) customWt = state.customWt;
    if (typeof state.editMode === 'boolean') editMode = state.editMode;
    if (state.builderTitle && document.getElementById('wt-name-input')) document.getElementById('wt-name-input').value = state.builderTitle;
    if (state.workoutTitle && document.getElementById('exe-title')) document.getElementById('exe-title').textContent = state.workoutTitle;
    currentWtScreen = state.currentWtScreen || (customWt.length ? 'execute' : 'home');
    if (state.pickerChecked) {
      pickerChecked = {};
      for (let [cat, arr] of Object.entries(state.pickerChecked)) {
        pickerChecked[cat] = new Set(arr);
      }
    }
    if (state.pickerParams) pickerParams = state.pickerParams;
    if (state.activeMuscle) activeMuscle = state.activeMuscle;
    return true;
  } catch(e) {
    return false;
  }
}
function clearWorkoutFlowState(){
  activeScheduledWorkoutId=null;scheduledWorkoutEditing=false;
  workoutDateISO='';
  syncWorkoutDateInputs();
  localStorage.removeItem('fs-workout-flow-state');
}

// FIX: добавлен beforeunload для активной тренировки
window.addEventListener('beforeunload', (e) => {
  if (currentWtScreen === 'execute' && customWt.length > 0 && customWt.some(ex => !ex.done)) {
    e.preventDefault();
    e.returnValue = 'У вас есть незавершённая тренировка. Точно хотите покинуть страницу?';
    return e.returnValue;
  }
});


// Автосохранение активной тренировки при сворачивании/закрытии приложения
function autoSaveActiveWorkout(){
  try{
    if(Array.isArray(customWt) && customWt.length && (currentWtScreen==='execute' || currentWtScreen==='builder' || currentWtScreen==='add')){
      const a=document.activeElement;
      if(a && typeof a.blur==='function' && a.tagName==='INPUT') a.dispatchEvent(new Event('change',{bubbles:true}));
      saveWorkoutFlowState();
    }
  }catch(e){ console.error('Автосохранение не удалось:', e); }
}
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') autoSaveActiveWorkout(); });
window.addEventListener('pagehide', autoSaveActiveWorkout);

// ==================== КОНСТРУКТОР ТРЕНИРОВКИ ====================
let pickerChecked={}, pickerParams={}, activeMuscle=null;

function showWtScreen(screen){
  syncWorkoutDateInputs();
  currentWtScreen=screen; saveWorkoutFlowState(); updateCtaLabel();
  ['wt-home','wt-builder','wt-execute'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.style.display=(id==='wt-'+screen)?'block':'none';
  });
  const titles={home:'Тренировка',builder:'Создать тренировку',execute:'Выполнение'};
  const hdr=document.getElementById('header-title'); if(hdr) hdr.textContent=titles[screen]||'FitSim';
  const scrollArea=document.querySelector('.scroll-area'); if(scrollArea) scrollArea.scrollTop=0;
  const cta=document.querySelector('.bottom-cta'); if(cta) cta.style.display='none';
  if(screen==='home'){ renderSavedWts();renderScheduledWorkouts(); }
  if(screen==='builder'){
    if(!pickerChecked||Object.keys(pickerChecked).length===0) initBuilder();
    else { renderMuscleGrid(); if(activeMuscle) renderExPicker(activeMuscle); updateBldStartBar(); }
    if(typeof renderProgramTags==='function') renderProgramTags();
    if(typeof renderBuilderTabs==='function') renderBuilderTabs();
    if(typeof renderFrequentExs==='function') renderFrequentExs();
  }
  if(screen==='execute'){ editMode=false; renderExecute(); }
}
window.showWtScreen = showWtScreen;

function renderSavedWts(){
  const card=document.getElementById('saved-wt-card'),list=document.getElementById('saved-wt-list'),cnt=document.getElementById('saved-wt-count');
  savedWts=JSON.parse(localStorage.getItem('fs-saved-wts')||'[]');
  if(!savedWts.length){if(card)card.style.display='none';return;}
  if(card)card.style.display='block';
  if(cnt)cnt.textContent=savedWts.length+(savedWts.length===1?' шаблон':savedWts.length<5?' шаблона':' шаблонов');
  if(list) list.innerHTML=savedWts.map((wt,i)=>`<div class="saved-wt-item"><div class="saved-wt-info"><div class="saved-wt-name">${wt.name||'Тренировка '+(i+1)}</div><div class="saved-wt-meta">${wt.exercises.length} упражнений</div></div><div class="saved-wt-btns"><button class="saved-wt-start" onclick="loadSavedWt(${i})">▶ Начать</button><button class="saved-wt-del" onclick="deleteSavedWt(${i})">✕</button></div></div>`).join('');
}
window.renderSavedWts = renderSavedWts;

function saveWtTemplate(){
  if(!customWt.length){toast('Добавь упражнения сначала');return;}
  const name=(document.getElementById('wt-name-input')?.value||'').trim()||'Тренировка '+new Date().toLocaleDateString('ru');
  savedWts.push({name,exercises:customWt.map(e=>({n:e.n,category:workoutExerciseCategory(e),s:e.s,r:e.r,kg:e.kg,...(e.ss?{ss:e.ss}:{})}))});
  localStorage.setItem('fs-saved-wts',JSON.stringify(savedWts));
  toast('💾 Шаблон сохранён!');
  renderSavedWts();
}
window.saveWtTemplate = saveWtTemplate;

function loadSavedWt(idx){
  const wt=savedWts[idx]; if(!wt)return;
  activeScheduledWorkoutId=null;scheduledWorkoutEditing=false;
  workoutDateISO=workoutTodayISO();
  customWt=wt.exercises.map(e=>({...e,sets_data:new Array(e.s).fill(false).map(()=>({r:e.r,kg:e.kg,done:false})),done:false}));
  showWtScreen('execute');
  document.getElementById('exe-title').textContent=wt.name||'Тренировка';
}
window.loadSavedWt = loadSavedWt;

function deleteSavedWt(idx){
  if(!confirm('Удалить сохранённый шаблон?'))return;
  savedWts.splice(idx,1);
  localStorage.setItem('fs-saved-wts',JSON.stringify(savedWts));
  renderSavedWts();
  toast('Шаблон удалён');
}
window.deleteSavedWt = deleteSavedWt;

function initBuilder(){
  activeScheduledWorkoutId=null;scheduledWorkoutEditing=false;
  activeMuscle=null; pickerChecked={}; pickerParams={};
  const builderEl=document.getElementById('wt-builder');
  if(builderEl){
    builderEl.classList.remove('has-muscle-picker','has-selection');
    builderEl.removeAttribute('data-mode');
  }
  document.querySelectorAll('.muscle-tile').forEach(t=>t.classList.remove('active-muscle'));
  const picker=document.getElementById('ex-picker'),bar=document.getElementById('bld-start-bar'),ni=document.getElementById('wt-name-input');
  if(picker) picker.style.display='none';
  if(bar) bar.style.display='none';
  if(ni) ni.value='';
  if(typeof builderActiveTab!=='undefined') builderActiveTab='muscles';
  const libraryGrid=document.getElementById('muscle-grid');if(libraryGrid)libraryGrid.hidden=false;
  renderMuscleGrid();
  if(typeof renderProgramTags==='function') renderProgramTags();
  if(typeof renderBuilderTabs==='function') renderBuilderTabs();
  if(typeof renderFrequentExs==='function') renderFrequentExs();
  const ms=document.getElementById('builder-muscle-section'); if(ms)ms.style.display='';
  const fs=document.getElementById('builder-fav-section'); if(fs)fs.style.display='none';
}

function renderMuscleGrid(){
  const grid=document.getElementById('muscle-grid'); if(grid)grid.innerHTML='';
  renderExPicker(activeMuscle);
}
function selectMuscle(cat){
  activeMuscle=cat;
  if(cat!=='all'&&!pickerChecked[cat]) pickerChecked[cat]=new Set();
  renderExPicker(cat);
  const scroller=document.querySelector('.scroll-area'); if(scroller) scroller.scrollTop=0; window.scrollTo(0,0);
}
window.selectMuscle = selectMuscle;

function backToMuscleGroups(){
  activeMuscle=null;
  const builder=document.getElementById('wt-builder');
  if(builder) builder.classList.remove('has-muscle-picker');
  const picker=document.getElementById('ex-picker');
  if(picker) picker.style.display='none';
  renderMuscleGrid();
}
window.backToMuscleGroups=backToMuscleGroups;

function getLastExerciseTemplate(name, fallback){
  const history=Array.isArray(exlog?.[name])?exlog[name]:[], last=history.at(-1), raw=last?.setsData||last?.sets_data;
  const setsData=Array.isArray(raw)&&raw.length?raw.map(x=>({r:Math.max(1,Number(x.r)||1),kg:Math.max(0,Math.round(Number(x.kg)||0)),done:false})):null;
  return {s:setsData?setsData.length:Math.max(1,Number(last?.s)||Number(fallback.s)||3),r:setsData?setsData[0].r:Math.max(1,Number(last?.r)||Number(fallback.r)||12),kg:setsData?setsData[0].kg:Math.max(0,Math.round(Number(last?.kg)||Number(fallback.kg)||0)),lastSetsData:setsData};
}

function getExerciseImage(name){
  const images=window.EXERCISE_IMAGES;
  return images && Object.prototype.hasOwnProperty.call(images,name) ? images[name] : '';
}

function renderBuilderMuscleBack(){
  const picker=document.getElementById('ex-picker');
  if(!picker) return;
  let btn=document.getElementById('builder-muscles-back');
  if(!btn){
    btn=document.createElement('button');
    btn.id='builder-muscles-back';
    btn.type='button';
    btn.className='builder-muscles-back';
    btn.textContent='‹ Назад';
    btn.onclick=backToMuscleGroups;
    picker.insertBefore(btn,picker.firstChild);
  }
}

function buildUnifiedExerciseRow(mode,cat,e,i,isChk,p,label){
  const nm=escapeSearchAttr(e.n),A=mode==='add'?'AddPick':'Pick';
  const field=(title,f,min,max,step,mode2)=>`<div class="search-ex-param"><span>${title}</span><div><button type="button" onclick="adj${A}Param('${cat}','${nm}','${f}',-1,${i})">−</button><input id="pp-${f}-${cat}-${i}" type="number" min="${min}" max="${max}"${step?` step="${step}"`:''} value="${p[f]}" inputmode="numeric" onchange="set${A}Param('${cat}','${nm}','${f}',${f==='kg'?'parseFloat(this.value)||0':'parseInt(this.value,10)'},${i})" onfocus="fsNumFocus(this)" onblur="fsNumBlur(this)"><button type="button" onclick="adj${A}Param('${cat}','${nm}','${f}',1,${i})">+</button></div></div>`;
  const params=isChk&&fsShowParams(cat,e.n)?`<div class="search-ex-params" onclick="event.stopPropagation()">${field('Подходы','s',1,10,'')}${field('Повторы','r',1,100,'')}${field('Вес, кг','kg',0,500,'1')}</div>`:'';
  const toggle=mode==='add'?`toggleAddPickEx(${i},'${cat}')`:`togglePickEx(${i},'${cat}')`;
  return fsPickRow(isChk,toggle,cat,e.n,e.n,fsGearLabel(label,isChk,p),params,` data-i="${i}" data-cat="${cat}"`);
}

/* FitSim v25 — плоский список упражнений с фильтрами вместо плиток групп */
const FS_EX_LABELS={chest:'Грудные',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные',stretching:'Растяжка',other:'Другое'};
const FS_EX_ORDER=['biceps','triceps','chest','back','legs','glutes','shoulders','abs','forearms','cardio','functional','stretching'];
function fsNorm(v){return String(v==null?'':v).toLowerCase().replace(/ё/g,'е').trim();}

/* FitSim v44 — заголовки внутри списка: «Жимы», «Отжимания», «Сведения и разведения» */
var FS_GROUP_RULES={
 chest:[['Жимы',/^жим/],['Отжимания',/отжимани/],['Сведения и разведения',/сведени|разведени/]],
 triceps:[['Жимы',/(^|\s)жим/],['Отжимания',/отжимани/],['Разгибания',/разгибани/]],
 back:[['Подтягивания',/подтягивани/],['Вертикальные тяги',/верхнего блока|вертикальная/],['Горизонтальные тяги',/тяга|горизонтальн/],['Шраги',/шраг/]],
 legs:[['Приседания',/приседани/],['Выпады и зашагивания',/выпады|зашагивани/],['Жим ногами',/жим ногами/],['Сгибания и разгибания',/сгибани|разгибани|сведение ног|приведение/],['Икры',/носк/],['Тяги',/тяга/]],
 glutes:[['Тяги',/тяга|доброе утро/],['Приседания и выпады',/выпады|приседани|платформу/],['Отведения и махи',/отведение|махи|разведение|краб|ласточка|разгибание бедра/],['Мосты',/мост|хип-траст/]],
 shoulders:[['Жимы',/^жим|армейский/],['Махи и отведения',/махи|отведение|разведени|бабочка|face pull|подъем гантелей/],['Тяги',/тяга/]],
 abs:[['Планки',/планка/],['Скручивания',/скручивани|частичный подъем/],['Подъёмы ног',/подъем ног|поочередный/]]
};
function fsMoveGroup(name,cat){
  var rules=FS_GROUP_RULES[cat]||[],t=String(name||'').toLowerCase().replace(/ё/g,'е');
  for(var k=0;k<rules.length;k++)if(rules[k][1].test(t))return rules[k][0];
  return 'Другое';
}
function fsFlatItems(view,mode,ignoreEq){
  const keys=Object.keys(ALL_EXERCISES).filter(k=>k!=='other');
  const cats=(view==='all'||!view)?FS_EX_ORDER.filter(k=>keys.includes(k)).concat(keys.filter(k=>!FS_EX_ORDER.includes(k))):[view];
  const input=document.getElementById('builder-ex-search');
  const words=fsNorm(input&&input.value).split(/\s+/).filter(Boolean);
  if(!view&&!words.length&&(ignoreEq||!fsEquipFilter))return [];
  const existing=mode==='add'?new Set(customWt.map(e=>e.n)):null;
  const seen=new Set(),out=[];
  cats.forEach(c=>{
    let list=ALL_EXERCISES[c]||[];
    if(existing)list=list.filter(e=>!existing.has(e.n));
    list.forEach((e,i)=>{
      if(seen.has(e.n))return;
      if(words.length){const n=fsNorm(e.n);if(!words.every(w=>n.includes(w)))return;}
      if(!ignoreEq&&fsEquipFilter&&fsEquipOf(e.n).indexOf(fsEquipFilter)<0)return;seen.add(e.n);out.push({cat:c,e:e,i:i});
    });
  });
  out.sort((a,b)=>a.e.n.localeCompare(b.e.n,'ru'));
  if(view&&view!=='all'&&!words.length&&FS_GROUP_RULES[view]){
    const order=FS_GROUP_RULES[view].map(r=>r[0]).concat(['Другое']);
    out.forEach(o=>{o.g=fsMoveGroup(o.e.n,view);});
    out.sort((a,b)=>order.indexOf(a.g)-order.indexOf(b.g)||a.e.n.localeCompare(b.e.n,'ru'));
  }
  return out;
}
function fsEmptyHtml(view){
  const input=document.getElementById('builder-ex-search');
  const q=fsNorm(input&&input.value);
  if(q)return '<div class="fs-hint">Ничего не найдено</div>';
  if(fsEquipFilter)return '<div class="fs-hint">Нет упражнений с оборудованием «'+fsEquipFilter+'» в этой группе. Измени фильтр в меню ⋯</div>';
  const m=fsPickMode();
  const modes=[
    {k:'gear',t:'Значок',d:'Подходы, повторы и вес настраиваются значком в строке упражнения',i:'<path d="M7 4v10M7 18v2M17 4v2M17 10v10"/><circle cx="7" cy="16" r="2"/><circle cx="17" cy="8" r="2"/>'},
    {k:'inline',t:'Сразу',d:'Поля открываются сразу после выбора упражнения',i:'<rect x="4" y="5" width="16" height="6" rx="2"/><path d="M7 16h10M7 20h6"/>'}
  ];
  const cur=modes.find(x=>x.k===m)||modes[0];
  const btns=modes.map(x=>'<button type="button" class="enc-filter-btn fs-mode-btn'+(x.k===m?' enc-filter-active':'')+'" aria-pressed="'+(x.k===m)+'" onclick="fsSetPickMode(\''+x.k+'\')"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+x.i+'</svg><span>'+x.t+'</span></button>').join('');
  return '<div class="fs-empty"><div class="fs-hint">Выбери группу мышц или найди упражнение</div><div class="fs-mode"><div class="fs-mode-title">Режим выбора</div><div class="fs-seg" role="group" aria-label="Режим выбора упражнений">'+btns+'</div><p class="fs-mode-desc">'+cur.d+'</p></div></div>';
}
function fsFlatHtml(items,mode){
  let html='',lastG=null;
  const gset={};items.forEach(it=>{if(it.g)gset[it.g]=1;});
  const useHeads=Object.keys(gset).length>1;
  items.forEach(it=>{
    const c=it.cat,e=it.e;
    if(useHeads&&it.g&&it.g!==lastG){lastG=it.g;html+='<div class="fs-group-title" role="heading" aria-level="3">'+escapeSearchAttr(it.g)+'</div>';}
    let isChk,p;
    if(mode==='add'){
      if(!addPickerParams[c])addPickerParams[c]={};
      if(!addPickerParams[c][e.n])addPickerParams[c][e.n]={s:e.s||3,r:e.r||12,kg:e.kg||0};
      isChk=!!(addPickerChecked[c]&&addPickerChecked[c].has(e.n));p=addPickerParams[c][e.n];
    }else{
      if(!pickerParams[c])pickerParams[c]={};
      if(!pickerParams[c][e.n])pickerParams[c][e.n]=getLastExerciseTemplate(e.n,e);
      isChk=!!(pickerChecked[c]&&pickerChecked[c].has(e.n));p=pickerParams[c][e.n];
    }
    html+=fsGearDecorate(fsCustomDecorate(buildUnifiedExerciseRow(mode==='add'?'add':'main',c,e,it.i,isChk,p,FS_EX_LABELS[c]||c),e),c,e,isChk);
  });
  return html;
}
function fsRenderChips(){
  let host=document.getElementById('fs-ex-chips');
  if(!host){
    const grid=document.getElementById('muscle-grid');
    if(!grid||!grid.parentNode)return;
    host=document.createElement('div');host.id='fs-ex-chips';host.className='knowledge-filters';
    grid.parentNode.insertBefore(host,grid);
  }
  const add=currentWtScreen==='add';
  const cur=(add?addActiveMuscle:activeMuscle)||'';
  const existing=add?new Set(customWt.map(e=>e.n)):null;
  const cats=FS_EX_ORDER.filter(k=>(ALL_EXERCISES[k]||[]).some(e=>!existing||!existing.has(e.n)));
  host.innerHTML=fsEqDotsHtml()+cats.concat(['all']).map(k=>'<button type="button" class="enc-filter-btn'+(k===cur?' enc-filter-active':'')+'" data-cat="'+k+'" onclick="fsPickChip(\''+k+'\')">'+(k==='all'?'Все':FS_EX_LABELS[k])+'</button>').join('');
  const on=host.querySelector('.enc-filter-active');
  if(on&&host.scrollWidth>host.clientWidth){const l=on.offsetLeft-host.clientWidth/2+on.offsetWidth/2;host.scrollLeft=Math.max(0,l);}
}

/* FitSim v45 — кнопка «⋯» в начале ряда групп: фильтр по оборудованию */
var fsEquipFilter='';
var FS_EQUIP=['Штанга','Гантели','Смит','Тренажёр','Свой вес','Резинка'];
var FS_EQUIP_OVERRIDES={
 'Концентрированные сгибания на бицепс':['Гантели'],'Сгибание в стиле молоток на скамье Скотта':['Гантели'],
 'Сгибание рук с разворотом сидя на наклонной скамье':['Гантели'],'Сгибание рук сидя на наклонной скамье, вместе или поочерёдно':['Гантели'],
 'Сгибание руки сидя от колена':['Гантели'],'Сгибания рук с разворотом стоя или сидя':['Гантели'],'Пуловер лёжа на скамье':['Гантели'],
 'Сгибание ног лёжа':['Тренажёр'],'Сгибание ног сидя':['Тренажёр'],'Сгибание ног стоя':['Тренажёр'],'Подъём на носки стоя':['Тренажёр'],'Жим ногами одной ногой':['Тренажёр'],
 'Доброе утро (Good Morning)':['Штанга'],'Мёртвая тяга на прямых ногах':['Штанга'],'Румынская тяга':['Штанга'],'Хип-траст на скамье':['Штанга'],
 'Подъёмы на платформу':['Свой вес'],'Армейский жим стоя':['Штанга'],'Жим Арнольда':['Гантели'],
 'Махи на заднюю дельту лёжа грудью на наклонной скамье':['Гантели'],'Жим лёжа узким хватом':['Штанга'],'Французский жим лёжа':['Штанга']
};
var fsEquipCache={};
function fsEquipOf(name){try{return fsEquipOfRaw(name);}catch(e){return [];}}
function fsEquipOfRaw(name){
  if(fsEquipCache[name])return fsEquipCache[name];
  var t=String(name||'').toLowerCase().replace(/ё/g,'е'),tags=[];
  if(FS_EQUIP_OVERRIDES[name])tags=FS_EQUIP_OVERRIDES[name];
  else if(t.indexOf('смит')>=0)tags=['Смит'];
  else{
    if(/штанг|гриф|армбластер/.test(t))tags.push('Штанга');
    if(t.indexOf('гантел')>=0)tags.push('Гантели');
    if(/тренажер|хаммер|гравитрон|кроссовер|блок|платформы|гакк|рычаж/.test(t))tags.push('Тренажёр');
    if(t.indexOf('резинк')>=0)tags.push('Резинка');
    if(!tags.length&&/подтягивани|отжимани|планка|воздушные|ласточка|вакуум|скручивани|подъем ног|подъем туловища|поочередный подъем|на полу|краб|махи ногой|болгарские|зашагивани|гиперэкстензи|выпады|отведение ноги назад в упоре/.test(t))tags.push('Свой вес');
  }
  return fsEquipCache[name]=tags;
}
function fsEqDotsHtml(){
  var on=!!fsEquipFilter;
  return '<button type="button" class="enc-filter-btn fs-eq-dots'+(on?' is-active':'')+'" aria-haspopup="menu" aria-expanded="'+!!document.getElementById('fs-eq-menu')+'" aria-label="Оборудование'+(on?': '+fsEquipFilter:'')+'" onclick="fsEqMenu(event)"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>'+(on?'<span>'+fsEquipFilter+'</span>':'')+'</button>';
}
function fsEqMenuClose(){
  var m=document.getElementById('fs-eq-menu');if(m)m.remove();
  document.removeEventListener('pointerdown',fsEqOutside,true);window.removeEventListener('scroll',fsEqScroll,true);
  var b=document.querySelector('.fs-eq-dots');if(b)b.setAttribute('aria-expanded','false');
}
var fsEqOpenedAt=0;
function fsEqScroll(ev){
  if(Date.now()-fsEqOpenedAt<400)return;
  var t=ev&&ev.target;if(t&&t.id==='fs-ex-chips')return;
  if(t&&t.closest&&t.closest('#fs-eq-menu'))return;
  fsEqMenuClose();
}
function fsEqOutside(ev){var m=document.getElementById('fs-eq-menu');if(m&&!m.contains(ev.target)&&!(ev.target.closest&&ev.target.closest('.fs-eq-dots')))fsEqMenuClose();}
function fsEqMenu(ev){
  if(ev)ev.stopPropagation();
  if(document.getElementById('fs-eq-menu')){fsEqMenuClose();return;}
  var btn=ev&&ev.currentTarget||document.querySelector('.fs-eq-dots');if(!btn)return;
  var add=currentWtScreen==='add',view=(add?addActiveMuscle:activeMuscle)||'all',counts={};
  try{fsFlatItems(view,add?'add':'main',true).forEach(function(it){fsEquipOf(it.e.n).forEach(function(t){counts[t]=(counts[t]||0)+1;});});}catch(e){}
  var check='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var rows='<button type="button" role="menuitemradio" aria-checked="'+(!fsEquipFilter)+'" class="fs-eq-item'+(!fsEquipFilter?' is-on':'')+'" onclick="fsEquipPick(\'\')"><span>Всё оборудование</span><i>'+(!fsEquipFilter?check:'')+'</i></button>';
  FS_EQUIP.forEach(function(k){
    if(!counts[k]&&k!==fsEquipFilter)return;
    var on=k===fsEquipFilter;
    rows+='<button type="button" role="menuitemradio" aria-checked="'+on+'" class="fs-eq-item'+(on?' is-on':'')+'" onclick="fsEquipPick(\''+k+'\')"><span>'+k+'</span><em>'+(counts[k]||0)+'</em><i>'+(on?check:'')+'</i></button>';
  });
  var menu=document.createElement('div');menu.id='fs-eq-menu';menu.setAttribute('role','menu');
  menu.innerHTML='<div class="fs-eq-title">Оборудование</div>'+rows;
  document.body.appendChild(menu);
  var r=btn.getBoundingClientRect(),w=menu.offsetWidth,left=Math.max(12,Math.min(r.left,window.innerWidth-w-12));
  menu.style.left=left+'px';menu.style.top=(r.bottom+6)+'px';
  btn.setAttribute('aria-expanded','true');
  fsEqOpenedAt=Date.now();
  document.addEventListener('pointerdown',fsEqOutside,true);window.addEventListener('scroll',fsEqScroll,true);
}
function fsEquipPick(k){
  fsEqMenuClose();
  fsEquipFilter=(k&&fsEquipFilter!==k)?k:'';
  var y=window.scrollY;fsRefreshList();window.scrollTo(0,y);
}
Object.assign(window,{fsEqMenu,fsEquipPick});

/* FitSim v46 — поля чисел: без выделения текста (на iPhone оно рисует ручки-«линии»); старое значение уходит в подсказку */
function fsNumFocus(el){try{el.dataset.prev=el.value;el.placeholder=el.value;el.value='';}catch(e){}}
function fsNumBlur(el){try{if(el.value===''&&el.dataset.prev!==undefined)el.value=el.dataset.prev;delete el.dataset.prev;}catch(e){}}
Object.assign(window,{fsNumFocus,fsNumBlur});
function fsPickChip(k){
  if(typeof builderActiveTab!=='undefined'&&builderActiveTab==='favorites'){
    switchBuilderTab('muscles');activeMuscle=null;addActiveMuscle=null;
  }
  if(currentWtScreen==='add'){
    if(addActiveMuscle===k){addActiveMuscle=null;renderAddExPicker();}else selectAddMuscle(k);
  }else{
    if(activeMuscle===k){activeMuscle=null;renderExPicker();}else selectMuscle(k);
  }
}
window.fsPickChip=fsPickChip;
function fsRefreshList(){
  if(typeof builderActiveTab!=='undefined'&&builderActiveTab==='favorites'){try{renderBuilderFavorites();}catch(e){}return;}
  if(currentWtScreen==='add')renderAddExPicker();
  else if(currentWtScreen==='builder')renderExPicker();
}
window.fsRefreshList=fsRefreshList;
function renderExPicker(cat){
  cat=activeMuscle||null;
  const picker=document.getElementById('ex-picker'),list=document.getElementById('ex-picker-list');
  if(!picker||!list)return;
  const html=fsFlatHtml(fsFlatItems(cat,'main'),'main');
  list.innerHTML=html||fsEmptyHtml(cat);
  picker.style.display='block';
  fsRenderChips();
  updateBldStartBar();
}
function togglePickEx(exIdx,cat){
  const e=(ALL_EXERCISES[cat]||[])[exIdx]; if(!e)return;
  if(!pickerChecked[cat])pickerChecked[cat]=new Set();
  const checked=pickerChecked[cat];
  if(checked.has(e.n)) checked.delete(e.n);
  else{checked.add(e.n); if(!pickerParams[cat])pickerParams[cat]={}; if(!pickerParams[cat][e.n]) pickerParams[cat][e.n]=getLastExerciseTemplate(e.n,e);}
  renderExPicker(cat);
}
window.togglePickEx = togglePickEx;

function adjPickParam(cat,name,field,delta,idx){
  if(!pickerParams[cat]||!pickerParams[cat][name])return;
  const mins={s:1,r:1,kg:0},maxs={s:10,r:100,kg:500};
  const cur=pickerParams[cat][name][field];
  pickerParams[cat][name][field]=Math.max(mins[field],Math.min(maxs[field],cur+delta)); delete pickerParams[cat][name].lastSetsData;
  const el=document.getElementById(`pp-${field}-${cat}-${idx}`);
  if(el){if(el.tagName==='INPUT')el.value=pickerParams[cat][name][field]; else el.textContent=pickerParams[cat][name][field];}
}
window.adjPickParam = adjPickParam;

function setPickParam(cat,name,field,val,idx){
  if(!pickerParams[cat]||!pickerParams[cat][name])return;
  const mins={s:1,r:1,kg:0},maxs={s:10,r:100,kg:500};
  val=Math.max(mins[field],Math.min(maxs[field],val));
  val=Math.round(val*10)/10;
  pickerParams[cat][name][field]=val; delete pickerParams[cat][name].lastSetsData;
  const el=document.getElementById(`pp-${field}-${cat}-${idx}`);
  if(el&&el.tagName==='INPUT')el.value=val;
}
window.setPickParam = setPickParam;

function selectAllExs(){
  if(!activeMuscle)return;
  const exs=ALL_EXERCISES[activeMuscle]||[];
  if(!pickerChecked[activeMuscle])pickerChecked[activeMuscle]=new Set();
  exs.forEach(e=>pickerChecked[activeMuscle].add(e.n));
  renderExPicker(activeMuscle);
}
window.selectAllExs = selectAllExs;

function clearAllExs(){
  if(!activeMuscle)return;
  pickerChecked[activeMuscle]=new Set();
  renderExPicker(activeMuscle);
}
window.clearAllExs = clearAllExs;

function getWorkoutStartWarning(){
  const profile=JSON.parse(localStorage.getItem('fs-profile')||'{}');
  const beginner=Number(profile.exp||0)<1;
  const selected=[];
  Object.entries(pickerChecked||{}).forEach(([cat,names])=>{
    Array.from(names||[]).forEach(name=>selected.push({cat,name,sets:Math.max(1,Number(pickerParams?.[cat]?.[name]?.s||3))}));
  });
  if(!selected.length) return '';
  const sets=selected.reduce((sum,x)=>sum+x.sets,0);
  const hard=/станов|присед.*штанг|жим.*штанг.*стоя|рывок|толчок|good morning/i;
  const hardCount=selected.filter(x=>hard.test(x.name)).length;
  if(beginner && hardCount>1) return 'В плане несколько сложных упражнений со свободным весом. Для новичка безопаснее начать с одного.';
  if(beginner && (selected.length>6 || sets>18)) return `В тренировке ${selected.length} упражнений и ${sets} подходов. Для начала это может быть многовато.`;
  return '';
}

function updateBldStartBar(){
  const bar=document.getElementById('bld-start-bar'),label=document.getElementById('bld-start-label'),outerBtn=bar?bar.querySelector('button'):null,builder=document.getElementById('wt-builder');
  let total=0;for(const s of Object.values(pickerChecked))total+=s.size;
  if(builder)builder.classList.toggle('has-selection',total>0);
  if(bar)bar.style.display=total>0?'block':'none';
  if(outerBtn)outerBtn.setAttribute('onclick','startCustomWorkout()');
  if(label)label.textContent=(workoutDateISO>workoutTodayISO()?'Запланировать · ':'▶ Начать тренировку · ')+total+' упр.';
}
function getWorkoutCategoriesFromExercises(exercises){
  const labels={chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'};
  const used=[];
  (exercises||[]).forEach(ex=>{
    const cat=Object.keys(ALL_EXERCISES).find(key=>(ALL_EXERCISES[key]||[]).some(item=>item.n===ex.n));
    if(cat&&!used.includes(cat)) used.push(cat);
  });
  return used.map(cat=>labels[cat]||cat).join(' · ')||'Тренировка';
}
function syncWorkoutTitle(){
  const title=document.getElementById('exe-title');
  if(title) title.textContent=getWorkoutCategoriesFromExercises(customWt);
}

function startCustomWorkout(){
  syncWorkoutDateInputs();
  if(!workoutDiaryDate()){toast('Укажи корректную дату тренировки');return;}
  const warning=getWorkoutStartWarning();
  if(workoutDateISO<=workoutTodayISO() && warning && !confirm(`${warning}

Нажмите «ОК», чтобы начать тренировку, или «Отмена», чтобы вернуться к редактированию.`)) return;
  customWt=[];
  for(const [cat,names] of Object.entries(pickerChecked)){
    for(const name of names){
      const e=(ALL_EXERCISES[cat]||[]).find(x=>x.n===name);
      if(e){
        const p=(pickerParams[cat]&&pickerParams[cat][name])||{s:e.s,r:e.r,kg:e.kg};
        customWt.push({...e,category:cat,s:p.s,r:p.r,kg:p.kg,sets_data:Array.from({length:p.s},()=>({r:p.r,kg:p.kg,done:false})),done:false});
      }
    }
  }
  if(!customWt.length){toast('❗ Выбери хотя бы одно упражнение');return;}
  const rawName=(document.getElementById('wt-name-input')?.value||'').trim();
  const activeCats=Object.keys(pickerChecked).filter(cat=>pickerChecked[cat]&&pickerChecked[cat].size>0);
  const name=rawName||(activeCats.map(cat=>({chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'}[cat]||cat)).join(' · ')||'Тренировка');
  document.getElementById('exe-title').textContent=rawName||getWorkoutCategoriesFromExercises(customWt);
  if(workoutDateISO>workoutTodayISO()){saveScheduledWorkout();return;}
  showWtScreen('execute');
}
window.startCustomWorkout = startCustomWorkout;

// ==================== ВЫПОЛНЕНИЕ ТРЕНИРОВКИ ====================
// ==================== ВЫПОЛНЕНИЕ ТРЕНИРОВКИ ====================
function toggleEditMode(){
  editMode=false;
  renderExecute();
}
window.toggleEditMode = toggleEditMode;

function moveEx(idx, dir) {
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= customWt.length) return;
  [customWt[idx], customWt[newIdx]] = [customWt[newIdx], customWt[idx]];
  renderExecute();
  setTimeout(() => {
    const el = document.getElementById('exe-row-' + newIdx);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);
}
window.moveEx = moveEx;



const executeCardEditors=new WeakSet();
function toggleExecuteCardEdit(idx){
  const ex=customWt[idx]; if(!ex)return;
  if(executeCardEditors.has(ex))executeCardEditors.delete(ex);else executeCardEditors.add(ex);
  renderExecute();
  if(executeCardEditors.has(ex) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    const rail=document.querySelector('#exe-row-'+idx+' .exe-card-actions');
    if(rail?.animate)rail.animate([{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'translateX(0)'}],{duration:180,easing:'ease-out'});
  }
}
window.toggleExecuteCardEdit=toggleExecuteCardEdit;
function toggleExecuteFavorite(idx){
  const ex=customWt[idx];if(!ex)return;
  if(typeof toggleFav==='function')toggleFav(ex.n);
  else {
    const favorites=new Set(JSON.parse(localStorage.getItem('fs-fav-exs')||'[]'));
    if(favorites.has(ex.n))favorites.delete(ex.n);else favorites.add(ex.n);
    localStorage.setItem('fs-fav-exs',JSON.stringify([...favorites]));
  }
  renderExecute();
}
window.toggleExecuteFavorite=toggleExecuteFavorite;
function renderExecute(){
  syncWorkoutDateInputs();
  updateExeProgress();
  const el=document.getElementById('exe-list'),buttonsDiv=document.getElementById('execute-buttons');
  if(!el)return;
  const ssInfo=normalizeSupersets();
  let html='';
  for(let i=0;i<customWt.length;i++){
    const e=customWt[i];
    if(!e.sets_data)e.sets_data=Array.from({length:e.s},(_,idx)=>({r:e.r,kg:e.kg,done:false}));
    for(const set of e.sets_data) set.kg=Math.min(500,Math.max(0,Math.round(Number(set.kg)||0)));
    const setsHtml=e.sets_data.map((set,si)=>`<div class="exe-set-row ${set.done?'done-set':''}"><button type="button" class="set-chip" aria-label="Подход ${si+1}" aria-pressed="${!!set.done}" data-set="${si+1}" onclick="toggleSet(${i},${si})"><span class="chk" aria-hidden="true">✓</span></button><div class="set-controls"><div class="set-ctrl"><button type="button" onclick="updateSetVal(${i},${si},'kg',-1)">-</button><input class="set-kg-input" id="set-kg-${i}-${si}" type="number" inputmode="numeric" min="0" max="500" step="1" aria-label="Вес, кг" value="${set.kg}" onfocus="fsNumFocus(this)" onblur="fsNumBlur(this)" onchange="setSetVal(${i},${si},'kg',parseFloat(this.value)||0)"><button onclick="updateSetVal(${i},${si},'kg',1)">+</button></div><div class="set-ctrl"><button type="button" onclick="updateSetVal(${i},${si},'r',-1)">-</button><input class="set-kg-input" id="set-r-${i}-${si}" type="number" min="1" max="100" inputmode="numeric" aria-label="Повторы" value="${set.r}" onfocus="fsNumFocus(this)" onblur="fsNumBlur(this)" onchange="setSetVal(${i},${si},'r',parseInt(this.value,10))"><button onclick="updateSetVal(${i},${si},'r',1)">+</button></div></div></div>`).join('');
    const cardEditing=executeCardEditors.has(e);
    const isFavorite=JSON.parse(localStorage.getItem('fs-fav-exs')||'[]').includes(e.n);
    const editControls=cardEditing?`<div class="exe-card-actions" aria-label="Редактирование упражнения">
      <button type="button" class="exe-card-action bookmark ${isFavorite?'is-favorite':''}" onclick="toggleExecuteFavorite(${i})" aria-pressed="${isFavorite}" title="Избранное" aria-label="Избранное"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4Z"/></svg></button>
      <button type="button" class="exe-card-action" onclick="addWorkoutSet(${i})" title="Добавить подход" aria-label="Добавить подход">+</button>
      <button type="button" class="exe-card-action" onclick="removeWorkoutSet(${i})" ${e.sets_data.length<=1?'disabled':''} title="Убрать последний подход" aria-label="Убрать последний подход">−</button>
      ${fsSupersetLinkButton(i)}
      <button type="button" class="exe-card-action delete" onclick="deleteExercise(${i})" title="Удалить упражнение" aria-label="Удалить упражнение"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></button>
    </div>`:'';
    const prEntry=exlog[e.n]?.reduce((best,s)=>s.kg>best.kg?s:best,{kg:0,r:0});
    if(ssInfo[i]?.first)html+=`<section class="fs-ss-group" style="--ss-c:${ssInfo[i].color}">${fsSupersetHead(ssInfo,i)}`;
    html+=`<div class="exe-ex-row exe-card-v2 ${e.done?'done-row':''} ${cardEditing?'is-card-editing':''}${fsSupersetRowClass(ssInfo,i)}"${fsSupersetRowStyle(ssInfo,i)} id="exe-row-${i}">
      <div class="exe-ex-inner">
        ${exerciseInfoButton(e.n,workoutExerciseCategory(e),true)}
        <div class="exe-ex-left"><div class="exe-ex-name">${escapeSearchAttr(e.n)}</div></div>
        <div class="exe-drag-handle" aria-label="Перетащить упражнение" title="Перетащить"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="6" r="1.1"/><circle cx="15" cy="6" r="1.1"/><circle cx="9" cy="12" r="1.1"/><circle cx="15" cy="12" r="1.1"/><circle cx="9" cy="18" r="1.1"/><circle cx="15" cy="18" r="1.1"/></svg></div>
        <button type="button" class="exe-card-pencil" onclick="toggleExecuteCardEdit(${i})" aria-label="Редактировать упражнение" aria-expanded="${cardEditing}" aria-controls="exe-body-${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
      </div>
      <div class="exe-card-body" id="exe-body-${i}"><div class="exe-sets-container" id="exe-sets-${i}"><div class="fit-set-head"><div class="fit-ex-complete" style="padding:0;position:relative;top:4px"><button type="button" class="exe-check ${e.done?'checked':''}" onclick="toggleExDone(${i})" aria-label="Отметить упражнение выполненным" aria-pressed="${!!e.done}">${e.done?'✓':''}</button></div><span>Вес, кг</span><span>Повторы</span></div>${setsHtml}</div><div class="fit-edit-rail">${editControls}</div></div>
    </div>`;
    if(ssInfo[i]?.last)html+='</section>';
  }
  el.innerHTML=html||'<div style="text-align:center; padding:32px; color:var(--text-muted)">Нет упражнений. Нажмите «+ Упражнение»</div>';
  if(editMode){
    buttonsDiv.innerHTML=`<button onclick="openAddExerciseSheet()" style="width:100%; padding:12px; border-radius:14px; background:var(--accent); color:#fff; border:none; font-weight:700; cursor:pointer;">+ Упражнение</button>`;
  } else {
    const allDone=customWt.length>0 && customWt.every(e=>e.done);
    const planning=scheduledWorkoutEditing||workoutDateISO>workoutTodayISO();
    const canSave=planning?customWt.length>0:allDone;
    buttonsDiv.innerHTML=canSave?`<button onclick="finishCustomWorkout()" class="exe-save-btn" style="width:100%; padding:14px; border-radius:14px; background:var(--accent); color:#fff; border:none; font-weight:700; cursor:pointer;">${planning?'Запланировать':'✅ Сохранить'}</button>`:'';
  }
  fsExecActions();
}

function fsExecActions(){
  const top=document.querySelector('#wt-execute .workout-summary-top');
  if(!top)return;
  let box=document.getElementById('exe-actions');
  if(!box){
    box=document.createElement('div');box.id='exe-actions';box.className='exe-actions';
    box.innerHTML='<button type="button" class="exe-act exe-act-add" aria-label="Добавить упражнение" title="Добавить упражнение" onclick="openAddExerciseSheet()"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>';
    top.appendChild(box);
  }
  box.hidden=!!editMode;
}

function* executeProgressBlocks(){
  for(let i=0;i<customWt.length;){
    const id=customWt[i].ss;
    let j=i+1;
    if(id)while(j<customWt.length&&customWt[j].ss===id)j++;
    yield [i,j];
    i=j;
  }
}
function jumpToNextWorkoutSet(){
  for(const [start,end] of executeProgressBlocks()){
    const max=Math.max(...customWt.slice(start,end).map(ex=>ex.sets_data.length));
    for(let s=0;s<max;s++)for(let i=start;i<end;i++){
      const set=customWt[i].sets_data[s];
      if(!set||set.done)continue;
      const row=document.getElementById('exe-row-'+i)?.querySelector(`.set-chip[data-set="${s+1}"]`)?.closest('.exe-set-row');
      if(!row)return;
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollIntoView({behavior:reduced?'instant':'smooth',block:'center'});
      if(row.animate)row.animate([{outline:'2px solid var(--accent)',outlineOffset:'-2px'},{outline:'2px solid var(--accent)',outlineOffset:'-2px'},{outline:'2px solid transparent',outlineOffset:'-2px'}],{duration:reduced?900:1800});
      return;
    }
  }
}
function updateExeProgress(){
  const total=customWt.reduce((acc,e)=>acc+e.s,0);
  const done=customWt.reduce((acc,e)=>acc+e.sets_data.filter(s=>s.done).length,0);
  const pct=total>0?Math.round(done/total*100):0;
  const counts=[0,0,0,0];
  for(const [i,j] of executeProgressBlocks())counts[Math.min(j-i-1,3)]++;
  const forms=[['упражнение','упражнения','упражнений'],['суперсет','суперсета','суперсетов'],['трисет','трисета','трисетов'],['гигантсет','гигантсета','гигантсетов']];
  const summary=[1,2,3,0].filter(i=>counts[i]).map(i=>{
    const n=counts[i], last=n%10, teen=n%100>=11&&n%100<=14;
    return `${n} ${forms[i][teen?2:last===1?0:last>=2&&last<=4?1:2]}`;
  }).join(' + ');
  const complete=total>0&&done>=total;
  document.getElementById('exe-progress-text').textContent=`${summary?summary+' · ':''}${complete?`Все ${total} подходов выполнены`:`${done}/${total} подходов`}`;
  const bar=document.getElementById('exe-progress-bar');
  bar.style.width=pct+'%';
  const card=bar.closest('.workout-summary-card');
  if(!card)return;
  let button=card.querySelector('.exe-progress-jump');
  if(!button){
    const track=bar.parentElement;
    button=document.createElement('button');
    button.type='button';button.className='exe-progress-jump';
    button.setAttribute('aria-label','Перейти к первому незавершённому подходу');
    button.style.cssText='display:block;width:100%;margin:0;padding:8px 0;border:0;background:transparent;text-align:inherit;';
    track.before(button);
    const visual=document.createElement('span');
    visual.className=track.className;visual.style.display='block';
    const fill=document.createElement('span');fill.id=bar.id;fill.className=bar.className;fill.style.cssText=bar.style.cssText;fill.style.display='block';
    visual.append(fill);button.append(visual);track.remove();
    button.onclick=jumpToNextWorkoutSet;
  }
  button.disabled=complete||total===0;
  button.style.cursor=button.disabled?'default':'pointer';
}

function toggleSet(exIdx,setIdx){
  const ex=customWt[exIdx];
  if(!ex)return;
  ex.sets_data[setIdx].done=!ex.sets_data[setIdx].done;
  // Проверяем, все ли подходы выполнены
  const allDone=ex.sets_data.every(s=>s.done);
  ex.done=allDone;
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
  if(ex.sets_data[setIdx].done)fsSetDoneFeedback(exIdx,setIdx);
}
/* Лёгкая вибрация и «пружинка» на только что отмеченном подходе */
function fsSetDoneFeedback(exIdx,setIdx){
  try{if(navigator.vibrate)navigator.vibrate(12);}catch(e){}
  const chip=document.querySelector('#exe-sets-'+exIdx+' .exe-set-row:nth-child('+(setIdx+2)+') .set-chip');
  if(chip){chip.classList.add('fs-pop');setTimeout(()=>chip.classList.remove('fs-pop'),420);}
}
window.toggleSet = toggleSet;

function addWorkoutSet(exIdx){
  const ex=customWt[exIdx];
  if(!ex)return;
  if(!Array.isArray(ex.sets_data))ex.sets_data=[];
  const lastSet=ex.sets_data[ex.sets_data.length-1]||{r:ex.r||12,kg:ex.kg||0};
  ex.sets_data.push({r:Math.max(1,Number(lastSet.r)||1),kg:Math.max(0,Number(lastSet.kg)||0),done:false});
  ex.s=ex.sets_data.length;
  ex.done=false;
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
}
window.addWorkoutSet=addWorkoutSet;

function removeWorkoutSet(exIdx){
  const ex=customWt[exIdx];
  if(!ex||!Array.isArray(ex.sets_data)||ex.sets_data.length<=1){toast('Нельзя удалить последний подход');return;}
  ex.sets_data.pop();
  ex.s=ex.sets_data.length;
  ex.done=ex.sets_data.every(set=>set.done);
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
}
window.removeWorkoutSet=removeWorkoutSet;

function toggleExDone(exIdx){
  const ex=customWt[exIdx];
  if(!ex)return;
  const newState=!ex.done;
  ex.done=newState;
  ex.sets_data.forEach(s=>s.done=newState);
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
}
window.toggleExDone = toggleExDone;

function updateSetVal(exIdx,setIdx,field,delta){
  const ex=customWt[exIdx];
  const set=ex&&Array.isArray(ex.sets_data)?ex.sets_data[setIdx]:null;
  if(!set)return;
  const mins={kg:0,r:1};
  const maxs={kg:500,r:100};
  const current=Number(set[field]);
  const base=Number.isFinite(current)?current:0;
  const next=Math.min(maxs[field],Math.max(mins[field],base+delta));
  set[field]=Math.round(next);
  const input=document.getElementById('set-'+field+'-'+exIdx+'-'+setIdx);
  if(input)input.value=set[field];
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
}
window.updateSetVal = updateSetVal;

function setSetVal(exIdx,setIdx,field,val){
  const ex=customWt[exIdx];
  const set=ex&&Array.isArray(ex.sets_data)?ex.sets_data[setIdx]:null;
  if(!set)return;
  const num=Number(val);
  if(!Number.isFinite(num))return;
  const mins={kg:0,r:1};
  const maxs={kg:500,r:100};
  const next=Math.min(maxs[field],Math.max(mins[field],num));
  set[field]=Math.round(next);
  const input=document.getElementById('set-'+field+'-'+exIdx+'-'+setIdx);
  if(input)input.value=set[field];
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
}
window.setSetVal = setSetVal;

function estimateWorkoutCalories(exercises) {
  const profileData = JSON.parse(localStorage.getItem('fs-profile') || '{}');
  const bodyWeight = Number(profileData.weight) || 70;
  const completedSets = (exercises || []).reduce((total, exercise) => total + (exercise.sets_data || exercise.setsdata || []).filter(set => set.done).length, 0);
  // Approx. 45 seconds per set and 90 seconds rest; MET 5.0 is a moderate resistance-training estimate.
  const minutes = Math.max(10, Math.round(completedSets * 2.25));
  const met = 5;
  return { kcal: Math.round(met * 3.5 * bodyWeight / 200 * minutes), minutes };
}

function finishCustomWorkout(){
  const selectedDate=workoutDiaryDate();
  if(!selectedDate){toast('Укажи корректную дату тренировки');return;}
  if(scheduledWorkoutEditing||workoutDateISO>workoutTodayISO()){saveScheduledWorkout();return;}
  if(activeScheduledWorkoutId){
    const existing=JSON.parse(localStorage.getItem('fs-diary')||'[]').some(x=>x.scheduledPlanId===activeScheduledWorkoutId);
    if(existing){completeScheduledWorkout();toast('Эта тренировка уже записана в дневник');return;}
  }
  if(!customWt.length || !customWt.every(e => e.done)){
    toast('❗ Выполни все подходы');
    return;
  }

  let saved = false;
  try {
    const savedDiary = JSON.parse(localStorage.getItem('fs-diary') || '[]');
    const savedExerciseLog = JSON.parse(localStorage.getItem('fs-exlog') || '{}');
    const name = getWorkoutCategoriesFromExercises(customWt);
    const title=document.getElementById('exe-title'); if(title) title.textContent=name;
    const date = selectedDate;

    const exLines = customWt.map(e => {
      const groups = [];
      let current = null;
      const setsData = e.sets_data || e.setsdata || [];
      for(const s of setsData){
        if(!current || s.r !== current.r || s.kg !== current.kg){
          if(current) groups.push(current);
          current = {count: 1, r: s.r, kg: s.kg};
        } else {
          current.count++;
        }
      }
      if(current) groups.push(current);
      const setsStr = groups.map(g => `${g.count}×${g.r}${g.kg > 0 ? ' - ' + g.kg + 'кг' : ''}`).join(', ');
      return `${e.n}: ${setsStr}`;
    }).join('\n');

    const workoutEstimate = estimateWorkoutCalories(customWt);
    const kcal = workoutEstimate.kcal;
    const durationMin = workoutEstimate.minutes;

    savedDiary.unshift({
      id: typeof generateWorkoutId === 'function' ? generateWorkoutId() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date,
      type: name,
      scheduledPlanId:activeScheduledWorkoutId||undefined,
      exercises: exLines,
      exerciseDetails: customWt.map(ex=>({
        name: ex.n,
        ss: ex.ss||undefined,
        category: Object.keys(ALL_EXERCISES).find(key=>ALL_EXERCISES[key].some(item=>item.n===ex.n))||'',
        sets: (ex.sets_data||ex.setsdata||[]).map(set=>({r:Number(set.r)||0,kg:Number(set.kg)||0}))
      })),
      kcal
    });

    customWt.forEach(e => {
      if(!Array.isArray(savedExerciseLog[e.n])) savedExerciseLog[e.n] = [];
      const setsData = e.sets_data || e.setsdata || [];
      const maxSet = setsData.reduce((best, set) => Number(set.kg) > Number(best.kg) ? set : best, {kg: 0, r: 0});
      savedExerciseLog[e.n].push({date,kg:Number(maxSet.kg)||0,s:setsData.length,r:Number(maxSet.r)||0,setsData:setsData.map(x=>({r:Number(x.r)||1,kg:Number(x.kg)||0}))});
    });

    sortWorkoutRecords(savedDiary,savedExerciseLog);
    localStorage.setItem('fs-diary', JSON.stringify(savedDiary));
    // Дневник в pages.js хранится также в памяти; синхронизируем его без перезагрузки.
    if(typeof diary !== 'undefined') diary = savedDiary;
    localStorage.setItem('fs-exlog', JSON.stringify(savedExerciseLog));
    if(typeof exlog !== 'undefined') exlog=savedExerciseLog;
    saved = true;
  } catch(error) {
    console.error('Ошибка сохранения тренировки:', error);
    toast('Не удалось полностью сохранить тренировку');
  } finally {
    if(!saved){saveWorkoutFlowState();return;}
    completeScheduledWorkout();
    customWt = [];
    currentWtScreen = 'home';
    editMode = false;
    if(typeof clearWorkoutFlowState === 'function') clearWorkoutFlowState();
    else localStorage.removeItem('fs-workout-flow-state');

    ['wt-execute', 'wt-builder'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.style.display = 'none';
    });
    const home = document.getElementById('wt-home');
    if(home) home.style.display = 'block';
    const bar = document.getElementById('bld-start-bar');
    if(bar) bar.style.display = 'none';

    if(typeof showWtScreen === 'function') showWtScreen('home');
    if(typeof updateCtaLabel === 'function') updateCtaLabel();
    if(typeof renderHome === 'function') renderHome();
    if(typeof renderDiary === 'function') renderDiary();
    if(typeof renderCalendar === 'function') renderCalendar();
    if(typeof renderProgress === 'function') renderProgress();
    toast(saved ? '✅ Тренировка сохранена!' : 'Тренировка завершена');
  }
}
window.finishCustomWorkout = finishCustomWorkout;

function exitWorkoutExecution(){
  customWt=[];
  editMode=false;
  pickerChecked={};
  pickerParams={};
  activeMuscle=null;
  const builderEl=document.getElementById('wt-builder');
  if(builderEl){
    builderEl.classList.remove('has-muscle-picker','has-selection');
    builderEl.removeAttribute('data-mode');
  }
  if(typeof clearWorkoutFlowState==='function') clearWorkoutFlowState();
  else localStorage.removeItem('fs-workout-flow-state');
  showWtScreen('home');
  if(typeof updateCtaLabel==='function') updateCtaLabel();
}
window.exitWorkoutExecution=exitWorkoutExecution;
function confirmBackFromWorkout(){
  cancelWorkout();
}
window.confirmBackFromWorkout=confirmBackFromWorkout;

function cancelWorkout(){
  confirmDanger({
    title:activeScheduledWorkoutId&&scheduledWorkoutEditing?'Закрыть редактирование?':'Отменить тренировку?',
    message:'',
    confirmText:activeScheduledWorkoutId&&scheduledWorkoutEditing?'Закрыть':'Отменить тренировку',
    hideIcon:true,
    onConfirm:()=>{
      if(activeScheduledWorkoutId&&!scheduledWorkoutEditing)saveWorkoutFlowState();
      exitWorkoutExecution();
    }
  });
}
window.cancelWorkout = cancelWorkout;

function deleteExercise(idx){
  if(confirm('Удалить упражнение "'+customWt[idx].n+'"?')){customWt.splice(idx,1); syncWorkoutTitle(); saveWorkoutFlowState(); renderExecute();}
}
window.deleteExercise = deleteExercise;

let currentEditingIdx=null;
function editExercise(idx){
  const ex=customWt[idx]; currentEditingIdx=idx;
  document.getElementById('edit-ex-name').value=ex.n;
  document.getElementById('edit-ex-sets').value=ex.s;
  document.getElementById('edit-ex-reps').value=ex.r;
  document.getElementById('edit-ex-kg').value=ex.kg;
  document.getElementById('edit-ex-sheet').classList.add('show');
  document.getElementById('sheet-overlay').classList.add('show');
}
window.editExercise = editExercise;

function saveExerciseParams(){
  if(currentEditingIdx===null)return;
  const ex=customWt[currentEditingIdx];
  const newName=document.getElementById('edit-ex-name').value.trim()||ex.n;
  const newSets=parseInt(document.getElementById('edit-ex-sets').value)||1;
  const newReps=parseInt(document.getElementById('edit-ex-reps').value)||1;
  const newKg=parseFloat(document.getElementById('edit-ex-kg').value)||0;
  ex.n=newName; ex.s=newSets; ex.r=newReps; ex.kg=newKg;
  const oldSets=ex.sets_data.length;
  if(newSets>oldSets){for(let i=oldSets;i<newSets;i++)ex.sets_data.push({r:newReps,kg:newKg,done:false});}
  else if(newSets<oldSets)ex.sets_data=ex.sets_data.slice(0,newSets);
  else ex.sets_data.forEach(set=>{set.r=newReps;set.kg=newKg;});
  ex.done=false;
  closeAllSheets(); renderExecute();
}
window.saveExerciseParams = saveExerciseParams;

let addMode=false, addPickerChecked={}, addPickerParams={}, addActiveMuscle=null;

function openAddExerciseSheet(){
  const builder=document.getElementById('wt-builder');
  if(builder){
    builder.setAttribute('data-mode','add');
    const backBtn=builder.querySelector('.workout-builder-back');
    if(backBtn){backBtn.textContent='‹ К тренировке';backBtn.onclick=closeAddMode;}
  }

  addPickerChecked={};addPickerParams={};addActiveMuscle=null;
  // Switch to builder screen for adding exercises
  addPickerChecked={}; addPickerParams={}; addActiveMuscle=null;
  const wtExecute=document.getElementById('wt-execute');
  const wtBuilder=document.getElementById('wt-builder');
  const bldBar=document.getElementById('bld-start-bar');
  if(wtExecute) wtExecute.style.display='none';
  if(wtBuilder) wtBuilder.style.display='block';
  if(bldBar) bldBar.style.display='none';
  currentWtScreen='add';
  document.getElementById('header-title').textContent='Добавить упражнение';
  initAddBuilder();
}
window.openAddExerciseSheet = openAddExerciseSheet;

function initAddBuilder(){
  addActiveMuscle=null;
  builderActiveTab='muscles';{const fsec=document.getElementById('builder-fav-section');if(fsec)fsec.style.display='none';}try{renderBuilderTabs();}catch(e){}
  const builder=document.getElementById('wt-builder');
  if(builder)builder.classList.remove('has-muscle-picker');
  document.querySelectorAll('.muscle-tile').forEach(t=>t.classList.remove('active-muscle'));
  const search=document.getElementById('builder-ex-search');if(search)search.value='';
  const searchList=document.getElementById('builder-ex-search-list');if(searchList){searchList.style.display='none';searchList.innerHTML='';}
  const picker=document.getElementById('ex-picker'),bar=document.getElementById('bld-start-bar');
  if(picker)picker.style.display='none';if(bar)bar.style.display='none';
  renderAddMuscleGrid();
}

function renderAddMuscleGrid(){
  const grid=document.getElementById('muscle-grid'); if(grid)grid.innerHTML='';
  renderAddExPicker(addActiveMuscle);
}
function selectAddMuscle(cat){
  addActiveMuscle=cat;
  renderAddExPicker(cat);
  const scroller=document.querySelector('.scroll-area'); if(scroller) scroller.scrollTop=0; window.scrollTo(0,0);
}

function renderAddMuscleBack(){
const picker=document.getElementById('ex-picker'),builder=document.getElementById('wt-builder');
if(!picker||!builder)return;
const obsolete=document.getElementById('add-muscles-back');if(obsolete)obsolete.remove();
const backBtn=builder.querySelector('.workout-builder-back');
if(backBtn){
backBtn.textContent='‹ К тренировке';
backBtn.onclick=closeAddMode;
backBtn.style.display='inline-block';
}
let backInPicker=picker.querySelector('.builder-muscles-back');
if(!backInPicker){
backInPicker=document.createElement('button');
backInPicker.type='button';
backInPicker.className='builder-muscles-back';
picker.insertBefore(backInPicker,picker.firstChild);
}
backInPicker.textContent='‹ Назад';
backInPicker.onclick=backToAddMuscleGroups;
}
function backToAddMuscleGroups(){
  addActiveMuscle=null;const builder=document.getElementById('wt-builder');if(builder)builder.classList.remove('has-muscle-picker');
  const picker=document.getElementById('ex-picker');if(picker)picker.style.display='none';renderAddMuscleGrid();
}
window.backToAddMuscleGroups=backToAddMuscleGroups;

function renderAddExPicker(cat){
  cat=addActiveMuscle||null;
  const picker=document.getElementById('ex-picker'),list=document.getElementById('ex-picker-list');
  if(!picker||!list)return;
  const html=fsFlatHtml(fsFlatItems(cat,'add'),'add');
  list.innerHTML=html||fsEmptyHtml(cat);
  picker.style.display='block';
  fsRenderChips();
  updateAddStartBar();
}

function toggleAddPickEx(exIdx, cat){
  const available=(ALL_EXERCISES[cat]||[]).filter(e=>!customWt.some(x=>x.n===e.n));
  const e=available[exIdx];
  if(!e) return;
  if(!addPickerChecked[cat]) addPickerChecked[cat]=new Set();
  const checked=addPickerChecked[cat];
  if(checked.has(e.n)) checked.delete(e.n); else checked.add(e.n);
  renderAddExPicker(cat);
}

function adjAddPickParam(cat,name,field,delta,idx){
  if(!addPickerParams[cat]||!addPickerParams[cat][name]) return;
  const mins={s:1,r:1,kg:0}, maxs={s:10,r:100,kg:500};
  const cur=addPickerParams[cat][name][field];
  addPickerParams[cat][name][field]=Math.max(mins[field], Math.min(maxs[field], cur+delta));
  if(field==='kg') addPickerParams[cat][name][field]=Math.round(addPickerParams[cat][name][field]);
  renderAddExPicker(cat);
}

function setAddPickParam(cat,name,field,val,idx){
  if(!addPickerParams[cat]||!addPickerParams[cat][name]) return;
  const mins={s:1,r:1,kg:0}, maxs={s:10,r:100,kg:500};
  val=Math.max(mins[field], Math.min(maxs[field], val));
  if(field==='kg') val=Math.round(val);
  addPickerParams[cat][name][field]=val;
}

function updateAddStartBar(){
  const bar=document.getElementById('bld-start-bar'),label=document.getElementById('bld-start-label'),outerBtn=bar?bar.querySelector('button'):null,builder=document.getElementById('wt-builder');
  let total=0;for(const s of Object.values(addPickerChecked))total+=s.size;
  if(builder)builder.classList.toggle('has-selection',total>0);
  if(bar)bar.style.display=total>0?'block':'none';
  if(outerBtn)outerBtn.setAttribute('onclick','confirmAddExercise()');
  if(label)label.textContent='▶ Добавить · '+total+' упр.';
}

function confirmAddExercise(){
  const additions=[];
  const existing=new Set(customWt.map(e=>e.n));
  for(const [cat,names] of Object.entries(addPickerChecked||{})){
    for(const name of names){
      if(existing.has(name))continue;
      const e=(ALL_EXERCISES[cat]||[]).find(x=>x.n===name);
      const p=addPickerParams?.[cat]?.[name]||{s:e?.s||3,r:e?.r||12,kg:e?.kg||0};
      if(!e)continue;
      const s=Math.max(1,parseInt(p.s,10)||3),r=Math.max(1,parseInt(p.r,10)||12),kg=Math.max(0,parseFloat(p.kg)||0);
      additions.push({...e,category:cat,s,r,kg,sets_data:Array.from({length:s},()=>({r,kg,done:false})),done:false});
      existing.add(name);
    }
  }
  customWt.push(...additions);
  closeAddMode();
  syncWorkoutTitle();
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  const list=document.getElementById('exe-list');
  if(list)renderExecute();
  else requestAnimationFrame(()=>renderExecute());
  toast(additions.length?`Добавлено ${additions.length} упр.`:'Новые упражнения не выбраны');
}

function closeAddMode(){
  const wtExecute=document.getElementById('wt-execute'),wtBuilder=document.getElementById('wt-builder'),picker=document.getElementById('ex-picker'),bar=document.getElementById('bld-start-bar'),outerBtn=bar?bar.querySelector('button'):null;
  if(wtExecute)wtExecute.style.display='block';if(wtBuilder){wtBuilder.style.display='none';wtBuilder.classList.remove('has-muscle-picker','has-selection');wtBuilder.removeAttribute('data-mode');const backBtn=wtBuilder.querySelector('.workout-builder-back');if(backBtn){backBtn.textContent='‹ Тренировка';backBtn.onclick=exitWorkoutBuilder;}}
  if(picker)picker.style.display='none';if(bar)bar.style.display='none';if(outerBtn)outerBtn.setAttribute('onclick','startCustomWorkout()');
  const inner=document.getElementById('add-muscles-back');if(inner)inner.remove();currentWtScreen='execute';const h=document.getElementById('header-title');if(h)h.textContent='Выполнение';addPickerChecked={};addPickerParams={};addActiveMuscle=null;
}

let builderSearchTimer=null;
function searchBuilderExLive(){
  clearTimeout(builderSearchTimer);
  builderSearchTimer=setTimeout(searchBuilderEx,120);
}
window.searchBuilderExLive=searchBuilderExLive;

function escapeSearchAttr(value){return String(value).replace(/&/g,'&amp;').replace(/'/g,'&#39;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function fsPickStore(){return currentWtScreen==='add'?{checked:addPickerChecked,params:addPickerParams}:{checked:pickerChecked,params:pickerParams};}
function fsPicked(cat,name){const c=fsPickStore().checked;return !!(c[cat]&&c[cat].has(name));}
function fsRefreshSearchViews(){searchBuilderEx();if(typeof builderActiveTab!=='undefined'&&builderActiveTab==='favorites')renderBuilderFavorites();}
function getSearchExerciseParams(cat,name,fallback){const P=fsPickStore().params;if(!P[cat])P[cat]={};if(!P[cat][name])P[cat][name]=getLastExerciseTemplate(name,fallback);return P[cat][name];}
function searchBuilderEx(){
 const input=document.getElementById('builder-ex-search'),list=document.getElementById('builder-ex-search-list');if(!input||!list)return;
 const norm=v=>(v||'').trim().toLowerCase().replace(/ё/g,'е'),q=norm(input.value);if(q.length<2){list.style.display='none';list.innerHTML='';return;}
 const qWords=q.replace(/[^а-яa-z0-9]+/gi,' ').split(/\s+/).filter(Boolean),labels={chest:'Грудные',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'};
 const score=name=>{const words=norm(name).replace(/[^а-яa-z0-9]+/gi,' ').split(/\s+/).filter(Boolean);let n=0;for(const qWord of qWords){const hit=words.find(word=>word.startsWith(qWord));if(!hit)return 0;n+=hit===qWord?1000:500;}return n+(words[0]?.startsWith(qWords[0])?100:0)};
 const results=[];for(const [cat,exs] of Object.entries(ALL_EXERCISES))for(const ex of exs){const n=score(ex.n);if(n)results.push({cat,ex,n});}results.sort((a,b)=>b.n-a.n);
 if(!results.length){list.innerHTML='<div class="search-ex-empty">Ничего не найдено 🤷</div>';list.style.display='block';return;}
 let html='<div class="search-ex-results">';results.forEach(({cat,ex},i)=>{if(!pickerChecked[cat])pickerChecked[cat]=new Set();const checked=pickerChecked[cat].has(ex.n),p=getSearchExerciseParams(cat,ex.n,ex),name=escapeSearchAttr(ex.n);const params=checked?`<div class="search-ex-params" onclick="event.stopPropagation()"><div class="search-ex-param"><span>Подходы</span><div><button type="button" onclick="adjSearchParam('${cat}','${name}','s',-1)">−</button><input type="number" min="1" max="10" value="${p.s}" inputmode="numeric" onchange="setSearchParam('${cat}','${name}','s',parseInt(this.value,10))"><button type="button" onclick="adjSearchParam('${cat}','${name}','s',1)">+</button></div></div><div class="search-ex-param"><span>Повторы</span><div><button type="button" onclick="adjSearchParam('${cat}','${name}','r',-1)">−</button><input type="number" min="1" max="100" value="${p.r}" inputmode="numeric" onchange="setSearchParam('${cat}','${name}','r',parseInt(this.value,10))"><button type="button" onclick="adjSearchParam('${cat}','${name}','r',1)">+</button></div></div><div class="search-ex-param"><span>Вес, кг</span><div><button type="button" onclick="adjSearchParam('${cat}','${name}','kg',-1)">−</button><input type="number" min="0" max="500" step="1" value="${p.kg}" inputmode="numeric" onchange="setSearchParam('${cat}','${name}','kg',parseFloat(this.value))"><button type="button" onclick="adjSearchParam('${cat}','${name}','kg',1)">+</button></div></div></div>`:'';html+=fsPickRow(checked,`toggleSearchExercise('${cat}','${name}')`,cat,ex.n,ex.n,labels[cat]||cat,params,'');});
 list.innerHTML=html+'</div>';list.style.display='block';
}
window.searchBuilderEx=searchBuilderEx;
function toggleSearchExercise(cat,name){const ex=ALL_EXERCISES[cat]?.find(item=>item.n===name);if(!ex)return;if(!pickerChecked[cat])pickerChecked[cat]=new Set();const set=pickerChecked[cat];if(set.has(name))set.delete(name);else{set.add(name);getSearchExerciseParams(cat,name,ex);}searchBuilderEx();renderMuscleGrid();updateBldStartBar();saveWorkoutFlowState();}
window.toggleSearchExercise=toggleSearchExercise;
function adjSearchParam(cat,name,field,delta){const ex=ALL_EXERCISES[cat]?.find(item=>item.n===name);if(!ex)return;const p=getSearchExerciseParams(cat,name,ex),min={s:1,r:1,kg:0},max={s:10,r:100,kg:500};p[field]=Math.max(min[field],Math.min(max[field],Number(p[field])+delta));p[field]=Math.round(p[field]);delete p.lastSetsData;fsRefreshSearchViews();saveWorkoutFlowState();}
window.adjSearchParam=adjSearchParam;
function setSearchParam(cat,name,field,value){const ex=ALL_EXERCISES[cat]?.find(item=>item.n===name);if(!ex)return;const p=getSearchExerciseParams(cat,name,ex),min={s:1,r:1,kg:0},max={s:10,r:100,kg:500};value=Number.isFinite(value)?value:min[field];p[field]=Math.max(min[field],Math.min(max[field],value));p[field]=Math.round(p[field]);delete p.lastSetsData;fsRefreshSearchViews();saveWorkoutFlowState();}
window.setSearchParam=setSearchParam;

const MUSCLE_VOICE_MAP = {
  chest: ['грудь', 'грудные', 'грудная', 'грудных', 'грудную'],
  back: ['спина', 'спину', 'спине', 'спины'],
  legs: ['ноги', 'ногу', 'ноге', 'ног', 'нога'],
  shoulders: ['плечи', 'плечо', 'плечах', 'плеч', 'дельты'],
  biceps: ['бицепс', 'бицепсы', 'бицепса'],
  triceps: ['трицепс', 'трицепсы', 'трицепса'],
  glutes: ['ягодицы', 'ягодица', 'попа', 'ягодиц'],
  abs: ['пресс', 'живот', 'прессом', 'кубики'],
  forearms: ['предплечья', 'предплечье', 'предплечий'],
  cardio: ['кардио', 'бег', 'кардиотренировка', 'бегом']
};

function handleBuilderVoiceSearch() {
  const input = document.getElementById('builder-ex-search');
  if (!input) { searchBuilderEx(); return; }
  const raw = input.value.toLowerCase().trim();

  const hasDigitsOrParams = /\d|подход|повтор|килограмм|кг\b/i.test(raw);
  if (!hasDigitsOrParams) {
    for (const [cat, words] of Object.entries(MUSCLE_VOICE_MAP)) {
      if (words.some(w => raw.includes(w))) {
        input.value = '';
        const list = document.getElementById('builder-ex-search-list');
        if (list) { list.style.display = 'none'; list.innerHTML = ''; }
        selectMuscle(cat);
        const labels = {chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'};
        toast('🎯 Открыта группа: ' + (labels[cat] || cat));
        return;
      }
    }
  }

  if (hasDigitsOrParams && typeof parseVoiceForBuilder === 'function' && typeof fuzzyMatchExercise === 'function') {
    const { exName, sets, reps, kg } = parseVoiceForBuilder(raw);
    if (exName && exName.length > 2) {
      const found = fuzzyMatchExercise(exName);
      if (found) {
        input.value = '';
        const list = document.getElementById('builder-ex-search-list');
        if (list) { list.style.display = 'none'; list.innerHTML = ''; }
        selectMuscle(found.cat);
        if (!pickerChecked[found.cat]) pickerChecked[found.cat] = new Set();
        pickerChecked[found.cat].add(found.n);
        if (!pickerParams[found.cat]) pickerParams[found.cat] = {};
        pickerParams[found.cat][found.n] = { s: sets, r: reps, kg: kg || found.kg };
        renderExPicker(found.cat);
        updateBldStartBar();
        if (typeof showVoiceResult === 'function') showVoiceResult(found.n + ' — ' + sets + '×' + reps + (kg ? ', ' + kg + ' кг' : ''));
        toast('✅ ' + found.n);
        return;
      }
    }
    if (activeMuscle && pickerChecked[activeMuscle] && pickerChecked[activeMuscle].size > 0) {
      const lastName = Array.from(pickerChecked[activeMuscle]).pop();
      if (!pickerParams[activeMuscle]) pickerParams[activeMuscle] = {};
      if (!pickerParams[activeMuscle][lastName]) pickerParams[activeMuscle][lastName] = { s: 3, r: 10, kg: 0 };
      if (sets) pickerParams[activeMuscle][lastName].s = sets;
      if (reps) pickerParams[activeMuscle][lastName].r = reps;
      if (kg) pickerParams[activeMuscle][lastName].kg = kg;
      renderExPicker(activeMuscle);
      updateBldStartBar();
      input.value = '';
      toast('🔧 Параметры обновлены: ' + lastName);
      return;
    }
  }

  searchBuilderEx();
}
window.handleBuilderVoiceSearch = handleBuilderVoiceSearch;
// ==================== ПАТЧ 2: ШАБЛОНЫ ПРОГРАММ ====================
const WORKOUT_PROGRAMS = [
  { id:'push',      label:'🔥 Push',      cats:['chest','shoulders','triceps'] },
  { id:'pull',      label:'🎯 Pull',      cats:['back','biceps','forearms'] },
  { id:'legs',      label:'🦵 Legs',      cats:['legs','glutes'] },
  { id:'upper',     label:'💪 Верх',      cats:['chest','back','shoulders','biceps','triceps'] },
  { id:'lower',     label:'🏋️ Низ',       cats:['legs','glutes'] },
  { id:'fullbodyA', label:'⚡ Full A',    cats:['chest','back','legs'] },
  { id:'fullbodyB', label:'🌟 Full B',    cats:['shoulders','biceps','triceps','glutes','abs'] },
  { id:'korcabs',   label:'⬡ Кор',       cats:['abs','forearms'] },
];

function applyProgram(programId) {
  const prog = WORKOUT_PROGRAMS.find(p => p.id === programId);
  if (!prog) return;
  pickerChecked = {};
  pickerParams = {};
  activeMuscle = null;
  document.querySelectorAll('.muscle-tile').forEach(t => t.classList.remove('active-muscle'));
  const picker = document.getElementById('ex-picker');
  if (picker) picker.style.display = 'none';
  prog.cats.forEach(cat => {
    if (ALL_EXERCISES[cat]) pickerChecked[cat] = new Set();
  });
  builderActiveTab = 'muscles';
  renderBuilderTabs();
  const ms = document.getElementById('builder-muscle-section');
  const fs = document.getElementById('builder-fav-section');
  if (ms) ms.style.display = '';
  if (fs) fs.style.display = 'none';
  renderMuscleGrid();
  if (prog.cats.length > 0 && ALL_EXERCISES[prog.cats[0]]) {
    selectMuscle(prog.cats[0]);
  }
  updateBldStartBar();
  toast('Шаблон «' + prog.label + '» применён ✓');
}
window.applyProgram = applyProgram;

function renderProgramTags() {
  const container = document.getElementById('program-tags');
  if (!container) return;
  container.innerHTML = WORKOUT_PROGRAMS.map(p =>
    '<button class="prog-tag-btn" onclick="applyProgram(\''+p.id+'\')">'+p.label+'</button>'
  ).join('');
}
window.renderProgramTags = renderProgramTags;

// ==================== ПАТЧ 3: ВКЛАДКИ + ИЗБРАННЫЕ ====================
// builderActiveTab объявлен в initBuilder

function renderBuilderTabs(){
  if(typeof fsPlaceMic==='function')fsPlaceMic();
  document.getElementById('wt-builder')?.classList.toggle('builder-favorites-open',builderActiveTab==='favorites');
  const tabs=document.getElementById('builder-tabs'),anchor=document.getElementById('builder-selected-exercises');
  if(!tabs||!anchor)return;
  const searchRow=document.getElementById('builder-ex-search')?.closest('.ui-inline-86');
  if(searchRow){if(tabs.parentElement!==searchRow)searchRow.appendChild(tabs);}else if(tabs.parentElement!==anchor.parentElement)anchor.parentElement.insertBefore(tabs,anchor);
  tabs.classList.add('exercise-library-actions');
  tabs.innerHTML=`<button type="button" class="exercise-library-action ${builderActiveTab==='favorites'?'active':''}" aria-label="Избранное" title="Избранное" aria-pressed="${builderActiveTab==='favorites'}" onclick="switchBuilderTab(builderActiveTab==='favorites'?'muscles':'favorites')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4Z"/></svg><span>Избранное</span></button><button type="button" class="exercise-library-action" aria-label="Новое упражнение" title="Новое упражнение" onclick="openCustomExerciseForm()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Новое упражнение</span></button>`;
  const favorites=document.getElementById('builder-fav-section'),pickerBox=document.getElementById('ex-picker');
  if(favorites&&pickerBox&&pickerBox.parentElement&&favorites.nextElementSibling!==pickerBox)pickerBox.parentElement.insertBefore(favorites,pickerBox);
}
window.renderBuilderTabs=renderBuilderTabs;
if(typeof fsPlaceMic==='function')fsPlaceMic();
function switchBuilderTab(tab){
  builderActiveTab=tab==='favorites'?'favorites':'muscles';
  const addScreen=currentWtScreen==='add';
  if(addScreen)addActiveMuscle=null;else activeMuscle=null;
  const builder=document.getElementById('wt-builder');if(builder)builder.classList.remove('has-muscle-picker');
  const ms=document.getElementById('builder-muscle-section');if(ms)ms.style.display='';
  const grid=document.getElementById('muscle-grid');if(grid)grid.hidden=builderActiveTab==='favorites';
  const picker=document.getElementById('ex-picker');if(picker)picker.style.display='none';
  const fs=document.getElementById('builder-fav-section');if(fs)fs.style.display=builderActiveTab==='favorites'?'block':'none';
  renderBuilderTabs();if(builderActiveTab==='favorites')renderBuilderFavorites();
  else if(addScreen)renderAddExPicker();
  else renderMuscleGrid();
  saveWorkoutFlowState();
}
window.switchBuilderTab=switchBuilderTab;
function renderBuilderFavorites(){
  const container=document.getElementById('builder-fav-list');if(!container)return;
  let saved=[];try{saved=JSON.parse(localStorage.getItem('fs-fav-exs')||'[]');}catch(e){}
  if(!Array.isArray(saved))saved=[];
  const items=[],seen=new Set();
  const addMode=currentWtScreen==='add';
  for(const [cat,exs] of Object.entries(ALL_EXERCISES))exs.forEach((ex,i)=>{
    if(addMode&&customWt.some(x=>x.n===ex.n))return;
    if((saved.includes(ex.n)||saved.includes(cat+'-'+i))&&!seen.has(cat+'|'+ex.n)){seen.add(cat+'|'+ex.n);items.push({cat,ex});}
  });
  container.innerHTML=items.length?items.map(({cat,ex})=>renderBuilderSearchCard(cat,ex,fsPicked(cat,ex.n))).join(''):'<div class="exercise-library-empty">Нет избранных упражнений. Добавляй их закладкой в справочнике.</div>';
}
window.renderBuilderFavorites=renderBuilderFavorites;

function toggleFavEx(cat, name) {
  if (!pickerChecked[cat]) pickerChecked[cat] = new Set();
  if (pickerChecked[cat].has(name)) {
    pickerChecked[cat].delete(name);
  } else {
    pickerChecked[cat].add(name);
    if (!pickerParams[cat]) pickerParams[cat] = {};
    if (!pickerParams[cat][name]) {
      const ex = ALL_EXERCISES[cat]?.find(e => e.n === name);
      const lastKg = exlog[name]?.at(-1)?.kg ?? ex?.kg ?? 0;
      pickerParams[cat][name] = { s: ex?.s || 3, r: ex?.r || 12, kg: lastKg };
    }
  }
  renderBuilderFavorites();
  renderMuscleGrid();
  updateBldStartBar();
}
window.toggleFavEx = toggleFavEx;

// ==================== ПАТЧ 4: ЧАСТО ИСПОЛЬЗУЕМЫЕ ====================
function renderFrequentExs() {
  const container = document.getElementById('frequent-exs');
  if (!container) return;
  const topExs = Object.entries(exlog)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 8)
    .map(([name]) => name);
  if (!topExs.length) { container.style.display = 'none'; return; }
  container.style.display = '';
  let chipsHtml = '';
  topExs.forEach(function(name) {
    let foundCat = null;
    for (const [cat, exs] of Object.entries(ALL_EXERCISES)) {
      if (exs.find(e => e.n === name)) { foundCat = cat; break; }
    }
    if (!foundCat) return;
    const isChecked = pickerChecked[foundCat]?.has(name);
    const count = exlog[name]?.length || 0;
    const safeN = name.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    chipsHtml += '<div class="freq-ex-chip ' + (isChecked?'freq-ex-checked':'') + '" onclick="toggleFreqEx(\''+foundCat+'\',\''+safeN+'\')">' +
      (isChecked?'✓ ':'') + name +
      '<span style="font-size:10px;opacity:.6;margin-left:4px">' + count + '×</span></div>';
  });
  container.innerHTML =
    '<div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.6px;margin-bottom:8px">🕐 Часто используемые</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:6px">' + chipsHtml + '</div>';
}
window.renderFrequentExs = renderFrequentExs;

function toggleFreqEx(cat, name) {
  if (!pickerChecked[cat]) pickerChecked[cat] = new Set();
  if (pickerChecked[cat].has(name)) {
    pickerChecked[cat].delete(name);
  } else {
    pickerChecked[cat].add(name);
    if (!pickerParams[cat]) pickerParams[cat] = {};
    if (!pickerParams[cat][name]) {
      const ex = ALL_EXERCISES[cat]?.find(e => e.n === name);
      const lastKg = exlog[name]?.at(-1)?.kg ?? ex?.kg ?? 0;
      pickerParams[cat][name] = { s: ex?.s || 3, r: ex?.r || 12, kg: lastKg };
    }
  }
  renderFrequentExs();
  renderMuscleGrid();
  updateBldStartBar();
}
window.toggleFreqEx = toggleFreqEx;


// Swipe-down close for the add-exercise sheet
(function attachAddExerciseSheetSwipe(){
  const sheet=document.getElementById('add-ex-sheet');
  if(!sheet||sheet.dataset.swipeCloseAttached)return;
  sheet.dataset.swipeCloseAttached='1';
  let startY=0,currentY=0,dragging=false;
  sheet.addEventListener('touchstart',function(e){
    if(e.target.closest('input, button, select, textarea'))return;
    startY=e.touches[0].clientY;
    currentY=startY;
    dragging=true;
    sheet.style.transition='none';
  },{passive:true});
  sheet.addEventListener('touchmove',function(e){
    if(!dragging)return;
    currentY=e.touches[0].clientY;
    const delta=Math.max(0,currentY-startY);
    if(delta===0)return;
    sheet.style.transform='translateY('+delta+'px)';
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  function finish(){
    if(!dragging)return;
    dragging=false;
    const delta=currentY-startY;
    sheet.style.transition='transform .25s cubic-bezier(.32,.72,0,1)';
    if(delta>80){
      sheet.style.transform='translateY(100%)';
      setTimeout(function(){
        closeAllSheets();
        sheet.style.transform='';
        sheet.style.transition='';
      },220);
    }else{
      sheet.style.transform='translateY(0)';
      setTimeout(function(){
        sheet.style.transform='';
        sheet.style.transition='';
      },250);
    }
  }
  sheet.addEventListener('touchend',finish,{passive:true});
  sheet.addEventListener('touchcancel',finish,{passive:true});
})();

/* Очистка поисковой строки: выбранные упражнения не затрагиваются. */
function syncBuilderExerciseClear(){const input=document.getElementById('builder-ex-search'),clear=document.getElementById('builder-ex-clear');if(clear)clear.hidden=!(input&&input.value.length);}
function clearBuilderExerciseSearch(){const input=document.getElementById('builder-ex-search'),list=document.getElementById('builder-ex-search-list');if(input){input.value='';syncBuilderExerciseClear();input.focus();}if(list){list.innerHTML='';list.style.display='none';}}
window.syncBuilderExerciseClear=syncBuilderExerciseClear;window.clearBuilderExerciseSearch=clearBuilderExerciseSearch;
document.addEventListener('DOMContentLoaded',syncBuilderExerciseClear);


/* Постоянный блок выбранных упражнений: не зависит от текста поиска. */
function builderExerciseLabels(){return {chest:'Грудные',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'};}
function renderBuilderSearchCard(cat,ex,selected){
 const labels=builderExerciseLabels(),name=escapeSearchAttr(JSON.stringify(ex.n)),p=getSearchExerciseParams(cat,ex.n,ex);
 const params=selected&&fsShowParams(cat,ex.n,true)?`<div class="search-ex-params" onclick="event.stopPropagation()"><div class="search-ex-param"><span>Подходы</span><div><button type="button" onclick="adjSearchParam('${cat}',${name},'s',-1)">−</button><input type="number" min="1" max="10" value="${p.s}" inputmode="numeric" onchange="setSearchParam('${cat}',${name},'s',parseInt(this.value,10))"><button type="button" onclick="adjSearchParam('${cat}',${name},'s',1)">+</button></div></div><div class="search-ex-param"><span>Повторы</span><div><button type="button" onclick="adjSearchParam('${cat}',${name},'r',-1)">−</button><input type="number" min="1" max="100" value="${p.r}" inputmode="numeric" onchange="setSearchParam('${cat}',${name},'r',parseInt(this.value,10))"><button type="button" onclick="adjSearchParam('${cat}',${name},'r',1)">+</button></div></div><div class="search-ex-param"><span>Вес, кг</span><div><button type="button" onclick="adjSearchParam('${cat}',${name},'kg',-1)">−</button><input type="number" min="0" max="500" step="1" value="${p.kg}" inputmode="numeric" onchange="setSearchParam('${cat}',${name},'kg',parseFloat(this.value))"><button type="button" onclick="adjSearchParam('${cat}',${name},'kg',1)">+</button></div></div></div>`:'';
 return fsPickRow(selected,`toggleSearchExercise('${cat}',${name})`,cat,ex.n,escapeSearchAttr(ex.n),labels[cat]||cat,params,'');
}
function getBuilderSelectedExercises(){const all=[];for(const [cat,set] of Object.entries(pickerChecked)){if(!set||!set.size)continue;for(const name of set){const ex=(ALL_EXERCISES[cat]||[]).find(item=>item.n===name);if(ex)all.push({cat,ex});}}return all;}
function renderBuilderPinnedExercises(){const host=document.getElementById('builder-selected-exercises');if(!host)return;host.replaceChildren();host.hidden=true;}
function searchBuilderEx(){
 const input=document.getElementById('builder-ex-search'),list=document.getElementById('builder-ex-search-list');if(!input||!list)return;
 renderBuilderPinnedExercises();
 const norm=v=>(v||'').trim().toLowerCase().replace(/ё/g,'е'),q=norm(input.value);
 if(q.length<2){list.style.display='none';list.innerHTML='';return;}
 const qWords=q.replace(/[^а-яa-z0-9]+/gi,' ').split(/\s+/).filter(Boolean);
 const score=name=>{const words=norm(name).replace(/[^а-яa-z0-9]+/gi,' ').split(/\s+/).filter(Boolean);let n=0;for(const qWord of qWords){const hit=words.find(word=>word.startsWith(qWord));if(!hit)return 0;n+=hit===qWord?1000:500;}return n+(words[0]?.startsWith(qWords[0])?100:0)};
 const results=[];for(const [cat,exs] of Object.entries(ALL_EXERCISES))for(const ex of exs){const n=score(ex.n);if(n)results.push({cat,ex,n});}results.sort((a,b)=>b.n-a.n);
 const visible=results;
 list.innerHTML=visible.length?`<div class="builder-search-results-title">Результаты поиска</div><div class="search-ex-results">${visible.map(({cat,ex})=>renderBuilderSearchCard(cat,ex,fsPicked(cat,ex.n))).join('')}</div>`:'<div class="search-ex-empty">Ничего не найдено</div>';
 list.style.display='block';
}
window.searchBuilderEx=searchBuilderEx;
function toggleSearchExercise(cat,name){const ex=ALL_EXERCISES[cat]?.find(item=>item.n===name);if(!ex)return;const add=currentWtScreen==='add',C=fsPickStore().checked;if(!C[cat])C[cat]=new Set();const set=C[cat];if(set.has(name))set.delete(name);else{set.add(name);getSearchExerciseParams(cat,name,ex);}renderBuilderPinnedExercises();searchBuilderEx();if(!add&&builderActiveTab!=='favorites')renderMuscleGrid();if(builderActiveTab==='favorites')renderBuilderFavorites();if(add)updateAddStartBar();else updateBldStartBar();if(builderActiveTab==='favorites'){const pk=document.getElementById('ex-picker');if(pk)pk.style.display='none';}saveWorkoutFlowState();}
window.toggleSearchExercise=toggleSearchExercise;
function clearBuilderExerciseSearch(){const input=document.getElementById('builder-ex-search'),list=document.getElementById('builder-ex-search-list');if(input){input.value='';syncBuilderExerciseClear();input.focus();}if(list){list.innerHTML='';list.style.display='none';}renderBuilderPinnedExercises();}
window.clearBuilderExerciseSearch=clearBuilderExerciseSearch;


/* Touch drag с автопрокруткой у верхнего и нижнего края экрана. */
(function(){
 'use strict';let drag=null,autoFrame=null,lastClientY=0;
 const edge=88,maxSpeed=18;
 const list=()=>document.getElementById('exe-list');
 const started=()=>customWt.some(ex=>(ex.sets_data||[]).some(set=>set.done));
 const point=e=>e.touches?e.touches[0]:(e.changedTouches?e.changedTouches[0]:e);
 function stopAutoScroll(){if(autoFrame){cancelAnimationFrame(autoFrame);autoFrame=null;}}
 function autoScroll(){if(!drag)return;const h=window.innerHeight;const bounds=drag.scroller?.getBoundingClientRect();const top=Math.max(0,bounds?.top||0,document.querySelector("#wt-execute > .workout-summary-card")?.getBoundingClientRect().bottom||0);const bottom=Math.max(top,Math.min(h,bounds?.bottom??h,document.querySelector(".bottom-nav")?.getBoundingClientRect().top||h));let speed=0;if(lastClientY<top+edge)speed=-maxSpeed*Math.min(1,(top+edge-lastClientY)/edge);else if(lastClientY>bottom-edge)speed=maxSpeed*Math.min(1,(lastClientY-bottom+edge)/edge);if(speed){if(drag.scroller && drag.scroller.scrollHeight>drag.scroller.clientHeight+1) drag.scroller.scrollTop+=speed; else window.scrollBy(0,speed);movePlaceholder(lastClientY);}autoFrame=requestAnimationFrame(autoScroll);}
 function movePlaceholder(y){if(!drag)return;const others=[...drag.list.querySelectorAll(':scope > .exe-ex-row:not(.is-workout-dragging)'+(drag.list===drag.root?', :scope > .fs-ss-group':''))];let placed=false;for(const other of others){const r=other.getBoundingClientRect();const afterGap=Boolean(drag.ph.compareDocumentPosition(other)&Node.DOCUMENT_POSITION_FOLLOWING);const margin=Math.min(40,r.height/2);if(y<(afterGap?r.top+margin:r.bottom-margin)){if(drag.ph.nextElementSibling!==other)drag.list.insertBefore(drag.ph,other);placed=true;break;}}if(!placed){const tail=drag.list.lastElementChild;if(tail!==drag.ph)drag.list.appendChild(drag.ph);}}
 function start(e){const handle=e.target.closest&&e.target.closest('.exe-drag-handle');if(!handle)return;const card=handle.closest('.exe-ex-row'),root=list();if(!card||!root)return;if(started()){e.preventDefault();toast('Порядок упражнений нельзя менять после начала подходов');return;}e.preventDefault();e.stopPropagation();root.classList.add('is-reordering');void root.offsetHeight;const p=point(e),r=card.getBoundingClientRect(),offY=Math.min(Math.max(p.clientY-r.top,18),Math.max(18,r.height-18)),ph=document.createElement('div');ph.className='exe-drag-placeholder';ph.style.height=r.height+'px';card.parentNode.insertBefore(ph,card);card.classList.add('is-workout-dragging');Object.assign(card.style,{position:'fixed',left:r.left+'px',top:(p.clientY-offY)+'px',width:r.width+'px',zIndex:'99999',pointerEvents:'none',boxShadow:'0 18px 40px rgba(0,0,0,.45)',borderColor:'var(--accent)',background:'var(--card)'});document.documentElement.classList.add('workout-drag-lock');document.body.classList.add('workout-drag-lock');if(navigator.vibrate)navigator.vibrate(10);drag={card,ph,root,list:card.parentNode,offsetY:offY,scroller:root.closest(".scroll-area"),moved:false};lastClientY=p.clientY;stopAutoScroll();autoFrame=requestAnimationFrame(autoScroll);}
 function move(e){if(!drag)return;e.preventDefault();e.stopPropagation();const p=point(e);lastClientY=p.clientY;drag.moved=true;drag.card.style.top=(p.clientY-drag.offsetY)+'px';movePlaceholder(p.clientY);}
 function end(e){if(!drag)return;if(e&&e.preventDefault)e.preventDefault();if(e&&e.stopPropagation)e.stopPropagation();stopAutoScroll();const {card,ph,root,moved}=drag;drag=null;root.classList.remove('is-reordering');if(ph.parentNode)ph.parentNode.insertBefore(card,ph);ph.remove();card.classList.remove('is-workout-dragging');card.style.cssText='';document.documentElement.classList.remove('workout-drag-lock');document.body.classList.remove('workout-drag-lock');if(!moved){renderExecute();return;}const map=new Map();customWt.forEach((ex,i)=>map.set('exe-row-'+i,ex));const order=[...root.querySelectorAll('.exe-ex-row')].map(card=>map.get(card.id)).filter(Boolean);if(order.length===customWt.length){customWt.length=0;customWt.push(...order);if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();}renderExecute();}
 window.initWorkoutDrag=function(){const root=list();if(!root||root._dragAutoInit)return;root._dragAutoInit=true;root.addEventListener('touchstart',start,{passive:false});root.addEventListener('touchmove',move,{passive:false});root.addEventListener('touchend',end,{passive:false});root.addEventListener('touchcancel',end,{passive:false});root.addEventListener('mousedown',function(e){if(!e.target.closest||!e.target.closest('.exe-drag-handle'))return;start(e);const mm=ev=>move(ev),mu=ev=>{document.removeEventListener('mousemove',mm);document.removeEventListener('mouseup',mu);end(ev);};document.addEventListener('mousemove',mm);document.addEventListener('mouseup',mu);});};
 const base=renderExecute;renderExecute=function(){base();window.initWorkoutDrag();};window.renderExecute=renderExecute;
})();


// FitSim — карточка выбора: галочка снаружи, фото как при выполнении (нажатие = описание)
function fsPickRow(on,toggle,cat,rawName,title,label,params,attrs){
 return `<div class="fs-pick-wrap${on?' is-on':''}"><button type="button" class="fs-pick-check${on?' checked':''}" onclick="${toggle}" aria-label="${on?'Убрать':'Выбрать'} упражнение" aria-pressed="${on}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><div class="search-ex-row fs-pick-card${on?' search-ex-selected':''}"${attrs}><div class="exercise-card-info-head">${exerciseInfoButton(rawName,cat,true)}<button type="button" class="search-ex-main" onclick="${toggle}"><span class="search-ex-info"><b>${title}</b><small>${label}</small></span></button></div>${params}</div></div>`;
}
function workoutExerciseCategory(ex){
 if(ex.category && ALL_EXERCISES[ex.category]?.some(item=>item.n===ex.n))return ex.category;
 const categories=Object.keys(ALL_EXERCISES).filter(key=>ALL_EXERCISES[key].some(item=>item.n===ex.n));
 return categories.length===1?categories[0]:'';
}

/* FitSim v51 — без фото: на миниатюре первая латинская буква группы мышц (biceps → B, chest → C) */
function fsCatLetter(name,category){
  try{
    var cat=category;
    if(!cat||typeof ALL_EXERCISES==='undefined'||!ALL_EXERCISES[cat]){
      cat='';
      if(typeof ALL_EXERCISES!=='undefined')for(var k in ALL_EXERCISES){if((ALL_EXERCISES[k]||[]).some(function(x){return x&&x.n===name;})){cat=k;break;}}
    }
    return cat&&/^[a-z]/i.test(cat)?cat.charAt(0).toUpperCase():'';
  }catch(e){return '';}
}
function exerciseInfoButton(name,category='',thumbnail=false){
 const icon=thumbnail?'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>':'i';
 const src=thumbnail?getExerciseImage(name):'';
 const ready=!!(src&&window.__fsImgReady&&window.__fsImgReady.has(src));
 const letter=(thumbnail&&!src)?fsCatLetter(name,category):'';
 const iconHtml=letter?'<span class="fs-letter-tile" aria-hidden="true">'+letter+'</span>':(ready?icon.replace('<svg ','<svg style="display:none" '):icon);
 const photo=src?`<img alt="" decoding="${ready?'sync':'async'}" loading="${ready?'eager':'lazy'}" src="${escapeSearchAttr(src)}" style="display:${ready?'block':'none'};width:100%;height:100%;object-fit:cover" onload="this.previousElementSibling.style.display='none';this.style.display='block';window.__fsImgReady&&window.__fsImgReady.add(this.getAttribute('src'))" onerror="this.previousElementSibling.style.display='';this.remove()">`:'';
 return `<button type="button" class="nutr-info-btn exercise-info-btn${thumbnail?' exe-photo-slot':''}" data-exercise-name="${escapeSearchAttr(name)}" data-exercise-category="${escapeSearchAttr(category)}" onclick="event.stopPropagation();showWorkoutExerciseInfo(this.dataset.exerciseName,this,this.dataset.exerciseCategory)" aria-label="Информация об упражнении: ${escapeSearchAttr(name)}" aria-haspopup="dialog">${iconHtml}${photo}</button>`;
}
const expandedWorkoutExerciseInfo = {
  "Тяга горизонтального блока к поясу": [
    "Широчайшие мышцы спины, ромбовидные и средняя часть трапециевидных мышц. Помогают задние дельты и сгибатели локтя.",
    "Не отклоняйтесь назад, чтобы дотянуть рукоять. Ведите локти вдоль корпуса, не поднимайте плечи к ушам и контролируйте возврат.",
    "Рывок корпусом, округление поясницы при возврате, подъём плеч и потеря контроля над грузом.",
    "Используйте как основную горизонтальную тягу после разминки или после подтягиваний и тяги верхнего блока."
  ],
  "Планка": [
    "Прямая и косые мышцы живота; плечевой пояс и ягодицы помогают удерживать положение.",
    "Слегка подкрутите таз и удерживайте рёбра над тазом. Дышите ровно.",
    "Прогиб поясницы, слишком высокий таз, задержка дыхания.",
    "В конце тренировки или в блоке на корпус. Длительность выбирайте по качеству положения."
  ],
  "Боковая планка": [
    "Косые мышцы живота; ягодицы удерживают таз, плечевой пояс стабилизирует опору.",
    "Держите плечи и таз друг над другом. Отталкивайтесь предплечьем от пола. Если пока тяжело, начните с опорой на согнутые колени.",
    "Локоть далеко от плеча, таз провисает или уходит назад, грудная клетка разворачивается к полу.",
    "После основных упражнений. Выполняйте на обе стороны, ориентируясь на ту, где сложнее удержать положение."
  ],
  "Частичный подъём туловища лёжа на полу": [
    "Прямая мышца живота; косые помогают стабилизировать корпус.",
    "Поднимайте только голову и лопатки, оставляя таз на полу. Сохраняйте свободное положение шеи.",
    "Тяга руками за голову, рывок и попытка сесть полностью.",
    "В конце занятия как вариант скручиваний без оборудования."
  ],
  "Скручивания лёжа на наклонной скамье": [
    "Прямая мышца живота; сгибатели бедра помогают удерживать положение ног.",
    "Начните с небольшого наклона. Скручивайте корпус, а не просто поднимайте его целиком.",
    "Рывок из нижней точки, тяга за голову, слишком большой наклон скамьи.",
    "После основных упражнений; можно выбрать вместо скручиваний на полу."
  ],
  "Скручивания в верхнем блоке стоя на коленях": [
    "Прямая мышца живота; косые мышцы помогают удерживать корпус симметрично.",
    "Держите таз над коленями и сохраняйте положение рук относительно головы.",
    "Наклон только в тазобедренных суставах, тяга руками, удар грузов при возврате.",
    "После основных упражнений как скручивания с регулируемой нагрузкой."
  ],
  "Обратные скручивания": [
    "Прямая и косые мышцы живота; сгибатели бедра удерживают ноги согнутыми.",
    "Движение начинается с подкручивания таза, а не с разгона коленей.",
    "Мах ногами, падение таза на пол, прогиб поясницы при опускании.",
    "В блоке на пресс после основных упражнений; сначала освойте короткую амплитуду."
  ],
  "Подъём ног в висе на локтях": [
    "Мышцы живота и сгибатели бедра; плечевой пояс удерживает опору.",
    "Начните с согнутых коленей. Вверху слегка подкрутите таз, а вниз опускайтесь без раскачки.",
    "Мах ногами, проваливание в плечах, прогиб поясницы внизу.",
    "В начале блока на пресс, пока хватает сил контролировать опору и таз."
  ],
  "Поочерёдный подъём ног лёжа на спине": [
    "Сгибатели бедра поднимают ноги, мышцы живота удерживают таз и поясницу.",
    "Опускайте ногу только до той точки, где таз остаётся неподвижным. При необходимости слегка согните колени.",
    "Опускание ноги слишком низко, раскачивание таза, задержка дыхания.",
    "В блоке на корпус как упражнение на контроль положения таза."
  ],
  "Вакуум": [
    "Поперечная мышца живота участвует во втягивании брюшной стенки.",
    "Втягивайте живот мягко, без подъёма плеч и сильного напряжения шеи. Прекратите при головокружении.",
    "Резкий выдох, слишком долгая задержка дыхания, напряжение лица и плеч.",
    "Как отдельная короткая практика контроля дыхания и корпуса, а не вместо силовых упражнений на пресс."
  ],
  "Сгибание кистей со штангой в упоре сидя": [
    "Сгибатели запястья; мышцы пальцев удерживают гриф.",
    "Уприте предплечья симметрично. Работайте в комфортной амплитуде и медленно опускайте гриф.",
    "Подъём локтей, раскачка, слишком тяжёлый гриф.",
    "В конце тренировки рук или спины, после упражнений, где нужен свежий хват."
  ],
  "Сгибание кисти с гантелью в упоре": [
    "Сгибатели запястья и мышцы хвата.",
    "Держите предплечье на опоре и не уводите кисть в сторону. Выполняйте одинаковую амплитуду обеими руками.",
    "Отрыв предплечья, рывок, наклон кисти вбок.",
    "В конце тренировки рук как односторонний вариант сгибаний кистей."
  ],
  "Разгибание кисти с гантелью в упоре": [
    "Разгибатели запястья на тыльной стороне предплечья.",
    "Начните с лёгкой гантели, держите предплечье неподвижно и не форсируйте верхнюю точку.",
    "Отрыв локтя, раскачка кисти, слишком большой вес.",
    "В конце тренировки рук. Можно чередовать со сгибаниями кистей."
  ],
  "Сгибание кистей со штангой за спиной стоя": [
    "Сгибатели запястья; мышцы пальцев удерживают штангу.",
    "Удерживайте гриф ближе к бёдрам, не отводите локти и не двигайте плечами.",
    "Раскачка корпуса, подъём грифа руками, резкое разгибание запястий.",
    "После основных тяг или в конце тренировки рук, чтобы заранее не утомлять хват."
  ],
  "Ягодичный мостик со штангой": [
    "Большая ягодичная мышца; задняя поверхность бедра помогает разгибать тазобедренный сустав.",
    "Давите в пол всей стопой. Сверху остановитесь, когда таз разогнут, не добирайте высоту прогибом поясницы.",
    "Прогиб поясницы, толчок носками, сведение коленей, смещение грифа.",
    "После основных упражнений на ноги или первым в блоке на ягодицы, если мостик в приоритете."
  ],
  "Жим ногами в тренажёре": [
    "Квадрицепсы и большие ягодичные мышцы; приводящие мышцы помогают движению.",
    "Сохраняйте контакт таза и спины со спинкой. Держите стопы полностью на платформе, ведите колени по направлению носков.",
    "Слишком глубокое опускание с отрывом таза, сведение коленей, отрыв пяток и резкое выпрямление ног.",
    "В начале тренировки ног после разминки или после приседаний, если они основное упражнение."
  ]
};
function showWorkoutExerciseInfo(name,trigger,category){
 if(window.closeWorkoutExerciseInfo)window.closeWorkoutExerciseInfo();
 let cat=category||'',ex=ALL_EXERCISES[cat]?.find(item=>item.n===name)||null;
 if(!ex)for(const [key,items] of Object.entries(ALL_EXERCISES)){const found=items.find(item=>item.n===name);if(found){cat=key;ex=found;break;}}
 const active=customWt.find(item=>item.n===name);ex=ex||active||{n:name};
 const overlay=document.createElement('div');overlay.id='exercise-info-overlay';overlay.className='nutrient-info-overlay exercise-info-overlay';
 overlay.innerHTML='<section class="nutrient-info-panel exercise-info-panel" role="dialog" aria-modal="true" aria-labelledby="exercise-info-title" tabindex="-1"><div class="exercise-info-grip" aria-hidden="true"></div><button type="button" class="nutrient-info-close" aria-label="Закрыть">×</button><h2 id="exercise-info-title"></h2><div class="exercise-info-content"></div></section>';
 const panel=overlay.querySelector('section'),closeButton=overlay.querySelector('button');
 panel.querySelector('h2').textContent=name;
 const content=overlay.querySelector('.exercise-info-content');
 const imageSrc=getExerciseImage(name);
 if(imageSrc){
   const figure=document.createElement('figure'),image=document.createElement('img'),status=document.createElement('span');
   figure.className='exercise-info-figure';
   figure.style.cssText='position:relative;display:grid;place-items:center;height:min(46vh,320px);margin:0 0 16px;border-radius:14px;overflow:hidden;background:var(--input-bg);border:1px solid var(--border)';
   status.textContent='Загружаем фото…';
   status.style.cssText='padding:12px;color:var(--text-light);font-size:13px;text-align:center';
   image.alt=name;
   image.style.cssText='display:none;position:absolute;inset:0;width:100%;height:100%;object-fit:contain';
   image.onload=()=>{status.remove();image.style.display='block';};
   image.onerror=()=>{figure.remove();};
   figure.append(status,image);panel.insertBefore(figure,content);
   const thumbnail=trigger?.querySelector?.('img');
   image.src=thumbnail?.currentSrc || imageSrc;
 }

 const add=(title,value)=>{const block=document.createElement('section'),heading=document.createElement('h3'),body=document.createElement('p');heading.textContent=title;body.textContent=Array.isArray(value)?value.join('\n'):String(value);block.append(heading,body);content.appendChild(block);};
 if(cat)add('Группа мышц',builderExerciseLabels()[cat]||cat);
 const expanded = Object.hasOwn(expandedWorkoutExerciseInfo,name) ? expandedWorkoutExerciseInfo[name] : null;
 add(expanded ? 'Краткое описание' : 'Описание',ex.desc||active?.desc||'Описание этого упражнения пока не добавлено.');
 add('Техника выполнения',ex.tech||active?.tech||'Техника выполнения этого упражнения пока не добавлена.');
 if(expanded) ["Какие мышцы работают", "Важные акценты", "Частые ошибки", "Как ставить в тренировку"].forEach((label,index)=>add(label,expanded[index]));
 const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';let closed=false;
 function close(){if(closed)return;closed=true;document.removeEventListener('keydown',keys);overlay.remove();document.body.style.overflow=previousOverflow;window.closeWorkoutExerciseInfo=null;if(trigger?.isConnected)trigger.focus();}
 function keys(event){if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='Tab'){event.preventDefault();closeButton.focus();}}
 window.closeWorkoutExerciseInfo=close;
 closeButton.onclick=close;overlay.onclick=event=>{if(event.target===overlay)close();};
 let gesture=null,dragging=false;
 panel.addEventListener('touchstart',event=>{if(event.touches.length!==1||event.target.closest('button,input,textarea,a')){gesture=null;return;}gesture=panel.scrollTop<=0?{x:event.touches[0].clientX,y:event.touches[0].clientY,dy:0}:null;dragging=false;},{passive:true});
 panel.addEventListener('touchmove',event=>{if(!gesture)return;const dx=event.touches[0].clientX-gesture.x,dy=event.touches[0].clientY-gesture.y;if(!dragging&&(dy<=8||Math.abs(dx)>dy)){if(dy < -8 || Math.abs(dx)>12)gesture=null;return;}dragging=true;gesture.dy=Math.max(0,dy);if(event.cancelable)event.preventDefault();panel.style.transition='none';panel.style.transform=`translateY(${gesture.dy}px)`;},{passive:false});
 function finish(cancelled){if(!gesture)return;const distance=gesture.dy;gesture=null;panel.style.transition='transform .2s ease';if(!cancelled&&dragging&&distance>=65){panel.style.transform='translateY(100vh)';setTimeout(close,200);}else panel.style.transform='';dragging=false;}
 panel.addEventListener('touchend',()=>finish(false),{passive:true});panel.addEventListener('touchcancel',()=>finish(true),{passive:true});
 document.body.appendChild(overlay);document.addEventListener('keydown',keys);closeButton.focus();
}
window.showWorkoutExerciseInfo=showWorkoutExerciseInfo;


// Dated workout plans: separate from diary and reusable workout templates.
function scheduledWorkouts(){
 const raw=localStorage.getItem('fs-scheduled-workouts');
 if(!raw)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows))throw new Error('Некорректное хранилище планов');
 return rows.filter(x=>x&&typeof x.id==='string'&&validWorkoutDate(x.date)&&Array.isArray(x.exercises));
}
function storeScheduledWorkouts(rows){
 try{localStorage.setItem('fs-scheduled-workouts',JSON.stringify(rows));return true;}
 catch(error){console.error(error);toast('Не удалось сохранить план. Текущая тренировка не удалена.');return false;}
}
function cloneScheduledExercises(exercises,reset){
 return exercises.map(ex=>{
  const sets=Array.isArray(ex.sets_data)?ex.sets_data:Array.isArray(ex.setsdata)?ex.setsdata:Array.from({length:Math.max(1,Number(ex.s)||1)},()=>({r:Number(ex.r)||1,kg:Number(ex.kg)||0,done:false}));
  const copied=sets.map(s=>({r:Math.max(1,Number(s.r)||1),kg:Math.max(0,Number(s.kg)||0),done:reset?false:!!s.done}));
  return {...ex,category:ex.category||workoutExerciseCategory(ex),s:copied.length,sets_data:copied,done:reset?false:copied.every(s=>s.done)};
 });
}
function scheduledDateLabel(iso){
 const today=workoutTodayISO(),tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
 const next=`${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}`;
 const date=iso.split('-').reverse().join('.');
 return (iso===today?'Сегодня · ':iso===next?'Завтра · ':'')+date;
}
function scheduledWorkoutCards(rows){
 return rows.map(plan=>{
  const id=escapeSearchAttr(plan.id),title=escapeSearchAttr(plan.title||'Тренировка');
  const pending=plan.status!=='completed',started=plan.status==='in-progress';
  const count=plan.exercises.reduce((s,e)=>s+(e.sets_data?.length||Number(e.s)||0),0);
  const action=started?'Продолжить':'Начать';
  const detailId='scheduled-preview-'+encodeURIComponent(plan.id);
  const details=plan.exercises.map(ex=>{
   const sets=Array.isArray(ex.sets_data)?ex.sets_data:Array.from({length:Math.max(1,Number(ex.s)||1)},()=>({r:Number(ex.r)||1,kg:Number(ex.kg)||0}));
   return compactWorkoutExerciseHTML({name:ex.n||ex.name||'Упражнение',sets});
  }).join('');
  return `<article class="scheduled-workout"><div class="scheduled-workout-copy"><small>${escapeSearchAttr(plan.date.split('-').reverse().join('.'))}</small><button type="button" class="scheduled-preview-toggle" aria-expanded="false" aria-controls="${detailId}" onclick="toggleScheduledPreview(this)"><span>${title}</span><small>${plan.exercises.length} упр. · ${count} подходов</small></button></div><div class="scheduled-workout-actions">${pending&&plan.date<=workoutTodayISO()?`<button type="button" data-id="${id}" onclick="${plan.date>workoutTodayISO()?'openScheduledWorkout':'startScheduledWorkout'}(this.dataset.id)">${action}</button>`:''}<div class="scheduled-workout-menu"><button type="button" class="scheduled-more" aria-label="Действия с планом" aria-expanded="false" onclick="toggleScheduledActions(this)">⋮</button><template>${pending?`<button type="button" data-id="${id}" onclick="editScheduledWorkout(this.dataset.id)">Изменить</button><button type="button" data-id="${id}" onclick="rescheduleWorkout(this.dataset.id)">Перенести</button>`:''}<button type="button" class="danger" data-id="${id}" onclick="deleteScheduledWorkout(this.dataset.id)">Удалить</button></template></div></div>${pending?scheduledReminderControls(plan):''}<div class="scheduled-preview" id="${detailId}" hidden>${details}</div></article>`;
 }).join('');
}
function toggleScheduledPreview(button){
 const article=button.closest('.scheduled-workout'),body=article?.querySelector('.scheduled-preview');if(!body)return;
 const open=body.hidden;body.hidden=!open;article.classList.toggle('preview-open',open);button.setAttribute('aria-expanded',String(open));
 const host=article.closest('#scheduled-workouts');if(host)host.classList.toggle('has-open-preview',!!host.querySelector('.preview-open'));
}
window.toggleScheduledPreview=toggleScheduledPreview;

function renderScheduledWorkouts(){
 const home=document.getElementById('wt-home');if(!home)return;
 let host=document.getElementById('scheduled-workouts');
 if(!host){host=document.createElement('section');host.id='scheduled-workouts';host.className='card';home.insertBefore(host,document.getElementById('saved-wt-card'));}
 try{
  const rows=scheduledWorkouts().filter(x=>x.status!=='completed').sort((a,b)=>a.date.localeCompare(b.date));
  host.hidden=!rows.length;
  host.innerHTML='<div class="card-header">Плановая тренировка</div><div class="card-body">'+scheduledWorkoutCards(rows)+'</div>';
 }catch(error){host.hidden=false;host.textContent='Не удалось прочитать планы. Данные не изменены.';console.error(error);}
}
function renderScheduledWorkoutsForDay(iso){
 try{
  const rows=scheduledWorkouts().filter(x=>x.date===iso);if(!rows.length)return '';
  const bodyId='cal-planned-'+iso;
  const totalExercises=rows.reduce((sum,plan)=>sum+plan.exercises.length,0);
  const totalSets=rows.reduce((sum,plan)=>sum+plan.exercises.reduce((count,ex)=>count+(ex.sets_data?.length||Number(ex.s)||0),0),0);
  const titles=Array.from(new Set(rows.map(plan=>plan.title||'Тренировка'))).join(' · ');
  const summary=escapeSearchAttr(titles)+' · '+totalExercises+' упр. · '+totalSets+' подходов';
  const entries=rows.map(plan=>({kcal:0,exerciseDetails:plan.exercises.map(ex=>({name:ex.n||ex.name||'Упражнение',category:ex.category,sets:(Array.isArray(ex.sets_data)?ex.sets_data:Array.from({length:Math.max(1,Number(ex.s)||1)},()=>({r:Number(ex.r)||1,kg:Number(ex.kg)||0}))).map(set=>({r:Number(set.r)||0,kg:Number(set.kg)||0}))}))}));
  const details=typeof renderCalendarWorkoutDetails==='function'?renderCalendarWorkoutDetails(entries):'';
  return `<section class="cal-detail-block planned-workout"><button class="cal-detail-toggle" type="button" aria-expanded="false" aria-controls="${bodyId}" onclick="toggleCalPlannedWorkout('${bodyId}',this)"><span><b>Плановая тренировка</b><small>${summary}</small></span></button><div class="cal-workout-body" id="${bodyId}">${details}</div></section>`;
 }catch(error){console.error(error);return '';}
}
function toggleCalPlannedWorkout(id,button){
 const body=document.getElementById(id);if(!body)return;
 const open=body.classList.toggle('open');button.classList.toggle('open',open);button.setAttribute('aria-expanded',String(open));
}
window.toggleCalPlannedWorkout=toggleCalPlannedWorkout;

function scheduledWorkoutDays(){
 try{return new Set(scheduledWorkouts().filter(x=>x.status!=='completed').map(x=>x.date.split('-').reverse().join('.')));}
 catch(error){console.error(error);return new Set();}
}
function refreshScheduledViews(){
 renderScheduledWorkouts();
 if(typeof renderCalendar==='function')renderCalendar();
 if(window._calSelectedDate&&typeof showCalDay==='function')showCalDay(window._calSelectedDate);
}
function saveScheduledWorkout(){
 if(!validWorkoutDate(workoutDateISO)){toast('Укажи корректную дату');return false;}
 if(!customWt.length){toast('Добавь упражнения');return false;}
 let rows;try{rows=scheduledWorkouts();}catch(error){console.error(error);toast('Не удалось прочитать планы');return false;}
 const previous=rows.find(x=>x.id===activeScheduledWorkoutId);
 if(previous?.status==='completed'){toast('Этот план уже выполнен');return false;}
 const title=(document.getElementById('wt-name-input')?.value||'').trim()||document.getElementById('exe-title')?.textContent||getWorkoutCategoriesFromExercises(customWt);
 const plan={...previous,id:previous?.id||'plan-'+Date.now()+'-'+Math.random().toString(36).slice(2),date:workoutDateISO,title,
  exercises:cloneScheduledExercises(customWt,true),status:'planned',createdAt:previous?.createdAt||Date.now(),updatedAt:Date.now()};
 if(previous)rows=rows.map(x=>x.id===plan.id?plan:x);else rows.push(plan);
 if(!storeScheduledWorkouts(rows))return false;
 customWt=[];pickerChecked={};pickerParams={};activeMuscle=null;activeScheduledWorkoutId=null;scheduledWorkoutEditing=false;
 clearWorkoutFlowState();showWtScreen('home');refreshScheduledViews();toast('Тренировка запланирована на '+plan.date.split('-').reverse().join('.'));return true;
}
function checkpointScheduledWorkout(){
 if(!activeScheduledWorkoutId||scheduledWorkoutEditing||!customWt.length)return;
 try{
  const rows=scheduledWorkouts(),plan=rows.find(x=>x.id===activeScheduledWorkoutId);
  if(!plan||plan.status!=='in-progress')return;
  plan.exercises=cloneScheduledExercises(customWt,false);plan.actualDate=workoutDateISO;plan.updatedAt=Date.now();
  storeScheduledWorkouts(rows);
 }catch(error){console.error(error);}
}
function closeScheduledDialog(){
 const overlay=document.getElementById('scheduled-workout-dialog');if(!overlay)return;
 overlay._cleanup?.();overlay.remove();
}
function scheduledDialog(title){
 closeScheduledDialog();
 const trigger=document.activeElement,overlay=document.createElement('div');overlay.id='scheduled-workout-dialog';overlay.className='nutrient-info-overlay';
 overlay.innerHTML='<section class="nutrient-info-panel" role="dialog" aria-modal="true" aria-labelledby="scheduled-dialog-title"><button type="button" class="nutrient-info-close" aria-label="Закрыть">×</button><h2 id="scheduled-dialog-title"></h2><div class="scheduled-dialog-body"></div></section>';
 overlay.querySelector('h2').textContent=title;
 const close=()=>{closeScheduledDialog();trigger?.focus?.();};
 const key=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){
  const items=Array.from(overlay.querySelectorAll('button,input,summary')).filter(x=>!x.disabled),first=items[0],last=items[items.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
 }};
 overlay._cleanup=()=>document.removeEventListener('keydown',key);
 overlay.querySelector('.nutrient-info-close').onclick=close;overlay.onclick=e=>{if(e.target===overlay)close();};
 document.addEventListener('keydown',key);document.body.appendChild(overlay);overlay.querySelector('button').focus();
 return overlay.querySelector('.scheduled-dialog-body');
}
function openScheduledWorkout(id){
 const plan=scheduledWorkouts().find(x=>x.id===id);if(!plan)return;
 const body=scheduledDialog(plan.title||'Тренировка');
 body.innerHTML='<p>'+escapeSearchAttr(scheduledDateLabel(plan.date))+'</p>'+plan.exercises.map(e=>'<p>'+escapeSearchAttr(e.n)+' · '+escapeSearchAttr((e.sets_data||[]).map(s=>s.r+' × '+s.kg+' кг').join(', '))+'</p>').join('')+'<button type="button" class="scheduled-primary">Изменить план</button>';
 body.querySelector('button').onclick=()=>{closeScheduledDialog();editScheduledWorkout(id);};
}
function canReplaceWorkout(id){
 if((currentWtScreen==='execute'&&customWt.length||currentWtScreen==='builder'&&Object.values(pickerChecked||{}).some(s=>s.size))&&activeScheduledWorkoutId!==id){
  if(!confirm('Открыть другой план? Текущий черновик будет заменён. Прогресс начатого плана сохранится.'))return false;
  saveWorkoutFlowState();
 }
 return true;
}
function openScheduledExecution(plan,editing){
 customWt=cloneScheduledExercises(plan.exercises,editing?true:plan.status!=='in-progress');
 activeScheduledWorkoutId=plan.id;scheduledWorkoutEditing=editing;
 workoutDateISO=editing?plan.date:(plan.status==='in-progress'&&validWorkoutDate(plan.actualDate)?plan.actualDate:workoutTodayISO());
 pickerChecked={};pickerParams={};activeMuscle=null;
 const title=document.getElementById('exe-title');if(title)title.textContent=plan.title||'Тренировка';
 const name=document.getElementById('wt-name-input');if(name)name.value=plan.title||'';
 currentWtScreen='execute';saveWorkoutFlowState();
 if(typeof goTo==='function')goTo('workout','Выполнение');else showWtScreen('execute');
}
function editScheduledWorkout(id){
 const plan=scheduledWorkouts().find(x=>x.id===id);if(!plan||plan.status==='completed'||!canReplaceWorkout(id))return;
 if(plan.status==='in-progress'){toast('Продолжи тренировку, чтобы изменить упражнения');startScheduledWorkout(id);return;}
 closeScheduledDialog();openScheduledExecution(plan,true);
}
function startScheduledWorkout(id){
 const rows=scheduledWorkouts(),plan=rows.find(x=>x.id===id);
 if(!plan||plan.status==='completed')return;
 if(plan.date>workoutTodayISO()){openScheduledWorkout(id);return;}
 if(!canReplaceWorkout(id))return;
 const continuing=plan.status==='in-progress';
 if(!continuing){plan.status='in-progress';plan.actualDate=workoutTodayISO();plan.exercises=cloneScheduledExercises(plan.exercises,true);}
 if(!storeScheduledWorkouts(rows))return;
 closeScheduledDialog();openScheduledExecution(plan,false);
}
function rescheduleWorkout(id){
 const plan=scheduledWorkouts().find(x=>x.id===id);if(!plan||plan.status==='completed')return;
 document.getElementById('scheduled-date-calendar')?._close?.();
 const trigger=document.activeElement,overlay=document.createElement('div');overlay.id='scheduled-date-calendar';overlay.className='scheduled-calendar-overlay';
 let selected=plan.date;const parts=selected.split('-').map(Number);let year=parts[0],month=parts[1]-1;
 overlay.innerHTML='<section class="scheduled-calendar-panel" role="dialog" aria-modal="true" aria-label="Выбрать дату тренировки"><div class="scheduled-calendar-nav"><button type="button" class="prev" aria-label="Предыдущий месяц">‹</button><span aria-live="polite"></span><button type="button" class="next" aria-label="Следующий месяц">›</button></div><div class="scheduled-calendar-week"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div><div class="scheduled-calendar-grid"></div><div class="scheduled-calendar-footer"><button type="button" class="cancel">Отмена</button><button type="button" class="save">Сохранить</button></div></section>';
 const close=()=>{document.removeEventListener('keydown',keys);overlay.remove();if(trigger?.isConnected)trigger.focus();};overlay._close=close;
 function keys(e){if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const items=Array.from(overlay.querySelectorAll('button')),first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
 function render(){
  overlay.querySelector('.scheduled-calendar-nav span').textContent=new Date(year,month,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const grid=overlay.querySelector('.scheduled-calendar-grid');grid.replaceChildren();
  const offset=(new Date(year,month,1).getDay()+6)%7;
  for(let i=0;i<offset;i++)grid.appendChild(document.createElement('span'));
  for(let day=1;day<=new Date(year,month+1,0).getDate();day++){
   const iso=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0'),button=document.createElement('button');button.type='button';button.textContent=day;button.setAttribute('aria-label',new Date(year,month,day).toLocaleDateString('ru-RU'));button.setAttribute('aria-pressed',String(iso===selected));
   if(iso===selected)button.classList.add('selected');if(iso===workoutTodayISO())button.classList.add('today');
   button.onclick=()=>{selected=iso;render();grid.querySelector('[aria-pressed="true"]')?.focus();};grid.appendChild(button);
  }
 }
 const change=delta=>{const date=new Date(year,month+delta,1);year=date.getFullYear();month=date.getMonth();render();};
 overlay.querySelector('.prev').onclick=()=>change(-1);overlay.querySelector('.next').onclick=()=>change(1);overlay.querySelector('.cancel').onclick=close;
 overlay.querySelector('.save').onclick=()=>{
  if(!validWorkoutDate(selected))return;
  const rows=scheduledWorkouts(),current=rows.find(x=>x.id===id);if(!current||current.status==='completed'){close();return;}
  current.date=selected;current.updatedAt=Date.now();if(!storeScheduledWorkouts(rows))return;
  if(activeScheduledWorkoutId===id&&scheduledWorkoutEditing){workoutDateISO=selected;syncWorkoutDateInputs();saveWorkoutFlowState();}
  close();refreshScheduledViews();
 };
 overlay.onclick=e=>{if(e.target===overlay)close();};document.body.appendChild(overlay);document.addEventListener('keydown',keys);render();overlay.querySelector('.selected')?.focus();
}
function deleteScheduledWorkout(id){
 if(!confirm('Удалить план тренировки? Выполненные записи дневника останутся.'))return;
 const rows=scheduledWorkouts().filter(x=>x.id!==id);if(!storeScheduledWorkouts(rows))return;
 if(activeScheduledWorkoutId===id){activeScheduledWorkoutId=null;scheduledWorkoutEditing=false;customWt=[];clearWorkoutFlowState();showWtScreen('home');}
 closeScheduledDialog();refreshScheduledViews();
}
function completeScheduledWorkout(){
 if(!activeScheduledWorkoutId)return;
 try{
  const rows=scheduledWorkouts(),plan=rows.find(x=>x.id===activeScheduledWorkoutId);
  if(plan){plan.status='completed';plan.actualDate=workoutDateISO;plan.completedAt=Date.now();storeScheduledWorkouts(rows);}
 }catch(error){console.error(error);}
}
Object.assign(window,{renderScheduledWorkouts,renderScheduledWorkoutsForDay,scheduledWorkoutDays,saveScheduledWorkout,openScheduledWorkout,startScheduledWorkout,editScheduledWorkout,rescheduleWorkout,deleteScheduledWorkout});

(function(){
 let active=null;
 function close(){if(!active)return;active.trigger.setAttribute('aria-expanded','false');active.menu.remove();active=null;}
 window.toggleScheduledActions=function(trigger){
  if(active?.trigger===trigger){close();return;}close();
  const card=trigger.closest('#scheduled-workouts,.scheduled-day')||trigger.closest('.card');if(!card)return;
  const menu=document.createElement('div');menu.className='scheduled-floating-menu';menu.setAttribute('role','menu');menu.appendChild(trigger.parentElement.querySelector('template').content.cloneNode(true));
  menu.querySelectorAll('button').forEach(button=>button.setAttribute('role','menuitem'));
  document.body.appendChild(menu);active={trigger,menu};trigger.setAttribute('aria-expanded','true');
  const r=card.getBoundingClientRect(),t=trigger.getBoundingClientRect();
  menu.style.maxHeight=Math.max(0,r.height-16)+'px';menu.style.maxWidth=Math.max(0,r.width-16)+'px';
  const m=menu.getBoundingClientRect();
  menu.style.left=Math.max(r.left+8,Math.min(t.left-m.width-6,r.right-m.width-8))+'px';
  menu.style.top=Math.max(r.top+8,Math.min(t.top,r.bottom-m.height-8))+'px';
  menu.addEventListener('click',e=>{if(e.target.closest('button'))close();});
 };
 document.addEventListener('click',e=>{if(active&&!active.menu.contains(e.target)&&!active.trigger.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){const trigger=active.trigger;close();trigger.focus();}});
 document.addEventListener('scroll',e=>{if(active&&!active.menu.contains(e.target))close();},true);window.addEventListener('resize',close);
})();


// Personal exercise records append to existing categories; original records and favorite indices stay intact.
function ensureCustomExerciseCategories(){
  for(const key of ['functional','cardio','stretching','other']) {
    if(!Array.isArray(ALL_EXERCISES[key])) ALL_EXERCISES[key]=[];
  }
}
function loadCustomExercises(){
  ensureCustomExerciseCategories();
  let rows=[];try{rows=JSON.parse(localStorage.getItem('fs-custom-exercises')||'[]');}catch(e){}
  if(!Array.isArray(rows)||typeof ALL_EXERCISES==='undefined')return;
  rows.forEach(ex=>{if(ex&&typeof ex.n==='string'&&Array.isArray(ALL_EXERCISES[ex.category])&&!ALL_EXERCISES[ex.category].some(x=>x.n===ex.n))ALL_EXERCISES[ex.category].push({...ex});});
  fsCustomSyncImages();
}
function closeCustomExerciseForm(){
  const ov=document.getElementById('custom-exercise-overlay');if(!ov||ov._closing)return;
  try{['name','desc','tech'].forEach(function(k){if(window.fsVoice&&fsVoice.stop)fsVoice.stop('custom-ex:'+k);});}catch(e){}
  ov._closing=true;
  const panel=ov.querySelector('.custom-exercise-panel');
  if(ov.contains(document.activeElement))document.activeElement.blur();
  ov._cleanup?.();
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.style.transition=reduced?'none':'transform 280ms cubic-bezier(.22,.61,.36,1)';
  ov.style.transition=reduced?'none':'background-color 280ms ease';
  const distance=window.innerHeight-panel.getBoundingClientRect().top+32;
  panel.style.transform=`translateY(${distance}px)`;
  ov.style.backgroundColor='transparent';
  setTimeout(()=>{ov.remove();if(ov._trigger?.isConnected)ov._trigger.focus({preventScroll:true});},reduced?0:300);
}
function bindCustomExerciseSwipe(panel,overlay,close){
  let gesture=null,blockedUntil=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const backdrop=getComputedStyle(overlay).backgroundColor;
  const restore=()=>{
    panel.style.transition=reduced?'none':'transform 240ms cubic-bezier(.22,.61,.36,1)';
    overlay.style.transition=reduced?'none':'background-color 240ms ease';
    panel.style.transform='translateY(0)';overlay.style.backgroundColor=backdrop;
  };
  const start=e=>{
    if(overlay._closing||e.touches.length!==1||e.target.closest('input,select,textarea,button'))return;
    if(panel.scrollTop>1)return;
    const p=e.touches[0];gesture={x:p.clientX,y:p.clientY,dy:0,time:performance.now(),drag:false,decided:false};
  };
  const move=e=>{
    if(!gesture)return;
    if(e.touches.length!==1){restore();gesture=null;return;}
    const p=e.touches[0],dx=p.clientX-gesture.x,dy=p.clientY-gesture.y;
    if(!gesture.decided){
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
      gesture.decided=true;gesture.drag=dy>0&&dy>Math.abs(dx)*1.2;
    }
    if(!gesture.drag)return;
    if(e.cancelable)e.preventDefault();
    gesture.dy=Math.max(0,dy);panel.style.transition='none';overlay.style.transition='none';
    panel.style.transform=`translateY(${gesture.dy}px)`;
    const fade=Math.max(0,1-gesture.dy/Math.max(240,panel.offsetHeight));
    overlay.style.backgroundColor=`color-mix(in srgb, ${backdrop} ${fade*100}%, transparent)`;
  };
  const finish=e=>{
    if(!gesture)return;const g=gesture;gesture=null;
    if(!g.drag)return;
    blockedUntil=Date.now()+400;
    if(e.type!=='touchcancel'&&(g.dy>80||(g.dy>30&&g.dy/Math.max(1,performance.now()-g.time)>.55)))close();else restore();
  };
  const click=e=>{if(Date.now()<blockedUntil){e.preventDefault();e.stopImmediatePropagation();}};
  panel.addEventListener('touchstart',start,{passive:true});
  panel.addEventListener('touchmove',move,{passive:false});
  panel.addEventListener('touchend',finish);panel.addEventListener('touchcancel',finish);
  panel.addEventListener('click',click,true);
  return ()=>{panel.removeEventListener('touchstart',start);panel.removeEventListener('touchmove',move);panel.removeEventListener('touchend',finish);panel.removeEventListener('touchcancel',finish);panel.removeEventListener('click',click,true);};
}
function openCustomExerciseForm(){
  ensureCustomExerciseCategories();
  if(document.getElementById('custom-exercise-overlay'))return;
  const labels=builderExerciseLabels(),overlay=document.createElement('div');overlay.id='custom-exercise-overlay';overlay.className='custom-exercise-overlay';overlay._trigger=document.activeElement;
  overlay.innerHTML=`<section class="custom-exercise-panel" role="dialog" aria-modal="true" aria-labelledby="custom-exercise-title"><div class="custom-exercise-grip" aria-hidden="true"></div><div class="custom-exercise-heading"><h2 id="custom-exercise-title">Создать упражнение</h2></div><form id="custom-exercise-form" novalidate><div class="custom-exercise-top"><div class="custom-exercise-photo-wrap"><button type="button" class="custom-exercise-photo-slot" id="custom-exercise-photo-slot" aria-label="Добавить фото"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.2" r="3.4"/></svg></button><button type="button" class="custom-exercise-photo-x" id="custom-exercise-photo-remove" aria-label="Убрать фото" hidden><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><label>Название<input id="custom-exercise-name" type="text" maxlength="120" autocomplete="off" placeholder="Название упражнения"></label><input id="custom-exercise-photo" type="file" accept="image/*" hidden></div><label>Группа мышц<select id="custom-exercise-category">${Object.keys(ALL_EXERCISES).map(cat=>'<option value="'+escapeSearchAttr(cat)+'">'+escapeSearchAttr(labels[cat]||cat)+'</option>').join('')}</select></label><div class="custom-exercise-numbers"><label>Подходы<input id="custom-exercise-sets" type="number" min="1" max="10" value="3" inputmode="numeric"></label><label>Повторения<input id="custom-exercise-reps" type="number" min="1" max="100" value="12" inputmode="numeric"></label><label>Вес, кг<input id="custom-exercise-weight" type="text" value="0" inputmode="numeric"></label></div><label>Описание<textarea id="custom-exercise-desc" rows="3" maxlength="800" placeholder="Что за упражнение и какие мышцы работают"></textarea></label><label>Техника выполнения<textarea id="custom-exercise-tech" rows="4" maxlength="1500" placeholder="Исходное положение, движение, дыхание"></textarea></label><label class="custom-exercise-favorite"><input id="custom-exercise-favorite" type="checkbox"><span>Добавить в избранное</span></label><p class="custom-exercise-error" id="custom-exercise-error" role="alert"></p><div class="custom-exercise-buttons"><button type="button" class="custom-exercise-cancel">Отмена</button><button type="submit" class="custom-exercise-save">Создать</button></div></form></section>`;
  const close=()=>closeCustomExerciseForm();
  overlay.querySelector('.custom-exercise-cancel').onclick=close;
  overlay.onclick=e=>{if(e.target===overlay)close();};
  const keyboard=e=>{if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Tab'){
    const fields=Array.from(overlay.querySelectorAll('button,input,select,textarea')),first=fields[0],last=fields.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }};
  overlay._cleanup=()=>document.removeEventListener('keydown',keyboard);document.addEventListener('keydown',keyboard);
  overlay.querySelector('form').onsubmit=e=>{e.preventDefault();saveCustomExercise();};
  document.body.appendChild(overlay);
  if(activeMuscle&&ALL_EXERCISES[activeMuscle])overlay.querySelector('#custom-exercise-category').value=activeMuscle;
  const panel=overlay.querySelector('section');
  const unbindSwipe=bindCustomExerciseSwipe(panel,overlay,close),cleanup=overlay._cleanup;
  overlay._cleanup=()=>{cleanup();unbindSwipe();};
  fsCustomPhotoInit(overlay);
  fsCustomVoiceInit(overlay);
  panel.tabIndex=-1;panel.focus({preventScroll:true});
}

/* FitSim v50 — фото своих упражнений: съёмка/галерея, сжатие, хранение вместе с упражнением */
function fsCustomSyncImages(){
  try{
    if(typeof ALL_EXERCISES==='undefined')return;
    window.EXERCISE_IMAGES=window.EXERCISE_IMAGES||{};
    Object.keys(ALL_EXERCISES).forEach(function(cat){
      (ALL_EXERCISES[cat]||[]).forEach(function(e){if(e&&fsIsCustom(e)&&e.photo)window.EXERCISE_IMAGES[e.n]=e.photo;});
    });
  }catch(e){}
}
function fsPhotoFromFile(file){
  return new Promise(function(resolve,reject){
    var rd=new FileReader();
    rd.onerror=function(){reject(new Error('read'));};
    rd.onload=function(){
      var img=new Image();
      img.onerror=function(){reject(new Error('decode'));};
      img.onload=function(){
        try{
          var max=720,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
          if(!w||!h){reject(new Error('size'));return;}
          var k=Math.min(1,max/Math.max(w,h)),cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k));
          var c=document.createElement('canvas');c.width=cw;c.height=ch;
          var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.drawImage(img,0,0,cw,ch);
          resolve(c.toDataURL('image/jpeg',0.82));
        }catch(e){reject(e);}
      };
      img.src=rd.result;
    };
    rd.readAsDataURL(file);
  });
}
function fsCustomPhotoInit(ov){
  var slot=ov.querySelector('#custom-exercise-photo-slot'),rm=ov.querySelector('#custom-exercise-photo-remove'),file=ov.querySelector('#custom-exercise-photo'),err=ov.querySelector('#custom-exercise-error');
  if(!slot||!rm||!file)return;
  ov._photo=ov._photo||'';ov._photoDirty=false;
  var camera=slot.innerHTML;
  function refresh(){
    if(ov._photo){slot.innerHTML='';var im=document.createElement('img');im.alt='';im.src=ov._photo;slot.appendChild(im);slot.classList.add('has-photo');slot.setAttribute('aria-label','Заменить фото');}
    else{slot.innerHTML=camera;slot.classList.remove('has-photo');slot.setAttribute('aria-label','Добавить фото');}
    rm.hidden=!ov._photo;
  }
  ov._photoRefresh=refresh;
  slot.onclick=function(){file.value='';file.click();};
  rm.onclick=function(ev){ev.stopPropagation();ov._photo='';ov._photoDirty=true;refresh();};
  file.onchange=function(){
    var f=file.files&&file.files[0];if(!f)return;
    if(err)err.textContent='';
    fsPhotoFromFile(f).then(function(url){ov._photo=url;ov._photoDirty=true;refresh();}).catch(function(){if(err)err.textContent='Не удалось загрузить фото. Попробуй другое.';});
  };
  refresh();
}
Object.assign(window,{fsCustomPhotoInit,fsCustomSyncImages});

/* FitSim v53 — голосовой ввод в форме упражнения (тот же fsVoice, что в заметках и поиске) */
function fsCustomVoiceInit(ov){
  if(!window.fsVoice||typeof window.fsVoice.toggle!=='function')return;
  var mic='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>';
  [['name','Название'],['desc','Описание'],['tech','Техника выполнения']].forEach(function(p){
    var field=ov.querySelector('#custom-exercise-'+p[0]),label=field&&field.closest('label');
    if(!field||!label)return;
    var btn=document.createElement('button');
    btn.type='button';btn.className='custom-exercise-mic';btn.innerHTML=mic;
    btn.setAttribute('aria-label','Голосовой ввод: '+p[1]);btn.setAttribute('aria-pressed','false');
    label.classList.add('has-mic');label.appendChild(btn);
    btn.onclick=function(ev){
      ev.preventDefault();ev.stopPropagation();
      window.fsVoice.toggle('custom-ex:'+p[0],{
        button:btn,
        valid:function(){return field.isConnected&&!!document.getElementById('custom-exercise-overlay');},
        onState:function(st){var on=st==='listening';btn.classList.toggle('is-listening',on);btn.setAttribute('aria-pressed',String(on));},
        onText:function(text){
          var add=String(text||'').trim();if(!add)return;
          var cur=field.value.trim(),v;
          if(p[0]==='name')v=cur?cur+' '+add:add;
          else{
            add=add.charAt(0).toUpperCase()+add.slice(1);
            v=cur?cur+(/[.!?…]$/.test(cur)?' ':'. ')+add:add;
          }
          var max=field.maxLength>0?field.maxLength:v.length;
          field.value=v.slice(0,max);
          field.dispatchEvent(new Event('input',{bubbles:true}));
        }
      });
    };
  });
}
Object.assign(window,{fsCustomVoiceInit});
function saveCustomExercise(){
  const get=id=>document.getElementById('custom-exercise-'+id),error=get('error');if(!error)return;
  const n=get('name').value.trim().replace(/\s+/g,' '),category=get('category').value;
  if(!n){error.textContent='Укажи название упражнения.';return;}
  if(/[<>]/.test(n)){error.textContent='В названии нельзя использовать символы < и >.';return;}
  const editId=(document.getElementById('custom-exercise-overlay')||{dataset:{}}).dataset.editId||'';
  if(Object.values(ALL_EXERCISES).some(items=>items.some(ex=>ex.id!==editId&&ex.n.trim().toLocaleLowerCase('ru')===n.toLocaleLowerCase('ru')))){error.textContent='Упражнение с таким названием уже есть.';return;}
  const s=Number(get('sets').value),r=Number(get('reps').value),raw=get('weight').value.trim().replace(',','.'),kg=raw===''?0:Math.round(Number(raw));
  if(!Array.isArray(ALL_EXERCISES[category])||!Number.isInteger(s)||s<1||s>10||!Number.isInteger(r)||r<1||r>100||!Number.isFinite(kg)||kg<0||kg>500){error.textContent='Подходы: 1–10, повторения: 1–100, вес: 0–500 кг.';return;}
  let rows;try{rows=JSON.parse(localStorage.getItem('fs-custom-exercises')||'[]');if(!Array.isArray(rows))throw Error('Invalid custom exercise storage');}catch(e){error.textContent='Не удалось прочитать свои упражнения. Данные не изменены.';return;}
  const ovl=document.getElementById('custom-exercise-overlay')||{},photo=ovl._photo||'',photoDirty=!!ovl._photoDirty;
  const desc=get('desc').value.trim(),tech=get('tech').value.trim();
  if(editId){fsCustomApplyEdit(editId,{n,category,s,r,kg,photo,photoDirty,desc,tech},rows,get('favorite').checked,error);return;}
  const exercise={id:'custom-'+Date.now()+'-'+Math.random().toString(36).slice(2),n,category,s,r,kg};
  if(photo)exercise.photo=photo;
  if(desc)exercise.desc=desc;
  if(tech)exercise.tech=tech;
  try{localStorage.setItem('fs-custom-exercises',JSON.stringify(rows.concat(exercise)));}catch(e){error.textContent=photo?'Не хватило места для фото. Попробуй другое фото или создай без него.':'Не удалось сохранить упражнение.';return;}
  ALL_EXERCISES[category].push(exercise);fsCustomSyncImages();
  if(get('favorite').checked){
    try{const favorites=JSON.parse(localStorage.getItem('fs-fav-exs')||'[]');if(!Array.isArray(favorites))throw Error('Invalid favorites');if(!favorites.includes(n))favorites.push(n);localStorage.setItem('fs-fav-exs',JSON.stringify(favorites));if(typeof favExs!=='undefined')favExs=new Set(favorites);}
    catch(e){toast('Упражнение сохранено, но добавить в избранное не удалось.');}
  }
  closeCustomExerciseForm();renderMuscleGrid();if(builderActiveTab==='favorites')renderBuilderFavorites();renderBuilderTabs();
  if(activeMuscle===category&&typeof renderExPicker==='function')renderExPicker(category);
  const search=document.getElementById('builder-ex-search');if(search?.value)searchBuilderEx();
  toast('Упражнение создано');
}

/* FitSim v26 — изменение и удаление своих упражнений */
function fsIsCustom(e){return !!(e&&typeof e.id==='string'&&e.id.indexOf('custom-')===0);}
function fsFindCustom(id){
  for(const cat of Object.keys(ALL_EXERCISES)){
    const arr=ALL_EXERCISES[cat]||[];
    for(let i=0;i<arr.length;i++){if(arr[i]&&arr[i].id===id)return {cat:cat,idx:i,ex:arr[i]};}
  }
  return null;
}
function fsCustomDecorate(row,e){
  if(!fsIsCustom(e))return row;
  const id=escapeSearchAttr(e.id);
  const btn='<button type="button" class="fs-custom-menu" aria-label="Действия с упражнением" onclick="event.stopPropagation();fsCustomMenu(\''+id+'\')"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>';
  return row.replace('class="fs-pick-wrap','class="fs-pick-wrap fs-has-menu').replace(/<\/div>\s*$/,btn+'</div>');
}
function fsCustomForget(name){
  [pickerChecked,addPickerChecked].forEach(function(o){Object.keys(o||{}).forEach(function(c){if(o[c]&&o[c].delete)o[c].delete(name);});});
  [pickerParams,addPickerParams].forEach(function(o){Object.keys(o||{}).forEach(function(c){if(o[c])delete o[c][name];});});
}
function fsCustomRefresh(){
  try{if(typeof builderActiveTab!=='undefined'&&builderActiveTab==='favorites'&&typeof renderBuilderFavorites==='function')renderBuilderFavorites();}catch(e){}
  try{if(typeof renderBuilderTabs==='function')renderBuilderTabs();}catch(e){}
  try{if(typeof renderFrequentExs==='function')renderFrequentExs();}catch(e){}
  fsRefreshList();
  if(typeof updateBldStartBar==='function'&&currentWtScreen==='builder')updateBldStartBar();
  if(typeof updateAddStartBar==='function'&&currentWtScreen==='add')updateAddStartBar();
}
function fsCustomSaveFavorites(oldName,newName,on){
  try{
    let f=JSON.parse(localStorage.getItem('fs-fav-exs')||'[]');if(!Array.isArray(f))f=[];
    f=f.filter(function(x){return x!==oldName&&x!==newName;});
    if(on)f.push(newName);
    localStorage.setItem('fs-fav-exs',JSON.stringify(f));
    if(typeof favExs!=='undefined')favExs=new Set(f);
  }catch(e){}
}
function fsCustomApplyEdit(id,data,rows,fav,error){
  const found=fsFindCustom(id);
  const ri=rows.findIndex(function(x){return x&&x.id===id;});
  if(!found||ri<0){error.textContent='Упражнение не найдено.';return;}
  const oldName=found.ex.n;
  const updated=Object.assign({},rows[ri],{n:data.n,category:data.category,s:data.s,r:data.r,kg:data.kg});
  if(data.photoDirty){if(data.photo)updated.photo=data.photo;else delete updated.photo;}
  if(data.desc)updated.desc=data.desc;else delete updated.desc;
  if(data.tech)updated.tech=data.tech;else delete updated.tech;
  const next=rows.slice();next[ri]=updated;
  try{localStorage.setItem('fs-custom-exercises',JSON.stringify(next));}catch(e){error.textContent=data.photo?'Не хватило места для фото. Попробуй другое фото.':'Не удалось сохранить изменения.';return;}
  try{if(window.EXERCISE_IMAGES&&found.ex.photo&&window.EXERCISE_IMAGES[oldName]===found.ex.photo)delete window.EXERCISE_IMAGES[oldName];}catch(e){}
  if(found.cat===data.category){ALL_EXERCISES[found.cat][found.idx]=Object.assign({},updated);}
  else{ALL_EXERCISES[found.cat].splice(found.idx,1);ALL_EXERCISES[data.category].push(Object.assign({},updated));}
  fsCustomSyncImages();
  fsCustomForget(oldName);
  fsCustomSaveFavorites(oldName,data.n,fav);
  closeCustomExerciseForm();
  fsCustomRefresh();
  toast('Упражнение изменено');
}
function fsCustomCloseMenu(){var m=document.getElementById('fs-custom-menu');if(m){document.removeEventListener('keydown',m._key);m.remove();}}
function fsCustomMenu(id){
  const f=fsFindCustom(id);if(!f)return;
  fsCustomCloseMenu();
  const ov=document.createElement('div');ov.id='fs-custom-menu';ov.className='custom-exercise-overlay';
  ov.innerHTML='<section class="custom-exercise-panel fs-custom-menu-panel" role="dialog" aria-modal="true"><div class="custom-exercise-heading"><h2></h2></div><div class="custom-exercise-buttons"><button type="button" data-act="edit">Изменить</button><button type="button" data-act="delete" class="fs-custom-delete">Удалить</button><button type="button" data-act="cancel" class="fs-custom-cancel">Отмена</button></div></section>';
  ov.querySelector('h2').textContent=f.ex.n;
  ov.onclick=function(e){if(e.target===ov){fsCustomCloseMenu();return;}var b=e.target.closest('button[data-act]');if(!b)return;var act=b.dataset.act;fsCustomCloseMenu();if(act==='edit')fsCustomEdit(id);else if(act==='delete')fsCustomDelete(id);};
  ov._key=function(e){if(e.key==='Escape')fsCustomCloseMenu();};document.addEventListener('keydown',ov._key);
  document.body.appendChild(ov);
}
function fsCustomEdit(id){
  const f=fsFindCustom(id);if(!f)return;
  openCustomExerciseForm();
  const ov=document.getElementById('custom-exercise-overlay');if(!ov)return;
  ov.dataset.editId=id;
  const q=function(s){return ov.querySelector('#custom-exercise-'+s);};
  ov.querySelector('#custom-exercise-title').textContent='Изменить упражнение';
  const save=ov.querySelector('.custom-exercise-save');if(save)save.textContent='Сохранить';
  q('name').value=f.ex.n;q('category').value=f.cat;q('sets').value=f.ex.s||3;q('reps').value=f.ex.r||12;q('weight').value=f.ex.kg||0;
  ov._photo=f.ex.photo||'';ov._photoDirty=false;if(ov._photoRefresh)ov._photoRefresh();
  q('desc').value=f.ex.desc||'';q('tech').value=f.ex.tech||'';
  try{var fav=JSON.parse(localStorage.getItem('fs-fav-exs')||'[]');q('favorite').checked=Array.isArray(fav)&&fav.indexOf(f.ex.n)>=0;}catch(e){}
}
function fsCustomDelete(id){
  const f=fsFindCustom(id);if(!f)return;
  const name=f.ex.n;
  confirmDanger({title:'Удалить упражнение?',message:escapeSearchAttr(name),confirmText:'Удалить',hideIcon:true,onConfirm:function(){
    let rows=[];try{rows=JSON.parse(localStorage.getItem('fs-custom-exercises')||'[]');if(!Array.isArray(rows))rows=[];}catch(e){}
    try{localStorage.setItem('fs-custom-exercises',JSON.stringify(rows.filter(function(x){return !x||x.id!==id;})));}catch(e){toast('Не удалось удалить упражнение');return;}
    const cur=fsFindCustom(id);if(cur)ALL_EXERCISES[cur.cat].splice(cur.idx,1);
    try{if(window.EXERCISE_IMAGES&&f.ex.photo&&window.EXERCISE_IMAGES[name]===f.ex.photo)delete window.EXERCISE_IMAGES[name];}catch(e){}
    fsCustomForget(name);
    fsCustomSaveFavorites(name,name,false);
    fsCustomRefresh();
    toast('Упражнение удалено');
  }});
}
Object.assign(window,{fsCustomMenu,fsCustomEdit,fsCustomDelete});

/* FitSim v32 — выбор упражнений: режимы «Значок» и «Сразу» */
function fsPickMode(){try{var m=localStorage.getItem('fs-pick-mode');return m==='inline'?'inline':'gear';}catch(e){return 'gear';}}
var fsGearOpen=new Set();
function fsShowParams(cat,name,fav){var m=fsPickMode();if(m==='inline')return true;if(m==='gear')return !!fav||fsGearOpen.has(cat+'|'+name);return false;}
function fsGearLabel(label,isChk,p){if(fsPickMode()!=='gear'||!isChk||!p)return label;return label+' '+p.s+'×'+p.r+(p.kg?' · '+p.kg+' кг':'');}
function fsGearDecorate(row,cat,e,isChk){
  if(fsPickMode()!=='gear'||!isChk)return row;
  const key=cat+'|'+e.n,open=fsGearOpen.has(key);
  const btn='<button type="button" class="fs-gear'+(open?' is-open':'')+'" aria-label="Настроить подходы, повторы и вес" aria-expanded="'+open+'" onclick="event.stopPropagation();fsGearToggle(\''+escapeSearchAttr(cat)+'\','+escapeSearchAttr(JSON.stringify(e.n))+')"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 4v10M7 18v2M17 4v2M17 10v10"/><circle cx="7" cy="16" r="2"/><circle cx="17" cy="8" r="2"/></svg></button>';
  return row.replace('class="fs-pick-wrap','class="fs-pick-wrap fs-has-gear').replace(/<\/div>\s*$/,btn+'</div>');
}
function fsGearToggle(cat,name){
  const key=cat+'|'+name,y=window.scrollY;
  if(fsGearOpen.has(key))fsGearOpen.delete(key);else fsGearOpen.add(key);
  fsRefreshList();window.scrollTo(0,y);
}
function fsSetPickMode(m){
  try{localStorage.setItem('fs-pick-mode',m);}catch(e){}
  fsGearOpen.clear();fsRefreshList();
  try{if(builderActiveTab==='favorites')renderBuilderFavorites();}catch(e){}
}
Object.assign(window,{fsGearToggle,fsSetPickMode});
Object.assign(window,{fsPickMode});
Object.assign(window,{openCustomExerciseForm,closeCustomExerciseForm,saveCustomExercise});
loadCustomExercises();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{loadCustomExercises();renderBuilderTabs();});else renderBuilderTabs();


/* Planned-workout time and reminder preferences. Remote push transport is not configured yet. */
function scheduledReminderControls(plan){
 const id=escapeSearchAttr(plan.id),time=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(plan.time||'')?plan.time:'';
 const enabled=!!plan.reminderEnabled,lead=[0,30,60].includes(Number(plan.reminderMinutes))?Number(plan.reminderMinutes):30;
 return `<section class="plan-reminder-settings" aria-label="Время и напоминание"><div class="plan-reminder-top"><label class="plan-time-field"><span class="plan-setting-caption"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Время тренировки</span><input type="time" value="${time}" data-id="${id}" aria-label="Время тренировки" onchange="updateScheduledReminder(this,'time',this.value)"></label><div class="plan-reminder-toggle-wrap"><span class="plan-setting-caption"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>Напомнить</span><button type="button" class="plan-reminder-toggle" role="switch" aria-label="Напомнить о тренировке" aria-checked="${enabled}" data-id="${id}" onclick="updateScheduledReminder(this,'enabled',this.getAttribute('aria-checked')!=='true')"><span></span></button></div></div><div class="plan-reminder-options" ${enabled?'':'hidden'}><label><span class="plan-setting-caption">Когда напомнить</span><select data-id="${id}" aria-label="Когда напомнить" onchange="updateScheduledReminder(this,'lead',Number(this.value))"><option value="0" ${lead===0?'selected':''}>В момент начала</option><option value="30" ${lead===30?'selected':''}>За 30 минут</option><option value="60" ${lead===60?'selected':''}>За час</option></select></label><p class="plan-reminder-status">${time?'Настройки сохранены. Push-отправка пока не подключена.':'Укажи время тренировки. Push-отправка пока не подключена.'}</p></div></section>`;
}
function updateScheduledReminder(control,field,value){
 let rows;try{rows=scheduledWorkouts();}catch(e){toast('Не удалось прочитать планы');return;}
 const plan=rows.find(x=>x.id===control.dataset.id);if(!plan||plan.status==='completed')return;
 if(field==='time'){
   if(value!==''&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)){toast('Укажи корректное время');return;}
   plan.time=value;
 }else if(field==='enabled'){
   plan.reminderEnabled=!!value;
   if(![0,30,60].includes(Number(plan.reminderMinutes)))plan.reminderMinutes=30;
 }else if(field==='lead'){
   if(![0,30,60].includes(value))return;plan.reminderMinutes=value;
 }else return;
 plan.timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 plan.updatedAt=Date.now();
 if(!storeScheduledWorkouts(rows))return;
 const section=control.closest('.plan-reminder-settings');if(!section)return;
 const toggle=section.querySelector('.plan-reminder-toggle'),options=section.querySelector('.plan-reminder-options');
 toggle.setAttribute('aria-checked',String(!!plan.reminderEnabled));options.hidden=!plan.reminderEnabled;
 section.querySelector('.plan-reminder-status').textContent=plan.time?'Настройки сохранены. Push-отправка пока не подключена.':'Укажи время тренировки. Push-отправка пока не подключена.';
}
window.updateScheduledReminder=updateScheduledReminder;


// ==================== СУПЕРСЕТЫ ====================
/* Суперсет — подряд идущие упражнения с одинаковым ex.ss. Метки A, B, C… расставляются по порядку.
   Создать: карандаш на упражнении → кнопка 🔗 → нажать на второе упражнение (оно само встанет рядом).
   Добавить третье и разорвать — кнопки в плашке суперсета. */
const FS_SS_COLORS=['#8b5cf6','#f59e0b','#10b981','#ec4899','#0ea5e9'];
function normalizeSupersets(){
  const info=customWt.map(()=>null);
  let i=0,group=0;
  while(i<customWt.length){
    const id=customWt[i].ss;
    let j=i+1;
    if(id)while(j<customWt.length&&customWt[j].ss===id)j++;
    if(id&&j-i>=2){
      const label=String.fromCharCode(65+(group%26));
      for(let k=i;k<j;k++){customWt[k].ss=label+'#'+group;info[k]={label,pos:k-i+1,size:j-i,first:k===i,last:k===j-1,color:FS_SS_COLORS[group%FS_SS_COLORS.length],start:i,end:j};}
      group++;
    }else{
      for(let k=i;k<j;k++)delete customWt[k].ss;
    }
    i=j;
  }
  for(const g of info){
    if(!g?.first)continue;
    const sets=customWt.slice(g.start,g.end).map(ex=>ex.sets_data||Array.from({length:ex.s},()=>({done:ex.done})));
    const rounds=Math.min(...sets.map(rows=>rows.length));
    const maxSets=Math.max(...sets.map(rows=>rows.length));
    const extra=sets.reduce((n,rows)=>n+rows.length-rounds,0);
    let nextIdx=-1,nextSet=-1;
    for(let s=0;s<maxSets&&nextIdx<0;s++){
      const idx=sets.findIndex(rows=>rows[s]&&!rows[s].done);
      if(idx>=0){nextIdx=g.start+idx;nextSet=s;}
    }
    for(let k=g.start;k<g.end;k++)Object.assign(info[k],{next:k===nextIdx,nextIdx,nextSet,rounds,extra});
  }
  return info;
}
function fsSupersetTitle(size){return size===2?'Суперсет':size===3?'Трисет':'Гигантсет';}
function fsSupersetHead(info,i){
  const g=info[i];
  if(!g||!g.first)return '';
  return `<div class="fs-ss-head" style="--ss-c:${g.color}"><div class="fs-ss-head-main"><span class="fs-ss-head-t">${fsSupersetTitle(g.size)}</span></div><div class="fs-ss-head-btns"><button type="button" onclick="openSupersetPicker(${i})">Добавить</button><button type="button" class="fs-ss-break" onclick="breakSuperset(${i})">Разорвать</button></div></div>`;
}
function fsSupersetRowClass(info,i){
  const g=info[i];
  if(!g)return '';
  return ' fs-ss-row'+(g.first?' fs-ss-first':'')+(g.last?' fs-ss-last':'')+(g.next?' fs-ss-next':'');
}
function fsSupersetRowStyle(info,i){
  const g=info[i];
  return g?` style="--ss-c:${g.color}"`:'';
}
function fsSupersetBadge(info,i){
  const g=info[i];
  return g?`<span class="fs-ss-badge" style="--ss-c:${g.color}">${g.label}${g.pos}</span>`:'';
}
/* Кнопка 🔗 в режиме редактирования карточки — только для упражнения вне суперсета */
function fsSupersetLinkButton(i){
  const a=customWt[i];
  if(!a||a.ss)return '';
  return `<button type="button" class="exe-card-action fs-ss-link" onclick="openSupersetPicker(${i})" title="Объединить с другим упражнением в суперсет" aria-label="Объединить с другим упражнением в суперсет"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg></button>`;
}

/* Разорвать суперсет, в который входит упражнение i */
function breakSuperset(i){
  const base=customWt[i];
  if(!base||!base.ss)return;
  const id=base.ss;
  customWt.forEach(ex=>{if(ex.ss===id)delete ex.ss;});
  normalizeSupersets();
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
  toast('Суперсет разорван');
}
window.breakSuperset=breakSuperset;

/* Поставить упражнение other рядом с base (или в конец его суперсета) и объединить */
function fsSupersetAdd(baseIdx,otherIdx){
  const base=customWt[baseIdx],other=customWt[otherIdx];
  if(!base||!other||base===other||other.ss)return;
  const id=base.ss||('sg-'+Date.now());
  const rest=customWt.filter(ex=>ex!==other);
  let at=rest.indexOf(base);
  while(at+1<rest.length&&base.ss&&rest[at+1].ss===base.ss)at++;
  rest.splice(at+1,0,other);
  customWt.length=0;customWt.push(...rest);
  base.ss=id;other.ss=id;
  for(const ex of rest)if(ex.ss===id)executeCardEditors.delete(ex);
  normalizeSupersets();
  if(typeof saveWorkoutFlowState==='function')saveWorkoutFlowState();
  renderExecute();
}
function closeSupersetPicker(){document.getElementById('fs-ss-pick-overlay')?.remove();}
/* Окно выбора: один тап по упражнению — готово. Показываются только упражнения вне суперсетов. */
function openSupersetPicker(i){
  const base=customWt[i];
  if(!base)return;
  closeSupersetPicker();
  const free=[];
  customWt.forEach((ex,k)=>{if(k!==i&&!ex.ss)free.push(k);});
  const o=document.createElement('div');o.id='fs-ss-pick-overlay';o.className='nutrient-info-overlay';
  const panel=document.createElement('section');panel.className='nutrient-info-panel fs-ss-pick';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  panel.innerHTML='<button type="button" class="nutrient-info-close" aria-label="Закрыть">×</button><h2></h2><div class="nutrient-info-body" style="white-space:normal"><p class="fs-ss-pick-sub"></p><div class="fs-ss-pick-list"></div></div>';
  panel.querySelector('h2').textContent=base.ss?'Добавить в суперсет':'С каким упражнением объединить?';
  panel.querySelector('.fs-ss-pick-sub').textContent=free.length?'Нажмите на упражнение — оно встанет рядом и они будут выполняться по очереди.':'Нет свободных упражнений. Сначала добавьте в тренировку ещё одно упражнение.';
  const list=panel.querySelector('.fs-ss-pick-list');
  free.forEach(k=>{
    const b=document.createElement('button');b.type='button';b.className='fs-ss-pick-row';b.textContent=customWt[k].n;
    b.onclick=()=>{closeSupersetPicker();fsSupersetAdd(i,k);toast('🔗 Суперсет собран');};
    list.appendChild(b);
  });
  panel.querySelector('.nutrient-info-close').onclick=closeSupersetPicker;
  o.onclick=e=>{if(e.target===o)closeSupersetPicker();};
  o.appendChild(panel);document.body.appendChild(o);
}
window.openSupersetPicker=openSupersetPicker;
window.closeSupersetPicker=closeSupersetPicker;
window.normalizeSupersets=normalizeSupersets;

(function fsWorkoutExtraStyles(){
  if(document.getElementById('fs-workout-extra-style'))return;
  const st=document.createElement('style');st.id='fs-workout-extra-style';
  st.textContent=[
    '.fs-ss-group{margin:14px 0;padding:0;border:1px solid var(--ss-c);border-radius:14px;background:color-mix(in srgb,var(--ss-c) 8%,var(--card))}',
    '#wt-execute .fs-ss-group > .fs-ss-head{margin:0;border:0;border-bottom:1px solid var(--border);border-radius:13px 13px 0 0;background:transparent}',
    '#wt-execute .fs-ss-group > .exe-ex-row.fs-ss-row{margin:0!important;border:0;border-radius:0;box-shadow:none;background:transparent}',
    '#wt-execute .fs-ss-group > .exe-ex-row + .exe-ex-row{border-top:1px solid var(--border)}',
    '#wt-execute .fs-ss-group > .exe-ex-row.fs-ss-last{border-radius:0 0 13px 13px}',
    '#wt-execute .fs-ss-group > .exe-ex-row.fs-ss-next:not(.done-row){outline:none;background:color-mix(in srgb,var(--ss-c) 12%,transparent)}',
    '.fs-ss-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin:14px 4px 6px;padding:8px 12px;border-radius:12px;background:var(--card-inner);border:1px solid var(--border);border-left:4px solid var(--ss-c)}',
    '.fs-ss-head-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}',
    '.fs-ss-head-t{font-size:.85rem;font-weight:800;color:var(--ss-c)}',
    '.fs-ss-head-s{font-size:.75rem;color:var(--text-light)}',
    '.fs-ss-head-s b{color:var(--text)}',
    '.fs-ss-head-btns{display:flex;gap:6px;flex-shrink:0}',
    '.fs-ss-head-btns button{padding:7px 10px;border-radius:10px;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:.75rem;font-weight:700;cursor:pointer}',
    '.fs-ss-head-btns .fs-ss-break{color:#ef4444;border-color:#ef4444;background:transparent}',
    '.exe-ex-row.fs-ss-row{box-shadow:inset 4px 0 0 var(--ss-c)}',
    '.exe-ex-row.fs-ss-row:not(.fs-ss-first){margin-top:6px}',
    '.exe-ex-row.fs-ss-next:not(.done-row){outline:2px solid var(--ss-c);outline-offset:-2px}',
    '.fs-ss-badge{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:20px;padding:0 6px;margin-right:6px;border-radius:7px;background:var(--ss-c);color:#fff;font-size:.7rem;font-weight:800;vertical-align:middle}',
    '.fs-ss-link svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.fs-ss-pick-sub{font-size:.85rem;color:var(--text-light);margin:0 0 10px}',
    '.fs-ss-pick-list{display:flex;flex-direction:column;gap:6px;max-height:55vh;overflow-y:auto}',
    '.fs-ss-pick-row{width:100%;padding:13px 14px;border-radius:12px;border:1px solid var(--border);background:var(--card-inner);color:var(--text);font-size:.95rem;font-weight:600;text-align:left;cursor:pointer}',
    '.fs-ss-pick-row:active{border-color:var(--accent)}',
    '.fs-ss-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:7px;background:var(--card-inner);border:1px solid var(--border);color:var(--text-light);font-size:.7rem;font-weight:700;vertical-align:middle}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* FitSim v21 — единая кнопка «назад» в шапке для всех экранов тренировки */
(function(){
  var LABELS={chest:'Грудные',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',glutes:'Ягодицы',abs:'Пресс',forearms:'Предплечья',cardio:'Кардио',functional:'Функциональные упражнения',stretching:'Растяжка',other:'Другое'};
  function workoutPageActive(){var p=document.getElementById('page-workout');return !!p&&p.classList.contains('active');}
  function headerBackState(){
    if(!workoutPageActive())return null;
    if(currentWtScreen==='builder')return {title:'Создать тренировку',back:function(){if(typeof window.exitWorkoutBuilder==='function')window.exitWorkoutBuilder();}};
    if(currentWtScreen==='add')return {title:'Добавить упражнение',back:function(){closeAddMode();}};
    if(currentWtScreen==='execute')return {title:null,back:function(){confirmBackFromWorkout();}};
    return null;
  }
  function syncHeaderBack(){
    var btn=document.getElementById('header-back-btn');
    if(!btn||!workoutPageActive())return;
    var st=headerBackState();
    if(btn.hidden===!!st)btn.hidden=!st;
    var hdr=document.getElementById('header-title');
    if(st&&st.title&&hdr&&hdr.textContent!==st.title)hdr.textContent=st.title;
  }
  document.addEventListener('click',function(e){
    var b=e.target&&e.target.closest?e.target.closest('#header-back-btn'):null;
    if(!b||!workoutPageActive())return;
    var st=headerBackState();
    if(!st)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    st.back();
    setTimeout(syncHeaderBack,0);
  },true);
  document.addEventListener('click',function(){setTimeout(syncHeaderBack,40);},false);
  function watch(){
    if(typeof MutationObserver!=='function')return;
    var mo=new MutationObserver(function(){syncHeaderBack();});
    [['page-workout',['class']],['wt-builder',['class','style','data-mode']],['wt-execute',['style']],['wt-home',['style']],['ex-picker',['style']],['header-back-btn',['hidden']]].forEach(function(x){
      var el=document.getElementById(x[0]);if(el)mo.observe(el,{attributes:true,attributeFilter:x[1]});
    });
    syncHeaderBack();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
})();

/* FitSim v24 — фото упражнений без «моргания» и с предзагрузкой */
(function(){
  window.__fsImgReady=window.__fsImgReady||new Set();
  var desc=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
  function keepThumbs(id){
    var el=document.getElementById(id);
    if(!el||!desc||el.__fsKeep)return;
    el.__fsKeep=true;
    Object.defineProperty(el,'innerHTML',{configurable:true,get:function(){return desc.get.call(this);},set:function(v){
      var old=new Map();
      this.querySelectorAll('.exe-photo-slot[data-exercise-name]').forEach(function(s){
        var im=s.querySelector('img');
        if(im&&im.complete&&im.naturalWidth){var k=s.dataset.exerciseName;if(!old.has(k))old.set(k,[]);old.get(k).push(s);}
      });
      desc.set.call(this,v);
      if(!old.size)return;
      this.querySelectorAll('.exe-photo-slot[data-exercise-name]').forEach(function(n){
        var a=old.get(n.dataset.exerciseName);
        if(a&&a.length){var o=a.shift();if(o!==n)n.replaceWith(o);}
      });
    }});
  }
  var queue=[],active=0,queued=new Set();
  function pump(){
    while(active<3&&queue.length){
      var src=queue.shift();active++;
      (function(src){
        var im=new Image();
        var done=function(ok){active--;if(ok)window.__fsImgReady.add(src);setTimeout(pump,30);};
        im.onload=function(){if(im.decode){im.decode().then(function(){done(true);},function(){done(true);});}else done(true);};
        im.onerror=function(){done(false);};
        im.src=src;
      })(src);
    }
  }
  function preload(names,urgent){
    var map=window.EXERCISE_IMAGES||{},add=[];
    (names||Object.keys(map)).forEach(function(n){var s=map[n];if(s&&!queued.has(s)){queued.add(s);add.push(s);}});
    queue=urgent?add.concat(queue):queue.concat(add);
    pump();
  }
  window.fsPreloadExerciseImages=preload;
  function boot(){
    ['ex-picker-list','builder-ex-search-list','exe-list'].forEach(keepThumbs);
    var c=navigator.connection;
    if(c&&c.saveData)return;
    var go=function(){preload();};
    if('requestIdleCallback' in window)requestIdleCallback(go,{timeout:4000});else setTimeout(go,1500);
  }
  if(document.readyState==='complete')boot();else window.addEventListener('load',boot);
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('.muscle-tile'):null;
    if(!t||!t.dataset||!t.dataset.cat||typeof ALL_EXERCISES==='undefined')return;
    var list=ALL_EXERCISES[t.dataset.cat]||[];
    preload(list.map(function(x){return x.n;}),true);
  },true);
})();

function fsPlaceMic(){
  var f=document.querySelector('#wt-builder .builder-search-field'),m=document.getElementById('builder-ex-mic-btn');
  if(f&&m&&m.parentElement!==f)f.appendChild(m);
}
window.fsPlaceMic=fsPlaceMic;
(function(){
  function bind(){
    fsPlaceMic();
    var input=document.getElementById('builder-ex-search');
    if(input)input.placeholder='Поиск';
    if(input&&!input.__fsFlat){input.__fsFlat=true;var t=null;input.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){fsRefreshList();},90);});}
    var clr=document.getElementById('builder-ex-clear');
    if(clr&&!clr.__fsFlat){clr.__fsFlat=true;clr.addEventListener('click',function(){setTimeout(fsRefreshList,40);});}
    ['searchBuilderEx','searchBuilderExLive','clearBuilderExerciseSearch'].forEach(function(n){
      var f=window[n];if(typeof f!=='function'||f.__fsWrapped)return;
      var w=function(){var r=f.apply(this,arguments);setTimeout(fsRefreshList,0);return r;};w.__fsWrapped=true;window[n]=w;
    });
  }
  if(document.readyState==='complete')bind();else window.addEventListener('load',bind);
})();

(function(){
  function sync(){
    var b=document.getElementById('wt-builder'),p=document.getElementById('page-workout');
    var on=!!(b&&p&&p.classList.contains('active')&&b.style.display==='block');
    document.documentElement.classList.toggle('fs-builder-open',on);
  }
  function init(){
    var b=document.getElementById('wt-builder'),p=document.getElementById('page-workout');
    if(!b||!p)return;
    var mo=new MutationObserver(sync);
    mo.observe(b,{attributes:true,attributeFilter:['style']});
    mo.observe(p,{attributes:true,attributeFilter:['class']});
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* FitSim v49 — при вводе чисел карточка не уходит под закреплённый верхний блок */
(function(){
  function stickyBottom(){
    var b=0;
    ['.app-header','.builder-main-card','.workout-summary-card'].forEach(function(s){
      var e=document.querySelector(s);if(!e)return;
      var cs=getComputedStyle(e),r=e.getBoundingClientRect();
      if((cs.position==='sticky'||cs.position==='fixed')&&r.height>0&&r.top<320)b=Math.max(b,r.bottom);
    });
    return b;
  }
  function scroller(el){
    for(var e=el.parentElement;e&&e!==document.body&&e!==document.documentElement;e=e.parentElement){
      var c=getComputedStyle(e);
      if(/(auto|scroll)/.test(c.overflowY)&&e.scrollHeight>e.clientHeight+2)return e;
    }
    return null;
  }
  function keepVisible(el){
    try{
      var card=el.closest('.fs-pick-card,.search-ex-row,.exe-card-v2')||el;
      var want=stickyBottom()+10-card.getBoundingClientRect().top;
      if(want<=0)return;
      var sc=scroller(card);
      if(sc)sc.scrollTop-=want;else window.scrollBy(0,-want);
    }catch(e){}
  }
  function isField(el){return el&&el.tagName==='INPUT'&&el.closest&&el.closest('#page-workout');}
  document.addEventListener('focusin',function(ev){
    var el=ev.target;if(!isField(el))return;
    [60,300,650].forEach(function(ms){setTimeout(function(){if(document.activeElement===el)keepVisible(el);},ms);});
  },true);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',function(){
    var el=document.activeElement;
    if(isField(el))setTimeout(function(){keepVisible(el);},60);
  });
})();
