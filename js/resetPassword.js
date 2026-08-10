import supabase from "./supabase.js";

var updateBtn = document.getElementById('updatePasswordBtn');

updateBtn.addEventListener('click', async () => {
  const newPassword = document.getElementById('newPassword').value;

  if (!newPassword || newPassword.length < 6) {
    alert("Password kam se kam 6 characters ka hona chahiye.");
    return;
  }

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) {
    console.log(error);
    alert("Error: " + error.message);
    return;
  }

  alert("Password successfully update ho gaya! Ab login kar sakti hain.");
  window.location.href = "index.html";
});