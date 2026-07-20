import supabase from "./supabase.js";

// 👇 same admin email as js/app.js
const ADMIN_EMAIL = "admin@gmail.com";

var currentUserName = null;
var adminFilter = "all";
var itemsCache = [];

async function userInfo() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return;
    Swal.fire({
      title: `${user.user_metadata.first_name}'s Info`,
      html: `
        <div style="text-align:left">
          <p><strong>Email:</strong> ${user.email}</p>
          <p><strong>User ID:</strong> ${user.id}</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Logout",
      cancelButtonText: "Close",
      confirmButtonColor: "#dc3545",
    }).then((result) => {
      if (result.isConfirmed) {
        supabase.auth.signOut().then(() => window.location.href = "index.html");
      }
    });
  } catch (error) {
    console.log(error);
  }
}

function setAdminFilter(filter) {
  adminFilter = filter;
  document.querySelectorAll("#adminFilterTabs .filterBtn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === filter);
  });
  renderTable();
}

function setAdminView(view) {
  document.querySelectorAll(".sidebar-link").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  document.getElementById("overviewView").classList.toggle("d-none", view !== "overview");
  document.getElementById("complaintsView").classList.toggle("d-none", view !== "complaints");
  document.getElementById("usersView").classList.toggle("d-none", view !== "users");
  if (view === "users") renderUsersTable();
}

function renderUsersTable() {
  var tbody = document.getElementById("usersTableBody");
  tbody.innerHTML = "";

  var byUser = {};
  itemsCache.forEach(item => {
    var key = item.user_id || item.email;
    if (!byUser[key]) {
      byUser[key] = {
        userName: item.userName || 'Unknown',
        email: item.email || '-',
        total: 0, lost: 0, found: 0, pending: 0, handedIn: 0
      };
    }
    var u = byUser[key];
    u.total++;
    if ((item.type || 'lost') === 'lost') u.lost++; else u.found++;
    if ((item.status || 'pending') === 'pending') u.pending++; else u.handedIn++;
  });

  var users = Object.values(byUser).sort((a, b) => b.total - a.total);

  if (users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">No users found.</td></tr>`;
    return;
  }

  users.forEach(u => {
    tbody.innerHTML += `
      <tr>
        <td data-label="User"><div class="user-avatar">${u.userName.charAt(0).toUpperCase()}</div> ${u.userName}</td>
        <td data-label="Email">${u.email}</td>
        <td data-label="Total Complaints"><span class="badge bg-secondary">${u.total}</span></td>
        <td data-label="Lost"><span class="badge badge-lost">${u.lost}</span></td>
        <td data-label="Found"><span class="badge badge-found">${u.found}</span></td>
        <td data-label="Pending"><span class="badge badge-pending">${u.pending}</span></td>
        <td data-label="Handed In"><span class="badge badge-handed">${u.handedIn}</span></td>
      </tr>`;
  });
}

function renderStats() {
  var total = itemsCache.length;
  var lost = itemsCache.filter(i => (i.type || "lost") === "lost").length;
  var found = itemsCache.filter(i => (i.type || "lost") === "found").length;
  var pending = itemsCache.filter(i => (i.status || "pending") === "pending").length;
  var handedIn = itemsCache.filter(i => (i.status || "pending") === "handed_in").length;
  var uniqueUsers = new Set(itemsCache.map(i => i.user_id)).size;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statLost").textContent = lost;
  document.getElementById("statFound").textContent = found;
  document.getElementById("statPending").textContent = pending;
  document.getElementById("statHandedIn").textContent = handedIn;
  document.getElementById("statUsers").textContent = uniqueUsers;
}

function renderTable() {
  var tbody = document.getElementById("adminTableBody");
  tbody.innerHTML = "";

  var visible = itemsCache.filter(item => {
    if (adminFilter === "all") return true;
    if (adminFilter === "lost" || adminFilter === "found") return (item.type || "lost") === adminFilter;
    return (item.status || "pending") === adminFilter;
  });

  if (visible.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-secondary py-4">No complaints found.</td></tr>`;
    return;
  }

  visible.forEach(item => {
    var itemType = item.type || "lost";
    var itemStatus = item.status || "pending";
    tbody.innerHTML += `
      <tr id="row-${item.id}">
        <td data-label="Photo"><img src="${item.img_bg || ''}" class="admin-thumb" alt=""></td>
        <td data-label="Type"><span class="badge ${itemType === 'lost' ? 'badge-lost' : 'badge-found'}">${itemType.toUpperCase()}</span></td>
        <td data-label="Title">${item.title}</td>
        <td data-label="Description" class="admin-desc">${item.description || ''}</td>
        <td data-label="Location">${item.location || '-'}</td>
        <td data-label="Reported By">${item.userName || ''}<br><small class="text-secondary">${item.email || ''}</small></td>
        <td data-label="Status"><span class="badge ${itemStatus === 'handed_in' ? 'badge-handed' : 'badge-pending'}">${itemStatus === 'handed_in' ? 'Handed In' : 'Pending'}</span></td>
        <td data-label="Actions">
          <div class="actions-wrap">
            ${itemStatus !== 'handed_in' ? `<button onclick="markHandedIn(${item.id})" class="btn btn-sm btn-success">Mark Handed In</button>` : ''}
            <button onclick="deleteItem(${item.id})" class="btn btn-sm btn-danger">Delete</button>
          </div>
        </td>
      </tr>`;
  });
}

async function fetchItems() {
  const { data, error } = await supabase
    .from('Post App Table')
    .select('*')
    .order('id', { ascending: false });
  if (error) {
    console.log(error);
    Swal.fire("Error", "Could not load complaints.", "error");
    return;
  }
  itemsCache = data || [];
  renderTable();
  renderStats();
  renderUsersTable();
}

async function markHandedIn(id) {
  const { error } = await supabase
    .from("Post App Table")
    .update({ status: "handed_in" })
    .eq("id", id);
  if (error) {
    console.log(error);
    Swal.fire("Error!", "Could not update status.", "error");
    return;
  }
  Swal.fire("Updated!", "Item marked as handed in.", "success");
  await fetchItems();
}

async function deleteItem(id) {
  const swalWithBootstrapButtons = Swal.mixin({
    customClass: { confirmButton: "btn btn-success", cancelButton: "btn btn-danger" },
    buttonsStyling: false
  });
  const result = await swalWithBootstrapButtons.fire({
    title: "Are you sure?",
    text: "This complaint will be permanently deleted!",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Yes, delete it!",
    cancelButtonText: "Cancel",
    reverseButtons: true
  });
  if (!result.isConfirmed) return;

  const { error } = await supabase
    .from("Post App Table")
    .delete()
    .eq("id", id);
  if (error) {
    console.log(error);
    Swal.fire("Error!", "There was an error deleting this item.", "error");
    return;
  }
  Swal.fire("Deleted!", "Complaint has been deleted.", "success");
  await fetchItems();
}

window.addEventListener('DOMContentLoaded', async () => {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    window.location.href = "index.html";
    return;
  }

  if (user.email !== ADMIN_EMAIL) {
    Swal.fire({
      icon: "error",
      title: "Access Denied",
      text: "You are not authorized to view the admin panel.",
    }).then(() => window.location.href = "dashboard.html");
    return;
  }

  currentUserName = user.user_metadata?.first_name || user.email.split('@')[0];
  document.getElementById("userInfo").textContent = currentUserName.charAt(0).toUpperCase();
  document.getElementById("adminBox").classList.remove("d-none");

  await fetchItems();

  supabase
    .channel('Admin Panel')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'Post App Table' }, () => {
      fetchItems();
    })
    .subscribe();
});

window.userInfo = userInfo;
window.setAdminFilter = setAdminFilter;
window.setAdminView = setAdminView;
window.markHandedIn = markHandedIn;
window.deleteItem = deleteItem;
