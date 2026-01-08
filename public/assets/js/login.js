import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
        // 'createUserWithEmailAndPassword'는 회원가입용이므로 로그인 페이지에서는 제거
        import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
        // 'set'은 데이터 저장용이므로 로그인 페이지에서는 제거 (get, child는 displayName에서 사용)
        import { getDatabase, ref, get, child } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";
        // Firestore 관련 기능은 회원가입용이므로 로그인 페이지에서는 제거
        // import { getFirestore, collection, addDoc, getDocs, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-firestore.js";

        const firebaseConfig = {
          apiKey: "AIzaSyD1HNrS-TcAUvmJvWJYowzIPbyIC1_sMjg",
          authDomain: "hack-7974a.firebaseapp.com",
          projectId: "hack-7974a",
          storageBucket: "hack-7974a.firebasestorage.app",
          messagingSenderId: "831807416935",
          appId: "1:831807416935:web:461949fd6baa1510e042c2",
          measurementId: "G-DKMJZBKLG2"
        };

        let app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const database = getDatabase(app);
        document.getElementById('login').addEventListener("click", async () => {
            try {
                const email = document.getElementById("email").value;
                const password = document.getElementById("password").value;

                if (!email || !password) {
                  alert("이메일과 비밀번호를 모두 입력해주세요.");
                  return;
                }

                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                console.log("로그인 성공:", userCredential.user);
                alert("로그인이 완료되었습니다.");
                displayName();
                window.location.href = "index.html"; // 로그인 성공 시 index.html로 이동

            } catch (error) {
                console.error("로그인 실패:", error);
                // 사용자에게 친절한 오류 메시지 제공
                if (error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
                  alert("이메일 또는 비밀번호가 올바르지 않습니다.");
                } else {
                  alert("로그인에 실패했습니다: " + error.message);
                }
            }
        });

        // 'saveUserData' 함수 제거 (회원가입용)
        // 'addUser' 함수 제거 (회원가입용)

        // 로그인 성공 시 사용자 이름을 표시하는 함수 (유지)
        function displayName() {
            if (!auth.currentUser) {
                console.warn("현재 로그인된 사용자가 없습니다.");
                return;
            }
            const userId = auth.currentUser.uid;
            const userRef = ref(database, userId + '/username');
            get(userRef).then((snapshot) => {
                if (snapshot.exists()) {
                    const username = snapshot.val();
                    const userInfoDiv = document.getElementById('user-info');
                    if (userInfoDiv) {
                        userInfoDiv.textContent = `${username}님, 환영합니다!`;
                        userInfoDiv.classList.remove('hidden');
                    }
                } else {
                    console.log("사용자 데이터 없음");
                }
            }).catch((error) => {
                console.error("데이터 로드 실패:", error);
            });
        }

        // 로그아웃 함수 (유지)
        window.logout = function() {
            signOut(auth).then(() => {
                console.log("로그아웃 성공");
                alert("로그아웃되었습니다.");
                location.reload();
            }).catch((error) => {
                console.error("로그아웃 실패:", error);
            });
        };
