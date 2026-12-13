const $ = s => document.querySelector(s);

// ================= FIREBASE (same project as the KapNiva app) =================

const firebaseConfig = {
  apiKey: "AIzaSyBiLnZo4hPgcwAwahMvrWaNHy-9viMK41U",
  authDomain: "fast-fashion-hub.firebaseapp.com",
  projectId: "fast-fashion-hub",
  storageBucket: "fast-fashion-hub.firebasestorage.app",
  messagingSenderId: "289678717978",
  appId: "1:289678717978:web:c4693343f9aaa39d0a8da3"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();

// Supabase Edge Function that gives 10 minute links for private seller photos
const SIGNED_URL_FUNCTION =
  "https://yzojmjdfbpnxpdpweoqc.supabase.co/functions/v1/admin-signed-urls";

let adminUser = null;
let liveSellers = [];
const sellerRows = { sellers: [], verification: [], shopchanges: [], fraud: [], recovery: [] };
let shopChangeRequests = [];
let recoveryRequests = [];
let auditLogs = [];
let accountStatuses = [];
let lastReauthAt = 0;
const liveLoading = {};

// Supabase Edge Function for suspend / ban / revoke / emergency lock
const ACCOUNT_CONTROL_FUNCTION =
  "https://yzojmjdfbpnxpdpweoqc.supabase.co/functions/v1/admin-account-control";

// Supabase Edge Function: seller reject hone par Rs 49 fee refund
const REG_REFUND_FUNCTION =
  "https://yzojmjdfbpnxpdpweoqc.supabase.co/functions/v1/registration-refund";

const pages = {
  dashboard: ["OVERVIEW", "Dashboard", "Welcome to your KapNiva control centre."],
  orders: ["OPERATIONS", "Orders", "Review order records and delivery status."],
  users: ["ACCOUNTS", "Customers", "Manage customer account records."],
  sellers: ["ACCOUNTS", "Sellers", "Live seller accounts from Firestore."],
  products: ["CATALOGUE", "Products", "Manage the product catalogue."],
  verification: ["SECURITY", "Seller Verification", "Review and approve seller verification requests (live data)."],
  shopchanges: ["SECURITY", "Shop Change Requests", "Approve or reject changes to important shop details (live data)."],
  recovery: ["SECURITY", "Number Recovery", "Sellers who lost or changed their login number (live data)."],
  cancellations: ["OPERATIONS", "Cancellations", "Review cancellation requests."],
  refunds: ["FINANCE", "Payments & Refunds", "Review payment and refund records."],
  help: ["SUPPORT", "Help Centre", "Review support requests."],
  fraud: ["SECURITY", "Fraud & Suspensions", "Review suspicious activity and appeals."],
  audit: ["SECURITY", "Security Audit Logs", "Review security event records."],
  settings: ["CONFIGURATION", "Settings", "Admin interface and security checklist."]
};

const data = {
  shopchanges: [],
  recovery: [],
  orders: [
    ["KN-1001","Rahul Sharma","Fresh Mart","₹1,250","Online","Preparing"],
    ["KN-1002","Priya Verma","Daily Needs","₹780","COD","Pending"],
    ["KN-1003","Amit Patel","KapNiva Store","₹2,100","Online","Shipped"],
    ["KN-1004","Neha Singh","Fresh Mart","₹450","COD","Delivered"],
    ["KN-1005","Arjun Gupta","Daily Needs","₹990","Online","Cancelled"]
  ],
  users: [
    ["CU-001","Rahul Sharma","rahul@example.test","XXXXXX1024","Active"],
    ["CU-002","Priya Verma","priya@example.test","XXXXXX2048","Active"],
    ["CU-003","Amit Patel","amit@example.test","XXXXXX3096","Suspended"]
  ],
  sellers: [
    ["SE-001","Fresh Mart","Demo Owner 1","XXXXXX1001","Verified"],
    ["SE-002","Daily Needs","Demo Owner 2","XXXXXX1002","Pending"],
    ["SE-003","KapNiva Store","Demo Owner 3","XXXXXX1003","Verified"]
  ],
  products: [
    ["PR-001","Fresh Apples","Fresh Mart","₹180","45","Active"],
    ["PR-002","Rice 5kg","Daily Needs","₹420","20","Active"],
    ["PR-003","Cooking Oil","KapNiva Store","₹160","0","Unavailable"]
  ],
  verification: [
    ["VR-001","Daily Needs","Demo Owner 2","Submitted","Pending"],
    ["VR-002","Neighbourhood Shop","Demo Owner 4","Incomplete","Pending"]
  ],
  cancellations: [
    ["CN-001","KN-1005","Arjun Gupta","Customer request","Pending"]
  ],
  refunds: [
    ["RF-001","KN-1005","₹990","Online","Pending Review"],
    ["RF-002","KN-1004","₹450","COD","Not Applicable"]
  ],
  help: [
    ["HC-001","Shop address change","Fresh Mart","Address change request","Pending"],
    ["HC-002","Account recovery","Customer CU-003","Recovery review","Pending"]
  ],
  fraud: [
    ["FR-001","CU-003","Account review","Demo investigation","Under Review"]
  ],
  audit: [
    ["AL-001","Demo System","Prototype loaded","Local UI","Current session"],
    ["AL-002","Demo System","Sample data displayed","Demo records","Current session"]
  ]
};

const tables = {
  orders: {
    title:"Recent Orders",
    subtitle:"Order snapshots, payment methods and status.",
    headers:["Order ID","Customer","Seller","Amount","Payment","Status","Action"],
    keys:[0,1,2,3,4,5],
    action:"Details"
  },
  users: {
    title:"Customers",
    subtitle:"Customer account records.",
    headers:["Customer ID","Name","Email","Phone","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  sellers: {
    title:"Sellers",
    subtitle:"Live shop accounts from Firestore.",
    headers:["Seller ID","Shop","Owner","Phone","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  products: {
    title:"Products",
    subtitle:"Product catalogue and stock.",
    headers:["Product ID","Product","Seller","Price","Stock","Status"],
    keys:[0,1,2,3,4,5]
  },
  verification: {
    title:"Seller Verification",
    subtitle:"Check the shop photo and document, then approve or reject.",
    headers:["Request ID","Shop","Owner","Documents","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  shopchanges: {
    title:"Shop Change Requests",
    subtitle:"Sellers cannot change these details themselves. Review and decide.",
    headers:["Request","Shop","What changes","Requested","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  recovery: {
    title:"Number Recovery",
    subtitle:"Check identity (video call) before changing a seller's login number.",
    headers:["Request","Shop","New number (OTP verified)","Old number (claimed)","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  cancellations: {
    title:"Cancellations",
    subtitle:"Cancellation requests and reasons.",
    headers:["Request ID","Order","Requester","Reason","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  refunds: {
    title:"Payments & Refunds",
    subtitle:"Review payment and refund records.",
    headers:["Refund ID","Order","Amount","Method","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  help: {
    title:"Help Centre",
    subtitle:"Protected shop changes and support requests.",
    headers:["Ticket ID","Request Type","Account","Details","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  fraud: {
    title:"Fraud & Suspensions",
    subtitle:"Accounts that were suspended or banned. Find an account by phone number above.",
    headers:["Account","Phone","Case Type","Reason","Status","Action"],
    keys:[0,1,2,3,4],
    action:"Review"
  },
  audit: {
    title:"Security Audit Logs",
    subtitle:"Live records of important actions. Logs cannot be edited or deleted from the app.",
    headers:["Log ID","Actor","Action","Target","Time"],
    keys:[0,1,2,3,4]
  }
};

let currentPage = "dashboard";
let toastTimer;

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[char]);
}

function badge(value) {
  const text = String(value).toLowerCase();

  let colour = "";

  if (/verified|active|delivered|approved|completed|shipped|accepted|refunded/.test(text)) {
    colour = "green";
  } else if (/pending|preparing|review|submitted/.test(text)) {
    colour = "orange";
  } else if (/cancelled|suspended|rejected|unavailable|failed|blocked/.test(text)) {
    colour = "red";
  } else if (/paid|online/.test(text)) {
    colour = "blue";
  }

  return `<span class="status ${colour}">${safe(value)}</span>`;
}

function notify(message) {
  const element = $("#toast");

  if (!element) {
    alert(message);
    return;
  }

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

function renderStats() {
  const pendingCount = liveSellers.filter(
    seller => seller.verificationStatus === "pending"
  ).length;

  const items = [
    ["Total Orders","1,284","▤",false],
    ["Customers","856","♙",false],
    ["Registered Sellers",String(liveSellers.length),"♧",true],
    ["Pending Verification",String(pendingCount),"✓",true]
  ];

  return `
    <div class="stats-grid">
      ${items.map(item => `
        <article class="stat-card">
          <div class="stat-top">
            <span class="stat-label">${item[0]}</span>
            <span class="stat-icon">${item[2]}</span>
          </div>

          <div class="stat-value">${item[1]}</div>

          <div class="stat-note">${item[3] ? "Live data" : "Illustrative demo figure"}</div>
        </article>
      `).join("")}
    </div>
  `;
}

function renderChart() {
  const values = [35,54,43,72,50,84,63,95,60,76,48,88];

  const months = [
    "Jan","Feb","Mar","Apr","May","Jun",
    "Jul","Aug","Sep","Oct","Nov","Dec"
  ];

  return `
    <div class="chart">
      ${values.map((value,index) => `
        <div class="chart-column">
          <div
            class="chart-bar ${index === 7 ? "highlight" : ""}"
            style="height:${value}%"
          ></div>

          <span>${months[index]}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function renderActivity() {
  const activities = [
    ["✓","Seller verification","Review submitted shop details.","Admin review required"],
    ["↩","Cancellation requests","Check reasons and order conditions.","Manual review"],
    ["₹","Refund review","Verify gateway confirmation.","Backend integration pending"],
    ["⚑","Security monitoring","Review suspicious activity and appeals.","Audit integration pending"]
  ];

  return `
    <div class="activity-list">
      ${activities.map(item => `
        <div class="activity">
          <div class="activity-icon">${item[0]}</div>

          <div>
            <strong>${item[1]}</strong>
            <p>${item[2]}</p>
            <time>${item[3]}</time>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderDashboard() {
  const recentOrders = data.orders.slice(0,4).map(order => `
    <tr>
      <td>${safe(order[0])}</td>
      <td>${safe(order[1])}</td>
      <td>${safe(order[2])}</td>
      <td>${safe(order[3])}</td>
      <td>${safe(order[4])}</td>
      <td>${badge(order[5])}</td>
      <td>
        <button class="action-link" data-go="orders">View</button>
      </td>
    </tr>
  `).join("");

  return `
    ${renderStats()}

    <div class="dashboard-grid">

      <section class="panel">
        <div class="panel-heading">
          <div>
            <h3>Order Activity</h3>
            <p>Illustrative monthly activity, not live analytics.</p>
          </div>
        </div>

        ${renderChart()}
      </section>

      <section class="panel">
        <div class="panel-heading">
          <div>
            <h3>Security & Operations</h3>
            <p>Important control areas.</p>
          </div>
        </div>

        ${renderActivity()}
      </section>

    </div>

    <section class="panel">
      <div class="panel-heading">
        <div>
          <h3>Recent Orders</h3>
          <p>Illustrative records for the interface preview.</p>
        </div>

        <button class="text-button" data-go="orders">
          View all orders →
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Seller</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>${recentOrders}</tbody>
        </table>
      </div>
    </section>

    <div class="warning-banner">
      Sellers and Seller Verification show live data.
      Orders, customers, products and other sections are still demo data.
    </div>
  `;
}

function renderTable(page) {
  const config = tables[page];
  const records = data[page] || [];

  const rows = records.map((record,index) => {
    const cells = config.keys.map(key => {
      const isStatus =
        (page === "orders" && key === 5) ||
        (["users","sellers"].includes(page) && key === 4) ||
        (
          ["verification","cancellations","refunds","help","fraud"].includes(page)
          && key === 4
        );

      return `
        <td>
          ${isStatus ? badge(record[key]) : safe(record[key])}
        </td>
      `;
    });

    if (config.action) {
      cells.push(`
        <td>
          <button
            class="action-link"
            data-review="${page}"
            data-index="${index}"
          >${config.action}</button>
        </td>
      `);
    }

    return `<tr>${cells.join("")}</tr>`;
  }).join("");

  return `
    <section class="panel">

      <div class="panel-heading">
        <div>
          <h3>${config.title}</h3>
          <p>${config.subtitle}</p>
        </div>
      </div>

      <div class="table-toolbar">

        <div class="toolbar-left">

          <input
            class="search-input"
            id="tableSearch"
            placeholder="Search records..."
            aria-label="Search records"
          >

          ${page !== "audit" ? `
            <select class="filter-select" id="statusFilter">
              <option value="">All statuses</option>
              <option>Pending</option>
              <option>Active</option>
              <option>Approved</option>
              <option>Suspended</option>
              <option>Cancelled</option>
              <option>Delivered</option>
              <option>Preparing</option>
              <option>Shipped</option>
              <option>Rejected</option>
            </select>
          ` : ""}

        </div>

        <div class="toolbar-right">
          <button class="button secondary" id="exportButton">
            Export CSV
          </button>
        </div>

      </div>

      <div class="table-wrap">

        <table>
          <thead>
            <tr>
              ${config.headers.map(header => `<th>${header}</th>`).join("")}
            </tr>
          </thead>

          <tbody id="tableBody">${rows}</tbody>
        </table>

        ${records.length ? "" : `
          <div class="empty-state">No records found.</div>
        `}

      </div>
    </section>
  `;
}

function renderSettings() {
  const settings = [
    ["Local preview mode","This interface is a prototype.",true],
    ["Show demo data","Display illustrative records.",true],
    ["Security notifications","Requires a connected backend.",false],
    ["Additional verification","Production MFA is not configured.",false]
  ];

  const checklist = [
    "Admin authentication and multi-factor verification.",
    "Backend admin-role authorisation.",
    "Firestore security rules and ownership checks.",
    "Protected order, price and payment workflows.",
    "Seller verification and shop approval.",
    "Delivery OTP and attempt limits.",
    "Protected security audit logs.",
    "Account suspension, recovery and appeals."
  ];

  return `
    <section class="panel">

      <div class="panel-heading">
        <div>
          <h3>Admin Preferences</h3>
          <p>Local interface preferences.</p>
        </div>
      </div>

      <div class="info-banner">
        These switches only affect this interface.
        They do not enforce production security.
      </div>

      <div class="settings-list">
        ${settings.map((item,index) => `
          <div class="settings-row">
            <div>
              <strong>${item[0]}</strong>
              <p>${item[1]}</p>
            </div>

            <button
              class="toggle ${item[2] ? "on" : ""}"
              data-toggle="${index}"
              aria-pressed="${item[2]}"
            ></button>
          </div>
        `).join("")}
      </div>

    </section>

    <section class="panel">

      <div class="panel-heading">
        <div>
          <h3>Production Security Checklist</h3>
          <p>Implementation required before launch.</p>
        </div>
      </div>

      ${checklist.map(item => `
        <div class="activity">
          <div class="activity-icon">✓</div>
          <div>
            <strong>${item}</strong>
            <p>Implementation pending.</p>
          </div>
        </div>
      `).join("")}

    </section>
  `;
}

function renderHelp() {
  const items = [
    ["Admin login","Firebase email/password login is active.","Active"],
    ["Database","Sellers and Seller Verification use live Firestore data.","Active"],
    ["Security enforcement","Trusted backend implementation is required.","Pending"],
    ["Payment and OTP services","No external services are connected.","Not Connected"]
  ];

  return `
    <section class="panel">

      <div class="panel-heading">
        <div>
          <h3>Project Status</h3>
          <p>Current prototype configuration.</p>
        </div>
      </div>

      <div class="info-banner">
        Admin login and Sellers / Seller Verification are connected
        to your Firebase project. Other sections are still demo.
      </div>

      <div class="settings-list">
        ${items.map(item => `
          <div class="settings-row">
            <div>
              <strong>${item[0]}</strong>
              <p>${item[1]}</p>
            </div>

            ${badge(item[2])}
          </div>
        `).join("")}
      </div>

    </section>
  `;
}

function renderPage(page, skipLive = false) {
  if (!pages[page]) {
    page = "dashboard";
  }

  currentPage = page;

  const info = pages[page];

  if ($("#eyebrow")) {
    $("#eyebrow").textContent = info[0];
  }

  if ($("#pageTitle")) {
    $("#pageTitle").textContent = info[1];
  }

  if ($("#pageDescription")) {
    $("#pageDescription").textContent = info[2];
  }

  if ($("#breadcrumb")) {
    $("#breadcrumb").textContent = info[1];
  }

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const content = $("#pageContent");

  if (!content) {
    console.error("Missing #pageContent in index.html");
    return;
  }

  if (page === "dashboard") {
    content.innerHTML = renderDashboard();
  } else if (tables[page]) {
    content.innerHTML = renderTable(page);
  } else if (page === "settings") {
    content.innerHTML = renderSettings();
  } else {
    content.innerHTML = renderHelp();
  }

  if (page === "fraud") {
    content.innerHTML = renderLookupPanel() + content.innerHTML;
  }

  if (page === "sellers") {
    content.innerHTML = renderMigratePanel() + content.innerHTML;
  }

  if (!skipLive && (page === "audit" || page === "fraud")) {
    refreshLivePage(page);
  }

  $("#sidebar")?.classList.remove("open");
}

function filterTable() {
  const query = ($("#tableSearch")?.value || "").toLowerCase();
  const status = ($("#statusFilter")?.value || "").toLowerCase();

  document.querySelectorAll("#tableBody tr").forEach(row => {
    const matchesSearch = row.textContent.toLowerCase().includes(query);
    const matchesStatus = !status ||
      row.textContent.toLowerCase().includes(status);

    row.style.display = matchesSearch && matchesStatus ? "" : "none";
  });
}

function exportCSV() {
  const config = tables[currentPage];

  if (!config) {
    return;
  }

  const rows = [config.headers];

  (data[currentPage] || []).forEach(record => {
    const row = config.keys.map(key => record[key]);

    if (config.action) {
      row.push("Review in admin panel");
    }

    rows.push(row);
  });

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value).replace(/"/g, '""')}"`
    ).join(",")
  ).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `kapniva-${currentPage}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  notify(sellerRows[currentPage] ? "CSV exported." : "Demo CSV exported. It contains sample data only.");
}


// ================= LIVE SELLER DATA =================

function sellerStatus(seller) {
  return String(seller.verificationStatus || "approved").toLowerCase();
}

function feeLabel(seller) {
  if (seller.feeStatus === "paid") {
    return "Paid ✅ " + (seller.feePaymentId || "");
  }

  if (seller.feeStatus === "refunded") {
    return "Refunded";
  }

  if (!seller.verificationStatus) {
    return "Purana seller (fee nahi lagti)";
  }

  return "NOT PAID ❌";
}

function statusLabel(seller) {
  const status = sellerStatus(seller);
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function millis(timestamp) {
  return timestamp && timestamp.toMillis ? timestamp.toMillis() : 0;
}

function formatTime(timestamp) {
  return timestamp && timestamp.toDate
    ? timestamp.toDate().toLocaleString("en-IN")
    : "-";
}

function shortId(id) {
  return String(id).slice(0, 8).toUpperCase();
}

async function loadSellers() {
  const snapshot = await db.collection("sellers").get();

  liveSellers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  // Private details (phone, email, GST, verification files) are stored separately
  const privateMap = {};

  try {
    const privateSnapshot = await db.collection("sellerPrivate").get();

    privateSnapshot.docs.forEach(doc => {
      privateMap[doc.id] = doc.data();
    });
  } catch (error) {
    console.error("Private data load failed", error);
  }

  // Rs 49 registration fee status (backend likhta hai)
  const feeMap = {};

  try {
    const feeSnapshot = await db.collection("sellerFees").get();

    feeSnapshot.docs.forEach(doc => {
      feeMap[doc.id] = doc.data();
    });
  } catch (error) {
    console.error("Fee data load failed", error);
  }

  liveSellers = liveSellers.map(seller => ({
    ...seller,
    ...(privateMap[seller.id] || {}),
    feeStatus: (feeMap[seller.id] || {}).status || null,
    feePaymentId: (feeMap[seller.id] || {}).paymentId || null
  }));

  const requestSnapshot = await db.collection("shopChangeRequests").get();

  shopChangeRequests = requestSnapshot.docs.map(
    doc => ({ id: doc.id, ...doc.data() })
  );

  try {
    const recoverySnapshot = await db.collection("recoveryRequests").get();

    recoveryRequests = recoverySnapshot.docs.map(
      doc => ({ id: doc.id, ...doc.data() })
    );
  } catch (error) {
    console.error("Recovery requests load failed", error);
  }

  buildLiveTables();
}

function buildLiveTables() {
  const newestFirst = [...liveSellers].sort(
    (a, b) => millis(b.createdAt) - millis(a.createdAt)
  );

  sellerRows.sellers = newestFirst;

  data.sellers = newestFirst.map(seller => [
    shortId(seller.id),
    seller.shopName || "-",
    seller.ownerName || "-",
    seller.phone || "-",
    statusLabel(seller)
  ]);

  // Verification list: only sellers who went through the new verification flow.
  // Pending first, then the rest (newest first).
  const verification = newestFirst
    .filter(seller => seller.verificationStatus)
    .sort((a, b) => {
      const aPending = sellerStatus(a) === "pending" ? 0 : 1;
      const bPending = sellerStatus(b) === "pending" ? 0 : 1;
      return aPending - bPending;
    });

  sellerRows.verification = verification;

  data.verification = verification.map(seller => [
    shortId(seller.id),
    seller.shopName || "-",
    seller.ownerName || "-",
    (seller.shopFrontPhotoPath ? "Photo ✓" : "Photo ✗") + " · " +
    (seller.verificationDocPath ? "Document ✓" : "Document ✗"),
    statusLabel(seller)
  ]);

  buildShopChangeRows();
  buildRecoveryRows();
}

// ================= ADMIN SECURITY (re-login, audit, account control) =================

function askAdminPassword() {
  return new Promise(resolve => {
    const box = document.createElement("div");

    box.style.cssText =
      "position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;background:rgba(23,20,18,.6);padding:20px;";

    box.innerHTML = `
      <form style="width:100%;max-width:360px;background:#fff;border-radius:16px;padding:22px;display:flex;flex-direction:column;gap:12px;">
        <h3 style="margin:0;">Password dobara daalein</h3>
        <p style="margin:0;font-size:13px;color:var(--muted);">Ye ek important admin action hai.</p>
        <input type="password" id="reauthPassword" placeholder="Admin password"
          style="padding:12px;border:1px solid var(--border);border-radius:9px;" required>
        <p id="reauthError" style="margin:0;min-height:16px;font-size:13px;color:var(--red);"></p>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="button secondary" id="reauthCancel">Cancel</button>
          <button type="submit" class="button">Confirm</button>
        </div>
      </form>
    `;

    document.body.appendChild(box);

    const close = result => {
      box.remove();
      resolve(result);
    };

    box.querySelector("#reauthCancel").onclick = () => close(false);

    box.querySelector("form").onsubmit = async event => {
      event.preventDefault();

      try {
        const credential = firebase.auth.EmailAuthProvider.credential(
          adminUser.email,
          box.querySelector("#reauthPassword").value
        );

        await adminUser.reauthenticateWithCredential(credential);

        lastReauthAt = Date.now();
        close(true);
      } catch (error) {
        box.querySelector("#reauthError").textContent = "Password galat hai.";
      }
    };

    box.querySelector("#reauthPassword").focus();
  });
}

async function ensureRecentAuth() {
  if (Date.now() - lastReauthAt < 5 * 60 * 1000) {
    return true;
  }

  return askAdminPassword();
}

async function writeAudit(action, extra) {
  try {
    await db.collection("auditLogs").add({
      action,
      actorUid: adminUser.uid,
      actorEmail: adminUser.email || null,
      ...extra,
      at: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error("Audit log failed", error);
  }
}

async function callAccountControl(body) {
  const idToken = await auth.currentUser.getIdToken();

  const response = await fetch(ACCOUNT_CONTROL_FUNCTION, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, ...body })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Request failed");
  }

  return result;
}

async function refreshLivePage(page) {
  if (liveLoading[page]) {
    return;
  }

  liveLoading[page] = true;

  try {
    if (page === "audit") {
      const snapshot = await db.collection("auditLogs")
        .orderBy("at", "desc")
        .limit(100)
        .get();

      auditLogs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      data.audit = auditLogs.map(log => [
        shortId(log.id),
        log.actorEmail || shortId(log.actorUid || "system"),
        log.action || "-",
        [
          log.orderId ? "Order " + shortId(log.orderId) : "",
          log.targetUid ? "Account " + shortId(log.targetUid) : "",
          log.reason || ""
        ].filter(Boolean).join(" · ") || "-",
        formatTime(log.at)
      ]);
    }

    if (page === "fraud") {
      const snapshot = await db.collection("accountStatus").get();

      accountStatuses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => millis(b.at) - millis(a.at));

      sellerRows.fraud = accountStatuses;

      data.fraud = accountStatuses.map(item => [
        shortId(item.id),
        item.phone || "-",
        "Fraud review",
        item.reason || "-",
        String(item.status || "active").replace(/^./, c => c.toUpperCase())
      ]);
    }

    if (currentPage === page) {
      renderPage(page, true);
    }
  } catch (error) {
    console.error(error);
    notify("Data load fail hua: " + error.message);
  } finally {
    liveLoading[page] = false;
  }
}

function renderLookupPanel() {
  return `
    <section class="panel" style="margin-bottom:18px;">
      <div class="panel-heading">
        <div>
          <h3>Find an account</h3>
          <p>Phone number daalke account dhundo, phir suspend, ban ya sessions revoke karo.</p>
        </div>
      </div>

      <form id="lookupForm" style="display:flex;gap:10px;flex-wrap:wrap;padding:0 18px 18px;">
        <input id="lookupPhone" class="search-input" placeholder="10 digit number ya +91..." required>
        <button class="button" type="submit">Find account</button>
        <button class="button danger" type="button" id="lockAdminButton">Emergency lock</button>
      </form>
    </section>
  `;
}

function openAccountModal(info) {
  const status = String(info.status || "active");
  const isBlocked = status === "suspended" || status === "banned" || info.disabled === true;

  const rows = [
    ["Account ID", info.uid || info.id],
    ["Phone", info.phone || "-"],
    ["Shop", info.shopName || "-"],
    ["Status", isBlocked ? status : "active"],
    ["Reason", info.reason || "-"],
    ["Last action", info.at ? formatTime(info.at) : "-"]
  ];

  const uid = info.uid || info.id;

  $("#modalCard").innerHTML = `
    <h3>Account control</h3>

    <div class="detail-list">
      ${rows.map(row => `
        <div class="detail-row">
          <span>${safe(row[0])}</span>
          <strong>${safe(row[1])}</strong>
        </div>
      `).join("")}
    </div>

    <p class="modal-hint">Suspend karte hi us account ka login band ho jata hai aur purane sessions khatam. Order history delete nahi hoti.</p>

    <div class="modal-actions" style="flex-wrap:wrap;">
      <button class="button secondary" data-modal-close>Close</button>
      <button class="button secondary" data-acct-action="revoke" data-uid="${safe(uid)}" data-phone="${safe(info.phone || "")}">Revoke sessions</button>
      ${isBlocked
        ? `<button class="button" data-acct-action="unsuspend" data-uid="${safe(uid)}" data-phone="${safe(info.phone || "")}">Restore account</button>`
        : `<button class="button danger" data-acct-action="suspend" data-uid="${safe(uid)}" data-phone="${safe(info.phone || "")}">Suspend</button>`}
      ${status !== "banned"
        ? `<button class="button danger" data-acct-action="ban" data-uid="${safe(uid)}" data-phone="${safe(info.phone || "")}">Ban permanently</button>`
        : ""}
    </div>
  `;

  $("#modal").classList.add("show");
}

async function runAccountAction(action, uid, phone) {
  if (!adminUser) {
    return notify("Pehle admin login karein.");
  }

  let reason = "";

  if (action === "suspend" || action === "ban") {
    reason = (prompt("Reason likho (evidence ka short note):") || "").trim();

    if (reason.length < 3) {
      return notify("Reason likhna zaroori hai.");
    }
  } else if (!confirm("Pakka karna hai?")) {
    return;
  }

  if (!(await ensureRecentAuth())) {
    return;
  }

  try {
    await callAccountControl({ action, targetUid: uid, phone, reason });

    closeModal();
    notify("Done.");

    liveLoading.fraud = false;
    refreshLivePage("fraud");
  } catch (error) {
    console.error(error);
    notify("Fail hua: " + error.message);
  }
}

// ================= ONE-TIME MOVE OF PRIVATE SELLER DATA =================

function renderMigratePanel() {
  return `
    <section class="panel" style="margin-bottom:18px;">
      <div class="panel-heading">
        <div>
          <h3>Purane sellers ka data theek karo (ek baar)</h3>
          <p>Purane sellers ka phone, email, GST aur verification files private record mein le jata hai, aur bina status wale sellers ko pakka \"approved\" likhta hai. Dobara chalane se koi nuksan nahi.</p>
        </div>
        <button class="button" id="migrateButton">Fix old sellers</button>
      </div>
    </section>
  `;
}

async function migrateSellerPrivateData() {
  const keys = [
    "phone",
    "email",
    "gstNumber",
    "shopFrontPhotoPath",
    "verificationDocPath",
    "verificationSubmittedAt"
  ];

  const snapshot = await db.collection("sellers").get();

  let moved = 0;
  let ops = 0;
  let batch = db.batch();

  for (const doc of snapshot.docs) {
    const current = doc.data();
    const found = keys.filter(key => key in current);
    const needsStatus = !("verificationStatus" in current);

    if (found.length === 0 && !needsStatus) {
      continue;
    }

    const privateValues = {};
    const changes = {};

    found.forEach(key => {
      privateValues[key] = current[key] === undefined ? null : current[key];
      changes[key] = firebase.firestore.FieldValue.delete();
    });

    // Old sellers without a status are written as approved explicitly
    if (needsStatus) {
      changes.verificationStatus = "approved";
      changes.verifiedAt = firebase.firestore.FieldValue.serverTimestamp();
      changes.verifiedBy = adminUser.uid;
    }

    if (found.length > 0) {
      batch.set(db.collection("sellerPrivate").doc(doc.id), privateValues, { merge: true });
    }

    batch.update(doc.ref, changes);

    moved += 1;
    ops += 2;

    if (ops >= 400) {
      await batch.commit();
      batch = db.batch();
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  return moved;
}

// ================= NUMBER RECOVERY + DUPLICATE SHOPS =================

function normalizeName(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function lastTenDigits(text) {
  return String(text || "").replace(/\D/g, "").slice(-10);
}

function findSimilarSellers(shopName, gstNumber, oldPhone, ignoreId) {
  const name = normalizeName(shopName);
  const gst = String(gstNumber || "").trim().toUpperCase();
  const phone = lastTenDigits(oldPhone);

  return liveSellers.filter(seller => {
    if (seller.id === ignoreId) {
      return false;
    }

    const sameGst = gst && String(seller.gstNumber || "").trim().toUpperCase() === gst;
    const sameName = name && normalizeName(seller.shopName) === name;
    const samePhone = phone.length === 10 && lastTenDigits(seller.phone) === phone;

    return sameGst || sameName || samePhone;
  });
}

function duplicateWarning(seller) {
  const gst = String(seller.gstNumber || "").trim().toUpperCase();
  const name = normalizeName(seller.shopName);

  const similar = liveSellers.filter(other => {
    if (other.id === seller.id) {
      return false;
    }

    const sameGst = gst && String(other.gstNumber || "").trim().toUpperCase() === gst;

    const sameNameAndPlace =
      name &&
      normalizeName(other.shopName) === name &&
      (String(other.pincode || "").trim() === String(seller.pincode || "").trim() ||
        normalizeName(other.city) === normalizeName(seller.city));

    return sameGst || sameNameAndPlace;
  });

  if (similar.length === 0) {
    return "";
  }

  return `
    <div class="info-banner" style="border-color:var(--red);">
      <b>Possible duplicate shop:</b>
      ${similar.map(other => safe(other.shopName || shortId(other.id))).join(", ")}
      (same GST ya same naam aur area). Approve karne se pehle check karein.
    </div>`;
}

function buildRecoveryRows() {
  const list = [...recoveryRequests].sort((a, b) => {
    const aPending = a.status === "pending" ? 0 : 1;
    const bPending = b.status === "pending" ? 0 : 1;

    if (aPending !== bPending) {
      return aPending - bPending;
    }

    return millis(b.createdAt) - millis(a.createdAt);
  });

  sellerRows.recovery = list;

  data.recovery = list.map(request => {
    const status = String(request.status || "pending");

    return [
      shortId(request.id),
      request.shopName || "-",
      request.newPhone || "-",
      request.oldPhone || "-",
      status.charAt(0).toUpperCase() + status.slice(1)
    ];
  });
}

function openRecoveryReview(request) {
  const status = String(request.status || "pending");

  const matches = findSimilarSellers(
    request.shopName,
    request.gstNumber,
    request.oldPhone,
    request.id
  );

  const rows = [
    ["Request ID", request.id],
    ["New number (OTP verified)", request.newPhone || "-"],
    ["Old number (claimed)", request.oldPhone || "-"],
    ["Shop name", request.shopName || "-"],
    ["GST number", request.gstNumber || "-"],
    ["Note", request.note || "-"],
    ["Requested", formatTime(request.createdAt)],
    ["Status", status]
  ];

  if (request.rejectionReason) {
    rows.push(["Reject reason", request.rejectionReason]);
  }

  const matchHtml = matches.length === 0
    ? `<p class="modal-hint">Koi milta hua seller nahi mila. Request reject karna behtar hai.</p>`
    : matches.map(seller => `
        <div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:10px;">
          <div><b>${safe(seller.shopName || "-")}</b> &middot; ${safe(seller.ownerName || "-")}</div>
          <div style="font-size:12px;color:var(--muted);margin:4px 0 10px;">
            Login number: ${safe(seller.phone || "-")} &middot; GST: ${safe(seller.gstNumber || "-")}
            &middot; ${safe(seller.city || "-")} ${safe(seller.pincode || "")}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="button secondary" data-seller-view="${safe(seller.id)}">Photos aur details</button>
            ${status === "pending"
              ? `<button class="button danger" data-recovery-apply="${safe(request.id)}" data-seller="${safe(seller.id)}">Is account ka login number badlo</button>`
              : ""}
          </div>
        </div>
      `).join("");

  $("#modalCard").innerHTML = `
    <h3>Number recovery request</h3>

    <div class="detail-list">
      ${rows.map(row => `
        <div class="detail-row"><span>${safe(row[0])}</span><strong>${safe(row[1])}</strong></div>
      `).join("")}
    </div>

    <h4 style="margin:16px 0 4px;">Milte hue sellers</h4>
    ${matchHtml}

    <p class="modal-hint">
      Pehle naye number par <b>video call</b> karo: seller dukaan ke andar se board dikhaye,
      wahi document haath mein dikhaye, aur wo baatein bataye jo sirf malik jaanta hai.
      Tabhi number badlo.
    </p>

    <div class="modal-actions">
      <button class="button secondary" data-modal-close>Close</button>
      ${status === "pending"
        ? `<button class="button danger" data-recovery-reject="${safe(request.id)}">Reject request</button>`
        : ""}
    </div>
  `;

  $("#modal").classList.add("show");
}

async function applyRecovery(requestId, sellerId) {
  const request = recoveryRequests.find(item => item.id === requestId);

  if (!request || request.status !== "pending") {
    return notify("Ye request ab pending nahi hai.");
  }

  const reason = (prompt("Verification ka short note likho (video call mein kya check kiya):") || "").trim();

  if (reason.length < 5) {
    return notify("Note likhna zaroori hai.");
  }

  if (!confirm("Is seller ka login number " + request.newPhone + " karna hai? Purane number se login band ho jayega.")) {
    return;
  }

  if (!(await ensureRecentAuth())) {
    return;
  }

  try {
    await callAccountControl({
      action: "change_number",
      targetUid: sellerId,
      phone: request.newPhone,
      requestId,
      reason
    });

    closeModal();
    await loadSellers();
    renderPage(currentPage);

    notify("Login number badal gaya.");
  } catch (error) {
    console.error(error);
    notify("Fail hua: " + error.message);
  }
}

async function rejectRecovery(requestId) {
  const reason = (prompt("Reject karne ka reason likho:") || "").trim();

  if (!reason) {
    return notify("Reject reason likhna zaroori hai.");
  }

  if (!(await ensureRecentAuth())) {
    return;
  }

  try {
    await db.collection("recoveryRequests").doc(requestId).update({
      status: "rejected",
      reviewedBy: adminUser.uid,
      reviewedAt: firebase.firestore.FieldValue.serverTimestamp(),
      rejectionReason: reason
    });

    await writeAudit("recovery_rejected", { targetUid: requestId, reason });

    closeModal();
    await loadSellers();
    renderPage(currentPage);

    notify("Request reject ho gayi.");
  } catch (error) {
    console.error(error);
    notify("Fail hua: " + error.message);
  }
}

// ================= SHOP CHANGE REQUESTS =================

const CHANGE_LABELS = {
  shopName: "Shop name",
  ownerName: "Owner name",
  phone: "Mobile number",
  category: "Category",
  gstNumber: "GST number",
  address: "Address",
  city: "City",
  pincode: "Pincode",
  logoUrl: "Shop image"
};

function buildShopChangeRows() {
  const list = [...shopChangeRequests].sort((a, b) => {
    const aPending = a.status === "pending" ? 0 : 1;
    const bPending = b.status === "pending" ? 0 : 1;

    if (aPending !== bPending) {
      return aPending - bPending;
    }

    return millis(b.createdAt) - millis(a.createdAt);
  });

  sellerRows.shopchanges = list;

  data.shopchanges = list.map(request => {
    const seller = liveSellers.find(item => item.id === request.sellerId) || {};

    const what = Object.keys(request.changes || {})
      .map(key => CHANGE_LABELS[key] || key)
      .join(", ");

    const status = String(request.status || "pending");

    return [
      shortId(request.id),
      seller.shopName || shortId(request.sellerId || ""),
      what || "-",
      formatTime(request.createdAt),
      status.charAt(0).toUpperCase() + status.slice(1)
    ];
  });
}

function openShopChangeReview(request) {
  const seller = liveSellers.find(item => item.id === request.sellerId) || {};
  const status = String(request.status || "pending");
  const changes = request.changes || {};

  const rows = Object.keys(changes).map(key => {
    if (key === "logoUrl") {
      const picture = (url, label) => url
        ? `<div style="flex:1;text-align:center;">
             <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">${safe(label)}</div>
             <a href="${safe(url)}" target="_blank" rel="noopener">
               <img src="${safe(url)}" alt="${safe(label)}"
                 style="width:100%;max-height:200px;object-fit:contain;border:1px solid var(--border);border-radius:10px;background:#faf7f4;">
             </a>
           </div>`
        : `<div style="flex:1;text-align:center;font-size:12px;color:var(--muted);">${safe(label)}: none</div>`;

      return `
        <div style="padding:10px 0;border-bottom:1px solid var(--border);">
          <div style="font-size:13px;color:var(--muted);margin-bottom:8px;">Shop image</div>
          <div style="display:flex;gap:12px;">
            ${picture(seller.logoUrl, "Abhi")}
            ${picture(changes.logoUrl, "Naya")}
          </div>
        </div>`;
    }

    return `
      <div class="detail-row">
        <span>${safe(CHANGE_LABELS[key] || key)}</span>
        <strong>${safe(seller[key] || "-")} &rarr; ${safe(changes[key])}</strong>
      </div>`;
  }).join("");

  $("#modalCard").innerHTML = `
    <h3>Shop change request</h3>

    <div class="detail-list">
      <div class="detail-row"><span>Shop</span><strong>${safe(seller.shopName || "-")}</strong></div>
      <div class="detail-row"><span>Requested</span><strong>${safe(formatTime(request.createdAt))}</strong></div>
      <div class="detail-row"><span>Status</span><strong>${safe(status)}</strong></div>
      ${request.rejectionReason ? `<div class="detail-row"><span>Reject reason</span><strong>${safe(request.rejectionReason)}</strong></div>` : ""}
    </div>

    <h4 style="margin:16px 0 4px;">Requested changes</h4>
    <div class="detail-list">${rows}</div>

    <div class="modal-actions">
      <button class="button secondary" data-modal-close>Close</button>
      ${status === "pending" ? `
        <button class="button danger" data-change-reject="${safe(request.id)}">Reject</button>
        <button class="button" data-change-approve="${safe(request.id)}">Approve</button>
      ` : ""}
    </div>
  `;

  $("#modal").classList.add("show");
}

async function decideShopChange(requestId, decision) {
  if (!adminUser) {
    return notify("Pehle admin login karein.");
  }

  const request = shopChangeRequests.find(item => item.id === requestId);

  if (!request || request.status !== "pending") {
    return notify("Ye request ab pending nahi hai.");
  }

  if (!(await ensureRecentAuth())) {
    return;
  }

  const now = firebase.firestore.FieldValue.serverTimestamp();
  const batch = db.batch();
  const requestRef = db.collection("shopChangeRequests").doc(requestId);

  if (decision === "approved") {
    if (!confirm("Ye badlav approve karke seller ki shop par lagana hai?")) {
      return;
    }

    const privateKeys = ["phone", "gstNumber"];
    const publicChanges = {};
    const privateChanges = {};

    Object.keys(request.changes || {}).forEach(key => {
      if (privateKeys.includes(key)) {
        privateChanges[key] = request.changes[key];
      } else {
        publicChanges[key] = request.changes[key];
      }
    });

    if (Object.keys(publicChanges).length > 0) {
      const sellerUpdate = { ...publicChanges, updatedAt: now };

      if (publicChanges.logoUrl) {
        sellerUpdate.shopImageUrl = publicChanges.logoUrl;
      }

      batch.update(db.collection("sellers").doc(request.sellerId), sellerUpdate);
    }

    if (Object.keys(privateChanges).length > 0) {
      batch.set(
        db.collection("sellerPrivate").doc(request.sellerId),
        privateChanges,
        { merge: true }
      );
    }

    batch.update(requestRef, {
      status: "approved",
      reviewedBy: adminUser.uid,
      reviewedAt: now
    });
  } else {
    const reason = (prompt("Reject karne ka reason likho:") || "").trim();

    if (!reason) {
      return notify("Reject reason likhna zaroori hai.");
    }

    batch.update(requestRef, {
      status: "rejected",
      reviewedBy: adminUser.uid,
      reviewedAt: now,
      rejectionReason: reason
    });
  }

  try {
    await batch.commit();

    await writeAudit(
      decision === "approved" ? "shop_change_approved" : "shop_change_rejected",
      { targetUid: request.sellerId, requestId, changedFields: Object.keys(request.changes || {}).join(",") }
    );

    closeModal();
    await loadSellers();
    renderPage(currentPage);

    notify(decision === "approved" ? "Change approved." : "Change rejected.");
  } catch (error) {
    console.error(error);
    notify("Update fail hua: " + error.message);
  }
}

// ================= SELLER REVIEW POPUP =================

function closeModal() {
  $("#modal")?.classList.remove("show");
}

function openSellerReview(seller) {
  const status = sellerStatus(seller);
  const isOldAccount = !seller.verificationStatus;

  const address = [seller.address, seller.city, seller.pincode]
    .filter(Boolean)
    .join(", ");

  const rows = [
    ["Seller ID", seller.id],
    ["Shop", seller.shopName || "-"],
    ["Owner", seller.ownerName || "-"],
    ["Phone", seller.phone || "-"],
    ["Email", seller.email || "-"],
    ["Category", seller.category || "-"],
    ["Address", address || "-"],
    ["Timings", (seller.openingTime || "-") + " to " + (seller.closingTime || "-")],
    ["GST Number", seller.gstNumber || "Not provided"],
    ["Submitted", formatTime(seller.verificationSubmittedAt || seller.createdAt)],
    ["Shop photo file", seller.shopFrontPhotoPath || "Not uploaded"],
    ["Document file", seller.verificationDocPath || "Not uploaded"],
    ["Registration fee (Rs 49)", feeLabel(seller)],
    ["Status", statusLabel(seller)]
  ];

  if (seller.rejectionReason) {
    rows.push(["Reject reason", seller.rejectionReason]);
  }

  const hasFiles = Boolean(
    seller.shopFrontPhotoPath || seller.verificationDocPath
  );

  const folderHint = hasFiles
    ? "Photos temporary link se dikhti hain (10 minute ke liye). Bade size mein dekhne ke liye photo par click karo."
    : "Is seller ne verification files upload nahi ki hain.";

  $("#modalCard").innerHTML = `
    <h3>${safe(seller.shopName || "Seller")}</h3>

    ${duplicateWarning(seller)}

    ${isOldAccount ? `
      <div class="info-banner">
        Ye purana account hai (verification field nahi hai), isliye approved maana jata hai.
      </div>` : ""}

    <div class="detail-list">
      ${rows.map(row => `
        <div class="detail-row">
          <span>${safe(row[0])}</span>
          <strong>${safe(row[1])}</strong>
        </div>
      `).join("")}
    </div>

    ${hasFiles ? `
      <div id="docGrid" style="display:grid;gap:14px;margin-top:16px;">
        Photos load ho rahi hain...
      </div>
    ` : ""}

    <p class="modal-hint">${folderHint}</p>

    <div class="modal-actions">
      <button class="button secondary" data-modal-close>Close</button>
      ${status !== "rejected" ? `<button class="button danger" data-seller-reject="${safe(seller.id)}">Reject</button>` : ""}
      ${status !== "approved" ? `<button class="button" data-seller-approve="${safe(seller.id)}">Approve</button>` : ""}
    </div>
  `;

  $("#modal").classList.add("show");

  if (hasFiles) {
    loadSellerImages(seller);
  }
}

async function loadSellerImages(seller) {
  const grid = $("#docGrid");

  if (!grid) {
    return;
  }

  try {
    const idToken = await auth.currentUser.getIdToken();

    const response = await fetch(SIGNED_URL_FUNCTION, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, sellerId: seller.id })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Request failed");
    }

    const items = [
      ["Shop photo", result.urls.shopFrontPhoto],
      ["Verification document", result.urls.verificationDoc]
    ];

    grid.innerHTML = items.map(item => item[1] ? `
      <figure style="margin:0;">
        <figcaption style="font-size:12px;color:var(--muted);margin-bottom:6px;">
          ${safe(item[0])}
        </figcaption>
        <a href="${safe(item[1])}" target="_blank" rel="noopener">
          <img
            src="${safe(item[1])}"
            alt="${safe(item[0])}"
            style="width:100%;max-height:320px;object-fit:contain;border:1px solid var(--border);border-radius:10px;background:#faf7f4;"
          >
        </a>
      </figure>
    ` : `
      <figure style="margin:0;">
        <figcaption style="font-size:12px;color:var(--muted);margin-bottom:6px;">
          ${safe(item[0])}
        </figcaption>
        <div style="padding:18px;border:1px dashed var(--border);border-radius:10px;font-size:13px;color:var(--muted);">
          Not uploaded
        </div>
      </figure>
    `).join("");
  } catch (error) {
    console.error(error);
    grid.textContent = "Photos load nahi hui: " + error.message;
  }
}

async function decideSeller(sellerId, decision) {
  if (!adminUser) {
    return notify("Pehle admin login karein.");
  }

  if (!(await ensureRecentAuth())) {
    return;
  }

  // Approve se pehle Rs 49 fee jama honi chahiye (purane sellers ko chhodkar)
  if (decision === "approved") {
    const current = liveSellers.find(item => item.id === sellerId);

    if (current && current.verificationStatus && current.feeStatus !== "paid") {
      return notify("Is seller ki Rs 49 registration fee jama nahi hai. Approve nahi ho sakta.");
    }
  }

  const update = {
    verificationStatus: decision,
    verifiedAt: firebase.firestore.FieldValue.serverTimestamp(),
    verifiedBy: adminUser.uid
  };

  if (decision === "rejected") {
    const reason = (prompt("Reject karne ka reason likho:") || "").trim();

    if (!reason) {
      return notify("Reject reason likhna zaroori hai.");
    }

    update.rejectionReason = reason;
  } else {
    if (!confirm("Is seller ko approve karna hai?")) {
      return;
    }

    update.rejectionReason = firebase.firestore.FieldValue.delete();
  }

  try {
    await db.collection("sellers").doc(sellerId).update(update);

    // Reject hone par Rs 49 refund
    let refundNote = "";

    if (decision === "rejected") {
      try {
        const idToken = await auth.currentUser.getIdToken();

        const refundResponse = await fetch(REG_REFUND_FUNCTION, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, sellerId })
        });

        const refundResult = await refundResponse.json();

        if (!refundResponse.ok) {
          refundNote = " Refund nahi hua: " + (refundResult.error || "error") + " (Razorpay dashboard se karein).";
        } else if (refundResult.refund === "done") {
          refundNote = " Rs 49 refund ho gaye.";
        }
      } catch (refundError) {
        console.error(refundError);
        refundNote = " Refund call fail hua, Razorpay dashboard se refund karein.";
      }
    }

    await writeAudit(
      decision === "approved" ? "seller_approved" : "seller_rejected",
      { targetUid: sellerId, reason: update.rejectionReason && typeof update.rejectionReason === "string" ? update.rejectionReason : null }
    );

    closeModal();
    await loadSellers();
    renderPage(currentPage);

    notify(decision === "approved" ? "Seller approved." : "Seller rejected." + refundNote);
  } catch (error) {
    console.error(error);
    notify("Update fail hua: " + error.message);
  }
}

// ================= ADMIN LOGIN =================

function lockPanel() {
  adminUser = null;
  liveSellers = [];
  document.body.classList.add("locked");
  $("#loginScreen")?.classList.remove("hidden");
}

function unlockPanel() {
  document.body.classList.remove("locked");
  $("#loginScreen")?.classList.add("hidden");

  if ($("#adminEmail") && adminUser) {
    $("#adminEmail").textContent = adminUser.email || "Administrator";
  }
}

function showLoginError(message) {
  if ($("#loginError")) {
    $("#loginError").textContent = message;
  }
}

auth.onAuthStateChanged(async user => {
  if (!user) {
    lockPanel();
    return;
  }

  try {
    const adminDoc = await db.collection("admins").doc(user.uid).get();

    if (!adminDoc.exists) {
      await auth.signOut();
      showLoginError("Ye account admin nahi hai.");
      return;
    }

    adminUser = user;
    unlockPanel();

    await loadSellers();
    renderPage(currentPage);
  } catch (error) {
    console.error(error);
    await auth.signOut();
    showLoginError("Admin check fail hua: " + error.message);
  }
});

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-page]");

  if (nav) {
    return renderPage(nav.dataset.page);
  }

  const go = event.target.closest("[data-go]");

  if (go) {
    return renderPage(go.dataset.go);
  }

  const review = event.target.closest("[data-review]");

  if (review) {
    const rows = sellerRows[review.dataset.review];
    const seller = rows && rows[Number(review.dataset.index)];

    if (seller && review.dataset.review === "shopchanges") {
      return openShopChangeReview(seller);
    }

    if (seller && review.dataset.review === "fraud") {
      return openAccountModal(seller);
    }

    if (seller && review.dataset.review === "recovery") {
      return openRecoveryReview(seller);
    }

    if (seller) {
      return openSellerReview(seller);
    }

    return notify("Preview only: ye section abhi demo hai.");
  }

  if (event.target.closest("[data-modal-close]") || event.target.id === "modal") {
    return closeModal();
  }

  const approve = event.target.closest("[data-seller-approve]");

  if (approve) {
    return decideSeller(approve.dataset.sellerApprove, "approved");
  }

  const reject = event.target.closest("[data-seller-reject]");

  if (reject) {
    return decideSeller(reject.dataset.sellerReject, "rejected");
  }

  if (event.target.closest("#migrateButton")) {
    return (async () => {
      if (!confirm("Saare sellers ka private data alag record mein move karna hai?")) {
        return;
      }

      if (!(await ensureRecentAuth())) {
        return;
      }

      try {
        const moved = await migrateSellerPrivateData();

        await writeAudit("seller_private_data_moved", { reason: moved + " sellers" });
        await loadSellers();
        renderPage(currentPage);

        notify(moved + " sellers ka data move ho gaya.");
      } catch (error) {
        console.error(error);
        notify("Move fail hua: " + error.message);
      }
    })();
  }

  const sellerView = event.target.closest("[data-seller-view]");

  if (sellerView) {
    const found = liveSellers.find(item => item.id === sellerView.dataset.sellerView);

    if (found) {
      return openSellerReview(found);
    }
  }

  const recoveryApply = event.target.closest("[data-recovery-apply]");

  if (recoveryApply) {
    return applyRecovery(
      recoveryApply.dataset.recoveryApply,
      recoveryApply.dataset.seller
    );
  }

  const recoveryReject = event.target.closest("[data-recovery-reject]");

  if (recoveryReject) {
    return rejectRecovery(recoveryReject.dataset.recoveryReject);
  }

  const accountAction = event.target.closest("[data-acct-action]");

  if (accountAction) {
    return runAccountAction(
      accountAction.dataset.acctAction,
      accountAction.dataset.uid,
      accountAction.dataset.phone
    );
  }

  if (event.target.closest("#lockAdminButton")) {
    return (async () => {
      if (!confirm("Emergency lock se saare admin actions band ho jayenge. Unlock sirf Firestore Console se hoga. Pakka?")) {
        return;
      }

      if (!(await ensureRecentAuth())) {
        return;
      }

      try {
        await callAccountControl({ action: "lock_admin", reason: "Emergency lock from admin panel" });
        notify("Admin access lock ho gaya.");
        auth.signOut();
      } catch (error) {
        notify("Lock fail hua: " + error.message);
      }
    })();
  }

  const changeApprove = event.target.closest("[data-change-approve]");

  if (changeApprove) {
    return decideShopChange(changeApprove.dataset.changeApprove, "approved");
  }

  const changeReject = event.target.closest("[data-change-reject]");

  if (changeReject) {
    return decideShopChange(changeReject.dataset.changeReject, "rejected");
  }

  if (event.target.closest("#logoutButton")) {
    return auth.signOut();
  }

  const toggle = event.target.closest("[data-toggle]");

  if (toggle) {
    const enabled = toggle.classList.toggle("on");

    toggle.setAttribute("aria-pressed", String(enabled));

    return notify(
      "Preview preference changed for this screen only."
    );
  }

  if (event.target.closest("#exportButton")) {
    exportCSV();
  }

  if (event.target.closest("#refreshButton")) {
    loadSellers()
      .then(() => {
        renderPage(currentPage);
        notify("View refreshed.");
      })
      .catch(error => notify("Refresh fail hua: " + error.message));
  }

  if (event.target.closest("#menuToggle")) {
    $("#sidebar")?.classList.toggle("open");
  }

  if (event.target.closest("#helpButton")) {
    notify("Admin login active. Sellers section live hai, baaki sections demo hain.");
  }
});

document.addEventListener("input", event => {
  if (event.target.id === "tableSearch") {
    filterTable();
  }
});

document.addEventListener("change", event => {
  if (event.target.id === "statusFilter") {
    filterTable();
  }
});

renderPage("dashboard");

document.addEventListener("submit", async event => {
  if (event.target.id !== "loginForm") {
    return;
  }

  event.preventDefault();

  showLoginError("");

  const button = $("#loginButton");
  button.disabled = true;
  button.textContent = "Logging in...";

  try {
    await auth.signInWithEmailAndPassword(
      $("#loginEmail").value.trim(),
      $("#loginPassword").value
    );

    $("#loginPassword").value = "";
  } catch (error) {
    console.error(error);
    showLoginError("Login fail hua: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Login";
  }
});

document.addEventListener("submit", async event => {
  if (event.target.id !== "lookupForm") {
    return;
  }

  event.preventDefault();

  const phone = $("#lookupPhone").value.trim();

  try {
    const result = await callAccountControl({ action: "lookup", phone });

    openAccountModal({
      uid: result.uid,
      phone: result.phone,
      shopName: result.shopName,
      disabled: result.disabled,
      status: result.status || (result.disabled ? "suspended" : "active"),
      reason: result.reason,
      at: null
    });
  } catch (error) {
    notify("Account nahi mila: " + error.message);
  }
});