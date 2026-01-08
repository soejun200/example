// Firebase 모듈 임포트
    import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
    import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
    import { getDatabase, ref, set, get, onValue, off } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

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
    const RESERVATIONS_PATH = 'classroomReservations';
    
    // 오늘 날짜를 YYYY-MM-DD 형식으로 반환
    function getTodayDateString() {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    
    // 날짜별 예약 경로 반환
    function getReservationsPathForDate(dateString = null) {
      const date = dateString || getTodayDateString();
      return `${RESERVATIONS_PATH}/${date}`;
    }
    
    let currentUser = null;
    
    // 인증 상태 확인
    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      if (user) {
        console.log('로그인된 사용자:', user.email);
        // 로그인된 경우에만 데이터 로드
        loadReservationsFromFirebase();
        setupRealtimeSync();
      } else {
        console.log('로그인되지 않음');
        // 로그인 페이지로 리다이렉트하거나 경고 표시
        const shouldRedirect = confirm('교실 예약을 사용하려면 로그인이 필요합니다. 로그인 페이지로 이동하시겠습니까?');
        if (shouldRedirect) {
          window.location.href = 'login.html';
        }
      }
    });

    // 층 전환
    const select = document.getElementById('floorSelect');
    const floorCards = document.querySelectorAll('.floor-card');
    
    function showFloor(floorValue) {
      floorCards.forEach(card => {
        card.hidden = (card.dataset.floor !== floorValue);
      });
    }
    
    showFloor(select.value);
    select.addEventListener('change', e => showFloor(e.target.value));

    // 예약 데이터 (메모리 저장 + Firebase 동기화)
    const reservations = new Map();

    // 시간 옵션 & 타임테이블
    const HALF_HOURS = makeHalfHours("16:00", "22:00");
    const TT_SLOTS = makeHalfHours("16:00", "21:30");

    function makeHalfHours(start, endInclusive) {
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = endInclusive.split(':').map(Number);
      const res = [];
      let t = sh * 60 + sm, last = eh * 60 + em;
      while (t <= last) {
        res.push(min2hm(t));
        t += 30;
      }
      return res;
    }

    function min2hm(m) {
      const h = Math.floor(m / 60);
      const mm = (m % 60).toString().padStart(2, '0');
      return `${h}:${mm}`;
    }

    function hm2min(s) {
      const [h, m] = s.split(':').map(Number);
      return h * 60 + m;
    }

    // 모달 관련
    const modal = document.getElementById('bookingModal');
    const modalTitle = document.getElementById('modalTitle');
    const startSel = document.getElementById('startTime');
    const endSel = document.getElementById('endTime');
    const reasonEl = document.getElementById('reason');
    const reserveBtn = document.getElementById('reserveBtn');
    const modalClose = document.getElementById('modalClose');
    const timetableEl = document.getElementById('timetable');

    let currentRoom = "";

    modalClose.addEventListener('click', () => closeAndResetModal());

    function openModalFor(roomLabel) {
      currentRoom = roomLabel;
      modalTitle.textContent = `${currentRoom} 교실 예약`;
      fillTimeOptions();
      reasonEl.value = "";
      renderTimetable(currentRoom);
      modal.setAttribute('aria-hidden', 'false');
    }

    function closeAndResetModal() {
      modal.setAttribute('aria-hidden', 'true');
      startSel.value = "";
      endSel.value = "";
      reasonEl.value = "";
    }

    function fillTimeOptions() {
      [startSel, endSel].forEach(sel => {
        for (let i = sel.options.length - 1; i >= 1; i--) sel.remove(i);
        HALF_HOURS.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t;
          opt.textContent = t;
          sel.appendChild(opt);
        });
        sel.value = "";
      });
    }

    function paintRange(start, end) {
      if (!start || !end) return; // 시작/종료 시간이 없으면 종료
      
      const s = hm2min(start), e = hm2min(end);
      if (isNaN(s) || isNaN(e)) return; // 유효하지 않은 시간이면 종료
      
      const cells = [...timetableEl.querySelectorAll('.tt-slot')];
      if (cells.length === 0) return; // 셀이 없으면 종료
      
      let prevIndex = -1;
      cells.forEach((cell, idx) => {
        if (!cell || !cell.dataset || !cell.dataset.time) return; // 유효하지 않은 셀이면 스킵
        
        const t = hm2min(cell.dataset.time);
        if (isNaN(t)) return; // 유효하지 않은 시간이면 스킵
        
        if (t >= s && t < e) {
          cell.classList.add('reserved');
          if (prevIndex >= 0 && prevIndex === idx - 1 && cells[prevIndex]) {
            cell.classList.add('merge-prev');
            cells[prevIndex].classList.add('no-bottom');
          }
          prevIndex = idx;
        }
      });
    }

    function renderTimetable(roomLabel) {
      if (!timetableEl) return; // timetableEl이 없으면 종료
      
      timetableEl.innerHTML = "";
      TT_SLOTS.forEach(t => {
        const timeCell = document.createElement('div');
        timeCell.className = 'tt-cell tt-time';
        timeCell.textContent = t;
        const slotCell = document.createElement('div');
        slotCell.className = 'tt-cell tt-slot';
        slotCell.dataset.time = t;
        timetableEl.appendChild(timeCell);
        timetableEl.appendChild(slotCell);
      });
      
      // DOM이 완전히 렌더링된 후 예약 표시
      const list = reservations.get(roomLabel) || [];
      if (list.length > 0) {
        // 약간의 지연을 두어 DOM이 완전히 업데이트되도록 함
        setTimeout(() => {
          list.forEach(r => {
            if (r && r.start && r.end) {
              paintRange(r.start, r.end);
            }
          });
        }, 0);
      }
    }

    // Firebase에서 예약 데이터 불러오기 (오늘 날짜만)
    async function loadReservationsFromFirebase() {
      try {
        const todayPath = getReservationsPathForDate();
        const reservationsRef = ref(database, todayPath);
        const snapshot = await get(reservationsRef);
        
        reservations.clear();
        
        if (snapshot.exists()) {
          const data = snapshot.val();
          
          // Firebase 데이터를 Map으로 변환
          Object.keys(data).forEach(roomLabel => {
            if (Array.isArray(data[roomLabel])) {
              reservations.set(roomLabel, data[roomLabel]);
            }
          });
        }
        
        console.log('오늘 날짜의 예약 데이터를 불러왔습니다:', getTodayDateString());
      } catch (error) {
        console.error('예약 데이터 불러오기 실패:', error);
      }
    }

    // Firebase에 예약 데이터 저장 (오늘 날짜로)
    async function saveReservationsToFirebase() {
      try {
        const todayPath = getReservationsPathForDate();
        const dataToSave = {};
        reservations.forEach((reservationList, roomLabel) => {
          dataToSave[roomLabel] = reservationList;
        });
        
        const reservationsRef = ref(database, todayPath);
        await set(reservationsRef, dataToSave);
        console.log('오늘 날짜의 예약 데이터가 Firebase에 저장되었습니다:', getTodayDateString());
      } catch (error) {
        console.error('예약 데이터 저장 실패:', error);
        alert('예약 저장 중 오류가 발생했습니다. 다시 시도해주세요.');
      }
    }

    // 사용자 정보에 예약 내역 저장
    async function saveReservationToUser(reservationData) {
      if (!currentUser) return;
      
      try {
        const userReservationsRef = ref(database, `${currentUser.uid}/classroomReservations`);
        const snapshot = await get(userReservationsRef);
        
        let userReservations = [];
        if (snapshot.exists()) {
          const data = snapshot.val();
          userReservations = Array.isArray(data) ? data : [];
        }
        
        // 새 예약 추가
        userReservations.push(reservationData);
        
        // 사용자 예약 내역 저장
        await set(userReservationsRef, userReservations);
        console.log('사용자 예약 내역이 저장되었습니다.');
      } catch (error) {
        console.error('사용자 예약 내역 저장 실패:', error);
        // 사용자 예약 저장 실패는 전체 예약 실패로 이어지지 않도록 함
      }
    }

    // Firebase 실시간 동기화 (오늘 날짜의 예약만 실시간으로 반영)
    function setupRealtimeSync() {
      const todayPath = getReservationsPathForDate();
      const reservationsRef = ref(database, todayPath);
      
      // 기존 리스너 제거 (날짜가 바뀌었을 때를 대비)
      off(reservationsRef);
      
      onValue(reservationsRef, (snapshot) => {
        reservations.clear();
        
        if (snapshot.exists()) {
          const data = snapshot.val();
          
          Object.keys(data).forEach(roomLabel => {
            if (Array.isArray(data[roomLabel])) {
              reservations.set(roomLabel, data[roomLabel]);
            }
          });
        }
        
        // 현재 열려있는 모달이 있다면 타임테이블 다시 렌더링
        if (currentRoom && modal.getAttribute('aria-hidden') === 'false') {
          renderTimetable(currentRoom);
        }
      }, (error) => {
        console.error('실시간 동기화 오류:', error);
      });
    }
    
    // 날짜 변경 감지 및 자동 초기화
    let lastDate = getTodayDateString();
    
    function checkDateChange() {
      const currentDate = getTodayDateString();
      if (currentDate !== lastDate) {
        console.log('날짜가 변경되었습니다. 예약을 초기화합니다.');
        lastDate = currentDate;
        reservations.clear();
        setupRealtimeSync();
        loadReservationsFromFirebase();
        
        // 열려있는 모달이 있다면 닫기
        if (modal.getAttribute('aria-hidden') === 'false') {
          closeAndResetModal();
        }
      }
    }
    
    // 1분마다 날짜 변경 확인
    setInterval(checkDateChange, 60000);

    function hasOverlap(roomLabel, s, e) {
      const list = reservations.get(roomLabel) || [];
      const S = hm2min(s), E = hm2min(e);
      return list.some(r => {
        const RS = hm2min(r.start), RE = hm2min(r.end);
        return S < RE && E > RS;
      });
    }
    const selectableRooms = new Set([
      "1-1","1-2","1-3","1-4","1-8",
      "2-1","2-2","2-3","2-4","2-5","2-6","2-7","2-8",
      "3-1","3-2","3-3","3-4","3-5","3-6","3-7","3-8"
    ]);

    function labelFromEl(el){
      // data-name="1-2(4.85)" 형태 → "1-2"
      const txt = (el.dataset.name?.split('(')[0] || el.textContent).trim();
      return txt;
    }

    function wireRoomClicks() {
      document.querySelectorAll('.room').forEach(el => {
        const label = labelFromEl(el);
        if (selectableRooms.has(label)) {
          el.classList.add('clickable');
          el.onclick = () => openModalFor(label);
        }
      });
    }
    wireRoomClicks();

    // 예약 버튼
    reserveBtn.addEventListener('click', async () => {
      const s = startSel.value, e = endSel.value;
      if (!s || !e) { alert("시작/종료 시간을 선택하세요."); return; }
      if (hm2min(s) >= hm2min(e)) { alert("종료 시간은 시작 시간보다 늦어야 합니다."); return; }

      if (hasOverlap(currentRoom, s, e)) {
        alert("이미 예약한 사람이 있습니다.");
        // 입력란만 리셋(창은 유지)
        startSel.value = "";
        endSel.value = "";
        reasonEl.value = "";
        return;
      }

      if (!currentUser) {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
        return;
      }

      const list = reservations.get(currentRoom) || [];
      const newReservation = { 
        start: s, 
        end: e, 
        reason: reasonEl.value.trim() || '사유 없음',
        createdAt: new Date().toISOString(),
        date: getTodayDateString(), // 예약 날짜 추가
        roomLabel: currentRoom, // 교실 정보 추가
        userId: currentUser.uid,
        userEmail: currentUser.email || '알 수 없음'
      };
      list.push(newReservation);
      reservations.set(currentRoom, list);

      // Firebase에 저장 (날짜별 예약)
      await saveReservationsToFirebase();
      
      // 사용자 정보에도 예약 내역 저장
      await saveReservationToUser(newReservation);

      alert("예약되었습니다.");
      // 다시 들어가면 리셋 + 색은 유지되도록 닫기
      closeAndResetModal();
    });
