/* ==================================================================
   THE MEHRAN PUBLIC SCHOOL - MAIN SYSTEM LOGIC
   Version: 5.2 (Fixed JS Crash & Form Refresh Bug)
   ================================================================== */

// ==========================================
// 1. GLOBAL CONFIGURATION & DATABASE WRAPPER
// ==========================================

const CURRENT_USER = {
  get username() {
    return localStorage.getItem("mphs_user_name") || "admin";
  },
  get role() {
    return localStorage.getItem("mphs_role") || "admin";
  },
};

function toTitleCase(str) {
  if (!str) return "";
  return str.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase(),
  );
}

const convertBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
};

// --- 1. CLEAN DATABASE INITIALIZATION ---
const DB = {
  init() {
    // Sirf Classes initialize karein agar pehle se nahi hain
    if (!localStorage.getItem("mphs_classes")) {
      saveData("mphs_classes", [
        { id: 1, name: "ECE 1", fee: 1000 },
        { id: 2, name: "ECE 2", fee: 1000 },
        { id: 3, name: "KG 1", fee: 1200 },
        { id: 4, name: "KG 2", fee: 1200 },
        { id: 5, name: "Class 1", fee: 1500 },
        { id: 6, name: "Class 2", fee: 1500 },
        { id: 7, name: "Class 3", fee: 1500 },
        { id: 8, name: "Class 4", fee: 1500 },
        { id: 9, name: "Class 5", fee: 1500 },
        { id: 10, name: "Class 6", fee: 1800 },
        { id: 11, name: "Class 7", fee: 1800 },
        { id: 12, name: "Class 8", fee: 2000 },
        { id: 13, name: "Class 9", fee: 2500 },
        { id: 14, name: "Class 10", fee: 2500 },
      ]);
    }

    // Purani dummy admin entry (Manual) yahan se delete kar di gayi hai
    // Taake naya verified account hi master rahe

    setTimeout(() => {
      if (typeof updateDashboardStats === "function") updateDashboardStats();
    }, 500);
  },
  get: (key) => JSON.parse(localStorage.getItem(key) || "[]"),
  set: (key, val) => saveData(key, val),
};

// --- 2. SECURE CLOUD SYNC ---
async function loadFromCloud() {
  if (!window.dbRef || !window.db) return;

  // Pehle check karein ke user login hai ya nahi
  if (!localStorage.getItem("mphs_role")) return;

  console.log("☁️ Fetching fresh data from Firebase...");
  const keys = [
    "mphs_students",
    "mphs_tx",
    "mphs_users",
    "mphs_classes",
    "mphs_certificates",
    "mphs_marks",
    "mphs_subjects",
  ];

  for (const key of keys) {
    try {
      const snap = await window.dbGet(
        window.dbChild(window.dbRef(window.db), key),
      );
      // Agar Firebase par data 'null' hai (matlab delete ho chuka hai),
      // toh Local Storage ko bhi saaf karo taake purana data nazar na aaye
      if (snap.exists()) {
        localStorage.setItem(key, JSON.stringify(snap.val()));
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.error("Cloud Sync Error:", e);
    }
  }

  if (document.getElementById("dash-total-students")) updateDashboardStats();
  if (document.getElementById("user-list-body")) renderUserList();
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  if (window.dbRef && window.db) {
    window.dbSet(window.dbRef(window.db, key), data).catch(console.error);
  }
}

async function loadFromCloud() {
  if (!window.dbRef || !window.db) return;
  console.log("☁️ Syncing Data with Cloud...");

  const keys = [
    "mphs_students",
    "mphs_fees",
    "mphs_users",
    "mphs_classes",
    "mphs_certificates",
    "mphs_marks",
    "mphs_subjects",
    "mphs_tx",
  ];

  for (const key of keys) {
    try {
      const snap = await window.dbGet(
        window.dbChild(window.dbRef(window.db), key),
      );
      if (snap.exists()) localStorage.setItem(key, JSON.stringify(snap.val()));
    } catch (e) {
      console.error("Cloud Sync Error:", e);
    }
  }

  if (document.getElementById("dash-total-students")) updateDashboardStats();
  if (document.getElementById("user-list-body")) renderUserList();
}

// Ensure Cloud load only runs if logged in
if (localStorage.getItem("mphs_role")) {
  setTimeout(loadFromCloud, 2000);
}

DB.init();

// ==========================================
// 2. AUTHENTICATION (SECURE FIREBASE V10)
// ==========================================

const SECRET_ADMIN_CODE = "MPS-ADMIN-2026";

function toggleAuthTab(tab) {
  document.getElementById("login-form").style.display =
    tab === "login" ? "flex" : "none";
  document.getElementById("signup-form").style.display =
    tab === "signup" ? "flex" : "none";

  const btnLogin = document.getElementById("tab-btn-login");
  const btnSignup = document.getElementById("tab-btn-signup");

  if (tab === "login") {
    btnLogin.style.borderColor = "#2563eb";
    btnLogin.style.color = "#2563eb";
    btnSignup.style.borderColor = "transparent";
    btnSignup.style.color = "#64748b";
  } else {
    btnSignup.style.borderColor = "#2563eb";
    btnSignup.style.color = "#2563eb";
    btnLogin.style.borderColor = "transparent";
    btnLogin.style.color = "#64748b";
  }
}

// --- SIGN UP / SETUP LOGIC ---
const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    console.log("Processing Admin Setup...");

    const code = document.getElementById("signup-secret").value.trim();
    const username = document.getElementById("signup-username").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const pass = document.getElementById("signup-password").value.trim();
    const msgEl = document.getElementById("signup-msg");

    msgEl.classList.remove("hidden");

    if (code !== SECRET_ADMIN_CODE) {
      msgEl.style.display = "block";
      msgEl.style.color = "#b91c1c";
      msgEl.style.backgroundColor = "#fee2e2";
      msgEl.innerHTML =
        "<i class='fa-solid fa-triangle-exclamation'></i> Invalid Secret Access Code!";
      return;
    }

    try {
      msgEl.style.display = "block";
      msgEl.style.color = "#0369a1";
      msgEl.style.backgroundColor = "#e0f2fe";
      msgEl.innerText = "Creating account... Please wait.";

      const userCredential = await window.createUserWithEmailAndPassword(
        window.auth,
        email,
        pass,
      );
      await window.sendEmailVerification(userCredential.user);

      const users = DB.get("mphs_users");
      if (!users.find((u) => u.email === email)) {
        users.push({ username: username, email: email, role: "admin" });
        DB.set("mphs_users", users);
      }

      msgEl.style.color = "#16a34a";
      msgEl.style.backgroundColor = "#dcfce7";
      msgEl.innerHTML =
        "<b>✅ Account Created!</b><br>A verification link has been sent. Please verify it in your email inbox before logging in.";
      signupForm.reset();
    } catch (error) {
      msgEl.style.display = "block";
      msgEl.style.color = "#b91c1c";
      msgEl.style.backgroundColor = "#fee2e2";
      msgEl.innerText = "Error: " + error.message;
    }
  });
}

// --- LOGIN LOGIC ---
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const pass = document.getElementById("login-password").value.trim();
    const errorEl = document.getElementById("login-error");

    try {
      errorEl.classList.add("hidden");

      const userCredential = await window.signInWithEmailAndPassword(
        window.auth,
        email,
        pass,
      );

      if (!userCredential.user.emailVerified) {
        errorEl.classList.remove("hidden");
        errorEl.innerHTML =
          "⚠️ <b>Email not verified!</b> Please check your inbox and verify your email first.";
        await window.signOut(window.auth);
        return;
      }

      const users = DB.get("mphs_users");
      const foundUser = users.find(
        (u) => u.email === email || u.username === email,
      );

      const roleToSet = foundUser ? foundUser.role : "admin";
      const nameToSet = foundUser ? foundUser.username : "Principal";

      localStorage.setItem("mphs_role", roleToSet);
      localStorage.setItem("mphs_user_name", nameToSet);
      localStorage.setItem("mphs_active_tab", "dashboard");
      location.reload();
    } catch (error) {
      errorEl.classList.remove("hidden");
      errorEl.innerHTML =
        "<i class='fa-solid fa-circle-exclamation'></i> Invalid Email or Password.";
    }
  });
}

function logout() {
  window
    .signOut(window.auth)
    .then(() => {
      localStorage.removeItem("mphs_role");
      localStorage.removeItem("mphs_user_name");
      location.reload();
    })
    .catch((error) => console.error("Logout Error:", error));
}

// ==========================================
// 3. UI INITIALIZATION & NAVIGATION
// ==========================================

const menuToggle = document.getElementById("menu-toggle");
const sidebar = document.getElementById("sidebar");
const closeBtn = document.getElementById("close-sidebar-btn");

if (menuToggle)
  menuToggle.addEventListener("click", () => sidebar.classList.add("active"));
if (closeBtn)
  closeBtn.addEventListener("click", () => sidebar.classList.remove("active"));

window.onload = () => {
  if (localStorage.getItem("mphs_role")) {
    document.getElementById("login-screen").classList.add("hidden");
    if (localStorage.getItem("mphs_role") === "teacher") {
      document.getElementById("admin-links").classList.add("hidden");
    }
    switchTab(localStorage.getItem("mphs_active_tab") || "dashboard");
  }
};

function switchTab(tabId) {
  const role = localStorage.getItem("mphs_role");

  if (
    role === "teacher" &&
    ["student-mgmt", "reports", "user-mgmt"].includes(tabId)
  ) {
    return alert("Access Denied. You do not have permission.");
  }

  localStorage.setItem("mphs_active_tab", tabId);

  document
    .querySelectorAll(".tab-content")
    .forEach((t) => t.classList.add("hidden"));
  const target = document.getElementById("tab-" + tabId);
  if (target) target.classList.remove("hidden");

  document
    .querySelectorAll(".nav-link")
    .forEach((l) => l.classList.remove("active"));
  const navMap = {
    dashboard: "nav-dash",
    "student-mgmt": "nav-std",
    "fee-collection": "nav-fee",
    reports: "nav-rep",
    "user-mgmt": "nav-users",
    results: "nav-res",
    certificates: "nav-cert",
  };
  if (document.getElementById(navMap[tabId])) {
    document.getElementById(navMap[tabId]).classList.add("active");
  }

  if (tabId === "dashboard") {
    updateDashboardStats();
    updateAlertStats();
  }
  if (tabId === "student-mgmt") backToClasses();
  if (tabId === "fee-collection") loadFeeClasses();
  if (tabId === "reports") renderReports();
  if (tabId === "user-mgmt") renderUserList();
  if (tabId === "certificates") {
    loadCertClasses();
    renderCertHistory();
  }
}

// ==========================================
// 4. DASHBOARD STATS & ALERTS
// ==========================================

function updateDashboardStats() {
  const students = DB.get("mphs_students");
  const staff = DB.get("mphs_users");
  const txs = DB.get("mphs_tx");

  let paidCount = 0;
  let totalIncome = 0;

  students.forEach((std) => {
    const hasPaid = txs.some(
      (tx) =>
        tx.studentId == std.id ||
        (tx.items && tx.items.some((i) => i.id == std.id)),
    );
    if (hasPaid) paidCount++;
  });

  txs.forEach((tx) => {
    let val = (tx.total || tx.amount || "0").toString().replace(/[^0-9]/g, "");
    totalIncome += parseInt(val) || 0;
  });

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };
  setText("dash-total-students", students.length);
  setText("dash-total-staff", staff.length);
  setText("dash-income", totalIncome.toLocaleString() + " PKR");

  const recentBody = document.getElementById("recent-tx-body");
  if (recentBody) {
    const recentTxs = [...txs]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    if (recentTxs.length === 0) {
      recentBody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:#999;">No recent transactions.</td></tr>`;
    } else {
      recentBody.innerHTML = recentTxs
        .map((t) => {
          let paymentFor = "Fee";
          if (t.items && t.items.length > 0) {
            const months = [
              ...new Set(t.items.map((i) => i.month.split("-")[0])),
            ];
            paymentFor = months.join(", ");
          } else {
            paymentFor = (t.month || "").split("-")[0] || "General";
          }

          return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding:12px; font-weight:600; color:#1e293b;">${t.studentName}</td>
          <td style="padding:12px; color:#64748b;">${t.className}</td>
          <td style="padding:12px; color:#0f172a; font-weight:500;">
            <span style="background:#e0f2fe; color:#0369a1; padding:2px 8px; border-radius:4px; font-size:0.85rem;">${paymentFor}</span>
          </td>
          <td style="padding:12px; font-weight:700; color:#16a34a;">${t.total}</td>
          <td style="padding:12px; font-size:0.9rem;">
            <span style="background:#f1f5f9; padding:2px 8px; border-radius:4px;">${t.receivedBy || "Admin"}</span>
          </td>
        </tr>`;
        })
        .join("");
    }
  }
  updateAlertStats();
}

function openIncomeModal() {
  const txs = DB.get("mphs_tx");
  const incomeMap = {};

  txs.forEach((tx) => {
    let amount =
      parseInt((tx.total || "0").toString().replace(/[^0-9]/g, "")) || 0;
    const date = new Date(tx.date);
    const monthYear = date.toLocaleString("default", {
      month: "long",
      year: "numeric",
    });
    if (!incomeMap[monthYear]) incomeMap[monthYear] = 0;
    incomeMap[monthYear] += amount;
  });

  const sortedIncome = Object.entries(incomeMap).sort(
    (a, b) => new Date("1 " + b[0]) - new Date("1 " + a[0]),
  );

  const tbody = document.getElementById("income-list-body");
  if (sortedIncome.length === 0) {
    tbody.innerHTML =
      "<tr><td colspan='2' style='text-align:center; padding:15px;'>No Income Yet</td></tr>";
  } else {
    tbody.innerHTML = sortedIncome
      .map(
        ([month, total]) => `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:12px; font-weight:600; color:#334155;">${month}</td>
        <td style="padding:12px; text-align:right; font-weight:700; color:#16a34a;">${total.toLocaleString()} PKR</td>
      </tr>
    `,
      )
      .join("");
  }
  document.getElementById("income-modal").classList.remove("hidden");
}

function updateAlertStats() {
  const students = DB.get("mphs_students");
  const currentMonth = `${new Date().toLocaleString("default", { month: "long" })}-${new Date().getFullYear()}`;
  let paidThisMonth = 0;

  students.forEach((std) => {
    if (std.paidMonths && std.paidMonths.includes(currentMonth))
      paidThisMonth++;
  });

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };

  setText("stat-paid-count", paidThisMonth);
  setText("stat-unpaid-count", students.length - paidThisMonth);
}

// ==========================================
// 5. STUDENT MANAGEMENT
// ==========================================

function renderClassCards() {
  const container = document.getElementById("class-cards-container");
  if (!container) return;
  const classes = DB.get("mphs_classes");
  const students = DB.get("mphs_students");

  container.innerHTML = classes
    .map((c) => {
      const count = students.filter((s) => s.className === c.name).length;
      return `<div class="class-card" onclick="viewClassDetails('${c.name}')">
        <h3>${c.name}</h3><div class="card-count">${count}</div><small>Students</small>
      </div>`;
    })
    .join("");
}

function viewClassDetails(className) {
  document.getElementById("class-cards-container").classList.add("hidden");
  document.getElementById("class-detail-view").classList.remove("hidden");
  document.getElementById("class-title").innerText =
    "Class Details: " + className;

  const monthSel = document.getElementById("filter-month");
  if (monthSel && monthSel.options.length === 0) {
    [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ].forEach((m) => {
      monthSel.innerHTML += `<option value="${m}">${m}</option>`;
    });
    monthSel.selectedIndex = new Date().getMonth();
  }
  applyClassFilters();
}

function backToClasses() {
  document.getElementById("class-detail-view").classList.add("hidden");
  document.getElementById("class-cards-container").classList.remove("hidden");
  renderClassCards();
}

function applyClassFilters() {
  const month = document.getElementById("filter-month").value;
  const year = document.getElementById("filter-year").value;
  const searchKey = `${month}-${year}`;
  const status = document.getElementById("filter-status").value;
  const currentClass = document
    .getElementById("class-title")
    .innerText.replace("Class Details: ", "");

  let list = DB.get("mphs_students").filter(
    (s) => s.className === currentClass,
  );
  list.sort((a, b) => a.roll - b.roll);

  document.getElementById("student-list-body").innerHTML = list
    .map((s) => {
      const isPaid = s.paidMonths ? s.paidMonths.includes(searchKey) : false;
      if (status === "Paid" && !isPaid) return "";
      if (status === "Unpaid" && isPaid) return "";

      return `<tr onclick="openStudentProfile('${s.id}')" style="cursor:pointer;">
        <td><b>${s.roll}</b></td>
        <td><div style="font-weight:600;">${s.name}</div><small style="color:#666;">${s.caste}</small></td>
        <td>${s.fatherName}</td>
        <td>${s.contact || "-"}</td>
        <td>${isPaid ? '<span class="badge-paid">PAID</span>' : '<span class="badge-unpaid">UNPAID</span>'}</td>
        <td>
            <button class="btn-sm" onclick="event.stopPropagation(); editStudent('${s.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-sm" onclick="event.stopPropagation(); deleteStudent('${s.id}')" style="color:red;"><i class="fa-solid fa-trash"></i></button>
        </td>
    </tr>`;
    })
    .join("");
}

function searchStudentTable() {
  const filter = document.getElementById("search-student").value.toUpperCase();
  const rows = document
    .getElementById("student-list-body")
    .getElementsByTagName("tr");
  for (let row of rows) {
    row.style.display = row.innerText.toUpperCase().includes(filter)
      ? ""
      : "none";
  }
}

function openStudentModal() {
  document.getElementById("new-class-select").innerHTML = DB.get("mphs_classes")
    .map((c) => `<option>${c.name}</option>`)
    .join("");
  document.getElementById("edit-student-id").value = "";
  ["new-name", "new-father", "new-caste", "new-contact", "new-address"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
  document.getElementById("student-modal").classList.remove("hidden");
}

function closeStudentModal() {
  document.getElementById("student-modal").classList.add("hidden");
}

async function handleNewStudent() {
  const name = document.getElementById("new-name").value.trim();
  const father = document.getElementById("new-father").value.trim();
  const caste = document.getElementById("new-caste").value.trim();
  const contact = document.getElementById("new-contact").value.trim();
  const cls = document.getElementById("new-class-select").value;
  const address = document.getElementById("new-address").value.trim();
  const editId = document.getElementById("edit-student-id").value;
  let photoBase64 = "";

  if (!name || !father || !caste)
    return showToast("Required fields missing!", "error");

  const list = DB.get("mphs_students");

  if (editId) {
    const idx = list.findIndex((s) => s.id === editId);
    if (idx !== -1) {
      list[idx] = {
        ...list[idx],
        name: toTitleCase(name),
        fatherName: toTitleCase(father),
        caste: toTitleCase(caste),
        contact,
        address,
        className: cls,
      };
      DB.set("mphs_students", list);
      showToast("Updated!", "success");
    }
  } else {
    const roll = list.filter((s) => s.className === cls).length + 1;
    list.push({
      id: Date.now().toString(),
      roll,
      name: toTitleCase(name),
      fatherName: toTitleCase(father),
      caste: toTitleCase(caste),
      className: cls,
      contact,
      address,
      paidMonths: [],
      profilePic: photoBase64,
    });
    DB.set("mphs_students", list);
    showToast("Admitted!", "success");
  }

  closeStudentModal();
  applyClassFilters();
  renderClassCards();
  updateDashboardStats();
}

function editStudent(id) {
  const s = DB.get("mphs_students").find((s) => s.id === id);
  if (!s) return;
  document.getElementById("edit-student-id").value = s.id;
  document.getElementById("new-name").value = s.name;
  document.getElementById("new-father").value = s.fatherName;
  document.getElementById("new-caste").value = s.caste;
  document.getElementById("new-contact").value = s.contact;
  document.getElementById("new-address").value = s.address;
  openStudentModal();
}

function deleteStudent(id) {
  if (confirm("Delete Permanently?")) {
    DB.set(
      "mphs_students",
      DB.get("mphs_students").filter((s) => s.id !== id),
    );
    applyClassFilters();
    renderClassCards();
    updateDashboardStats();
    showToast("Deleted", "success");
  }
}

function clearError(id) {
  const errObj = document.getElementById(`err-${id}`);
  if (errObj) errObj.style.display = "none";
}

// ==========================================
// 6. FEE COLLECTION & BASKET SYSTEM
// ==========================================

let feeBasket = [];
let currentFeeStudent = null;

function loadFeeClasses() {
  document.getElementById("fee-class-select").innerHTML =
    '<option value="">All Classes</option>' +
    DB.get("mphs_classes")
      .map((c) => `<option>${c.name}</option>`)
      .join("");
}

function filterFeeStudents() {
  const cls = document.getElementById("fee-class-select").value;
  const stds = DB.get("mphs_students")
    .filter((s) => s.className === cls)
    .sort((a, b) => a.roll - b.roll);

  document.getElementById("fee-std-select").innerHTML =
    '<option value="">-- Select --</option>' +
    stds
      .map(
        (s) => `<option value="${s.roll}">Roll ${s.roll} - ${s.name}</option>`,
      )
      .join("");
}

function updateDefaultFee() {
  const clsName = document.getElementById("fee-class-select").value;
  const clsObj = DB.get("mphs_classes").find((c) => c.name === clsName);

  if (clsObj) document.getElementById("manual-fee-input").value = clsObj.fee;

  const roll = document.getElementById("fee-std-select").value;
  if (roll && clsName) {
    currentFeeStudent = DB.get("mphs_students").find(
      (s) => s.roll == roll && s.className === clsName,
    );
  }
}

function quickPay() {
  const roll = document.getElementById("fee-std-select").value;
  const amount = document.getElementById("manual-fee-input").value;
  const cls = document.getElementById("fee-class-select").value;
  const month =
    document.getElementById("fee-month").value +
    "-" +
    document.getElementById("fee-year").value;

  if (!roll || !amount || !cls) return showToast("Select details!", "error");

  const std = DB.get("mphs_students").find(
    (s) => s.roll == roll && s.className === cls,
  );
  if (!std) return showToast("Student not found", "error");
  if (std.paidMonths && std.paidMonths.includes(month))
    return showToast("Already Paid!", "error");
  if (feeBasket.some((b) => b.id === std.id && b.month === month))
    return showToast("In Basket", "warning");

  feeBasket = [
    {
      id: std.id,
      name: std.name,
      father: std.fatherName,
      fee: parseInt(amount),
      className: std.className,
      month,
    },
  ];
  currentFeeStudent = std;
  processPayment();
}

function addToBasket() {
  const roll = document.getElementById("fee-std-select").value;
  const amount = document.getElementById("manual-fee-input").value;
  const cls = document.getElementById("fee-class-select").value;
  const month =
    document.getElementById("fee-month").value +
    "-" +
    document.getElementById("fee-year").value;

  const std = DB.get("mphs_students").find(
    (s) => s.roll == roll && s.className === cls,
  );

  if (!std) return showToast("Student not found", "error");
  if (std.paidMonths && std.paidMonths.includes(month))
    return showToast("Already Paid!", "error");
  if (feeBasket.some((b) => b.id === std.id && b.month === month))
    return showToast("In Basket", "warning");

  feeBasket.push({
    id: std.id,
    name: std.name,
    father: std.fatherName,
    fee: parseInt(amount),
    className: std.className,
    month,
  });

  updateBasketUI();
  showToast("Added", "success");
}

function updateBasketUI() {
  document.getElementById("basket-items-list").innerHTML = feeBasket
    .map(
      (b) =>
        `<div class="basket-item"><span>${b.name}<br><small>${b.month}</small></span><strong>${b.fee}</strong></div>`,
    )
    .join("");

  document.getElementById("basket-total").innerText = feeBasket.reduce(
    (s, i) => s + i.fee,
    0,
  );
}

function processPayment() {
  if (!feeBasket.length) return showToast("Basket Empty", "error");

  const total = feeBasket.reduce((s, i) => s + i.fee, 0);
  const newTx = {
    id: "TX-" + Date.now(),
    date: new Date().toISOString(),
    studentId: currentFeeStudent ? currentFeeStudent.id : feeBasket[0].id,
    studentName: feeBasket[0].name,
    className: feeBasket[0].className,
    receivedBy: CURRENT_USER.username,
    items: [...feeBasket],
    total: total,
  };

  const txs = DB.get("mphs_tx");
  txs.push(newTx);
  DB.set("mphs_tx", txs);

  const students = DB.get("mphs_students");
  feeBasket.forEach((item) => {
    const idx = students.findIndex((s) => s.id === item.id);
    if (idx !== -1) {
      if (!students[idx].paidMonths) students[idx].paidMonths = [];
      students[idx].paidMonths.push(item.month);
    }
  });
  DB.set("mphs_students", students);

  printReceipt(newTx.id);
  feeBasket = [];
  updateBasketUI();
  updateDashboardStats();
  showToast("Payment Successful!", "success");
}

// ==========================================
// 7. STAFF MANAGEMENT
// ==========================================

function renderUserList() {
  const users = DB.get("mphs_users") || [];
  const currentUser = localStorage.getItem("mphs_user_name");
  const tbody = document.getElementById("user-list-body");

  if (!tbody) return;
  if (users.length === 0) {
    tbody.innerHTML =
      "<tr><td colspan='4' style='text-align:center; padding:15px;'>No Staff Found</td></tr>";
    return;
  }

  tbody.innerHTML = users
    .map((u) => {
      const isYou = u.username === currentUser;
      return `<tr>
        <td style="font-weight:600;">${u.username} ${isYou ? "(You)" : ""}</td>
        <td>${u.email || "Manual"}</td>
        <td><span class="${u.role === "admin" ? "badge-paid" : "badge-unpaid"}" style="text-transform:uppercase;">${u.role}</span></td>
        <td>
            ${
              isYou
                ? '<small style="color:gray;">Current</small>'
                : `<button class="btn-sm" onclick="deleteUser('${u.username}')" style="color:red;"><i class="fa-solid fa-trash"></i></button>`
            }
        </td>
    </tr>`;
    })
    .join("");
}

async function handleAddUser() {
  const uName = document.getElementById("new-u-name").value.trim();
  const uEmail = document.getElementById("new-u-email").value.trim();
  const uRole = document.getElementById("new-u-role").value;

  if (!uName || !uEmail) return showToast("Please fill all fields", "error");

  try {
    showToast("Processing invitation...", "info");

    // 1. Database entry check/add
    const users = DB.get("mphs_users") || [];
    if (!users.find((x) => x.email === uEmail)) {
      users.push({ username: uName, email: uEmail, role: uRole });
      DB.set("mphs_users", users);
    }

    // 2. Firebase Account Handling
    try {
      // Naya account banane ki koshish
      await window.createUserWithEmailAndPassword(
        window.auth,
        uEmail,
        "ResetMe123!",
      );
    } catch (authError) {
      // Agar pehle se account hai, toh crash mat hona
      console.warn(
        "User already exists in Firebase Auth, proceeding to reset link.",
      );
    }

    // 3. Reset Link Bhejein (Hamesha kaam karega bhale account pehle se ho)
    await window.sendPasswordResetEmail(window.auth, uEmail);

    showToast("Invitation/Reset Link Sent!", "success");
    renderUserList();
    closeUserModal();
  } catch (error) {
    console.error("Staff Add Error:", error);
    showToast("System Error: " + error.message, "error");
  }
}

function deleteUser(username) {
  if (confirm("Delete User?")) {
    DB.set(
      "mphs_users",
      DB.get("mphs_users").filter((u) => u.username !== username),
    );
    renderUserList();
    showToast("Deleted", "success");
  }
}

function openUserModal() {
  document.getElementById("user-modal").classList.remove("hidden");
}
function closeUserModal() {
  document.getElementById("user-modal").classList.add("hidden");
}

// ==========================================
// 8. REPORTS & PRINTING
// ==========================================

function renderReports() {
  const txs = DB.get("mphs_tx");
  const search = document.getElementById("report-search").value.toLowerCase();

  const filtered = txs
    .filter(
      (t) =>
        t.id.toLowerCase().includes(search) ||
        t.studentName.toLowerCase().includes(search),
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  document.getElementById("reports-list-body").innerHTML = filtered.length
    ? filtered
        .map(
          (t) => `
    <tr>
        <td><span style="font-family:monospace;">${t.id}</span></td>
        <td>${t.date.split("T")[0]}</td>
        <td style="font-weight:600;">${t.studentName} ${t.items.length > 1 ? `<small>(+${t.items.length - 1})</small>` : ""}</td>
        <td>${t.className}</td>
        <td>${[...new Set(t.items.map((i) => i.month.split("-")[0]))].join(", ")}</td>
        <td style="font-weight:700; color:green;">${t.total}</td>
        <td><button class="btn-sm" onclick="printReceipt('${t.id}')"><i class="fa-solid fa-eye"></i> View</button></td>
    </tr>
  `,
        )
        .join("")
    : '<tr><td colspan="7" style="text-align:center; padding:20px;">No records found.</td></tr>';
}

function printReceipt(txId) {
  const tx = DB.get("mphs_tx").find(
    (t) => (t.id || "").toString() == txId.toString(),
  );
  if (!tx) return alert("Receipt Data Not Found");

  document.getElementById("r-id").innerText = "#" + (tx.id || "000");
  document.getElementById("r-date").innerText = new Date(
    tx.date,
  ).toLocaleDateString();
  document.getElementById("r-name").innerText = tx.studentName;
  document.getElementById("r-class").innerText = tx.className;
  document.getElementById("r-by").innerText = tx.receivedBy || "Admin";
  document.getElementById("r-total").innerText = tx.total;

  const tbody = document.getElementById("r-body");
  tbody.innerHTML = "";

  if (tx.items) {
    tx.items.forEach((i) => {
      tbody.innerHTML += `<tr><td>${i.month} ${i.name !== tx.studentName ? `(${i.name})` : ""}</td><td style="text-align:right;">${i.fee}</td></tr>`;
    });
  }
  document.getElementById("receipt-modal").style.display = "flex";
}

function closeReceiptModal() {
  document.getElementById("receipt-modal").style.display = "none";
}

// ==========================================
// 9. CERTIFICATES & SLC
// ==========================================

function loadCertClasses() {
  document.getElementById("cert-class-select").innerHTML =
    '<option value="">-- Class --</option>' +
    DB.get("mphs_classes")
      .map((c) => `<option>${c.name}</option>`)
      .join("");
}

function renderCertStudentList() {
  const cls = document.getElementById("cert-class-select").value;
  const stds = DB.get("mphs_students").filter((s) => s.className === cls);
  const select = document.getElementById("cert-student-select");

  select.disabled = false;
  select.innerHTML = stds.length
    ? stds
        .map(
          (s) => `<option value="${s.id}">${s.name} (Roll: ${s.roll})</option>`,
        )
        .join("")
    : "<option>No Students</option>";
}

function openCertForm() {
  const stdId = document.getElementById("cert-student-select").value;
  if (!stdId) return showToast("Select Student", "error");

  const std = DB.get("mphs_students").find((s) => s.id === stdId);
  const ws = document.getElementById("tab-certificates");

  ws.innerHTML = `
    <div class="module-header"><button onclick="location.reload()" class="btn-secondary">Back</button><h2>Generate SLC</h2></div>
    <div class="form-card" style="max-width:600px; margin:0 auto;">
        <div style="background:#f8fafc; padding:15px;"><strong>Name:</strong> ${std.name} | <strong>Class:</strong> ${std.className}</div>
        <div class="form-grid" style="grid-template-columns:1fr; margin-top:15px;">
            <input type="date" id="slc-dob"><input type="date" id="slc-adm-date">
            <select id="slc-reason"><option>Passed Out</option><option>Transfer</option></select>
            <select id="slc-conduct"><option>Excellent</option><option>Good</option></select>
            <button class="btn-primary" onclick="printSLC('${std.id}')">Generate</button>
        </div>
    </div>
    <div class="module-header" style="margin-top:30px;"><h3>History</h3><button onclick="renderCertHistory()" class="btn-sm">Refresh</button></div>
    <div class="table-container"><table class="data-table"><thead><tr><th>Date</th><th>Name</th><th>Type</th><th>Action</th></tr></thead><tbody id="cert-history-body"></tbody></table></div>`;

  renderCertHistory();
}

function printSLC(stdId) {
  const dob = document.getElementById("slc-dob").value;
  const adm = document.getElementById("slc-adm-date").value;
  if (!dob || !adm) return showToast("Dates required!", "error");

  const std = DB.get("mphs_students").find((s) => s.id === stdId);
  const cert = {
    id: "SLC-" + Date.now(),
    issueDate: new Date().toLocaleDateString("en-GB"),
    stdId: std.id,
    name: std.name,
    father: std.fatherName,
    className: std.className,
    roll: std.roll,
    dob,
    admDate: adm,
    reason: document.getElementById("slc-reason").value,
    conduct: document.getElementById("slc-conduct").value,
  };

  const certs = DB.get("mphs_certificates");
  certs.push(cert);
  DB.set("mphs_certificates", certs);

  showCertModal(cert);
  renderCertHistory();
}

function renderCertHistory() {
  const certs = DB.get("mphs_certificates").reverse();
  const tbody = document.getElementById("cert-history-body");
  if (!tbody) return;

  tbody.innerHTML = certs.length
    ? certs
        .map(
          (c) => `
    <tr><td>${c.issueDate}</td><td>${c.name}</td><td><span class="badge-paid">SLC</span></td>
    <td><button class="btn-sm" onclick='showCertModal(${JSON.stringify(c)})'><i class="fa-solid fa-print"></i></button></td></tr>`,
        )
        .join("")
    : "<tr><td colspan='4' style='text-align:center;'>No History</td></tr>";
}

function showCertModal(data) {
  const html = `
    <div style="border:5px double #000; padding:40px; height:900px; font-family:'Times New Roman';">
        <h1 style="text-align:center;">THE MEHRAN PUBLIC SCHOOL</h1>
        <h3 style="text-align:center; border-bottom:1px solid #000;">School Leaving Certificate</h3>
        <p style="margin-top:50px; line-height:2;">Certified that <b>${data.name}</b> s/o <b>${data.father}</b> of Class <b>${data.className}</b> leaves due to <b>${data.reason}</b>.</p>
    </div>`;
  document.getElementById("printable-slc").innerHTML = html;
  document.getElementById("slc-modal").classList.remove("hidden");
}

// ==========================================
// 10. EXAM & RESULTS SYSTEM
// ==========================================

function openSubjectModal() {
  openResultSection(
    "Define Subjects",
    "sub-class-select",
    "renderSubjectList",
    "addSubject",
  );
}
function openMarksEntry() {
  openResultSection("Enter Marks", "marks-class-select", "", "loadMarksSheet");
}
function openResultView() {
  openResultSection("Generate Result", "res-class-select", "", "findResults");
}

function openResultSection(title, selectId, changeFn, btnFn) {
  const classes = DB.get("mphs_classes");
  const ws = document.getElementById("result-workspace");

  ws.innerHTML = `
    <div class="form-card" style="max-width:800px; margin:0 auto;">
        <h3>${title}</h3>
        <div style="display: grid; grid-template-columns: 1fr 2fr auto; align-items: end; gap: 15px;">
            <div>
                <label style="font-weight:600; font-size:0.9rem;">Select Class</label>
                <select id="${selectId}" ${changeFn ? `onchange="${changeFn}()"` : ""} style="width:100%; padding:10px; border:1px solid #ccc; border-radius:5px;">
                    ${classes.map((c) => `<option>${c.name}</option>`).join("")}
                </select>
            </div>
            ${
              title.includes("Define")
                ? `
            <div><label>Subject</label><input id="new-sub-name" style="width:100%; padding:10px; border:1px solid #ccc; border-radius:5px;"></div>
            <div style="display:flex; gap:10px;"><input id="new-sub-total" value="100" type="number" style="width:70px; padding:10px; border:1px solid #ccc; border-radius:5px;"><button class="btn-primary" onclick="${btnFn}()">Add</button></div>`
                : ""
            }
            ${
              title.includes("Enter")
                ? `
            <div><label>Exam Name</label><input id="exam-name" placeholder="Annual 2026" style="width:100%; padding:10px; border:1px solid #ccc; border-radius:5px;"></div>
            <button class="btn-primary" onclick="${btnFn}()">Load Sheet</button>`
                : ""
            }
            ${
              title.includes("Generate")
                ? `
            <div><label>Exam Name</label><input id="res-exam-name" placeholder="Annual 2026" style="width:100%; padding:10px; border:1px solid #ccc; border-radius:5px;"></div>
            <button class="btn-primary" onclick="${btnFn}()">Show List</button>`
                : ""
            }
        </div>
        <div id="dynamic-result-area" style="margin-top:20px;"></div>
    </div>`;

  if (title.includes("Define"))
    document.getElementById("dynamic-result-area").id = "subject-list";
  if (title.includes("Enter"))
    document.getElementById("dynamic-result-area").id = "marks-sheet-container";
  if (title.includes("Generate"))
    document.getElementById("dynamic-result-area").id = "result-list-container";

  if (changeFn) window[changeFn]();
}

function renderSubjectList() {
  const cls = document.getElementById("sub-class-select").value;
  const list = (DB.get("mphs_subjects") || {})[cls] || [];
  document.getElementById("subject-list").innerHTML = list
    .map(
      (s, i) => `
    <li style="padding:10px; border-bottom:1px solid #eee; display:flex; justify-content:space-between;">
        ${s.name} (${s.total}) <button onclick="deleteSubject('${cls}',${i})" style="color:red; border:none; background:none;">&times;</button>
    </li>`,
    )
    .join("");
}

function addSubject() {
  const cls = document.getElementById("sub-class-select").value;
  const name = document.getElementById("new-sub-name").value;
  const total = document.getElementById("new-sub-total").value;

  if (!name) return;
  const subs = DB.get("mphs_subjects");
  if (!subs[cls]) subs[cls] = [];

  subs[cls].push({ name, total: parseInt(total) });
  DB.set("mphs_subjects", subs);
  renderSubjectList();
}

function deleteSubject(c, i) {
  const subs = DB.get("mphs_subjects");
  subs[c].splice(i, 1);
  DB.set("mphs_subjects", subs);
  renderSubjectList();
}

function loadMarksSheet() {
  const cls = document.getElementById("marks-class-select").value;
  const exam = document.getElementById("exam-name").value;
  const stds = DB.get("mphs_students").filter((s) => s.className === cls);
  const subs = (DB.get("mphs_subjects") || {})[cls] || [];
  const marksDB = DB.get("mphs_marks");

  if (!stds.length)
    return (document.getElementById("marks-sheet-container").innerHTML =
      "No Students Found");

  let html = `<table class="data-table"><thead><tr><th>Name</th>${subs.map((s) => `<th>${s.name}</th>`).join("")}</tr></thead><tbody>`;
  html += stds
    .map((s) => {
      const record = marksDB.find(
        (r) => r.studentId === s.id && r.exam === exam,
      ) || { marks: {} };
      const inputs = subs
        .map(
          (sub) => `
        <td><input class="mark-input" data-std="${s.id}" data-sub="${sub.name}" value="${record.marks[sub.name] || ""}" style="width:60px; text-align:center;"></td>`,
        )
        .join("");
      return `<tr><td>${s.name}</td>${inputs}</tr>`;
    })
    .join("");

  html += `</tbody></table><button class="btn-success" style="margin-top:15px; width:100%;" onclick="saveAllMarks()">Save All</button>`;
  document.getElementById("marks-sheet-container").innerHTML = html;
}

function saveAllMarks() {
  const exam = document.getElementById("exam-name").value;
  const cls = document.getElementById("marks-class-select").value;
  let db = DB.get("mphs_marks");

  document.querySelectorAll(".mark-input").forEach((inp) => {
    const sid = inp.dataset.std,
      sub = inp.dataset.sub,
      val = inp.value;
    if (val !== "") {
      let r = db.find((x) => x.studentId === sid && x.exam === exam);
      if (!r) {
        r = { studentId: sid, exam, class: cls, marks: {} };
        db.push(r);
      }
      r.marks[sub] = parseInt(val);
    }
  });

  DB.set("mphs_marks", db);
  showToast("Results Saved!", "success");
}

function findResults() {
  const cls = document.getElementById("res-class-select").value;
  const exam = document.getElementById("res-exam-name").value;
  const stds = DB.get("mphs_students").filter((s) => s.className === cls);

  document.getElementById("result-list-container").innerHTML = stds
    .map(
      (s) => `
    <div style="padding:10px; border-bottom:1px solid #eee; display:flex; justify-content:space-between;">
        <span>${s.name}</span><button class="btn-sm" onclick="viewMarksheet('${s.id}', '${exam}')">Print</button>
    </div>`,
    )
    .join("");
}

function viewMarksheet(stdId, exam) {
  const std = DB.get("mphs_students").find((s) => s.id === stdId);
  const record = DB.get("mphs_marks").find(
    (r) => r.studentId === stdId && r.exam === exam,
  ) || { marks: {} };
  const subs = (DB.get("mphs_subjects") || {})[std.className] || [];

  let rows = "",
    total = 0,
    obt = 0;
  subs.forEach((s) => {
    const m = record.marks[s.name] || 0;
    total += s.total;
    obt += m;
    rows += `<tr><td>${s.name}</td><td>${s.total}</td><td>${m}</td><td>${m >= s.total * 0.33 ? "Pass" : "Fail"}</td></tr>`;
  });

  if (!document.getElementById("marksheet-modal")) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `
        <div id="marksheet-modal" class="modal-overlay hidden" style="align-items:flex-start; overflow-y:auto; padding:20px 0;">
            <div class="receipt-card" style="width:100%; max-width:800px; padding:20px; margin:0 auto; background:white;">
                <div id="printable-marksheet"></div>
                <div class="modal-actions no-print">
                    <button onclick="document.getElementById('marksheet-modal').classList.add('hidden')" class="btn-secondary">Close</button>
                    <button onclick="window.print()" class="btn-primary">Print</button>
                </div>
            </div>
        </div>`,
    );
  }

  const html = `
    <div style="border:5px double #000; padding:20px; font-family:sans-serif;">
        <h1 style="text-align:center;">THE MEHRAN PUBLIC SCHOOL</h1>
        <h3 style="text-align:center; border-bottom:1px solid #000;">${exam} Result</h3>
        <p>Name: <b>${std.name}</b> | Father: <b>${std.fatherName}</b> | Class: <b>${std.className}</b></p>
        <table style="width:100%; border-collapse:collapse; text-align:center;" border="1">
            <thead><tr><th>Subject</th><th>Max</th><th>Obt</th><th>Status</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr><th>Total</th><th>${total}</th><th>${obt}</th><th>${total > 0 ? ((obt / total) * 100).toFixed(1) : 0}%</th></tr></tfoot>
        </table>
    </div>`;

  document.getElementById("printable-marksheet").innerHTML = html;
  document.getElementById("marksheet-modal").classList.remove("hidden");
}

// ==========================================
// 11. INDIVIDUAL STUDENT PROFILE
// ==========================================

function openStudentProfile(studentId) {
  const profileSection = document.getElementById("student-profile-view");
  if (!profileSection) return;

  document.querySelectorAll(".tab-content").forEach((el) => {
    el.style.display = "none";
    el.classList.add("hidden");
  });

  profileSection.classList.remove("hidden");
  profileSection.style.display = "block";

  const students = DB.get("mphs_students");
  const txs = DB.get("mphs_tx");
  const student = students.find((s) => s.id == studentId);

  if (!student) return alert("Student not found");

  const imgEl = document.getElementById("profile-pic");
  if (imgEl)
    imgEl.src =
      student.profilePic ||
      "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";

  const txt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };
  txt("profile-name", student.name);
  txt("profile-roll", student.roll);
  txt("profile-class", student.className);
  txt("profile-father", student.fatherName);
  txt("profile-phone", student.contact);
  txt("profile-address", student.address);
  txt("profile-date", student.admissionDate || "N/A");

  const feeBody = document.getElementById("profile-fee-rows");
  const tableHead = document.querySelector("#tab-fees-table thead tr");

  if (tableHead)
    tableHead.innerHTML = `<th>Date</th><th>Details</th><th>Receiver</th><th>Amount</th><th>View</th>`;

  if (feeBody) {
    feeBody.innerHTML = "";
    const myFees = txs.filter(
      (t) =>
        t.studentId == studentId ||
        (t.items && t.items.some((i) => i.id == studentId)),
    );
    myFees.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (myFees.length === 0) {
      feeBody.innerHTML =
        "<tr><td colspan='5' style='text-align:center;'>No History</td></tr>";
    } else {
      myFees.forEach((tx) => {
        const date = new Date(tx.date).toLocaleDateString("en-GB");
        let details = "";

        if (tx.items) {
          tx.items.forEach(
            (i) =>
              (details += `<div style="font-size:12px;">${i.month} ${i.name !== student.name ? "(Sibling)" : ""}</div>`),
          );
        }

        feeBody.innerHTML += `
        <tr>
            <td>${date}<br><small>#${(tx.id || "").slice(-4)}</small></td>
            <td>${details}</td>
            <td>${tx.receivedBy || "Admin"}</td>
            <td style="color:green; font-weight:bold;">${tx.total}</td>
            <td><button class="btn-sm" onclick="printReceipt('${tx.id}')">View</button></td>
        </tr>`;
      });
    }
  }
}

function closeStudentProfile() {
  document.getElementById("student-profile-view").style.display = "none";
  switchTab("student-mgmt");
}

function switchProfileTab(tabId) {
  if (window.event) {
    document
      .querySelectorAll(".tab-btn")
      .forEach((btn) => btn.classList.remove("active"));
    window.event.target.classList.add("active");
  }

  document
    .querySelectorAll(".profile-tab-content")
    .forEach((c) => (c.style.display = "none"));
  document.getElementById(tabId).style.display = "block";
}

// ==========================================
// 12. GENERAL UTILITIES (TOAST & BACKUP)
// ==========================================

function showToast(msg, type) {
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${msg}</span>`;
  document.getElementById("toast-box").appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

function backupData() {
  const data = {};
  [
    "students",
    "tx",
    "users",
    "subjects",
    "marks",
    "certificates",
    "classes",
  ].forEach((k) => (data[k] = DB.get("mphs_" + k)));

  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = `MPHS_Backup.json`;
  a.click();
}

function restoreData(input) {
  if (!input.files.length) return;
  const r = new FileReader();
  r.onload = (e) => {
    const d = JSON.parse(e.target.result);
    Object.keys(d).forEach((k) => DB.set("mphs_" + k, d[k]));
    alert("Data Restored Successfully! Reloading...");
    location.reload();
  };
  r.readAsText(input.files[0]);
}
