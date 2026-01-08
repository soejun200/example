import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
  import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
  import { getDatabase, ref, get, set, remove, onValue } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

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

  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const database = getDatabase(app);

  let currentUser = null;
  let currentSeatEl = null;
  let allReservations = {};

  // 오늘 날짜를 YYYY-MM-DD 형식으로 반환
  function getTodayKey() {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }

  // 모달 요소
  const backdrop = document.getElementById('backdrop');
  const closeBtn = document.getElementById('closeBtn');
  const reserveBtn = document.getElementById('reserveBtn');
  const modalTitle = document.getElementById('modalTitle');
  const modalInfo = document.getElementById('modalInfo');

  const cancelBackdrop = document.getElementById('cancelBackdrop');
  const closeCancelBtn = document.getElementById('closeCancelBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const cancelInfo = document.getElementById('cancelInfo');

  // 예약 모달 열기/닫기
  function openModalFor(seatEl) {
    currentSeatEl = seatEl;
    const n = seatEl.dataset.seat;
    modalTitle.textContent = `좌석 ${n} 예약`;
    modalInfo.textContent = `좌석 ${n}을(를) 예약하시겠습니까?`;
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    backdrop.setAttribute('aria-hidden', 'true');
    currentSeatEl = null;
  }

  // 취소 모달 열기/닫기
  function openCancelModal(seatNumber) {
    cancelInfo.textContent = `좌석 ${seatNumber} 예약을 취소하시겠습니까?`;
    cancelBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeCancelModal() {
    cancelBackdrop.setAttribute('aria-hidden', 'true');
  }

  // 모달 닫기 버튼
  closeBtn.addEventListener('click', closeModal);
  closeCancelBtn.addEventListener('click', closeCancelModal);

  // 모든 좌석 예약 정보 로드
  async function loadAllReservations() {
    const todayKey = getTodayKey();
    const reservationsRef = ref(database, `reservations/${todayKey}`);
    
    return new Promise((resolve) => {
      onValue(reservationsRef, (snapshot) => {
        allReservations = {};
        if (snapshot.exists()) {
          const data = snapshot.val();
          // 사용자별 예약 정보를 좌석별로 재구성
          Object.keys(data).forEach(userId => {
            const seatNumber = data[userId].seatNumber;
            allReservations[seatNumber] = userId;
          });
        }
        updateSeatsUI();
        resolve();
      });
    });
  }

  // 사용자의 예약 정보 로드
  async function loadUserReservation(userId) {
    const todayKey = getTodayKey();
    const userReservationRef = ref(database, `reservations/${todayKey}/${userId}`);
    const snapshot = await get(userReservationRef);
    
    if (snapshot.exists()) {
      return snapshot.val();
    }
    return null;
  }

  // UI 업데이트
  function updateSeatsUI() {
    const seats = document.querySelectorAll('.seat');
    
    seats.forEach(seat => {
      const seatNumber = seat.dataset.seat;
      seat.classList.remove('reserved', 'my-seat');
      
      if (allReservations[seatNumber]) {
        if (currentUser && allReservations[seatNumber] === currentUser.uid) {
          seat.classList.add('my-seat');
        } else {
          seat.classList.add('reserved');
        }
      }
    });
  }

  // 좌석 예약
  async function reserveSeat(seatNumber) {
    if (!currentUser) {
      alert('로그인이 필요합니다.');
      return;
    }

    const todayKey = getTodayKey();
    
    // 이미 예약이 있는지 확인
    const userReservation = await loadUserReservation(currentUser.uid);
    if (userReservation) {
      alert('이미 좌석을 예약하셨습니다. 기존 예약을 취소하고 다시 시도해주세요.');
      closeModal();
      return;
    }

    // 해당 좌석이 이미 예약되었는지 확인
    if (allReservations[seatNumber]) {
      alert('이미 예약된 좌석입니다.');
      closeModal();
      return;
    }

    try {
      // 예약 정보 저장
      const reservationRef = ref(database, `reservations/${todayKey}/${currentUser.uid}`);
      await set(reservationRef, {
        seatNumber: seatNumber,
        timestamp: Date.now(),
        date: todayKey
      });

      alert('예약되었습니다.');
      closeModal();
      await updateUserInfo();
    } catch (error) {
      console.error('예약 실패:', error);
      alert('예약에 실패했습니다. 다시 시도해주세요.');
    }
  }

  // 예약 취소
  async function cancelReservation() {
    if (!currentUser) return;

    const todayKey = getTodayKey();
    const userReservation = await loadUserReservation(currentUser.uid);
    
    if (!userReservation) {
      alert('예약 정보가 없습니다.');
      return;
    }

    try {
      const reservationRef = ref(database, `reservations/${todayKey}/${currentUser.uid}`);
      await remove(reservationRef);
      
      alert('예약이 취소되었습니다.');
      closeCancelModal();
      await updateUserInfo();
    } catch (error) {
      console.error('취소 실패:', error);
      alert('취소에 실패했습니다. 다시 시도해주세요.');
    }
  }

  // 사용자 정보 업데이트
  async function updateUserInfo() {
    const userNameEl = document.getElementById('userName');
    const mySeatBadge = document.getElementById('mySeatBadge');
    const infoMessage = document.getElementById('infoMessage');

    if (!currentUser) {
      userNameEl.textContent = '로그인 필요';
      mySeatBadge.style.display = 'none';
      infoMessage.textContent = '로그인 후 좌석을 예약할 수 있습니다.';
      return;
    }

    // 예약 정보 확인
    const userReservation = await loadUserReservation(currentUser.uid);
    
    if (userReservation) {
      mySeatBadge.textContent = `내 좌석: ${userReservation.seatNumber}번`;
      mySeatBadge.style.display = 'inline-block';
      infoMessage.textContent = `${userReservation.seatNumber}번 좌석을 예약하셨습니다. 좌석을 클릭하면 예약을 취소할 수 있습니다.`;
    } else {
      mySeatBadge.style.display = 'none';
      infoMessage.textContent = '원하는 좌석을 클릭하여 예약하세요. (1인 1좌석만 예약 가능)';
    }
  }

  // 좌석 클릭 이벤트
  document.querySelectorAll('.seat').forEach(seat => {
    seat.addEventListener('click', async () => {
      if (!currentUser) {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
        return;
      }

      const seatNumber = seat.dataset.seat;
      
      // 내 좌석인 경우 취소 모달
      if (seat.classList.contains('my-seat')) {
        openCancelModal(seatNumber);
        return;
      }

      // 다른 사람이 예약한 좌석
      if (seat.classList.contains('reserved')) {
        alert('이미 예약된 좌석입니다.');
        return;
      }

      // 빈 좌석 - 예약 확인
      const userReservation = await loadUserReservation(currentUser.uid);
      if (userReservation) {
        alert(`이미 ${userReservation.seatNumber}번 좌석을 예약하셨습니다. 기존 예약을 취소하고 다시 시도해주세요.`);
        return;
      }

      openModalFor(seat);
    });
  });

  // 예약 버튼
  reserveBtn.addEventListener('click', () => {
    if (!currentSeatEl) return;
    const seatNumber = currentSeatEl.dataset.seat;
    reserveSeat(seatNumber);
  });

  // 취소 버튼
  cancelBtn.addEventListener('click', cancelReservation);

  // 인증 상태 감지
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    
    if (user) {
      console.log('로그인 상태:', user.email);
      document.getElementById('loadingArea').style.display = 'none';
      document.getElementById('hallArea').style.display = 'grid';
      
      await loadAllReservations();
      await updateUserInfo();
    } else {
      console.log('로그아웃 상태 - index.html로 리다이렉트');
      // 로그인하지 않은 경우 홈으로 이동
      window.location.href = 'index.html';
    }
  });

  // 매일 자정에 예약 초기화 확인
  function checkAndResetReservations() {
    const lastCheckDate = localStorage.getItem('lastCheckDate');
    const todayKey = getTodayKey();
    
    if (lastCheckDate !== todayKey) {
      // 날짜가 바뀌었으면 로컬 저장소 업데이트
      localStorage.setItem('lastCheckDate', todayKey);
      console.log('새로운 날짜: 예약 정보가 자동으로 초기화됩니다.');
    }
  }

  // 페이지 로드 시 날짜 확인
  checkAndResetReservations();

  // 1분마다 날짜 변경 확인
  setInterval(checkAndResetReservations, 60000);
