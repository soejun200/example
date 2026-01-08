// Firebase 모듈 임포트
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, updatePassword } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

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

let currentUser = null;
let currentUserData = null;

// 로그인 확인
onAuthStateChanged(auth, async (user) => {
    if (user) {
        currentUser = user;
        await loadUserData();
    } else {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
    }
});

// 사용자 데이터 로드
async function loadUserData() {
    if (!currentUser) return;

    try {
        const userRef = ref(database, `users/${currentUser.uid}`);
        const snapshot = await get(userRef);

        if (snapshot.exists()) {
            currentUserData = snapshot.val();
            displayUserInfo();
        } else {
            alert('사용자 정보를 불러올 수 없습니다.');
        }
    } catch (error) {
        console.error('데이터 로드 실패:', error);
        alert('정보를 불러오는 중 오류가 발생했습니다.');
    }
}

// 현재 정보 표시
function displayUserInfo() {
    if (!currentUserData) return;

    document.getElementById('display-email').textContent = currentUserData.email || '-';
    document.getElementById('display-username').textContent = currentUserData.username || '-';
    document.getElementById('display-grade').textContent = currentUserData.grade ? `${currentUserData.grade}학년` : '-';
    document.getElementById('display-class').textContent = currentUserData.class ? `${currentUserData.class}반` : '-';
    document.getElementById('display-number').textContent = currentUserData.number ? `${currentUserData.number}번` : '-';
}

// 비밀번호 확인 버튼
document.getElementById('verify-btn').addEventListener('click', async () => {
    const currentPassword = document.getElementById('current-password').value.trim();

    if (!currentPassword) {
        alert('현재 비밀번호를 입력해주세요.');
        return;
    }

    try {
        // 현재 비밀번호로 재인증
        await signInWithEmailAndPassword(auth, currentUser.email, currentPassword);
        
        // 인증 성공 - 수정 섹션 표시
        document.getElementById('verify-section').style.display = 'none';
        document.getElementById('edit-section').style.display = 'block';
    } catch (error) {
        console.error('비밀번호 확인 실패:', error);
        if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-login-credentials') {
            alert('비밀번호가 틀렸습니다.');
        } else if (error.code === 'auth/too-many-requests') {
            alert('너무 많은 시도를 하셨습니다. 잠시 후 다시 시도해주세요.');
        } else {
            alert('비밀번호 확인 중 오류가 발생했습니다. 다시 시도해주세요.');
        }
    }
});

// 취소 버튼
document.getElementById('cancel-btn').addEventListener('click', () => {
    if (confirm('변경사항이 저장되지 않습니다. 취소하시겠습니까?')) {
        window.location.href = 'index.html';
    }
});

// 저장 버튼
document.getElementById('save-btn').addEventListener('click', async () => {
    const newUsername = document.getElementById('new-username').value.trim();
    const newGrade = document.getElementById('new-grade').value.trim();
    const newClass = document.getElementById('new-class').value.trim();
    const newNumber = document.getElementById('new-number').value.trim();
    const newPassword = document.getElementById('new-password').value.trim();
    const newPasswordConfirm = document.getElementById('new-password-confirm').value.trim();

    // 변경사항이 있는지 확인
    const hasChanges = newUsername || newGrade || newClass || newNumber || newPassword;

    if (!hasChanges) {
        alert('변경할 정보를 입력해주세요.');
        return;
    }

    // 비밀번호 확인
    if (newPassword) {
        if (newPassword.length < 6) {
            alert('새 비밀번호는 6자 이상이어야 합니다.');
            return;
        }
        if (newPassword !== newPasswordConfirm) {
            alert('새 비밀번호가 일치하지 않습니다.');
            return;
        }
    }

    // 학년/반/번호 유효성 검사
    if (newGrade && (newGrade < 1 || newGrade > 3)) {
        alert('학년은 1~3 사이의 숫자를 입력해주세요.');
        return;
    }
    if (newClass && (newClass < 1 || newClass > 20)) {
        alert('반은 1~20 사이의 숫자를 입력해주세요.');
        return;
    }
    if (newNumber && (newNumber < 1 || newNumber > 40)) {
        alert('번호는 1~40 사이의 숫자를 입력해주세요.');
        return;
    }

    try {
        // Database 업데이트
        const updates = {};
        if (newUsername) updates.username = newUsername;
        if (newGrade) updates.grade = parseInt(newGrade);
        if (newClass) updates.class = parseInt(newClass);
        if (newNumber) updates.number = parseInt(newNumber);

        if (Object.keys(updates).length > 0) {
            const userRef = ref(database, `users/${currentUser.uid}`);
            await update(userRef, updates);
        }

        // 비밀번호 변경
        if (newPassword) {
            await updatePassword(currentUser, newPassword);
        }

        alert('정보가 성공적으로 변경되었습니다!');
        window.location.href = 'index.html';
    } catch (error) {
        console.error('정보 변경 실패:', error);
        
        if (error.code === 'auth/requires-recent-login') {
            alert('보안을 위해 다시 로그인해주세요.');
            window.location.href = 'login.html';
        } else if (error.code === 'auth/weak-password') {
            alert('비밀번호가 너무 약합니다. 더 강력한 비밀번호를 사용해주세요.');
        } else {
            alert('정보 변경 중 오류가 발생했습니다. 다시 시도해주세요.');
        }
    }
});

