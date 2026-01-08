    import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
    import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
    import { getDatabase, ref, get, set } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";
    const firebaseConfig = {
      apiKey: "AIzaSyD1HNrS-TcAUvmJvWJYowzIPbyIC1_sMjg",
      authDomain: "hack-7974a.firebaseapp.com",
      projectId: "hack-7974a",
      storageBucket: "hack-7974a.firebasestorage.app",
      messagingSenderId: "831807416935",
      appId: "1:831807416935:web:461949fd6baa1510e042c2",
      measurementId: "G-DKMJZBKLG2",
      databaseURL: "https://hack-7974a-default-rtdb.firebaseio.com/"
    };

    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const database = getDatabase(app);

    let currentUserId = null;

    function escapeHTML(value){
      return String(value ?? '').replace(/[&<>"']/g, (match) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[match] || match));
    }

    async function loadPlanEntries(){
      const map = {};
      
      if (!currentUserId) {
        return map;
      }

      try{
        const studyPlansRef = ref(database, `users/${currentUserId}/studyPlans`);
        const studyPlansSnapshot = await get(studyPlansRef);
        
        if(studyPlansSnapshot.exists()){
          const studyPlansData = studyPlansSnapshot.val();
          const studyPlans = Object.values(studyPlansData || {});
          
          if(Array.isArray(studyPlans)){
            studyPlans.forEach((plan) => {
              if(!plan || !Array.isArray(plan.scheduleEntries)){
                return;
              }
              
              plan.scheduleEntries.forEach((entry, entryIndex) => {
                if(!entry || !entry.date){
                  return;
                }
                const key = entry.date;
                if(!map[key]){
                  map[key] = [];
                }
                
                const planId = plan.id || Date.now();
                const itemId = `plan-${planId}-${entryIndex}`;
                
                map[key].push({
                  subject: plan.subject || '학습 계획',
                  label: entry.label || '',
                  detail: entry.detail || '',
                  itemId: itemId,
                  sourceType: 'studyPlan',
                  planId: planId,
                  entryIndex: entryIndex
                });
              });
            });
          }
        }
      }catch(error){
        console.error('학습 계획 데이터를 불러오는 중 오류가 발생했습니다:', error);
      }
      
      try{
        const assessmentsRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
        const assessmentsSnapshot = await get(assessmentsRef);
        
        if(assessmentsSnapshot.exists()){
          const assessmentsData = assessmentsSnapshot.val();
          const assessments = Object.values(assessmentsData || {});
          
          if(Array.isArray(assessments)){
            assessments.forEach((assessment) => {
              if(!assessment || !assessment.date){
                return;
              }
              const key = assessment.date;
              if(!map[key]){
                map[key] = [];
              }
              
              const itemId = `assessment-${assessment.id}`;
              
              map[key].push({
                subject: assessment.subject || '수행평가',
                label: '수행평가',
                detail: assessment.name || '',
                itemId: itemId,
                sourceType: 'assessment',
                assessmentId: assessment.id
              });
            });
          }
        }
      }catch(error){
        console.error('수행평가 일정 데이터를 불러오는 중 오류가 발생했습니다:', error);
      }
      
      return map;
    }

    function generateCalendar(year, month){
      const date = new Date(year, month - 1, 1);
      const title = `${year}년 ${month}월`;
      const days = [["일","월","화","수","목","금","토"]];

      let row = new Array(7).fill("");
      let start = date.getDay();

      for(let i = 0; i < start; i++) row[i] = "";

      let day = 1;
      const lastDay = new Date(year, month, 0).getDate();

      while(true){
        if(start === 7){
          days.push(row);
          row = new Array(7).fill("");
          start = 0;
        }
        row[start] = day;
        day++;
        start++;
        if(day > lastDay){
          days.push(row);
          break;
        }
      }

      return { title, days };
    }

    const today = new Date();
    let currentYear = today.getFullYear();
    let currentMonth = today.getMonth() + 1;
    let scheduleEntriesMap = {};

    async function renderCalendar(){
      scheduleEntriesMap = await loadPlanEntries();
      const data = generateCalendar(currentYear, currentMonth);
      document.getElementById('monthTitle').innerText = data.title;

      let html = "<table><tr>";
      data.days[0].forEach(d => html += `<th>${d}</th>`);
      html += "</tr>";
        
      for(let i = 1; i < data.days.length; i++){
        html += "<tr>";
        data.days[i].forEach(d => {
          if(!d){
            html += `<td></td>`;
          }else{
            const dateKey = `${currentYear}-${String(currentMonth).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
            const plans = scheduleEntriesMap[dateKey] || [];
            const hasPlans = plans.length > 0;
            const tasks = hasPlans
              ? `<ul class="task-list">${plans.map((plan, index) => {
                  const subject = escapeHTML(plan.subject);
                  const label = escapeHTML(plan.label);
                  const detail = escapeHTML(plan.detail);
                  const itemId = escapeHTML(plan.itemId);
                  const sourceType = escapeHTML(plan.sourceType);
                  
                  return `<li data-item-id="${itemId}" data-source-type="${sourceType}">
                    <div>
                      <strong>${subject}${label ? ` · ${label}` : ''}</strong>
                      <span>${detail}</span>
                    </div>
                    <button class="item-delete-btn" type="button" onclick="clearItemPlan(event, '${itemId}', '${sourceType}')" title="이 항목 삭제">×</button>
                  </li>`;
                }).join('')}</ul>`
              : '';

            html += `
              <td>
                <div class='day-box${hasPlans ? ' has-plan' : ''}' data-date='${dateKey}'>
                  <div class='day-num'>${d}</div>
                  ${hasPlans ? `<button class="clear-btn" type="button" onclick="clearDayPlan(event, '${dateKey}')" title="이 날짜의 모든 항목 삭제">×</button>` : ''}
                  ${tasks}
                </div>
              </td>`;
          }
        });
        html += "</tr>";
      }

      html += "</table>";
      document.getElementById('calendar').innerHTML = html;
    }

    async function changeMonth(move){
      currentMonth += move;
      if(currentMonth === 0){
        currentMonth = 12;
        currentYear--;
      }else if(currentMonth === 13){
        currentMonth = 1;
        currentYear++;
      }
      await renderCalendar();
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        currentUserId = user.uid;
        await renderCalendar();
      } else {
        currentUserId = null;
        scheduleEntriesMap = {};
        document.getElementById('calendar').innerHTML = '<p style="text-align:center; color:white; padding:2rem;">로그인이 필요합니다.</p>';
      }
    });

    window.changeMonth = changeMonth;

    window.exportMonthSchedule = async function(format) {
      if (!currentUserId) {
        alert('로그인이 필요합니다.');
        return;
      }

      const monthData = await loadPlanEntries();
      const year = currentYear;
      const month = currentMonth;
      
      const monthSchedules = [];
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      
      for (let d = 1; d <= endDate.getDate(); d++) {
        const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const plans = monthData[dateKey] || [];
        
        if (plans.length > 0) {
          monthSchedules.push({
            date: dateKey,
            day: d,
            plans: plans
          });
        }
      }

      if (monthSchedules.length === 0) {
        alert('이번 달에는 일정이 없습니다.');
        return;
      }

      if (format === 'print') {
        let printContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <title>${year}년 ${month}월 일정</title>
            <style>
              body { font-family: 'Malgun Gothic', sans-serif; padding: 20px; }
              h1 { text-align: center; color: #333; margin-bottom: 30px; }
              .schedule-item { margin-bottom: 20px; padding: 15px; border: 1px solid #ddd; border-radius: 8px; }
              .schedule-date { font-size: 18px; font-weight: bold; color: #667eea; margin-bottom: 10px; }
              .schedule-plan { margin: 8px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; }
              .schedule-subject { font-weight: bold; color: #333; }
              .schedule-detail { color: #666; margin-top: 4px; }
              @media print {
                body { padding: 10px; }
                .schedule-item { page-break-inside: avoid; }
              }
            </style>
          </head>
          <body>
            <h1>${year}년 ${month}월 일정</h1>
        `;

        monthSchedules.forEach(({ date, day, plans }) => {
          const dateStr = `${year}년 ${month}월 ${day}일`;
          printContent += `<div class="schedule-item">`;
          printContent += `<div class="schedule-date">📅 ${dateStr}</div>`;
          
          plans.forEach(plan => {
            printContent += `<div class="schedule-plan">`;
            printContent += `<div class="schedule-subject">${escapeHTML(plan.subject)}${plan.label ? ` · ${escapeHTML(plan.label)}` : ''}</div>`;
            if (plan.detail) {
              printContent += `<div class="schedule-detail">${escapeHTML(plan.detail)}</div>`;
            }
            printContent += `</div>`;
          });
          
          printContent += `</div>`;
        });

        printContent += `
          </body>
          </html>
        `;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 250);
      } else if (format === 'txt') {
        let textContent = `========================================\n`;
        textContent += `${year}년 ${month}월 일정\n`;
        textContent += `========================================\n\n`;

        monthSchedules.forEach(({ date, day, plans }) => {
          const dateStr = `${year}년 ${month}월 ${day}일`;
          textContent += `📅 ${dateStr}\n`;
          textContent += `${'='.repeat(30)}\n`;
          
          plans.forEach((plan, index) => {
            textContent += `\n${index + 1}. ${plan.subject}${plan.label ? ` · ${plan.label}` : ''}\n`;
            if (plan.detail) {
              textContent += `   ${plan.detail}\n`;
            }
          });
          
          textContent += `\n`;
        });

        const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${year}년_${month}월_일정.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    };
    
    window.clearItemPlan = async function(event, itemId, sourceType){
      event.stopPropagation();
      event.preventDefault();
      
      if(!currentUserId){
        alert('로그인이 필요합니다.');
        return;
      }
      
      if(!confirm('이 항목을 삭제하시겠습니까?')){
        return;
      }
      
      if(sourceType === 'assessment'){
        try{
          const assessmentsRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
          const snapshot = await get(assessmentsRef);
          
          if(snapshot.exists()){
            const assessmentsData = snapshot.val();
            const assessments = Object.values(assessmentsData || {});
            
            const assessmentId = parseInt(itemId.replace('assessment-', ''));
            const updated = assessments.filter(item => item && item.id !== assessmentId);
            
            // 객체로 변환하여 저장
            const updatedObj = {};
            updated.forEach(item => {
              updatedObj[item.id] = item;
            });
            
            await set(assessmentsRef, updatedObj);
          }
        }catch(error){
          console.error('수행평가 일정 삭제 중 오류가 발생했습니다:', error);
        }
      }else if(sourceType === 'studyPlan'){
        try{
          const studyPlansRef = ref(database, `users/${currentUserId}/studyPlans`);
          const snapshot = await get(studyPlansRef);
          
          if(snapshot.exists()){
            const plansData = snapshot.val();
            const plans = Object.values(plansData || {});
            
            const parts = itemId.replace('plan-', '').split('-');
            const planId = parseInt(parts[0]);
            const entryIndex = parseInt(parts[1]);
            
            const updated = plans.map(plan => {
              if(!plan || plan.id !== planId || !Array.isArray(plan.scheduleEntries)){
                return plan;
              }
              
              const filteredEntries = plan.scheduleEntries.filter((entry, idx) => idx !== entryIndex);
              
              return {
                ...plan,
                scheduleEntries: filteredEntries
              };
            }).filter(plan => {
              if(!plan || !Array.isArray(plan.scheduleEntries)){
                return true;
              }
              if(plan.scheduleEntries.length > 0){
                return true;
              }
              return plan.type !== 'calc';
            });
            
            // 객체로 변환하여 저장
            const updatedObj = {};
            updated.forEach(plan => {
              updatedObj[plan.id] = plan;
            });
            
            await set(studyPlansRef, updatedObj);
          }
        }catch(error){
          console.error('학습 계획 삭제 중 오류가 발생했습니다:', error);
        }
      }
      
      // 캘린더 다시 렌더링
      await renderCalendar();
    };
    
    window.clearDayPlan = async function(event, dateKey){
      event.stopPropagation();
      
      if(!currentUserId){
        alert('로그인이 필요합니다.');
        return;
      }
      
      if(!confirm('이 날짜의 모든 항목을 삭제하시겠습니까?')){
        return;
      }
      
      try{
        const studyPlansRef = ref(database, `users/${currentUserId}/studyPlans`);
        const snapshot = await get(studyPlansRef);
        
        if(snapshot.exists()){
          const plansData = snapshot.val();
          const plans = Object.values(plansData || {});
          
          const updated = plans.map(plan => {
            if(!plan || !Array.isArray(plan.scheduleEntries)){
              return plan;
            }
            const filteredEntries = plan.scheduleEntries.filter(entry => entry && entry.date !== dateKey);
            return {
              ...plan,
              scheduleEntries: filteredEntries
            };
          }).filter(plan => {
            if(!plan || !Array.isArray(plan.scheduleEntries)){
              return true;
            }
            if(plan.scheduleEntries.length > 0){
              return true;
            }
            return plan.type !== 'calc';
          });
          
          // 객체로 변환하여 저장
          const updatedObj = {};
          updated.forEach(plan => {
            updatedObj[plan.id] = plan;
          });
          
          await set(studyPlansRef, updatedObj);
        }
      }catch(error){
        console.error('학습 계획 삭제 중 오류가 발생했습니다:', error);
      }
      
      try{
        const assessmentsRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
        const snapshot = await get(assessmentsRef);
        
        if(snapshot.exists()){
          const assessmentsData = snapshot.val();
          const assessments = Object.values(assessmentsData || {});
          
          const updated = assessments.filter(item => item && item.date !== dateKey);
          
          // 객체로 변환하여 저장
          const updatedObj = {};
          updated.forEach(item => {
            updatedObj[item.id] = item;
          });
          
          await set(assessmentsRef, updatedObj);
        }
      }catch(error){
        console.error('수행평가 일정 삭제 중 오류가 발생했습니다:', error);
      }
      
      // 캘린더 다시 렌더링
      await renderCalendar();
    }
