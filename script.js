const productListContainer = document.getElementById("product-list");
const adminBtn = document.getElementById("admin-btn");
const adminModal = document.getElementById("admin-modal");
const loginBtn = document.getElementById("login-btn");
const cancelLoginBtn = document.getElementById("cancel-login-btn");
const adminPanel = document.getElementById("admin-panel");
const passwordInput = document.getElementById("password");
const addProductBtn = document.getElementById("add-product-btn");
const newProductName = document.getElementById("new-product-name");
const newProductPrice = document.getElementById("new-product-price");
const newProductImage = document.getElementById("new-product-image");
const API_BASE = "/.netlify/functions";
const TOKEN_KEY = "aj_admin_token";
const ADMIN_USERNAME = "admin";
const DEBUG_PREFIX = "[AJ Admin]";

function debugLog(step, data) {
  if (data !== undefined) {
    console.log(`${DEBUG_PREFIX} ${step}`, data);
    return;
  }
  console.log(`${DEBUG_PREFIX} ${step}`);
}

let products = [];
let adminToken = localStorage.getItem(TOKEN_KEY) || "";
let adminLoggedIn = Boolean(adminToken);

function setAdminModalOpen(open) {
  adminModal.classList.toggle("is-hidden", !open);
}

function setAdminPanelVisible(visible) {
  adminPanel.classList.toggle("is-hidden", !visible);
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    auth = false,
  } = options;

  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    if (!adminToken) {
      throw new Error("You must login first.");
    }
    headers.Authorization = `Bearer ${adminToken}`;
  }

  const response = await fetch(`${API_BASE}/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const responseText = await response.text();
  let parsed;
  try {
    parsed = responseText ? JSON.parse(responseText) : {};
  } catch (_error) {
    parsed = { raw: responseText };
  }

  if (!response.ok) {
    const message =
      parsed?.error ||
      `Request failed (${response.status}).`;
    throw new Error(message);
  }

  return parsed;
}

function renderProducts() {
  productListContainer.innerHTML = "";
  products.forEach((p) => {
    const div = document.createElement("div");
    div.className = "card";

    let adminButtons = "";
    if (adminLoggedIn) {
      adminButtons = `
        <div class="admin-actions">
          <button onclick="editProduct('${p.id}')">Edit</button>
          <button onclick="deleteProduct('${p.id}')">Delete</button>
        </div>
      `;
    }

    div.innerHTML = `
      <img src="${p.image}" alt="${p.name}">
      <div class="card-content">
        <h3>${p.name}</h3>
        <p>${p.price}</p>
        ${adminButtons}
      </div>
    `;

    productListContainer.appendChild(div);
  });
}

async function loadProducts() {
  debugLog("Loading products from API");
  const data = await apiRequest("products");
  products = Array.isArray(data) ? data : [];
  renderProducts();
}

async function editProductById(id) {
  const product = products.find((item) => item.id === id);
  if (!product) {
    alert("Product not found.");
    return;
  }

  const newPrice = prompt("Enter new price:", product.price);
  if (!newPrice) {
    return;
  }

  const updatedProduct = await apiRequest("products", {
    method: "PUT",
    auth: true,
    body: {
      id,
      name: product.name,
      price: newPrice,
      image: product.image,
    },
  });

  products = products.map((item) => (item.id === id ? updatedProduct : item));
  renderProducts();
}

async function deleteProductById(id) {
  if (!confirm("Are you sure you want to delete this product?")) {
    return;
  }

  await apiRequest("products", {
    method: "DELETE",
    auth: true,
    body: { id },
  });
  products = products.filter((item) => item.id !== id);
  renderProducts();
}

window.editProduct = async (id) => {
  try {
    await editProductById(id);
  } catch (error) {
    console.error(`${DEBUG_PREFIX} Edit failed`, error);
    alert(error.message || "Failed to update product.");
  }
};

window.deleteProduct = async (id) => {
  try {
    await deleteProductById(id);
  } catch (error) {
    console.error(`${DEBUG_PREFIX} Delete failed`, error);
    alert(error.message || "Failed to delete product.");
  }
};

adminBtn.addEventListener("click", () => setAdminModalOpen(true));

loginBtn.addEventListener("click", async () => {
  const password = passwordInput.value.trim();
  if (!password) {
    alert("Enter password.");
    return;
  }

  try {
    debugLog("Login attempt started", { username: ADMIN_USERNAME });
    const data = await apiRequest("auth-login", {
      method: "POST",
      body: { username: ADMIN_USERNAME, password },
    });

    adminToken = data.token;
    localStorage.setItem(TOKEN_KEY, adminToken);
    adminLoggedIn = true;
    setAdminModalOpen(false);
    setAdminPanelVisible(true);
    passwordInput.value = "";
    renderProducts();
    debugLog("Login successful");
  } catch (error) {
    console.error(`${DEBUG_PREFIX} Login failed`, error);
    alert(error.message || "Incorrect password");
  }
});

cancelLoginBtn.addEventListener("click", () => {
  setAdminModalOpen(false);
  passwordInput.value = "";
});

addProductBtn.addEventListener("click", async () => {
  debugLog("Add product button clicked");

  const name = newProductName.value.trim();
  const price = newProductPrice.value.trim();
  const imageFile = newProductImage.files[0];
  debugLog("Form values captured", {
    name,
    price,
    hasImage: Boolean(imageFile),
    imageName: imageFile?.name,
    imageSize: imageFile?.size,
    imageType: imageFile?.type,
  });

  if (!name || !price || !imageFile) {
    debugLog("Validation failed", {
      missingName: !name,
      missingPrice: !price,
      missingImage: !imageFile,
    });
    alert("Please fill in all fields.");
    return;
  }

  if (!adminToken) {
    alert("Please login as admin first.");
    return;
  }

  addProductBtn.disabled = true;
  addProductBtn.textContent = "Uploading...";

  try {
    const file = await readFileAsDataURL(imageFile);
    debugLog("Image read complete", {
      fileLength: typeof file === "string" ? file.length : 0,
    });

    const uploadResult = await apiRequest("upload", {
      method: "POST",
      auth: true,
      body: { file },
    });
    debugLog("Upload response parsed", uploadResult);

    const createdProduct = await apiRequest("products", {
      method: "POST",
      auth: true,
      body: {
        name,
        price,
        image: uploadResult.url,
      },
    });

    products.unshift(createdProduct);
    renderProducts();
    newProductName.value = "";
    newProductPrice.value = "";
    newProductImage.value = "";
    debugLog("Product added successfully", createdProduct);
  } catch (error) {
    console.error(`${DEBUG_PREFIX} Add product flow failed`, error);
    alert(error.message || "There was an error uploading the image.");
  } finally {
    addProductBtn.disabled = false;
    addProductBtn.textContent = "Add Product";
    debugLog("Upload flow ended, button state restored");
  }
});

setAdminPanelVisible(adminLoggedIn);
setAdminModalOpen(false);

loadProducts().catch((error) => {
  console.error(`${DEBUG_PREFIX} Product load failed`, error);
  alert("Failed to load products from database.");
});
