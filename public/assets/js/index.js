// Firebase 모듈 임포트
        import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
        import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
        import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

        // Firebase 설정
        const firebaseConfig = {
            apiKey: "AIzaSyD1HNrS-TcAUvmJvWJYowzIPbyIC1_sMjg",
            authDomain: "hack-7974a.firebaseapp.com",
            projectId: "hack-7974a",
            storageBucket: "hack-7974a.firebasestorage.app",
            messagingSenderId: "831807416935",
            appId: "1:831807416935:web:461949fd6baa1510e042c2",
            measurementId: "G-DKMJZBKLG2"
        };

        // Firebase 초기화
        const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const database = getDatabase(app);

        let currentUser = null;

        // 초기 로딩 시 UI 숨김 (깜빡임 방지)
        document.addEventListener('DOMContentLoaded', () => {
            const loginBtn = document.getElementById('login-btn');
            const userMenu = document.getElementById('user-menu');
            if (loginBtn) loginBtn.style.visibility = 'hidden';
            if (userMenu) userMenu.style.visibility = 'hidden';
        });

        // 로그아웃 기능
        function logout() {
            signOut(auth).then(() => {
                console.log("로그아웃 성공");
            }).catch((error) => {
                console.error("로그아웃 실패:", error);
            });
        }

        // 사용자 데이터 로드
        async function loadUserData(user) {
            const userRef = ref(database, `users/${user.uid}/username`);
            const snapshot = await get(userRef);
            const userName = document.getElementById('user-name');
            
            if (snapshot.exists()) {
                const username = snapshot.val();
                if (userName) {
                    userName.textContent = `${username}님`;
                }
            } else {
                if (userName) {
                    userName.textContent = '사용자님';
                }
            }
        }

        // 페이지 네비게이션 처리
        window.handleNavigation = function(page) {
            if (!currentUser) {
                alert('로그인이 필요한 서비스입니다.\n로그인 페이지로 이동합니다.');
                window.location.href = 'login.html';
                return;
            }
            window.location.href = page;
        };

        // 동적 날짜 표시
        (function updateDate() {
            const today = new Date();
            const month = today.getMonth() + 1;
            const date = today.getDate();
            const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
            const dayName = days[today.getDay()];
            
            document.getElementById('date-display').textContent = 
                `오늘은 ${month}월 ${date}일 ${dayName}`;
        })();

        // 인증 상태 감지 및 UI 업데이트
        onAuthStateChanged(auth, (user) => {
            currentUser = user;
            const loginBtn = document.getElementById('login-btn');
            const userMenu = document.getElementById('user-menu');
            const logoutBtn = document.getElementById('logout-btn');
            const seatSubtitle = document.getElementById('seat-subtitle');
            const roomSubtitle = document.getElementById('room-subtitle');
            const assignmentSubtitle = document.getElementById('assignment-subtitle');

            if (user) {
                console.log("로그인 상태:", user.email);
                loadUserData(user);

                // 로그인 버튼 숨기고 사용자 메뉴 표시
                if (loginBtn) {
                    loginBtn.style.display = 'none';
                    loginBtn.style.visibility = 'visible';
                }
                if (userMenu) {
                    userMenu.style.display = 'inline-block';
                    userMenu.style.visibility = 'visible';
                }

                // 로그아웃 버튼 이벤트
                if (logoutBtn) {
                    logoutBtn.onclick = logout;
                }

                seatSubtitle.textContent = "원하는 좌석을 미리 선택하고 편하게 즐기세요";
                roomSubtitle.textContent = "동아리방, 세미나실 등 다양한 공간을 예약하세요";
                assignmentSubtitle.textContent = "다가오는 수행평가를 한눈에 확인하세요";

            } else {
                console.log("로그아웃 상태");
                currentUser = null;

                // 사용자 메뉴 숨기고 로그인 버튼 표시
                if (userMenu) {
                    userMenu.style.display = 'none';
                    userMenu.style.visibility = 'visible';
                }
                if (loginBtn) {
                    loginBtn.style.display = 'inline-block';
                    loginBtn.style.visibility = 'visible';
                }

                seatSubtitle.textContent = "로그인하고 청운재 좌석을 예약하세요";
                roomSubtitle.textContent = "로그인하고 교실 예약 서비스를 이용하세요";
                assignmentSubtitle.textContent = "로그인하고 나만의 학습 일정을 관리하세요";
            }
        });
