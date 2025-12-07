/* Smart Task Manager — Single-file JS
   - tasksByDay: array[31] each day -> array of tasks {text,category,completed}
   - UI: Home (day), Monthly bar, Analysis
   - Charts: Chart.js
*/

const DAYS = 31;
const KEY = "tasksByDay_v1";

// --- Utilities: load / save ---
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    const empty = Array.from({length: DAYS}, ()=>[]);
    localStorage.setItem(KEY, JSON.stringify(empty));
    return empty;
  }
  try { return JSON.parse(raw); } catch (e) { return Array.from({length:DAYS}, ()=>[]); }
}
function save(data){ localStorage.setItem(KEY, JSON.stringify(data)); }

/* state */
let tasksByDay = load();
let currentDay = (new Date().getDate()) || 1; // default to today's day number (1..31)
if (currentDay < 1 || currentDay > DAYS) currentDay = 1;

/* DOM refs */
const daySelect = document.getElementById("day-select");
const dayNumberSpan = document.getElementById("day-number");
const taskText = document.getElementById("task-text");
const taskCategory = document.getElementById("task-category");
const addTaskBtn = document.getElementById("add-task");
const tasksList = document.getElementById("tasks-list");

const navBtns = document.querySelectorAll(".nav-btn");
const views = {
  home: document.getElementById("view-home"),
  monthly: document.getElementById("view-monthly"),
  analysis: document.getElementById("view-analysis")
};
const themeToggle = document.getElementById("theme-toggle");

/* Charts */
let monthBarChart = null;
let dayPieChart = null;
let categoryBarChart = null;

/* init day select */
function populateDaySelect(){
  for(let i=1;i<=DAYS;i++){
    const opt = document.createElement("option");
    opt.value = i; opt.textContent = `Day ${i}`;
    daySelect.appendChild(opt);
  }
  daySelect.value = currentDay;
  dayNumberSpan.textContent = currentDay;
}

/* view switching */
function showView(name){
  Object.values(views).forEach(v=>v.classList.add("hidden"));
  views[name].classList.remove("hidden");
  // highlight nav
  navBtns.forEach(b=>b.classList.toggle("active", b.dataset.view===name));
}

/* render tasks for the day */
function renderDay(){
  dayNumberSpan.textContent = currentDay;
  daySelect.value = currentDay;
  tasksList.innerHTML = "";
  const list = tasksByDay[currentDay-1] || [];
  if (list.length === 0){
    const li = document.createElement("li");
    li.textContent = "No tasks for this day. Add some!";
    li.className = "task-empty";
    tasksList.appendChild(li);
  } else {
    list.forEach((t, idx) => {
      const li = document.createElement("li");
      const left = document.createElement("div"); left.className="task-left";
      const title = document.createElement("div"); title.innerHTML = `<strong>${escapeHtml(t.text)}</strong> <span class="badge">${t.category}</span>`; 
      const meta = document.createElement("div"); meta.style.marginLeft="10px"; meta.style.color="var(--muted)"; meta.style.fontSize="13px";
      meta.textContent = t.completed ? "✅ Done" : "⏳ Pending";
      left.appendChild(title); left.appendChild(meta);

      const actions = document.createElement("div"); actions.className="task-actions";
      const doneBtn = document.createElement("button"); doneBtn.className="complete-btn"; doneBtn.textContent = t.completed ? "↩ Undo":"✅ Done";
      doneBtn.onclick = ()=> toggleComplete(currentDay-1, idx);
      const editBtn = document.createElement("button"); editBtn.className="edit-btn"; editBtn.textContent="✏️ Edit";
      editBtn.onclick = ()=> editTask(currentDay-1, idx);
      const delBtn = document.createElement("button"); delBtn.className="del-btn"; delBtn.textContent="🗑 Delete";
      delBtn.onclick = ()=> deleteTask(currentDay-1, idx);

      actions.appendChild(doneBtn); actions.appendChild(editBtn); actions.appendChild(delBtn);

      li.appendChild(left); li.appendChild(actions);
      tasksList.appendChild(li);
    });
  }
  updateDayPie();
  updateMonthBar();
  updateAnalysis(); // keep everything fresh
}

/* escape helper */
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]) }

/* add / edit / delete */
function addTask(){
  const text = taskText.value.trim();
  const cat = taskCategory.value || "other";
  if (!text) return alert("Please add a task description.");
  tasksByDay[currentDay-1].push({text, category:cat, completed:false});
  save(tasksByDay);
  taskText.value = "";
  renderDay();
}

function toggleComplete(dayIdx, idx){
  const t = tasksByDay[dayIdx][idx];
  t.completed = !t.completed;
  save(tasksByDay);
  renderDay();
}

function editTask(dayIdx, idx){
  const t = tasksByDay[dayIdx][idx];
  const updated = prompt("Edit task text", t.text);
  if (updated !== null){
    t.text = updated.trim();
    save(tasksByDay);
    renderDay();
  }
}

function deleteTask(dayIdx, idx){
  if (!confirm("Delete this task?")) return;
  tasksByDay[dayIdx].splice(idx,1);
  save(tasksByDay);
  renderDay();
}

/* ---------------- CHARTS ---------------- */

/* Monthly bar: percent completed per day */
function calcMonthlyPercents(){
  const arr = [];
  for(let d=0; d<DAYS; d++){
    const list = tasksByDay[d] || [];
    if (list.length === 0) { arr.push(0); continue; }
    const total = list.length;
    const done = list.filter(x => x.completed).length;
    arr.push(Math.round((done / total) * 100));
  }
  return arr;
}

function updateMonthBar(){
  const labels = Array.from({length:DAYS}, (_,i)=>`D${i+1}`);
  const data = calcMonthlyPercents();
  if (!monthBarChart){
    const ctx = document.getElementById("monthBar").getContext("2d");
    monthBarChart = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Completion %', data, backgroundColor: 'rgba(54,162,235,0.7)' }]},
      options: { responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true, max:100 }}}
    });
  } else {
    monthBarChart.data.datasets[0].data = data;
    monthBarChart.update();
  }
}

/* Day pie: completed vs not */
function updateDayPie(){
  const list = tasksByDay[currentDay-1] || [];
  const done = list.filter(x=>x.completed).length;
  const not = list.length - done;
  const data = [done, not];
  const labels = ["Completed","Not completed"];
  if (!dayPieChart){
    const ctx = document.getElementById("dayPie").getContext("2d");
    dayPieChart = new Chart(ctx, {
      type:'pie',
      data:{ labels, datasets:[{ data, backgroundColor: ['#2ea44f','#e55353'] }]},
      options:{ responsive:true, maintainAspectRatio:false }
    });
  } else {
    dayPieChart.data.datasets[0].data = data;
    dayPieChart.update();
  }
  // update day details area
  renderDayDetails(list, done, not);
}

/* Category bar (analysis) */
function calcCategoryTotals(){
  const cats = {};
  for(let d=0; d<DAYS; d++){
    (tasksByDay[d]||[]).forEach(t=>{
      cats[t.category] = cats[t.category] || {total:0,done:0};
      cats[t.category].total++;
      if (t.completed) cats[t.category].done++;
    });
  }
  return cats;
}
function updateCategoryBar(){
  const cats = calcCategoryTotals();
  const labels = Object.keys(cats);
  const data = labels.map(l => Math.round((cats[l].done / Math.max(1,cats[l].total))*100));
  if (!categoryBarChart){
    const ctx = document.getElementById("categoryBar").getContext("2d");
    categoryBarChart = new Chart(ctx, {
      type:'bar',
      data:{ labels, datasets:[{ label:'% Completed', data, backgroundColor:'rgba(91,166,250,0.8)' }]},
      options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true, max:100 }} }
    });
  } else {
    categoryBarChart.data.labels = labels;
    categoryBarChart.data.datasets[0].data = data;
    categoryBarChart.update();
  }
}

/* Task name analysis */
function computeTaskStats(){
  // map by normalized text
  const map = {};
  for(let d=0; d<DAYS; d++){
    const seenToday = new Set();
    (tasksByDay[d]||[]).forEach(t=>{
      const key = t.text.trim().toLowerCase();
      if (!map[key]) map[key] = {name: t.text, occurrences:0, completions:0, daysAppeared:0};
      map[key].occurrences++;
      if (t.completed) map[key].completions++;
      if (!seenToday.has(key)){
        map[key].daysAppeared++;
        seenToday.add(key);
      }
    });
  }
  // convert to array sorted by occurrences
  const arr = Object.values(map).sort((a,b)=>b.occurrences - a.occurrences);
  return arr;
}

function updateTaskTable(){
  const arr = computeTaskStats();
  const container = document.getElementById("task-table");
  container.innerHTML = "";
  if (arr.length === 0){ container.innerHTML = "<div style='color:var(--muted)'>No tasks this month.</div>"; return; }
  arr.slice(0,40).forEach(item=>{
    const row = document.createElement("div"); row.className="task-row";
    row.innerHTML = `<div>
        <h4>${escapeHtml(item.name)}</h4>
        <small class="muted">${item.daysAppeared} day(s) • ${item.occurrences} total • ${item.completions} completed</small>
      </div>
      <div style="text-align:right">
        <div style="font-weight:700">${Math.round( (item.completions / Math.max(1,item.occurrences))*100)}%</div>
      </div>`;
    row.onclick = ()=> { console.log("Clicked task:", item); alert(`Task: ${item.name}\nDays appeared: ${item.daysAppeared}\nOccurrences: ${item.occurrences}\nCompletions: ${item.completions}`) }
    container.appendChild(row);
  });
}

/* render day details and textual breakdown */
function renderDayDetails(list, done, not){
  const el = document.getElementById("day-details");
  if (!el) return;
  const total = list.length;
  let html = `<div><strong>Total tasks:</strong> ${total}</div>`;
  html += `<div><strong>Completed:</strong> ${done}</div>`;
  html += `<div><strong>Not completed:</strong> ${not}</div>`;
  html += "<hr/>";
  if (total === 0) html += `<div class="muted">No tasks that day.</div>`;
  else {
    // breakdown by name and category
    const byName = {};
    const byCat = {};
    list.forEach(t=>{
      const k = t.text.trim();
      byName[k] = byName[k] || {total:0,done:0};
      byName[k].total++; if (t.completed) byName[k].done++;
      byCat[t.category] = byCat[t.category] || {total:0,done:0};
      byCat[t.category].total++; if (t.completed) byCat[t.category].done++;
    });
    html += `<div style="margin-top:8px"><strong>By task</strong></div>`;
    for (const [name,stats] of Object.entries(byName)){
      const pct = Math.round((stats.done / Math.max(1,stats.total))*100);
      html += `<div>${escapeHtml(name)} — ${stats.done}/${stats.total} done (${pct}%)</div>`;
    }
    html += `<div style="margin-top:8px"><strong>By category</strong></div>`;
    for (const [cat,stats] of Object.entries(byCat)){
      const pct = Math.round((stats.done / Math.max(1,stats.total))*100);
      html += `<div>${escapeHtml(cat)} — ${stats.done}/${stats.total} done (${pct}%)</div>`;
    }
  }
  el.innerHTML = html;
}

/* update analysis */
function updateAnalysis(){
  updateCategoryBar();
  updateTaskTable();
}

/* ---------------- UI wiring ---------------- */
populateDaySelect();
showView('home');
renderDay();
updateMonthBar();
updateAnalysis();

/* events */
daySelect.addEventListener("change", ()=>{
  currentDay = parseInt(daySelect.value,10);
  renderDay();
});
addTaskBtn.addEventListener("click", addTask);
document.getElementById("add-form").addEventListener("submit", e=>{ e.preventDefault(); addTask(); });

navBtns.forEach(b=>{
  b.addEventListener("click", ()=> showView(b.dataset.view));
});

themeToggle.addEventListener("click", ()=>{
  const isDark = document.body.classList.toggle("dark");
  if (!isDark) document.body.classList.remove("dark");
  document.body.classList.toggle("light", !isDark);
  themeToggle.textContent = isDark ? "☀ Light" : "🌙 Dark";
});

/* helper to ensure charts resize/refresh on data change */
window.addEventListener("resize", ()=> {
  if (monthBarChart) monthBarChart.resize();
  if (dayPieChart) dayPieChart.resize();
  if (categoryBarChart) categoryBarChart.resize();
});
