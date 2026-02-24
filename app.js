import { firebaseConfig } from './firebase.js';


firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

const authDiv = document.getElementById('auth');
const mainDiv = document.getElementById('main');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const registerBtn = document.getElementById('registerBtn');
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const usersListDiv = document.getElementById('usersList');
const messagesDiv = document.getElementById('messages');
const msgInput = document.getElementById('msgInput');
const sendBtn = document.getElementById('sendBtn');
const chartCanvas = document.getElementById('chart');
const usersCache = {}; 
const welcomeMessage = document.getElementById('welcomeMessage');
const authWarning = document.getElementById('authWarning');
const chatHeader = document.getElementById('chatHeader');

let selectedUser = null;
let messages = [];
let chatId = null;

passwordInput.addEventListener('input', () => {
    if (passwordInput.value.length > 0 && passwordInput.value.length < 6) {
      showWarning("Lozinka mora imati najmanje 6 znakova.");
    } else {
      clearWarning();
    }
  });

emailInput.addEventListener('input', clearWarning);
passwordInput.addEventListener('input', clearWarning);


// ---------------------- Auth ----------------------
registerBtn.onclick = async () => {
  const userCred = await auth.createUserWithEmailAndPassword(emailInput.value, passwordInput.value);
  await db.collection("users").doc(userCred.user.uid).set({
    email: emailInput.value,
    createdAt: new Date()
  });
};

loginBtn.onclick = () => auth.signInWithEmailAndPassword(emailInput.value, passwordInput.value);
logoutBtn.onclick = () => auth.signOut();

auth.onAuthStateChanged(async user => {
    if (user) {
      authDiv.style.display = 'none';
      mainDiv.style.display = 'block';
  
      const doc = await db.collection('users').doc(user.uid).get();
      let ime = user.email;
  
      if (doc.exists && doc.data().email) {
        ime = doc.data().email;
      }
  
      welcomeMessage.innerText = `Pozdrav, ${ime}! 👋`;
  
      loadUsers();
    } else {
      authDiv.style.display = 'block';
      mainDiv.style.display = 'none';
      welcomeMessage.innerText = '';
      chatHeader.innerText = "Odaberite korisnika za dopisivanje";
    }
  });

// ---------------------- Lista korisnika ----------------------
function loadUsers() {
    db.collection('users').onSnapshot(snapshot => {
      usersListDiv.innerHTML = '';
  
      snapshot.forEach(doc => {
  
        if (doc.id === auth.currentUser.uid) return;
  
        const user = doc.data();
  
        const li = document.createElement('li');
        li.classList.add('user-item');
  
        const span = document.createElement('span');
        span.innerText = user.email;
  
        const button = document.createElement('button');
        button.innerText = 'Dopisivanje';
        button.onclick = () => {
          selectUser(doc.id, user.email);
        };
  
        li.appendChild(span);
        li.appendChild(button);
        usersListDiv.appendChild(li);
      });
    });
  }

// ---------------------- Chat ----------------------
function selectUser(uid, email) {

    selectedUser = { uid, email };
    chatId = [auth.currentUser.uid, uid].sort().join('_');
  
    chatHeader.innerText = `Razgovor s ${email}`;
  
    messagesDiv.innerHTML = '';
    loadMessages();
  }
  
function loadMessages() {
    if (!chatId) return;
    db.collection('chats')
    .doc(chatId)
    .collection('messages')
    .orderBy('createdAt')
    .onSnapshot(snapshot => {
      messages = [];
      const hourlyCounts = Array(24).fill(0);
      const now = new Date();
      snapshot.forEach(doc => {
          const data = doc.data();
          const createdAt = data.createdAt ? data.createdAt.toDate() : new Date();
          messages.push({
            id: doc.id,
            ...data,
            createdAt
          });
          // ===== BROJANJE ZA GRAF =====
          const diffHours = Math.floor((now - createdAt) / (1000 * 60 * 60));
          if (diffHours < 24 && diffHours >= 0) {
            const index = 23 - diffHours;
            hourlyCounts[index]++;
          }
      });
      renderMessages();
      updateChart(hourlyCounts);
    });
}

sendBtn.onclick = async () => {
  if (!msgInput.value || !chatId || !selectedUser) {
    return alert("Odaberi korisnika prije slanja poruke.");
  }

  try {
    await db.collection('chats').doc(chatId).collection('messages').add({
      text: msgInput.value,
      senderId: auth.currentUser.uid,
      receiverId: selectedUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    msgInput.value = '';
  } catch (err) {
    console.error("Greška pri slanju:", err);
    alert("Nešto nije u redu pri slanju poruke.");
  }
};

async function renderMessages() {
  messagesDiv.innerHTML = '';

  for (const m of messages) {
    let senderName;
    let isMe = m.senderId === auth.currentUser.uid;

    if (isMe) {
      senderName = 'Ja';
    } else {
      senderName = await getUserEmail(m.senderId);
    }

    const div = document.createElement('div');
    div.classList.add('message');
    div.classList.add(isMe ? 'me' : 'other');
    const vrijeme = timeAgo(m.createdAt);
      div.innerHTML = `
      <b>${senderName}:</b> ${m.text}
      <div style="font-size: 12px; color: black; font-weight: lighter;">
          ${vrijeme}
      </div>
      `;
    messagesDiv.appendChild(div);
  }

  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

const tooltip = document.createElement('div');
tooltip.style.position = 'absolute';
tooltip.style.background = '#111827';
tooltip.style.color = '#fff';
tooltip.style.padding = '4px 8px';
tooltip.style.borderRadius = '4px';
tooltip.style.fontSize = '12px';
tooltip.style.pointerEvents = 'none';
tooltip.style.display = 'none';
tooltip.style.zIndex = '1000';
document.body.appendChild(tooltip);

function updateChart(hourlyCounts) {

    const ctx = chartCanvas.getContext('2d');
    const width = chartCanvas.width = chartCanvas.offsetWidth;
    const height = chartCanvas.height = 300;

    ctx.clearRect(0, 0, width, height);

    const paddingLeft = 60;
    const paddingBottom = 50;
    const paddingTop = 30;
    const paddingRight = 20;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxValueRaw = Math.max(...hourlyCounts, 1);
    const step = Math.ceil(maxValueRaw / 5);
    const maxValue = step * 5;

    const barWidth = chartWidth / 24;

    ctx.strokeStyle = "#e5e7eb";
    ctx.fillStyle = "#6b7280";
    ctx.font = "12px Inter";
    ctx.textAlign = "right";

    for (let i = 0; i <= 5; i++) {
        const value = (maxValue / 5) * i;
        const y = paddingTop + chartHeight - (value / maxValue) * chartHeight;
        ctx.beginPath();
        ctx.moveTo(paddingLeft, y);
        ctx.lineTo(width - paddingRight, y);
        ctx.stroke();
        ctx.fillText(Math.round(value), paddingLeft - 10, y + 4);
    }

    const now = new Date();
    const currentHour = now.getHours();

    ctx.font = "12px Inter";
    ctx.textAlign = "center";

    const bars = [];

    hourlyCounts.forEach((value, i) => {
        const barHeight = (value / maxValue) * chartHeight;
        const x = paddingLeft + i * barWidth;
        const y = paddingTop + chartHeight - barHeight;
        const hourLabel = (currentHour - (23 - i) + 24) % 24;

        ctx.fillStyle = (i === 23) ? "#00cec9" : "#6c5ce7";
        ctx.fillRect(x + barWidth * 0.15, y, barWidth * 0.7, barHeight);

        if (i % 2 === 0) {
            ctx.fillStyle = "#374151";
            ctx.fillText(hourLabel + ":00", x + barWidth / 2, paddingTop + chartHeight + 20);
        }

        bars.push({ x: x + barWidth * 0.15, y, width: barWidth * 0.7, value, hour: hourLabel });
    });

    ctx.fillStyle = "#111827";
    ctx.font = "14px Inter";
    ctx.textAlign = "left";
    ctx.fillText("Broj poruka u zadnjih 24 sata (po satu)", paddingLeft, 18);

    chartCanvas.onmousemove = e => {
        let found = false;
    
        bars.forEach(b => {
            if (e.offsetX >= b.x && e.offsetX <= b.x + b.width) {
                tooltip.style.left = e.pageX + 10 + 'px';
                tooltip.style.top = e.pageY - tooltip.offsetHeight - 5 + 'px';
                tooltip.innerText = `${b.hour}:00 → ${b.value} poruk${b.value !== 1 ? 'e' : 'a'}`;
                tooltip.style.display = 'block';
                found = true;
            }
        });
    
        if (!found) tooltip.style.display = 'none';
    };
    
    chartCanvas.onmouseleave = () => {
        tooltip.style.display = 'none';
    };
}

async function getUserEmail(uid) {
  if (usersCache[uid]) return usersCache[uid];
  const doc = await db.collection('users').doc(uid).get();
  if (doc.exists) {
    const email = doc.data().email;
    usersCache[uid] = email;
    return email;
  }
  return "Nepoznati korisnik";
}
function timeAgo(date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) {
    return "upravo sada";
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `prije ${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `prije ${hours} h`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `prije ${days} dan${days > 1 ? 'a' : ''}`;
  }

  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `prije ${weeks} tjedan${weeks > 1 ? 'a' : ''}`;
  }

  const months = Math.floor(days / 30);
  if (months < 12) {
    return `prije ${months} mj.`;
  }

  const years = Math.floor(days / 365);
  return `prije ${years} god.`;
}

function showWarning(message) {
  authWarning.innerText = message;
  authWarning.style.display = 'block';
}

function clearWarning() {
  authWarning.innerText = '';
  authWarning.style.display = 'none';
}

loginBtn.onclick = async () => {
    clearWarning();
  
    if (!emailInput.value || !passwordInput.value) {
      return showWarning("Unesite email i lozinku.");
    }
  
    try {
      await auth.signInWithEmailAndPassword(
        emailInput.value,
        passwordInput.value
      );
    } catch (error) {
  
      if (error.code === "auth/wrong-password") {
        showWarning("Pogrešna lozinka.");
      } 
      else if (error.code === "auth/user-not-found") {
        showWarning("Korisnik s ovim emailom ne postoji.");
      }
      else if (error.code === "auth/invalid-email") {
        showWarning("Email nije ispravan.");
      }
      else if (error.code === "auth/too-many-requests") {
        showWarning("Previše pokušaja. Pokušajte kasnije.");
      }
      else {
        showWarning("Greška pri prijavi.");
      }
    }
};