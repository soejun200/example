// Firebase 모듈 임포트
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
import { getDatabase, ref, set, get } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

// Firebase 설정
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

// Firebase 초기화
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

let plans = [];
let currentTab = 'manual';
let currentUserId = null;

// DOM 로드 완료 후 초기화
document.addEventListener('DOMContentLoaded', initializePage);

function initializePage() {
    console.log('페이지 초기화 시작');
    
    const planForm = document.getElementById('planForm');
    const savedPlansDiv = document.getElementById('savedPlans');
    
    if (!planForm) {
        console.error('planForm을 찾을 수 없습니다!');
        return;
    }
    
    console.log('planForm 찾음:', planForm);

    // 사용자 인증 상태 확인
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUserId = user.uid;
            console.log('사용자 로그인됨:', user.email);
            await loadPlans();
            displayPlans();
        } else {
            currentUserId = null;
            plans = [];
            console.log('로그인 안됨');
            if (savedPlansDiv) {
                savedPlansDiv.innerHTML = '<p style="color: rgba(255,255,255,0.85); text-align:center;">로그인이 필요합니다.</p>';
            }
        }
    });

    async function loadPlans() {
        if (!currentUserId) {
            plans = [];
            return;
        }

        try {
            const plansRef = ref(database, `users/${currentUserId}/studyPlans`);
            const snapshot = await get(plansRef);
            
            if (snapshot.exists()) {
                const data = snapshot.val();
                plans = Object.values(data || {});
                if (!Array.isArray(plans)) {
                    plans = [];
                }
                plans = plans.map(plan => ({
                    ...plan,
                    scheduleEntries: Array.isArray(plan.scheduleEntries) ? plan.scheduleEntries : [],
                    type: plan.type || 'manual',
                    createdAt: plan.createdAt || new Date().toISOString()
                }));
            } else {
                plans = [];
            }
        } catch (error) {
            console.error('학습 계획 로드 실패:', error);
            plans = [];
        }
    }

    async function savePlans() {
        if (!currentUserId) {
            alert('로그인이 필요합니다.');
            return;
        }

        try {
            const plansRef = ref(database, `users/${currentUserId}/studyPlans`);
            // 배열을 객체로 변환 (id를 키로 사용)
            const plansObj = {};
            plans.forEach(plan => {
                plansObj[plan.id] = plan;
            });
            await set(plansRef, plansObj);
        } catch (error) {
            console.error('학습 계획 저장 실패:', error);
            alert('학습 계획 저장에 실패했습니다.');
        }
    }

    // 수행평가 일정(schedule)에 저장하는 함수
    async function saveToSchedule(subject, content, dateStr) {
        if (!currentUserId) {
            return;
        }

        try {
            // 기존 일정 불러오기
            const schedulesRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
            const snapshot = await get(schedulesRef);
            
            let schedules = [];
            if (snapshot.exists()) {
                const data = snapshot.val();
                schedules = Object.values(data || {});
            }
            
            // 새 일정 추가
            const newSchedule = {
                id: Date.now(),
                name: `[학습] ${subject}`,
                date: dateStr,
                subject: content,
                createdAt: new Date().toISOString()
            };
            
            schedules.push(newSchedule);
            
            // 저장 (객체로 변환)
            const schedulesObj = {};
            schedules.forEach(schedule => {
                schedulesObj[schedule.id] = schedule;
            });
            
            await set(schedulesRef, schedulesObj);
            console.log('수행평가 일정에 저장됨:', newSchedule);
        } catch (error) {
            console.error('일정 저장 실패:', error);
            // 일정 저장 실패는 전체 저장을 막지 않음
        }
    }

    function displayPlans() {
        if (!savedPlansDiv) return;
        
        if (!plans.length) {
            savedPlansDiv.innerHTML = '<p style="color: rgba(255,255,255,0.85); text-align:center;">저장된 학습 계획이 아직 없어요. 직접 작성하거나 페이지 분배 기능을 사용해보세요!</p>';
            return;
        }

        savedPlansDiv.innerHTML = plans.map(plan => `
            <div class="plan-item">
                <span class="plan-badge">${plan.type === 'calc' ? '📊 계산' : '✍️ 직접'}</span>
                <div class="plan-subject">📚 ${plan.subject}</div>
                <div class="plan-content">${plan.content}</div>
                <button class="delete-btn" onclick="deletePlan(${plan.id})">삭제</button>
            </div>
        `).join('');
    }

    // 탭 전환 (탭 이름 'ai' 대신 'calculate' 사용)
    window.switchTab = function(tab) {
        currentTab = tab;
        console.log('탭 전환:', tab);
        
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        const targetBtn = document.querySelector(`.tab-btn[onclick="switchTab('${tab}')"]`);
        if (targetBtn) {
            targetBtn.classList.add('active');
        }
        
        document.querySelectorAll('.form-section').forEach(section => {
            section.classList.remove('active');
        });
        
        if (tab === 'manual') {
            const manualSection = document.getElementById('manualSection');
            const calculateSection = document.getElementById('calculateSection');
            
            manualSection.classList.add('active');
            
            // manual 섹션의 required 활성화
            manualSection.querySelectorAll('input[data-required]').forEach(input => {
                input.setAttribute('required', '');
            });
            
            // calculate 섹션의 required 비활성화
            calculateSection.querySelectorAll('input[required]').forEach(input => {
                input.removeAttribute('required');
                input.setAttribute('data-required', 'true');
            });
        } else {
            const manualSection = document.getElementById('manualSection');
            const calculateSection = document.getElementById('calculateSection');
            
            calculateSection.classList.add('active');
            
            // calculate 섹션의 required 활성화
            calculateSection.querySelectorAll('input[data-required]').forEach(input => {
                input.setAttribute('required', '');
            });
            
            // manual 섹션의 required 비활성화
            manualSection.querySelectorAll('input[required]').forEach(input => {
                input.removeAttribute('required');
                input.setAttribute('data-required', 'true');
            });
        }
    };

    // 직접 작성 폼 제출
    planForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            console.log('폼 제출 시작, currentTab:', currentTab);
            
            if (!currentUserId) {
                alert('로그인이 필요합니다.');
                console.log('로그인 안됨');
                return;
            }
            
            if (currentTab === 'manual') {
                const subject = document.getElementById('subject').value.trim();
                const content = document.getElementById('content').value.trim();
                
                console.log('입력값 - 과목:', subject, '내용:', content);
                
                if (!subject || !content) {
                    alert('과목과 내용을 모두 입력해주세요.');
                    return;
                }
                
                try {
                    // 오늘 날짜 가져오기
                    const today = new Date();
                    const todayStr = today.toISOString().slice(0, 10); // YYYY-MM-DD
                    
                    const newPlan = { 
                        subject, 
                        content, 
                        id: Date.now(),
                        type: 'manual',
                        scheduleEntries: [
                            {
                                date: todayStr,
                                label: '오늘',
                                detail: content
                            }
                        ],
                        createdAt: new Date().toISOString()
                    };
                    
                    plans.unshift(newPlan);
                    console.log('계획 추가됨:', newPlan);
                    
                    // 수행평가 일정에도 저장
                    await saveToSchedule(subject, content, todayStr);
                    
                    document.getElementById('subject').value = '';
                    document.getElementById('content').value = '';
                    
                    await savePlans();
                    displayPlans();
                    alert('학습 계획이 저장되었습니다!');
                } catch (error) {
                    console.error('계획 저장 중 오류:', error);
                    alert('학습 계획 저장에 실패했습니다. 다시 시도해주세요.');
                }
            } else {
                console.log('현재 탭이 manual이 아님:', currentTab);
            }
    });

    // 📊 학습량 분배 계산 함수 (새로 작성된 부분)
    window.calculatePlan = async function() {
            if (!currentUserId) {
                alert('로그인이 필요합니다.');
                return;
            }

            const subject = document.getElementById('calcSubject').value.trim();
            const startPage = parseInt(document.getElementById('startPage').value);
            const endPage = parseInt(document.getElementById('endPage').value);
            const studyDays = parseInt(document.getElementById('studyDays').value);
            const startDateValue = document.getElementById('startDate').value;

            if (!subject || !startDateValue || isNaN(startPage) || isNaN(endPage) || isNaN(studyDays) || startPage <= 0 || endPage <= 0 || studyDays <= 0 || endPage < startPage) {
                alert('과목, 시작/마지막 페이지, 학습 기간, 시작 날짜를 올바르게 입력해주세요. (마지막 페이지는 시작 페이지보다 커야 합니다.)');
                return;
            }

            const startDate = new Date(startDateValue);
            if (Number.isNaN(startDate.getTime())) {
                alert('유효한 시작 날짜를 선택해주세요.');
                return;
            }

            const totalPages = endPage - startPage + 1; // 총 페이지 수 계산
            const pagesPerDay = Math.floor(totalPages / studyDays); // 일일 할당 페이지 (정수)
            let remainder = totalPages % studyDays; // 나머지 페이지

            let currentDayPage = startPage;
            let planContent = `## 📖 ${subject} 학습 분배 계획 (총 ${studyDays}일)\n\n`;
            planContent += `* **총 페이지 수:** ${totalPages}페이지 (P.${startPage} ~ P.${endPage})\n`;
            planContent += `* **일일 최소 분량:** ${pagesPerDay}페이지\n`;
            planContent += `* **시작 날짜:** ${formatKoreanDate(startDate)}\n`;
            planContent += `* **나머지 처리:** ${remainder}일은 1페이지 추가 할당\n\n`;
            planContent += "| 일차 | 분량 | 학습 페이지 |\n";
            planContent += "|---|---|---|\n";

            const scheduleEntries = [];
            const startDateMs = startDate.getTime();

            for (let i = 1; i <= studyDays; i++) {
                let dailyPages = pagesPerDay;
                if (remainder > 0) {
                    dailyPages += 1; // 나머지 페이지를 앞에서부터 하루에 1페이지씩 추가
                    remainder--;
                }
                
                const start = currentDayPage;
                const end = currentDayPage + dailyPages - 1;

                planContent += `| ${i}일차 | ${dailyPages}페이지 | P.${start} ~ P.${end} |\n`;
                const currentDate = new Date(startDateMs + (i - 1) * 24 * 60 * 60 * 1000);
                scheduleEntries.push({
                    date: currentDate.toISOString().slice(0, 10),
                    label: `${i}일차`,
                    detail: `P.${start} ~ P.${end} (${dailyPages}p)`
                });
                currentDayPage = end + 1;
            }

            plans.unshift({
                subject: `${subject} (페이지 분배)`,
                content: planContent,
                id: Date.now(),
                type: 'calc',
                scheduleEntries,
                createdAt: new Date().toISOString()
            });

            await savePlans();
            displayPlans();

            // 입력 필드 초기화
            document.getElementById('calcSubject').value = '';
            document.getElementById('startPage').value = '';
            document.getElementById('endPage').value = '';
            document.getElementById('studyDays').value = '';
            document.getElementById('startDate').value = '';
    };

    function formatKoreanDate(date) {
        return `${date.getFullYear()}년 ${String(date.getMonth() + 1).padStart(2, '0')}월 ${String(date.getDate()).padStart(2, '0')}일`;
    }

    window.deletePlan = async function(id) {
        if (!currentUserId) {
            alert('로그인이 필요합니다.');
            return;
        }

        plans = plans.filter(plan => plan.id !== id);
        await savePlans();
        displayPlans();
    };
}
