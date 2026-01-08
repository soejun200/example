import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
    import { getAuth, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js";
    import { getDatabase, ref, set } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js";

    const firebaseConfig = {
      apiKey: "AIzaSyD1HNrS-TcAUvmJvWJYowzIPbyIC1_sMjg",
      authDomain: "hack-7974a.firebaseapp.com",
      databaseURL: "https://hack-7974a-default-rtdb.firebaseio.com",
      projectId: "hack-7974a",
      storageBucket: "hack-7974a.firebasestorage.app",
      messagingSenderId: "831807416935",
      appId: "1:831807416935:web:461949fd6baa1510e042c2",
      measurementId: "G-DKMJZBKLG2"
    };

    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const database = getDatabase(app);

    function validateEmail(email) {
      const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return re.test(String(email).toLowerCase());
    }

    window.signup = async function () {
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value.trim();
      const username = document.getElementById("username").value.trim();
      const grade = document.getElementById("grade").value.trim();
      const classNum = document.getElementById("class").value.trim();
      const number = document.getElementById("number").value.trim();

      if (!validateEmail(email)) {
        alert("유효한 이메일을 입력하세요.");
        return;
      }
      if (password.length < 6) {
        alert("비밀번호는 6자 이상이어야 합니다.");
        return;
      }
      if (!grade || !classNum || !number) {
        alert("학년, 반, 번호를 모두 입력해주세요.");
        return;
      }
      if (grade < 1 || grade > 3) {
        alert("학년은 1~3 사이의 숫자를 입력해주세요.");
        return;
      }
      if (classNum < 1 || classNum > 20) {
        alert("반은 1~20 사이의 숫자를 입력해주세요.");
        return;
      }
      if (number < 1 || number > 40) {
        alert("번호는 1~40 사이의 숫자를 입력해주세요.");
        return;
      }

      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        console.log("회원가입 성공:", user);

        // Realtime Database에 사용자 정보 저장 (학년, 반, 번호 포함)
        await set(ref(database, `users/${user.uid}`), {
          username: username,
          email: email,
          grade: parseInt(grade),
          class: parseInt(classNum),
          number: parseInt(number),
          money: 0,
          uid: user.uid,
        });

        await set(ref(database, `users/${user.uid}/cartlist/0`), {
          booth_code: "NONAME",
          totalprice: 0,
        });

        alert("회원가입이 완료되었습니다!");
        window.location.href = "/index.html";
      } catch (error) {
        console.error("회원가입 실패:", error);
        if (error.code === "auth/email-already-in-use") {
          alert("이미 가입된 이메일입니다.");
        } else {
          alert("오류 발생: " + error.message);
        }
      }
    };
