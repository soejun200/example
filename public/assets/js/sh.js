// Firebase 모듈 임포트
        import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
        import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
        import { getDatabase, ref, set, get, remove } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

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

        document.addEventListener('DOMContentLoaded', () => {
            const scheduleForm = document.getElementById('scheduleForm');
            const scheduleListDiv = document.getElementById('scheduleList');

            let schedules = [];
            let currentUserId = null;

            // 사용자 인증 상태 확인
            onAuthStateChanged(auth, async (user) => {
                if (user) {
                    currentUserId = user.uid;
                    await loadSchedules();
                    displaySchedules();
                } else {
                    currentUserId = null;
                    schedules = [];
                    scheduleListDiv.innerHTML = '<p style="color: rgba(255,255,255,0.85); text-align:center;">로그인이 필요합니다.</p>';
                }
            });

            async function loadSchedules() {
                if (!currentUserId) {
                    schedules = [];
                    return;
                }

                try {
                    const schedulesRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
                    const snapshot = await get(schedulesRef);
                    
                    if (snapshot.exists()) {
                        const data = snapshot.val();
                        schedules = Object.values(data || {});
                        if (!Array.isArray(schedules)) {
                            schedules = [];
                        }
                        // 날짜 기준으로 정렬
                        schedules.sort((a, b) => new Date(a.date) - new Date(b.date));
                    } else {
                        schedules = [];
                    }
                } catch (error) {
                    console.error('일정 로드 실패:', error);
                    schedules = [];
                }
            }

            async function saveSchedules() {
                if (!currentUserId) {
                    alert('로그인이 필요합니다.');
                    return;
                }

                try {
                    const schedulesRef = ref(database, `users/${currentUserId}/assessmentSchedules`);
                    // 배열을 객체로 변환 (id를 키로 사용)
                    const schedulesObj = {};
                    schedules.forEach(schedule => {
                        schedulesObj[schedule.id] = schedule;
                    });
                    await set(schedulesRef, schedulesObj);
                } catch (error) {
                    console.error('일정 저장 실패:', error);
                    alert('일정 저장에 실패했습니다.');
                }
            }

            async function handleSubmit(event) {
                event.preventDefault();

                if (!currentUserId) {
                    alert('로그인이 필요합니다.');
                    return;
                }

                const name = document.getElementById('assessmentName').value.trim();
                const date = document.getElementById('dueDate').value; // YYYY-MM-DD
                const subject = document.getElementById('subjectName').value.trim();

                if (!name || !date || !subject) {
                    alert('수행평가 이름, 날짜, 과목을 모두 입력해주세요.');
                    return;
                }
                
                // 오늘 날짜를 YYYY-MM-DD 형식으로 가져오기
                const today = new Date().toISOString().slice(0, 10);
                
                // 마감 날짜가 오늘보다 이전이면 경고 (선택적)
                if (date < today) {
                    alert('마감 날짜는 오늘 이후로 설정해주세요.');
                    return;
                }

                const newSchedule = {
                    id: Date.now(),
                    name: name,
                    date: date,
                    subject: subject,
                    createdAt: new Date().toISOString()
                };

                schedules.push(newSchedule);
                scheduleForm.reset();
                await saveSchedules();
                displaySchedules();
            }

            async function deleteSchedule(id) {
                if (!currentUserId) {
                    alert('로그인이 필요합니다.');
                    return;
                }

                schedules = schedules.filter(item => item.id !== id);
                await saveSchedules();
                displaySchedules();
            }
            
            function formatKoreanDate(dateString) {
                const date = new Date(dateString);
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                const dayOfWeek = ['일', '월', '화', '수', '목', '금', '토'][date.getDay()];
                return `${month}월 ${day}일 (${dayOfWeek})`;
            }

            function displaySchedules() {
                // 날짜 기준으로 다시 정렬하여 최신 일정부터 표시
                schedules.sort((a, b) => new Date(a.date) - new Date(b.date));

                if (!schedules.length) {
                    scheduleListDiv.innerHTML = '<p style="color: rgba(255,255,255,0.85); text-align:center;">저장된 수행평가 일정이 없습니다.</p>';
                    return;
                }
                
                scheduleListDiv.innerHTML = schedules.map(item => `
                    <div class="schedule-item">
                        <button class="delete-btn" data-schedule-id="${item.id}">삭제</button>
                        <div class="schedule-title">📌 [${item.subject}] ${item.name}</div>
                        <div class="schedule-date">마감일: ${formatKoreanDate(item.date)}</div>
                    </div>
                `).join('');

                scheduleListDiv.querySelectorAll('.delete-btn').forEach(button => {
                    button.addEventListener('click', () => {
                        const scheduleId = Number(button.getAttribute('data-schedule-id'));
                        deleteSchedule(scheduleId);
                    });
                });
            }

            scheduleForm.addEventListener('submit', handleSubmit);
        });
