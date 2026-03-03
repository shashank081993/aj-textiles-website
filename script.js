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

let products = [];
let adminLoggedIn = false;

function renderProducts() {
  productListContainer.innerHTML = "";
  products.forEach((p, index) => {
    const div = document.createElement("div");
    div.className = "card";

    let adminButtons = "";
    if (adminLoggedIn) {
      adminButtons = `
        <div class="admin-actions">
          <button onclick="editProduct(${index})">Edit</button>
          <button onclick="deleteProduct(${index})">Delete</button>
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

function saveProducts() {
  // --- IMPORTANT DEPLOYMENT NOTE ---
  // This function currently does NOT save changes to your live website.
  // It only logs the updated product list to your browser's developer console.
  // To save changes, you must:
  // 1. Open the developer console (F12).
  // 2. Copy the array that is logged after you make a change.
  // 3. Paste it into your local 'products.json' file, replacing the old content.
  // 4. Push the updated 'products.json' file to GitHub to trigger a new deploy.
  console.log("Saving products:", JSON.stringify(products, null, 2));
}

function editProduct(index) {
  const newPrice = prompt("Enter new price:", products[index].price);
  if (newPrice) {
    products[index].price = newPrice;
    renderProducts();
    saveProducts();
  }
}

function deleteProduct(index) {
  if (confirm("Are you sure you want to delete this product?")) {
    products.splice(index, 1);
    renderProducts();
    saveProducts();
  }
}

fetch("products.json")
  .then((res) => res.json())
  .then((data) => {
    products = data;
    renderProducts();
  });

adminBtn.addEventListener("click", () => {
  adminModal.style.display = "block";
});

loginBtn.addEventListener("click", () => {
  if (passwordInput.value === "password") {
    adminLoggedIn = true;
    adminModal.style.display = "none";
    adminPanel.style.display = "block";
    renderProducts();
  } else {
    alert("Incorrect password");
  }
});

cancelLoginBtn.addEventListener("click", () => {
  adminModal.style.display = "none";
  passwordInput.value = "";
});

addProductBtn.addEventListener("click", async () => {
  const name = newProductName.value;
  const price = newProductPrice.value;
  const imageFile = newProductImage.files[0];

  if (name && price && imageFile) {
    addProductBtn.disabled = true;
    addProductBtn.textContent = "Uploading...";

    const reader = new FileReader();
    reader.readAsDataURL(imageFile);
    reader.onloadend = async () => {
      const file = reader.result;

      try {
        const response = await fetch("/.netlify/functions/upload", {
          method: "POST",
          body: JSON.stringify({ file }),
        });

        if (!response.ok) {
          throw new Error("Image upload failed.");
        }

        const { url } = await response.json();

        const newProduct = {
          name,
          price,
          image: url,
        };

        products.push(newProduct);
        renderProducts();
        saveProducts();

        newProductName.value = "";
        newProductPrice.value = "";
        newProductImage.value = "";
      } catch (error) {
        console.error(error);
        alert("There was an error uploading the image. Please try again.");
      } finally {
        addProductBtn.disabled = false;
        addProductBtn.textContent = "Add Product";
      }
    };

    reader.onerror = () => {
      console.error("Error reading file");
      alert("Error reading file.");
      addProductBtn.disabled = false;
      addProductBtn.textContent = "Add Product";
    };
  } else {
    alert("Please fill in all fields.");
  }
});
