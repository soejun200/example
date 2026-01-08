// Firebase 모듈 임포트
    import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
    import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
    import { getDatabase, ref, get, set, remove } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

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

    const loadingEl = document.getElementById('loading');
    const reservationsListEl = document.getElementById('reservationsList');
    let indexMap = new Map(); // 전역 인덱스 매핑

    // 날짜 포맷팅
    function formatDate(dateString) {
      if (!dateString) return '날짜 없음';
      try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) {
          // YYYY-MM-DD 형식인 경우
          const [year, month, day] = dateString.split('-');
          return `${year}년 ${parseInt(month)}월 ${parseInt(day)}일`;
        }
        return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
      } catch (e) {
        return dateString;
      }
    }

    // 시간 포맷팅
    function formatTime(timeString) {
      if (!timeString) return '';
      return timeString;
    }

    // 예약 삭제
    async function deleteReservation(reservation, originalIndex, reservationType) {
      if (!confirm('이 예약을 취소하시겠습니까?')) {
        return;
      }

      const user = auth.currentUser;
      if (!user) {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
        return;
      }

      try {
        if (reservationType === 'classroom') {
          // 교실 예약 삭제
          const userReservationsRef = ref(database, `${user.uid}/classroomReservations`);
          const snapshot = await get(userReservationsRef);
          
          if (snapshot.exists()) {
            const reservations = snapshot.val();
            if (Array.isArray(reservations)) {
              // 해당 예약 제거
              const filtered = reservations.filter((r, idx) => idx !== originalIndex);
              await set(userReservationsRef, filtered);
              
              // 날짜별 예약에서도 삭제
              if (reservation.date && reservation.roomLabel) {
                const dateReservationsRef = ref(database, `classroomReservations/${reservation.date}/${reservation.roomLabel}`);
                const dateSnapshot = await get(dateReservationsRef);
                
                if (dateSnapshot.exists()) {
                  const dateReservations = dateSnapshot.val();
                  if (Array.isArray(dateReservations)) {
                    const filteredDate = dateReservations.filter(r => 
                      !(r.start === reservation.start && 
                        r.end === reservation.end && 
                        r.userId === user.uid &&
                        r.createdAt === reservation.createdAt)
                    );
                    await set(dateReservationsRef, filteredDate);
                  }
                }
              }
            }
          }
        } else if (reservationType === 'seat') {
          // 청운재 좌석 예약 삭제
          const todayKey = reservation.date || new Date().toISOString().split('T')[0];
          const seatReservationRef = ref(database, `reservations/${todayKey}/${user.uid}`);
          await remove(seatReservationRef);
        }
        
        alert('예약이 취소되었습니다.');
        loadReservations();
      } catch (error) {
        console.error('예약 삭제 실패:', error);
        alert('예약 취소 중 오류가 발생했습니다.');
      }
    }

    // 예약 목록 렌더링
    function renderReservations(classroomReservations, seatReservations) {
      const allReservations = [];
      
      // 교실 예약 추가
      if (classroomReservations && Array.isArray(classroomReservations)) {
        classroomReservations.forEach((reservation, originalIndex) => {
          allReservations.push({
            ...reservation,
            type: 'classroom',
            originalIndex
          });
        });
      }
      
      // 청운재 좌석 예약 추가
      if (seatReservations && Array.isArray(seatReservations)) {
        seatReservations.forEach((reservation, originalIndex) => {
          allReservations.push({
            ...reservation,
            type: 'seat',
            originalIndex
          });
        });
      }

      if (allReservations.length === 0) {
        reservationsListEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">📭</div>
            <div class="empty-state-text">예약 내역이 없습니다</div>
            <div class="empty-state-subtext">교실 대여 또는 청운재 좌석 예약 페이지에서 예약을 진행해주세요.</div>
          </div>
        `;
        loadingEl.style.display = 'none';
        reservationsListEl.style.display = 'block';
        return;
      }

      // 날짜별로 그룹화
      const groupedByDate = {};
      allReservations.forEach((reservation) => {
        const date = reservation.date || '날짜 없음';
        if (!groupedByDate[date]) {
          groupedByDate[date] = [];
        }
        groupedByDate[date].push(reservation);
      });

      // 날짜순 정렬 (최신순)
      const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
        if (a === '날짜 없음') return 1;
        if (b === '날짜 없음') return -1;
        return b.localeCompare(a);
      });

      // 표시 인덱스 매핑 생성
      indexMap = new Map();
      let displayIndex = 0;
      sortedDates.forEach(date => {
        groupedByDate[date].forEach((reservation) => {
          indexMap.set(displayIndex, reservation);
          displayIndex++;
        });
      });

      let html = '';
      let currentDisplayIndex = 0;
      sortedDates.forEach(date => {
        html += `<div class="date-group">`;
        html += `<div class="date-group-title">📅 ${formatDate(date)}</div>`;
        
        groupedByDate[date].forEach((reservation) => {
          const displayIdx = currentDisplayIndex++;
          
          if (reservation.type === 'classroom') {
            // 교실 예약
            html += `
              <div class="reservation-item">
                <div class="reservation-header">
                  <div>
                    <div class="reservation-room">🏫 ${reservation.roomLabel || '교실 정보 없음'}</div>
                    <div class="reservation-date">${formatDate(reservation.date)}</div>
                  </div>
                  <button class="delete-btn" onclick="window.deleteReservationByIndex(${displayIdx})">삭제</button>
                </div>
                <div class="reservation-time">
                  <span>⏰ ${formatTime(reservation.start)} ~ ${formatTime(reservation.end)}</span>
                </div>
                <div class="reservation-reason">
                  <div class="reservation-reason-label">예약 사유:</div>
                  ${reservation.reason || '사유 없음'}
                </div>
                <div class="reservation-meta">
                  <span>예약 시간: ${reservation.createdAt ? new Date(reservation.createdAt).toLocaleString('ko-KR') : '알 수 없음'}</span>
                </div>
              </div>
            `;
          } else if (reservation.type === 'seat') {
            // 청운재 좌석 예약
            const timestamp = reservation.timestamp ? new Date(reservation.timestamp).toLocaleString('ko-KR') : '알 수 없음';
            html += `
              <div class="reservation-item">
                <div class="reservation-header">
                  <div>
                    <div class="reservation-room">🪑 청운재 좌석 ${reservation.seatNumber}번</div>
                    <div class="reservation-date">${formatDate(reservation.date)}</div>
                  </div>
                  <button class="delete-btn" onclick="window.deleteReservationByIndex(${displayIdx})">삭제</button>
                </div>
                <div class="reservation-time">
                  <span>📍 청운재 좌석 예약</span>
                </div>
                <div class="reservation-reason">
                  <div class="reservation-reason-label">좌석 번호:</div>
                  ${reservation.seatNumber}번 좌석
                </div>
                <div class="reservation-meta">
                  <span>예약 시간: ${timestamp}</span>
                </div>
              </div>
            `;
          }
        });
        
        html += `</div>`;
      });

      reservationsListEl.innerHTML = html;
      loadingEl.style.display = 'none';
      reservationsListEl.style.display = 'block';

      // 전역 함수로 등록 (삭제 버튼용)
      window.deleteReservationByIndex = (displayIndex) => {
        const mapped = indexMap.get(displayIndex);
        if (mapped) {
          deleteReservation(mapped, mapped.originalIndex, mapped.type);
        }
      };
    }

    // 오늘 날짜를 YYYY-MM-DD 형식으로 반환
    function getTodayKey() {
      const today = new Date();
      return today.toISOString().split('T')[0];
    }

    // 예약 목록 불러오기
    async function loadReservations() {
      const user = auth.currentUser;
      if (!user) {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
        return;
      }

      try {
        loadingEl.style.display = 'block';
        reservationsListEl.style.display = 'none';

        // 교실 예약 불러오기
        const userReservationsRef = ref(database, `${user.uid}/classroomReservations`);
        const classroomSnapshot = await get(userReservationsRef);
        
        let classroomReservations = [];
        if (classroomSnapshot.exists()) {
          const reservations = classroomSnapshot.val();
          if (Array.isArray(reservations)) {
            // 최신순 정렬
            classroomReservations = reservations.sort((a, b) => {
              const dateA = a.createdAt || '';
              const dateB = b.createdAt || '';
              return dateB.localeCompare(dateA);
            });
          }
        }

        // 청운재 좌석 예약 불러오기 (오늘 날짜)
        const todayKey = getTodayKey();
        const seatReservationRef = ref(database, `reservations/${todayKey}/${user.uid}`);
        const seatSnapshot = await get(seatReservationRef);
        
        let seatReservations = [];
        if (seatSnapshot.exists()) {
          const seatData = seatSnapshot.val();
          seatReservations = [{
            ...seatData,
            type: 'seat',
            originalIndex: 0
          }];
        }

        // 최근 7일간의 청운재 좌석 예약도 확인
        const dates = [];
        for (let i = 0; i < 7; i++) {
          const date = new Date();
          date.setDate(date.getDate() - i);
          dates.push(date.toISOString().split('T')[0]);
        }

        for (const dateKey of dates) {
          if (dateKey === todayKey) continue; // 이미 불러왔으므로 스킵
          
          const pastSeatRef = ref(database, `reservations/${dateKey}/${user.uid}`);
          const pastSeatSnapshot = await get(pastSeatRef);
          
          if (pastSeatSnapshot.exists()) {
            const pastSeatData = pastSeatSnapshot.val();
            seatReservations.push({
              ...pastSeatData,
              type: 'seat',
              originalIndex: seatReservations.length
            });
          }
        }

        // 청운재 좌석 예약도 최신순 정렬
        seatReservations.sort((a, b) => {
          const dateA = a.timestamp || 0;
          const dateB = b.timestamp || 0;
          return dateB - dateA;
        });

        renderReservations(classroomReservations, seatReservations);
      } catch (error) {
        console.error('예약 목록 불러오기 실패:', error);
        loadingEl.innerHTML = '<div style="color: #ff4444;">예약 정보를 불러오는 중 오류가 발생했습니다.</div>';
      }
    }

    // 인증 상태 확인
    onAuthStateChanged(auth, (user) => {
      if (user) {
        loadReservations();
      } else {
        alert('로그인이 필요합니다.');
        window.location.href = 'login.html';
      }
    });
