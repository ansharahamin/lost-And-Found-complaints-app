import supabase from "./supabase.js";

// 👇 apna admin email yahan daal dein
const ADMIN_EMAIL = "insharahamin1250@gmail.com";

var cardImg;
var editID;
var editImgUrl = null; // existing image URL, preserved if no new file chosen while editing
var currentUserEmail = null;
var currentUserName = null;
var currentUserId = null;
var isAdmin = false;
var currentType = "lost"; // 'lost' or 'found' — form toggle ke liye
var currentFilter = "all"; // 'all' | 'lost' | 'found' — dashboard filter ke liye
var postTime = new Date()
var timeOnly = postTime.toLocaleTimeString()

// cache — filter switch karne pe dobara fetch na karna pade
var itemsCache = [];
var likesCache = [];
var commentsCache = [];

function setType(type) {
  currentType = type;
  document.getElementById("lostToggleBtn").classList.toggle("active", type === "lost");
  document.getElementById("foundToggleBtn").classList.toggle("active", type === "found");
}

function filterItems(filter) {
  currentFilter = filter;
  document.querySelectorAll(".filterBtn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === filter);
  });
  renderPosts(itemsCache, likesCache, commentsCache);
}

async function userInfo() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      Swal.fire({
        icon: "info",
        title: "Not logged in",
        text: "Please login to view your info.",
      });
      return
    }

    Swal.fire({
      title: `${user.user_metadata.first_name}'s Info`,
      html: `
        <div style="text-align:left">
          <p><strong>Email:</strong> ${user.email}</p>
          <p><strong>User ID:</strong> ${user.id}</p>
          <p><strong>First Name:</strong> ${user.user_metadata.first_name}</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Logout",
      cancelButtonText: "Close",
      confirmButtonColor: "#dc3545",
    }).then((result) => {
      if (result.isConfirmed) {
        logout();
      }
    });

  } catch (error) {
    console.log(error);
  }
}
async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) {
    console.log("Logout error:", error.message);
  } else {
    window.location.href = "index.html";
  }
}


async function searchPosts() {

  let searchValue = document.getElementById("searchValue").value.trim();

  var postsContainer = document.getElementById("posts");
  postsContainer.innerHTML = "";
  try {
    const { data, error } = await supabase
      .from('Post App Table')
      .select('*')
      // .ilike('title', `%${searchValue}%`)
      .or(`title.ilike.%${searchValue}%, description.ilike.%${searchValue}%, userName.ilike.%${searchValue}%, email.ilike.%${searchValue}%`)
    if (data.length === 0) {
      console.log("No posts found.");
      Swal.fire({
        icon: "info",
        title: "No results",
        text: "No posts found matching your search.",
      });
    }
    if (error) console.log(error);

    console.log(data);
  const { data: likes } = await supabase.from('Likes').select('*')
    const { data: comments } = await supabase.from('Comments').select('*').order('created_at', { ascending: false })

    itemsCache = data || [];
    likesCache = likes || [];
    commentsCache = comments || [];
    renderPosts(itemsCache, likesCache, commentsCache)
  }
  catch (error) {
    console.log(error);

  }

}


window.addEventListener('DOMContentLoaded', async () => {
  console.log("DOM Loaded");
  try {
    const { data: { user } } = await supabase.auth.getUser()
    currentUserId = user.id;
    currentUserEmail = user.email;
    currentUserName = user.user_metadata?.first_name || user.email.split('@')[0];
    isAdmin = currentUserEmail === ADMIN_EMAIL;
    if (isAdmin) {
      var adminLink = document.getElementById("adminLink");
      if (adminLink) adminLink.classList.remove("d-none");
    }
    var firstLetter = currentUserName.charAt(0).toUpperCase();
    document.getElementById("userInfo").textContent = firstLetter;
    console.log("Current User:", user);
    if (!user) {
      Swal.fire({
        icon: "error",
        title: "Not Logged In",
        text: "Please log in to post.",
      });
      return;
    }
  } catch (error) {
    console.log(error);
  }
  // Check if user is logged in via Supabase
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    // Not logged in — redirect back to login page
    window.location.href = "index.html";
    return;
  }

  var postBox = document.getElementById("postBox");
  if (postBox) postBox.classList.remove("d-none");

  var posts = []
  try {
    const { data, error } = await supabase
      .from('Post App Table')
      .select('*')
      .order('id', { ascending: false });

    console.log(data);
    posts = data;

    if (error) console.log(error);
  }
  catch (error) {
    console.log(error);
  }
  const { data:  likes  } = await supabase.from('Likes').select('*').order('created_at', { ascending: false });;
  const { data:  comments  } = await supabase.from('Comments').select('*').order('created_at', { ascending: false });
  itemsCache = posts || [];
  likesCache = likes || [];
  commentsCache = comments || [];
  renderPosts(itemsCache, likesCache, commentsCache);
})


// Function to render posts with likes and comments
async function renderPosts(posts, likes, comments) {
  var postsContainer = document.getElementById("posts");
  postsContainer.innerHTML = ""; // Clear existing posts

  var visiblePosts = currentFilter === "all"
    ? posts
    : posts.filter(p => (p.type || "lost") === currentFilter);

  if (visiblePosts.length === 0) {
    postsContainer.innerHTML = `<p class="text-center text-secondary w-100">No complaints found.</p>`;
    return;
  }

  visiblePosts.forEach(post => {
    var isOwner = post.user_id === currentUserId;
    var itemType = post.type || "lost";
    var itemStatus = post.status || "pending";
    var placeholderImg = itemType === "lost"
      ? "https://cdn-icons-png.flaticon.com/512/1017/1017756.png"
      : "https://cdn-icons-png.flaticon.com/512/2winners/2942/2942870.png";

    var postLikes = likes.filter(like => like.post_id === post.id);
    var likesCount = postLikes.length;
    var isLiked = postLikes.some(like => like.user_id === currentUserId);
    var postComments = comments.filter(comment => comment.post_id === post.id);
    var commentsCount = postComments.length;
    var commentsHtml = postComments.map(c => `
      <div class="comment-item d-flex justify-content-between">
        <small><b>${c.email}:</b> ${c.comment_text}</small>
        ${c.user_id === currentUserId ? `<span onclick="deleteComment(event, ${c.id})" style="cursor:pointer" class="text-danger">✖</span>` : ''}
      </div>
    `).join('')

    postsContainer.innerHTML += `
    <div class="itemCard d-flex" id="post-${post.id}">
      <img src="${post.img_bg || placeholderImg}" class="item-side-img" alt="${post.title}">
      <div class="item-content flex-grow-1">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <span class="badge ${itemType === 'lost' ? 'badge-lost' : 'badge-found'}">${itemType.toUpperCase()}</span>
          <span class="badge ${itemStatus === 'handed_in' ? 'badge-handed' : 'badge-pending'}">${itemStatus === 'handed_in' ? 'Handed In' : 'Pending'}</span>
        </div>
        <h3 class="card-title mt-1">${post.title}</h3>
        <p class="card-text">${post.description}</p>
        <small>${post.location ? post.location + ' • ' : ''}${post.userName}</small>

        <div class="d-flex align-items-center gap-3 mt-2">
          <span onclick="toggleLike(event, ${post.id})" style="cursor:pointer">
            ${isLiked ? '❤️' : '🤍'} <span id="like-count-${post.id}">${likesCount}</span>
          </span>
          <span onclick="toggleCommentsBox(${post.id})" style="cursor:pointer">
            💬 <span id="comment-count-${post.id}">${commentsCount}</span>
          </span>
        </div>

        <div id="comments-box-${post.id}" style="display:none" class="p-2">
          <div id="comments-list-${post.id}">
            ${commentsHtml}
          </div>
          <div class="d-flex gap-1 mt-1">
            <input type="text" id="comment-input-${post.id}" class="form-control form-control-sm" placeholder="Add a comment...">
            <button onclick="addComment(event, ${post.id})" class="btn btn-sm btn-primary">Send</button>
          </div>
        </div>

        <div class="btn-div d-flex flex-wrap mt-2">
          ${isOwner ? `
            <button onclick="editPost(event,${post.id})" class="btn btn-warning">Edit</button>
            <button onclick="deletePost(event,${post.id})" class="btn btn-danger">Delete</button>
          ` : ''}
          ${isAdmin && !isOwner ? `
            ${itemStatus !== 'handed_in' ? `<button onclick="markHandedIn(event,${post.id})" class="btn btn-success">Mark Handed In</button>` : ''}
            <button onclick="deletePost(event,${post.id})" class="btn btn-danger">Delete (Admin)</button>
          ` : ''}
        </div>
      </div>
    </div>`
  })
}

async function markHandedIn(event, id) {
  try {
    const { data, error } = await supabase
      .from("Post App Table")
      .update({ status: "handed_in" })
      .eq("id", id)
      .select();

    if (error) {
      console.log(error);
      Swal.fire("Error!", "Could not update status.", "error");
      return;
    }
    Swal.fire("Updated!", "Item marked as handed in.", "success");
    await refreshAllData();
  } catch (error) {
    console.log(error);
  }
}




async function deletePost(event, id) {
  try {

    const swalWithBootstrapButtons = Swal.mixin({
      customClass: {
        confirmButton: "btn btn-success",
        cancelButton: "btn btn-danger"
      },
      buttonsStyling: false
    });

    const result = await swalWithBootstrapButtons.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "No, cancel!",
      reverseButtons: true
    });

    // Agar cancel kare to function yahin stop
    if (!result.isConfirmed) {
      Swal.fire("Cancelled", "Your post is safe :)", "error");
      return;
    }

    // Database delete
    const { data , error } = await supabase
      .from("Post App Table")
      .delete()
      .select()
      .eq("id", id);
    console.log(data);
    
    if (error) {
      console.log("Delete Error:", error);
      Swal.fire("Error!", "There was an error deleting your post.", "error");
      return;
    }

  
    if (!data || data.length === 0) {
            Swal.fire({
        icon: "error",
        title: "Not allowed",
        text: "You can only delete your own posts!",
      });
     
    }else{
    Swal.fire("Deleted!", "Your post has been deleted.", "success");
    await refreshAllData()
    }
  } catch (error) {
    console.log(error);
  }
}


async function editPost(event, id) {
  try {
    const {data,error} = await supabase.from('Post App Table').select('*').eq('id' , id).single()
    if (error || !data || data.length === 0) {
            console.log(error)
      Swal.fire({ icon: "error", title: "Oops...", text: "Could not load post for editing." });
      return
    }
    document.getElementById("title").value = data.title
  document.getElementById("description").value = data.description
  document.getElementById("location").value = data.location || ''
  setType(data.type || 'lost')
  editID = id
  editImgUrl = data.img_bg || null
  console.log(editID);
  
  let post_btn = document.getElementById('post_btn')
  post_btn.innerHTML = 'Update Complaint'
    let card = document.getElementById(`post-${id}`)
    if(card) card.remove()
    await refreshAllData()
  } catch (error) {
    console.log(error.message);
    
  }
 


}

async function post() {
  var userName = document.getElementById("userName").value;
  var title = document.getElementById("title").value;
  var description = document.getElementById("description").value;
  var location = document.getElementById("location").value;
  var posts = document.getElementById("posts");
  console.log(title, description);
 let imageFile = document.getElementById('img_upload').files[0]
//  console.log(imageFile);
 
  if (!title.trim() || !description.trim()) {
    Swal.fire({
      icon: "error",
      title: "Empty Post is not Allowed",
      text: "Enter the title and description",
    });
    return;
  }
  try {
    const { data: { user } } = await supabase.auth.getUser()


    currentUserEmail = user.email;
    currentUserId = user.id;
    if (!user) {
      Swal.fire({
        icon: "error",
        title: "Not Logged In",
        text: "Please log in to post.",
      });
      return;
    }
  } catch (error) {
    console.log(error);
  }
  let img_url = null;
  if (imageFile) {
    var imageName = `${Date.now()}_${imageFile.name}`
    const {error : uploadError} = await supabase
    .storage
    .from('post')
    .upload(imageName , imageFile , {
      cacheControl : '3600',
      upsert : false
    })
    if(uploadError){
      console.log(uploadError);
      alert('img upload failed')
      return
    }

    const{data : img_data } = supabase
    .storage
    .from('post')
    .getPublicUrl(imageName)
    img_url = img_data.publicUrl 
    console.log(img_url);
    

  } else if (editID && editImgUrl) {
    img_url = editImgUrl; // no new file chosen while editing — keep old image
  }
  try {
    let inserted;

    if (editID) {
      const { data, error } = await supabase
        .from("Post App Table")
        .update({ userName: currentUserName, title, description, location, img_bg: img_url, type: currentType, email: currentUserEmail })
        .eq('id', editID)
        .select("*");
      if (error) throw error;
      inserted = data[0];
      editID = null;
      editImgUrl = null;
        let post_btn = document.getElementById('post_btn')
  post_btn.innerHTML = 'Submit Complaint'
    } else {
      const { data, error } = await supabase
        .from("Post App Table")
        .insert([{ user_id:currentUserId, userName: currentUserName, title, description, location, img_bg: img_url, type: currentType, status: 'pending', email: currentUserEmail, created_at: new Date().toISOString() }])
        .select("*");
      if (error) throw error;
      console.log(data[0]);
      inserted = data[0];
    }


    document.getElementById("title").value = "";
    document.getElementById("description").value = "";
    document.getElementById("location").value = "";
    await refreshAllData()


  } catch (error) {
    console.log(error);
    Swal.fire({
      icon: "error",
      title: "Something went wrong",
      text: error.message || "Could not save the post.",
    });
  }
}

function logOut() {
  location.href = "index.html";
}
 function toggleCommentsBox(postID) {
  const commentsBox = document.getElementById(`comments-box-${postID}`);
  commentsBox.style.display = commentsBox.style.display === 'none'? 'block' : 'none';
}

async function addComment(event, postID) {
  const commentInput = document.getElementById(`comment-input-${postID}`);
  const commentText = commentInput.value.trim();
  if(!currentUserId){
    Swal.fire({
      icon: "error",
      title: "Not Logged In",
      text: "Please log in to comment.",
    });
    return;
  } 
  if (!commentText) {
    Swal.fire({
      icon: "error",
      title: "Empty Comment",
      text: "Please enter a comment before sending.",
    });
    return;
  }
  try{

    const {data , error} = await supabase.from('Comments').insert([{post_id:postID,user_id:currentUserId,email:currentUserEmail,userName:currentUserName,comment_text:commentText}]).select('*')
    if(error) throw error;
    commentInput.value = '';
   await refreshAllData()
  }catch(error){
    console.log(error);
  }
}

async function toggleLike(event,postID){
  if(!currentUserId){
    Swal.fire({
      icon: "error",
      title: "Not Logged In",
      text: "Please log in to like posts.",
    });
    return;
  }
  try {
    const {data:existingLike,error:likeError} = await supabase
    .from('Likes')
    .select('*')
    .eq('post_id',postID)
    .eq('user_id',currentUserId)
    .maybeSingle()
    if(likeError) throw likeError;
    if(existingLike){
      const {data:deletedData,error:deleteError} = await supabase
      .from('Likes').delete().eq('post_id',postID).eq('user_id',currentUserId)
      if(deleteError) throw deleteError;

    }else{
      const {data:insertedData , error:insertError} = await supabase
      .from('Likes').insert([{post_id:postID,user_id:currentUserId,email:currentUserEmail,userName:currentUserName}]).select('*')
      if(insertError) throw insertError;
    }
await refreshAllData()

  }catch (error) {
    console.log(error);
  }
}


function handleUploadPreview(event) {
    var label = document.getElementById('uploadLabel');
    var icon = document.getElementById('uploadIcon');
    var file = event.target.files[0];

    if (file) {
      label.classList.add('has-file');
      // swap to a checkmark once a file is chosen
      icon.innerHTML = '<path d="M20 6L9 17l-5-5"></path>';
      label.title = file.name;
    } else {
      label.classList.remove('has-file');
      icon.innerHTML = '<path d="M12 3v12"></path><path d="M7 8l5-5 5 5"></path><path d="M5 21h14"></path>';
      label.title = 'Upload your own image';
    }
  }

  async function refreshAllData() {
    const {data : posts , error : postError} = await supabase.from('Post App Table').select('*').order('id',{ascending : false})
    const {data : likes} = await supabase.from('Likes').select('*')
    const {data : comments} = await supabase.from('Comments').select('*').order('created_at',{ascending : true})
    if (postError) {
      console.log(postError.message

      );
      
    }
    itemsCache = posts || [];
    likesCache = likes || [];
    commentsCache = comments || [];
    renderPosts(itemsCache, likesCache, commentsCache)
  }

function clickAbleImg(src) {
  var bgImg = document.getElementsByClassName("bgImg");
  // console.log(bgImg);

  for (let i = 0; i < bgImg.length; i++) {
    bgImg[i].classList.remove("selectedImg");
  }
  console.log(event.target);
  event.target.classList.add("selectedImg");
  cardImg = event.target.src
}



window.post = post;
window.clickAbleImg = clickAbleImg;
window.deletePost = deletePost;
window.editPost = editPost;
window.searchPosts = searchPosts;
window.logOut = logOut
window.toggleLike = toggleLike;
window.toggleCommentsBox = toggleCommentsBox;
window.addComment = addComment;
window.logout = logout;
window.userInfo = userInfo;
window.handleUploadPreview = handleUploadPreview
window.setType = setType;
window.filterItems = filterItems;
window.markHandedIn = markHandedIn;

supabase
  .channel('Post App')
  .on('postgres_changes', { event: '*', schema: 'public', table:'Post App Table' }, payload => {

    console.log('Change received!', payload)
    refreshAllData()
  })
  .on('postgres_changes', { event: '*', schema: 'public', table:'Likes' }, payload => {

    console.log('Change received!', payload)
    refreshAllData()
  })
  .on('postgres_changes', { event: '*', schema: 'public', table:'Comments' }, payload => {

    console.log('Change received!', payload)
    refreshAllData()
  })
  .subscribe((status)=>{
    console.log("subscribed");
    
  })