const fs = require('fs');
const vm = require('vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function element() {
  return {value:'', textContent:'', innerHTML:'', hidden:false, disabled:false, dataset:{},
    classList:{add(){},remove(){},toggle(){}}, style:{}, addEventListener(){},
    querySelector(){return element()}, querySelectorAll(){return []}, setAttribute(){}, focus(){}};
}
function sandbox(path, search='') {
  const elements = new Map();
  const document = {getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    querySelector(){return element()}, querySelectorAll(){return []}, addEventListener(){}, createElement(){return element()}, readyState:'loading'};
  const win = {location:{search,pathname:'/pages/user/home/home.html',href:''}};
  const context = vm.createContext({document,window:win, URLSearchParams,console,Date, Number, Math, String,Intl, setTimeout,clearTimeout, alert(){}, confirm(){return true}});
  vm.runInContext(fs.readFileSync(root+'/frontend/js/'+path,'utf8'),context,{filename:path});
  return {context, win, document};
}
(async () => {
  const {context:h} = sandbox('home.js');
  const total = vm.runInContext(`calculateDailyNutrition([
    {eaten:false,nutrition:{calories:600,proteinGrams:20}},
    {eaten:true,nutrition:{calories:450,proteinGrams:25}}
  ])`, h);
  assert.equal(total.calories,450);
  assert.equal(total.proteinGrams,25);
  const draftCard = vm.runInContext(`createCompletedRecordCard({id:7, mealType:'LUNCH',
    eaten:false, food:{name:'Edited meal'}, nutrition:{calories:360}, consumedAt:'2026-11-23T12:00:00'})`,h);
  assert.match(draftCard,/aria-pressed="false"/);
  assert.doesNotMatch(draftCard,/PLANNED/);
  assert.match(draftCard,/data-action="toggle-record"/);
  assert.doesNotMatch(draftCard,/class="record-completion-checkbox checked"/);
  const checkedCard = vm.runInContext(`createCompletedRecordCard({id:7, mealType:'LUNCH',
    eaten:true, food:{name:'Edited meal'}, nutrition:{calories:360}, consumedAt:'2026-11-23T12:00:00'})`,h);
  assert.match(checkedCard,/record-completion-checkbox checked/);
  const toggled = [];
  h.foodRecordApi = {
    async setEaten(id,value) {toggled.push({id,value}); return {id:7,eaten:value,consumedAt:"2026-11-23T12:00:00"};},
    async updateRecord(id,update) {return {id:7,eaten:true,consumedAt:update.consumedAt};}
  };
  vm.runInContext('currentRecords=[{id:7,eaten:true}]; loadHomeData=async()=>{};',h);
  await vm.runInContext(`toggleRecord({dataset:{recordId:'7'},disabled:false,closest(){return null}})`,h);
  await vm.runInContext(`toggleRecord({dataset:{recordId:'7'},disabled:false,closest(){return null}})`,h);
  assert.deepEqual(toggled,[{id:'7',value:false},{id:'7',value:true}]);
  assert.equal(vm.runInContext('currentRecords[0].id',h),7);
  assert.equal(vm.runInContext('currentRecords[0].eaten',h),true);

  let plans=[];
  const {context:p,win:w} = sandbox('manage_meal_plan_update.js','?new=1&date=2026-11-24');
  p.mealPlanApi = {async createPlan(data) {plans.push(data); return {id:123}}};
  vm.runInContext(`currentMealPlan={meals:[{slot:'LUNCH',foods:[{plannedMealId:null,
    foodId:null,name:'Custom bowl',servings:2,calories:400,protein:20,carbs:30,fat:8,
    manualNutrition:{calories:200,proteinGrams:10,carbohydrateGrams:15,fatGrams:4}}]}]};
    planNameInput.value='Dinner preparation';`,p);
  vm.runInContext('goToDetails()',p);
  assert.equal(plans.length,0, 'Back must not persist a draft');
  assert.match(w.location.href,/manage_meal_plan.html/);
  await vm.runInContext('saveChanges()',p);
  assert.equal(plans.length,1);
  assert.equal(plans[0].creationType,'MANUAL');
  assert.equal(plans[0].meals[0].customFoodName,'Custom bowl');
  assert.equal(plans[0].meals[0].manualNutrition.calories,200);
  assert.equal(plans[0].date,'2026-11-24');
  assert.match(w.location.href,/id=123/);
  console.log('PASS: unchecked intake totals, card checkbox states, non-destructive uncheck, discard draft, manual meal save');
})();
